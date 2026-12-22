-- Renters sign contracts in the salon portal. Only the server can write these
-- columns, so an owner cannot sign for a renter.
alter table public.booth_rental_contracts
  add column signed_name text check (char_length(btrim(signed_name)) between 1 and 120),
  add column signed_by uuid references auth.users (id),
  add column signed_at timestamptz,
  add constraint booth_rental_contracts_signature_check check (
    num_nonnulls(signed_name, signed_by, signed_at) in (0, 3)
    and (signed_by is null or status in ('signed', 'ended'))
  );

grant update (status, signed_on, signed_name, signed_by, signed_at)
  on public.booth_rental_contracts to service_role;

-- A signature never changes. Contracts signed in the portal also keep their
-- title and signing date, which owners can still correct for paper contracts.
create or replace function business_location_internal.lock_signed_contract()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status in ('signed', 'ended') and (
    new.status not in (old.status, 'ended')
    or (new.amount_cents, new.cadence, new.starts_on, new.ends_on)
      is distinct from (old.amount_cents, old.cadence, old.starts_on, old.ends_on)
    or (new.signed_name, new.signed_by, new.signed_at)
      is distinct from (old.signed_name, old.signed_by, old.signed_at)
    or (old.signed_by is not null
      and (new.title, new.signed_on) is distinct from (old.title, old.signed_on))
  ) then
    raise check_violation using message = 'Signed contract terms cannot be changed.';
  end if;
  return new;
end;
$$;

-- The PDF is part of what the renter signed, so it is locked with the terms.
alter policy owner_upload_booth_contract_pdf on storage.objects
with check (
  bucket_id = 'booth-contracts' and exists (
    select 1 from public.booth_rental_contracts c
    where name = c.renter_id || '/' || c.id || '.pdf' and c.signed_by is null
  )
);
alter policy owner_replace_booth_contract_pdf on storage.objects
using (
  bucket_id = 'booth-contracts' and exists (
    select 1 from public.booth_rental_contracts c
    where name = c.renter_id || '/' || c.id || '.pdf' and c.signed_by is null
  )
)
with check (
  bucket_id = 'booth-contracts' and exists (
    select 1 from public.booth_rental_contracts c
    where name = c.renter_id || '/' || c.id || '.pdf' and c.signed_by is null
  )
);
