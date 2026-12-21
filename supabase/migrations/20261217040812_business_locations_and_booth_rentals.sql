create function public.can_manage_business_locations(target_organization_id uuid)
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public."OrganizationMembers" m
    where m.user_id = (select auth.uid())
      and m.organization_id = target_organization_id
      and lower(btrim(m.role)) = 'owner'
  );
$$;

revoke execute on function public.can_manage_business_locations(uuid) from public, anon;
grant execute on function public.can_manage_business_locations(uuid) to authenticated;

create table public.business_locations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public."Organizations" (oganization_id),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kind text not null check (kind in ('salon', 'other')),
  address text check (char_length(address) <= 240),
  unique (organization_id, id)
);
create unique index business_locations_name_key on public.business_locations (organization_id, lower(btrim(name)));

create table public.booth_renters (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  location_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  booth text check (char_length(booth) <= 60),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 40),
  status text not null default 'active' check (status in ('active', 'inactive')),
  notes text check (char_length(notes) <= 2000),
  foreign key (organization_id, location_id) references public.business_locations (organization_id, id),
  unique (organization_id, location_id, id)
);
create index booth_renters_location_name_idx
  on public.booth_renters (organization_id, location_id, name, id);

create table public.booth_rent_charges (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  location_id uuid not null,
  renter_id uuid not null,
  due_on date not null,
  amount_cents integer not null check (amount_cents between 1 and 99999999),
  paid_cents integer not null default 0 check (paid_cents between 0 and amount_cents),
  memo text check (char_length(memo) <= 500),
  voided_at timestamptz check (voided_at is null or paid_cents = 0),
  foreign key (organization_id, location_id, renter_id)
    references public.booth_renters (organization_id, location_id, id),
  unique (organization_id, location_id, renter_id, id)
);
create unique index booth_rent_charges_renter_due_key
  on public.booth_rent_charges (renter_id, due_on) where voided_at is null;
create index booth_rent_charges_renter_idx
  on public.booth_rent_charges (organization_id, location_id, renter_id, due_on desc, id);

create table public.booth_rent_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  location_id uuid not null,
  renter_id uuid not null,
  charge_id uuid not null,
  paid_on date not null,
  amount_cents integer not null check (amount_cents between 1 and 99999999),
  method text not null check (method in ('cash', 'check', 'bank transfer', 'card', 'other')),
  reference text check (char_length(reference) <= 160),
  recorded_by uuid not null default auth.uid(),
  recorded_at timestamptz not null default now(),
  voided_at timestamptz,
  foreign key (organization_id, location_id, renter_id, charge_id)
    references public.booth_rent_charges (organization_id, location_id, renter_id, id)
);
create index booth_rent_payments_charge_idx
  on public.booth_rent_payments (organization_id, location_id, renter_id, charge_id, paid_on desc, id);
create index booth_rent_payments_location_date_idx
  on public.booth_rent_payments (organization_id, location_id, paid_on) where voided_at is null;

create table public.booth_rental_contracts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  location_id uuid not null,
  renter_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  status text not null check (status in ('draft', 'sent', 'signed', 'ended')),
  starts_on date not null,
  ends_on date check (ends_on >= starts_on),
  signed_on date,
  amount_cents integer not null check (amount_cents between 1 and 99999999),
  cadence text not null check (cadence in ('weekly', 'biweekly', 'monthly', 'other')),
  notes text check (char_length(notes) <= 2000),
  check (status <> 'signed' or signed_on is not null),
  foreign key (organization_id, location_id, renter_id)
    references public.booth_renters (organization_id, location_id, id)
);
create index booth_rental_contracts_renter_idx
  on public.booth_rental_contracts (organization_id, location_id, renter_id, starts_on desc, id);
