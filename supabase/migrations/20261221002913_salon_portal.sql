-- Salon access is independent of OrganizationMembers and BlendIQ subscriptions.
create table public.salon_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public."Organizations" (oganization_id),
  user_id uuid not null references auth.users (id),
  first_name text not null check (char_length(btrim(first_name)) between 1 and 60),
  last_name text not null check (char_length(btrim(last_name)) between 1 and 60),
  email text not null check (email = lower(btrim(email)) and char_length(email) between 3 and 254),
  phone text check (char_length(phone) <= 40),
  role text not null check (role in ('stylist', 'booth_renter')),
  location_id uuid,
  renter_id uuid unique,
  weekly_cents integer check (weekly_cents between 50 and 99999999),
  stripe_customer_id text unique,
  created_at timestamptz not null default now(),
  activated_at timestamptz,
  archived_at timestamptz,
  status text generated always as (
    case when archived_at is not null then 'archived'
         when activated_at is not null then 'active' else 'pending' end
  ) stored,
  setup_hash text unique,
  setup_expires_at timestamptz,
  claim_until timestamptz,
  delivery text check (delivery in ('sending', 'sent', 'failed')),
  unique (organization_id, user_id),
  unique (organization_id, email),
  foreign key (organization_id, location_id, renter_id)
    references public.booth_renters (organization_id, location_id, id),
  check (
    (role = 'booth_renter' and renter_id is not null and location_id is not null and weekly_cents is not null)
    or (role = 'stylist' and renter_id is null and location_id is null and weekly_cents is null and stripe_customer_id is null)
  ),
  check (setup_hash is null or (activated_at is null and archived_at is null and setup_expires_at is not null))
);

alter table public.salon_accounts enable row level security;
revoke all on public.salon_accounts from public, anon, authenticated;
grant select (id, organization_id, user_id, first_name, last_name, email, phone, role, location_id,
              renter_id, weekly_cents, created_at, status, delivery, setup_expires_at)
  on public.salon_accounts to authenticated;
grant select, insert, update on public.salon_accounts to service_role;
grant select on public.business_locations to service_role;

create policy salon_roster on public.salon_accounts for select to authenticated
using (
  (user_id = (select auth.uid()) and status = 'active')
  or exists (
    select 1 from public."OrganizationMembers" m
    where m.organization_id = salon_accounts.organization_id
      and m.user_id = (select auth.uid()) and lower(btrim(m.role)) in ('owner', 'admin')
  )
);

-- Only a service-role insert can invoke this trigger. Resolve an existing Auth
-- identity without exposing an email directory or modifying its credentials.
create function business_location_internal.link_salon_account()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  identity_id uuid;
  confirmed boolean;
  invited boolean;
begin
  select u.id, u.email_confirmed_at is not null,
         u.raw_app_meta_data ->> 'qbg_salon_invite' = new.organization_id::text
    into strict identity_id, confirmed, invited
    from auth.users u where lower(u.email) = new.email and u.deleted_at is null
      and not u.is_sso_user;

  if new.user_id is null then
    if new.activated_at is not null or (not confirmed and invited is not true) then
      raise check_violation using message = 'Existing login requires confirmation';
    end if;
    new.user_id := identity_id;
  elsif new.user_id <> identity_id or (new.activated_at is not null and not confirmed) then
    raise check_violation using message = 'Invalid salon identity';
  end if;

  if new.role = 'booth_renter' then
    if not exists (select 1 from public.business_locations l where l.id = new.location_id
                   and l.organization_id = new.organization_id and l.kind = 'salon') then
      raise check_violation using message = 'Choose a salon';
    end if;
    -- A single prior record keeps its agreements, receipts and booth details.
    -- Fail on ambiguous matches instead of claiming someone else's history.
    new.renter_id := (
      select r.id from public.booth_renters r
      where r.organization_id = new.organization_id and r.location_id = new.location_id
        and lower(btrim(r.email)) = new.email
    );
    if new.renter_id is null then
      insert into public.booth_renters (organization_id, location_id, name, email, phone)
        values (new.organization_id, new.location_id, new.first_name || ' ' || new.last_name, new.email, new.phone)
        returning id into new.renter_id;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function business_location_internal.link_salon_account() from public, anon, authenticated;
create trigger link_salon_account before insert on public.salon_accounts
  for each row execute function business_location_internal.link_salon_account();

-- New renter records now originate in salon onboarding.
revoke insert (organization_id, location_id, name, booth, email, phone, status, notes)
  on public.booth_renters from authenticated;

alter table public.booth_rent_payments add column stripe_invoice_id text unique;
grant select, insert on public.booth_rent_charges, public.booth_rent_payments to service_role;

-- The invoice column is writable only by the verified Stripe webhook. Keep
-- manual entries subject to the existing owner and balance checks.
create or replace function business_location_internal.apply_booth_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  adjustment integer;
begin
  if new.stripe_invoice_id is not null then
    if tg_op <> 'INSERT' or current_setting('role') <> 'service_role' then
      raise insufficient_privilege;
    end if;
  elsif not public.can_manage_business_locations(new.organization_id) then
    raise insufficient_privilege;
  end if;

  if tg_op = 'INSERT' then
    if new.paid_on > (now() at time zone 'America/Chicago')::date then
      raise check_violation using message = 'Payment date cannot be in the future.';
    end if;
    adjustment := new.amount_cents;
  else
    if old.voided_at is not null or new.voided_at is null then
      raise check_violation using message = 'A voided payment cannot be changed.';
    end if;
    new.voided_at := now();
    adjustment := -old.amount_cents;
  end if;

  update public.booth_rent_charges
  set paid_cents = paid_cents + adjustment
  where organization_id = new.organization_id and location_id = new.location_id
    and renter_id = new.renter_id and id = new.charge_id
    and voided_at is null and paid_cents + adjustment between 0 and amount_cents;

  if not found then
    raise check_violation using message = 'The payment exceeds the remaining balance or the charge was voided.';
  end if;
  return new;
end;
$$;

create function public.record_booth_invoice(
  account_id uuid, customer_id text, invoice_id text, cents integer, period_start timestamptz, paid_at timestamptz
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  account public.salon_accounts;
  due_date date := (period_start at time zone 'America/Chicago')::date;
  charge uuid;
begin
  select * into strict account from public.salon_accounts
    where id = account_id and role = 'booth_renter' and stripe_customer_id = customer_id
      and weekly_cents = cents for update;
  if exists (select from public.booth_rent_payments where stripe_invoice_id = invoice_id) then
    return;
  end if;

  insert into public.booth_rent_charges (organization_id, location_id, renter_id, due_on, amount_cents, memo)
    values (account.organization_id, account.location_id, account.renter_id, due_date, cents, 'Weekly booth rent')
    on conflict (renter_id, due_on) where voided_at is null do nothing;
  select id into strict charge from public.booth_rent_charges
    where renter_id = account.renter_id and due_on = due_date and voided_at is null;

  insert into public.booth_rent_payments (
    organization_id, location_id, renter_id, charge_id, amount_cents, paid_on, recorded_by,
    method, reference, stripe_invoice_id
  ) values (
    account.organization_id, account.location_id, account.renter_id, charge, cents,
    (paid_at at time zone 'America/Chicago')::date, account.user_id, 'card', 'Stripe ' || invoice_id, invoice_id
  );
end;
$$;
revoke execute on function public.record_booth_invoice(uuid,text,text,integer,timestamptz,timestamptz)
  from public, anon, authenticated;
grant execute on function public.record_booth_invoice(uuid,text,text,integer,timestamptz,timestamptz) to service_role;
