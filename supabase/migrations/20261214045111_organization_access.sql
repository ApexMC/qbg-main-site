-- These tables are shared with Blend IQ. Preserve the existing spelling of
-- Organizations.oganization_id and its foreign key on OrganizationMembers.
alter table public."Organizations" enable row level security;
alter table public."OrganizationMembers" enable row level security;

revoke all on table public."Organizations", public."OrganizationMembers" from public, anon, authenticated;
grant select on table public."Organizations", public."OrganizationMembers" to authenticated;

create index if not exists organization_members_user_id_idx
  on public."OrganizationMembers" (user_id);
create unique index if not exists organization_members_organization_user_key
  on public."OrganizationMembers" (organization_id, user_id);
create index if not exists organizations_user_id_idx
  on public."Organizations" (user_id);

drop policy if exists "Members can read their own memberships" on public."OrganizationMembers";
create policy "Members can read their own memberships"
  on public."OrganizationMembers" for select to authenticated
  using (user_id = (select auth.uid()));

-- This policy only reads the caller's visible memberships. There is no
-- reciprocal lookup and no need for a privileged function to bypass RLS.
drop policy if exists "Members can read their organizations" on public."Organizations";
create policy "Members can read their organizations"
  on public."Organizations" for select to authenticated
  using (
    oganization_id in (
      select m.organization_id from public."OrganizationMembers" m
      where m.user_id = (select auth.uid())
    )
  );

-- Future organization-scoped dashboard policies can use this predicate.
-- Only the app's QBG_ORGANIZATION_ID selects the QBG dashboard.
create or replace function public.can_view_business_dashboard(target_organization_id uuid)
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public."OrganizationMembers" m
    where m.user_id = (select auth.uid())
      and m.organization_id = target_organization_id
      and lower(btrim(m.role)) in ('owner', 'admin', 'member')
  );
$$;

revoke execute on function public.can_view_business_dashboard(uuid) from public, anon;
grant execute on function public.can_view_business_dashboard(uuid) to authenticated, service_role;
