-- Limits on the invitation emails this site sends. Anyone with a BlendIQ login can
-- create an organization and invite any address, so without limits a stranger could
-- send spam from quantumbeautygroup.com. Apply this after BlendIQ's teams migration.
-- Until then, invitations are saved but not emailed.

-- Emails from the last day. Rows aren't tied to a login or an organization, so
-- deleting either doesn't reset anyone's limit. Only the server can use this table.
create table public.organization_invitation_emails (
  id bigint generated always as identity primary key,
  sender_id uuid not null,
  recipient text not null,
  sent_at timestamptz not null default now()
);
alter table public.organization_invitation_emails enable row level security;
revoke all on public.organization_invitation_emails from public, anon, authenticated;
grant select, insert, delete on public.organization_invitation_emails to service_role;
grant select on public."OrganizationInvitations" to service_role;

-- Counts an email and returns 'send', or returns the limit that stops it. The sender
-- has to be whoever last sent the invitation, and it has to still be open.
create function public.claim_invitation_email(invitation uuid, sender uuid)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  address text;
begin
  -- Take turns, so that two emails can't both be the last one allowed.
  lock table public.organization_invitation_emails in share row exclusive mode;

  select i.email into address from public."OrganizationInvitations" i
    where i.invitation_id = invitation and i.invited_by = sender and i.expires_at > now();
  if not found then return 'closed'; end if;

  delete from public.organization_invitation_emails where sent_at < now() - interval '1 day';
  if (select count(*) >= 3 from public.organization_invitation_emails where recipient = address) then
    return 'recipient';
  elsif (select count(*) >= 20 from public.organization_invitation_emails where sender_id = sender) then
    return 'sender';
  elsif (select count(*) >= 200 from public.organization_invitation_emails) then
    return 'site';
  end if;

  insert into public.organization_invitation_emails (sender_id, recipient) values (sender, address);
  return 'send';
end;
$$;
revoke execute on function public.claim_invitation_email(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_invitation_email(uuid, uuid) to service_role;