create index booth_rental_contracts_expiry_idx
  on public.booth_rental_contracts (organization_id, location_id, ends_on) where status = 'signed';

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'business_locations', 'booth_renters', 'booth_rent_charges', 'booth_rent_payments', 'booth_rental_contracts'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('create policy owner_read on public.%I for select to authenticated
      using (public.can_manage_business_locations(organization_id))', table_name);
    execute format('create policy owner_update on public.%I for update to authenticated
      using (public.can_manage_business_locations(organization_id))
      with check (public.can_manage_business_locations(organization_id))', table_name);
    if table_name <> 'booth_renters' then
      execute format('create policy owner_insert on public.%I for insert to authenticated
        with check (public.can_manage_business_locations(organization_id))', table_name);
    end if;
  end loop;
end;
$$;

create policy owner_insert on public.booth_renters for insert to authenticated
with check (
  public.can_manage_business_locations(organization_id)
  and exists (
    select 1 from public.business_locations l
    where l.organization_id = booth_renters.organization_id
      and l.id = booth_renters.location_id and l.kind = 'salon'
  )
);

grant insert (organization_id, name, kind, address), update (name, address)
  on public.business_locations to authenticated;
grant insert (organization_id, location_id, name, booth, email, phone, status, notes),
  update (name, booth, email, phone, status, notes) on public.booth_renters to authenticated;
grant insert (organization_id, location_id, renter_id, due_on, amount_cents, memo),
  update (due_on, amount_cents, memo, voided_at) on public.booth_rent_charges to authenticated;
grant insert (id, organization_id, location_id, renter_id, charge_id, paid_on, amount_cents, method, reference),
  update (voided_at) on public.booth_rent_payments to authenticated;
grant insert (organization_id, location_id, renter_id, title, status, starts_on, ends_on, signed_on, amount_cents, cadence, notes),
  update (title, status, starts_on, ends_on, signed_on, amount_cents, cadence, notes)
  on public.booth_rental_contracts to authenticated;

-- Only the receipt trigger can update the applied amount. Updating the same
-- charge row serializes concurrent payments, voids, and changes to the amount due.
create schema if not exists business_location_internal;
revoke all on schema business_location_internal from public, anon, authenticated;

create function business_location_internal.apply_booth_payment()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  adjustment integer;
begin
  if not public.can_manage_business_locations(new.organization_id) then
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

revoke execute on function business_location_internal.apply_booth_payment() from public, anon, authenticated;

-- AFTER INSERT avoids applying a receipt twice if its id conflicts and the
-- caller uses ON CONFLICT DO NOTHING. BEFORE UPDATE stamps the actual void time.
create trigger apply_new_booth_payment
  after insert on public.booth_rent_payments
  for each row execute function business_location_internal.apply_booth_payment();
create trigger apply_voided_booth_payment
  before update of voided_at on public.booth_rent_payments
  for each row execute function business_location_internal.apply_booth_payment();

create view public.booth_renter_balances with (security_invoker = true) as
select r.id, r.organization_id, r.location_id, r.name, r.booth, r.email, r.phone, r.status, r.notes,
  coalesce(b.outstanding_cents, 0) as outstanding_cents,
  coalesce(b.overdue_cents, 0) as overdue_cents
from public.booth_renters r
left join lateral (
  select sum(c.amount_cents - c.paid_cents) as outstanding_cents,
    sum(c.amount_cents - c.paid_cents)
      filter (where c.due_on < (now() at time zone 'America/Chicago')::date) as overdue_cents
  from public.booth_rent_charges c
  where c.organization_id = r.organization_id and c.location_id = r.location_id
    and c.renter_id = r.id and c.voided_at is null and c.paid_cents < c.amount_cents
) b on true;

create view public.business_location_overview with (security_invoker = true) as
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
  select sum(p.amount_cents) as received_cents
  from public.booth_rent_payments p
  where p.organization_id = l.organization_id and p.location_id = l.id
    and p.voided_at is null
    and p.paid_on >= date_trunc('month', now() at time zone 'America/Chicago')::date
    and p.paid_on <= (now() at time zone 'America/Chicago')::date
) p
cross join lateral (
  select count(*) as contracts_ending
  from public.booth_rental_contracts c
  where c.organization_id = l.organization_id and c.location_id = l.id and c.status = 'signed'
    and c.ends_on between (now() at time zone 'America/Chicago')::date and (now() at time zone 'America/Chicago')::date + 30
) c;

revoke all on public.booth_renter_balances, public.business_location_overview from public, anon, authenticated;
grant select on public.booth_renter_balances, public.business_location_overview to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('booth-contracts', 'booth-contracts', false, 5242880, array['application/pdf']);

-- Every stored path belongs to an existing contract. The contract's own policy
-- checks ownership, including for replacements and authenticated downloads.
create policy owner_read_booth_contract_pdf on storage.objects for select to authenticated
using (
  bucket_id = 'booth-contracts' and exists (
    select 1 from public.booth_rental_contracts c where name = c.renter_id || '/' || c.id || '.pdf'
  )
);
create policy owner_upload_booth_contract_pdf on storage.objects for insert to authenticated
with check (
  bucket_id = 'booth-contracts' and exists (
    select 1 from public.booth_rental_contracts c where name = c.renter_id || '/' || c.id || '.pdf'
  )
);
create policy owner_replace_booth_contract_pdf on storage.objects for update to authenticated
using (
  bucket_id = 'booth-contracts' and exists (
    select 1 from public.booth_rental_contracts c where name = c.renter_id || '/' || c.id || '.pdf'
  )
)
with check (
  bucket_id = 'booth-contracts' and exists (
    select 1 from public.booth_rental_contracts c where name = c.renter_id || '/' || c.id || '.pdf'
  )
);
