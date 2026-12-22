-- Rent is collected only by Stripe subscriptions that follow a signed contract.
-- Release this with the app version that reads booth_rent_invoices.
do $$
begin
  if exists (select from public.booth_rent_charges) or exists (select from public.booth_rent_payments) then
    raise exception 'The manual rent ledger has records. Export them before replacing it.';
  end if;
end;
$$;

-- Every contract needs a schedule and an amount Stripe can bill.
alter table public.booth_rental_contracts
  drop constraint booth_rental_contracts_cadence_check,
  drop constraint booth_rental_contracts_amount_cents_check,
  add constraint booth_rental_contracts_cadence_check check (cadence in ('weekly', 'biweekly', 'monthly')),
  add constraint booth_rental_contracts_amount_cents_check check (amount_cents between 50 and 99999999),
  add constraint booth_rental_contracts_scope_key unique (organization_id, location_id, renter_id, id);

-- The signed contract sets the renter's rent, so there can only be one.
create unique index booth_rental_contracts_signed_key
  on public.booth_rental_contracts (renter_id) where status = 'signed';

-- Stripe keeps charging the terms the renter agreed to at checkout. Changing
-- them requires a new contract, and an ended contract cannot be reopened.
create function business_location_internal.lock_signed_contract()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status in ('signed', 'ended') and (
    new.status not in (old.status, 'ended')
    or (new.amount_cents, new.cadence, new.starts_on, new.ends_on)
      is distinct from (old.amount_cents, old.cadence, old.starts_on, old.ends_on)
  ) then
    raise check_violation using message = 'Signed contract terms cannot be changed.';
  end if;
  return new;
end;
$$;
revoke execute on function business_location_internal.lock_signed_contract() from public, anon, authenticated;
create trigger lock_signed_contract before update on public.booth_rental_contracts
  for each row execute function business_location_internal.lock_signed_contract();

grant select on public.booth_rental_contracts to service_role;

-- A read-only copy of Stripe's rent invoices. Only the webhook writes to it.
create table public.booth_rent_invoices (
  id text primary key,
  organization_id uuid not null,
  location_id uuid not null,
  renter_id uuid not null,
  contract_id uuid not null,
  due_on date not null,
  amount_cents integer not null check (amount_cents > 0),
  status text not null check (status in ('open', 'paid', 'uncollectible', 'void')),
  paid_on date,
  check ((status = 'paid') = (paid_on is not null)),
  foreign key (organization_id, location_id, renter_id, contract_id)
    references public.booth_rental_contracts (organization_id, location_id, renter_id, id)
);
create index booth_rent_invoices_renter_idx
  on public.booth_rent_invoices (organization_id, location_id, renter_id, due_on desc, id);
create index booth_rent_invoices_paid_idx
  on public.booth_rent_invoices (organization_id, location_id, paid_on) where status = 'paid';

alter table public.booth_rent_invoices enable row level security;
revoke all on public.booth_rent_invoices from public, anon, authenticated;
grant select on public.booth_rent_invoices to authenticated;
grant select, insert, update on public.booth_rent_invoices to service_role;
create policy owner_read on public.booth_rent_invoices for select to authenticated
  using (public.can_manage_business_locations(organization_id));

create function public.record_rent_invoice(
  contract uuid, customer text, invoice text, state text, cents integer,
  period_start timestamptz, paid_at timestamptz
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  terms public.booth_rental_contracts;
begin
  select c.* into strict terms
    from public.booth_rental_contracts c
    join public.salon_accounts a on a.renter_id = c.renter_id
    where c.id = contract and a.stripe_customer_id = customer;

  insert into public.booth_rent_invoices as saved
    (id, organization_id, location_id, renter_id, contract_id, due_on, amount_cents, status, paid_on)
  values (
    invoice, terms.organization_id, terms.location_id, terms.renter_id, terms.id,
    (period_start at time zone 'America/Chicago')::date, cents, state,
    (paid_at at time zone 'America/Chicago')::date
  )
  -- Paid and void are final. A slower delivery must not reopen the invoice.
  on conflict (id) do update
    set amount_cents = excluded.amount_cents, status = excluded.status, paid_on = excluded.paid_on
    where saved.status not in ('paid', 'void');
end;
$$;
revoke execute on function public.record_rent_invoice(uuid,text,text,text,integer,timestamptz,timestamptz)
  from public, anon, authenticated;
grant execute on function public.record_rent_invoice(uuid,text,text,text,integer,timestamptz,timestamptz)
  to service_role;

create or replace view public.booth_renter_balances with (security_invoker = true) as
select r.id, r.organization_id, r.location_id, r.name, r.booth, r.email, r.phone, r.status, r.notes,
  coalesce(b.outstanding_cents, 0) as outstanding_cents,
  coalesce(b.overdue_cents, 0) as overdue_cents
from public.booth_renters r
left join lateral (
  select sum(i.amount_cents) as outstanding_cents,
    sum(i.amount_cents)
      filter (where i.due_on < (now() at time zone 'America/Chicago')::date) as overdue_cents
  from public.booth_rent_invoices i
  where i.organization_id = r.organization_id and i.location_id = r.location_id
    and i.renter_id = r.id and i.status = 'open'
) b on true;

create or replace view public.business_location_overview with (security_invoker = true) as
select l.id, l.organization_id, l.name, l.kind, l.address,
  b.active_renters,
  coalesce(b.outstanding_cents, 0)::bigint as outstanding_cents,
  coalesce(b.overdue_cents, 0)::bigint as overdue_cents,
  coalesce(p.received_cents, 0) as received_cents,
  c.contracts_ending
from public.business_locations l
cross join lateral (
  select count(*) filter (where r.status = 'active') as active_renters,
    sum(r.outstanding_cents) as outstanding_cents,
    sum(r.overdue_cents) as overdue_cents
  from public.booth_renter_balances r
  where r.organization_id = l.organization_id and r.location_id = l.id
) b
cross join lateral (
  select sum(i.amount_cents) as received_cents
  from public.booth_rent_invoices i
  where i.organization_id = l.organization_id and i.location_id = l.id and i.status = 'paid'
    and i.paid_on >= date_trunc('month', now() at time zone 'America/Chicago')::date
    and i.paid_on <= (now() at time zone 'America/Chicago')::date
) p
cross join lateral (
  select count(*) as contracts_ending
  from public.booth_rental_contracts c
  where c.organization_id = l.organization_id and c.location_id = l.id and c.status = 'signed'
    and c.ends_on between (now() at time zone 'America/Chicago')::date and (now() at time zone 'America/Chicago')::date + 30
) c;

drop function public.record_booth_invoice(uuid,text,text,integer,timestamptz,timestamptz);
drop table public.booth_rent_payments;
drop table public.booth_rent_charges;
drop function business_location_internal.apply_booth_payment();

-- The contract replaces the weekly amount entered at onboarding. Dropping the
-- column also drops the role check that mentioned it.
alter table public.salon_accounts drop column weekly_cents;
alter table public.salon_accounts add constraint salon_accounts_rental_check check (
  (role = 'booth_renter' and renter_id is not null and location_id is not null)
  or (role = 'stylist' and renter_id is null and location_id is null and stripe_customer_id is null)
);
