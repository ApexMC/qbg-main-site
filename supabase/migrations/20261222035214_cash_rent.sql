-- Rent can also be paid in cash. Stripe still issues every invoice, and an owner
-- marks one paid when the cash arrives. Apply this before deploying the app
-- version that records cash. The previous version keeps working with it.
alter table public.booth_rent_invoices
  add column paid_with text check (paid_with in ('card', 'cash')),
  add column recorded_by uuid references auth.users (id);
update public.booth_rent_invoices set paid_with = 'card' where status = 'paid';
alter table public.booth_rent_invoices
  add constraint booth_rent_invoices_payment_check check (
    (status = 'paid') = (paid_with is not null)
    and (recorded_by is null or paid_with is not distinct from 'cash')
  );

-- The new arguments have defaults, so webhooks from the previous version still
-- record card payments.
drop function public.record_rent_invoice(uuid,text,text,text,integer,timestamptz,timestamptz);
create function public.record_rent_invoice(
  contract uuid, customer text, invoice text, state text, cents integer,
  period_start timestamptz, paid_at timestamptz, method text default 'card', recorder uuid default null
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  terms public.booth_rental_contracts;
begin
  select c.* into strict terms
    from public.booth_rental_contracts c
    join public.salon_accounts a on a.renter_id = c.renter_id
    where c.id = contract and a.stripe_customer_id = customer;

  insert into public.booth_rent_invoices as saved
    (id, organization_id, location_id, renter_id, contract_id, due_on, amount_cents, status, paid_on, paid_with, recorded_by)
  values (
    invoice, terms.organization_id, terms.location_id, terms.renter_id, terms.id,
    (period_start at time zone 'America/Chicago')::date, cents, state,
    (paid_at at time zone 'America/Chicago')::date,
    case when state = 'paid' then method end,
    case when state = 'paid' and method = 'cash' then recorder end
  )
  -- Paid and void are final. A slower delivery must not reopen the invoice.
  on conflict (id) do update
    set amount_cents = excluded.amount_cents, status = excluded.status, paid_on = excluded.paid_on,
      paid_with = excluded.paid_with, recorded_by = excluded.recorded_by
    where saved.status not in ('paid', 'void');
end;
$$;
revoke execute on function public.record_rent_invoice(uuid,text,text,text,integer,timestamptz,timestamptz,text,uuid)
  from public, anon, authenticated;
grant execute on function public.record_rent_invoice(uuid,text,text,text,integer,timestamptz,timestamptz,text,uuid)
  to service_role;

-- Split out cash, so card totals can be matched to Stripe and cash to the drawer.
create or replace view public.business_location_overview with (security_invoker = true) as
select l.id, l.organization_id, l.name, l.kind, l.address,
  b.active_renters,
  coalesce(b.outstanding_cents, 0)::bigint as outstanding_cents,
  coalesce(b.overdue_cents, 0)::bigint as overdue_cents,
  coalesce(p.received_cents, 0) as received_cents,
  c.contracts_ending,
  coalesce(p.received_cash_cents, 0) as received_cash_cents
from public.business_locations l
cross join lateral (
  select count(*) filter (where r.status = 'active') as active_renters,
    sum(r.outstanding_cents) as outstanding_cents,
    sum(r.overdue_cents) as overdue_cents
  from public.booth_renter_balances r
  where r.organization_id = l.organization_id and r.location_id = l.id
) b
cross join lateral (
  select sum(i.amount_cents) as received_cents,
    sum(i.amount_cents) filter (where i.paid_with = 'cash') as received_cash_cents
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
