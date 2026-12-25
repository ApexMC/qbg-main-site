import type { ReactNode } from "react";
import Link from "next/link";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Editor } from "@/components/business-dashboard/record-fields";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import {
  assignableRoles, canChangePerson, describeRole, ORGANIZATION_ROLES, roleLabel, type AssignableRole,
} from "@/lib/organization-roles";
import { offerTo, type OrganizationInvitation, type OrganizationMember, type OrganizationPeople } from "@/lib/organizations";
import { ROSTER_PATH } from "@/lib/salon/access";
import { changeRole, handOver, invitePerson, removeMember, withdrawInvitation } from "../actions";

/** What every row needs to know about the page it's on. */
type Organization = {
  organizationId: string;
  viewer: { userId: string; role: string };
  /** Whether this is the Quantum Beauty Group organization, whose roles also open parts of this site. */
  qbg: boolean;
};

const grid = "mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]";
const rowClass = "space-y-3 py-5 first:pt-0 last:pb-0";
const rowHeader = "flex flex-wrap items-start justify-between gap-3";
const lastDay = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/Chicago" });

const hasExpired = ({ expires_at }: OrganizationInvitation) => new Date(expires_at) <= new Date();
const initials = (name: string) => name.split(/\s+/).slice(0, 2).map(([first]) => first).join("");

/** The roles someone may be given, each with what it does, so nobody has to choose by name alone. */
function RoleChoices({ roles, qbg }: { roles: readonly AssignableRole[]; qbg: boolean }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold">Role</legend>
      {roles.map((role) => (
        <label key={role} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-2 has-focus-visible:ring-ring">
          <input type="radio" name="role" value={role} required className="mt-0.5 size-4 shrink-0 accent-primary" />
          <span>
            <span className="block font-medium">{roleLabel(role)}</span>
            <span className="text-muted-foreground">{describeRole(role, qbg)}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** One change to make to a person. Panels in the same group open one at a time. */
function Panel({ group, label, children }: { group: string; label: ReactNode; children: ReactNode }) {
  return (
    <details name={group} className="min-w-0 open:w-full">
      <summary className="cursor-pointer py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground">{label}</summary>
      <div className="space-y-4 pb-2 wrap-anywhere">{children}</div>
    </details>
  );
}

function MemberRow({ member, offer, organizationId, viewer, qbg }: Organization & {
  member: OrganizationMember;
  /** A role they were offered and haven't accepted yet. */
  offer?: OrganizationInvitation;
}) {
  const { member_id: id, name, email, role } = member;
  const isViewer = member.user_id === viewer.userId;
  const roles = assignableRoles(viewer.role);
  return (
    <li className={rowClass}>
      <div className={rowHeader}>
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold uppercase text-secondary-foreground">
            {initials(name)}
          </span>
          <div className="min-w-0 space-y-1 wrap-anywhere">
            <h3 className="font-semibold">{name}{isViewer && <span className="font-normal text-muted-foreground"> (you)</span>}</h3>
            {email && <p className="text-sm text-muted-foreground">{email}</p>}
          </div>
        </div>
        <Badge variant={role === "owner" ? "default" : "secondary"}>{roleLabel(role)}</Badge>
      </div>

      {offer && (
        <div className="space-y-3 rounded-lg bg-muted/60 p-3 text-sm">
          <p>
            {hasExpired(offer)
              ? `They didn’t accept the ${roleLabel(offer.role)} role in time. Choose it again to renew the offer.`
              : `Waiting for them to accept the ${roleLabel(offer.role)} role. Until then, their role stays ${roleLabel(role)}.`}
          </p>
          {roles.includes(offer.role) && (
            <ActionForm action={withdrawInvitation.bind(null, organizationId, offer.invitation_id)} submitLabel="Withdraw offer" variant="outline" />
          )}
        </div>
      )}

      {!isViewer && canChangePerson(viewer.role, role) && (
        <div className="flex flex-wrap items-start gap-x-5">
          <Panel group={id} label={<>Change role<span className="sr-only"> for {name}</span></>}>
            <ActionForm action={changeRole.bind(null, organizationId, id)} submitLabel="Save role">
              <RoleChoices roles={roles.filter((choice) => choice !== role)} qbg={qbg} />
              <p className="text-sm text-muted-foreground">If the new role opens their calendar to the team, they have to accept it first.</p>
            </ActionForm>
          </Panel>
          {viewer.role === "owner" && role === "admin" && (
            <Panel group={id} label={<>Hand over<span className="sr-only"> to {name}</span></>}>
              <p className="text-sm text-muted-foreground">
                {name} becomes the owner and you become a manager. Only they can hand it back.
                {qbg && " You’ll lose access to locations, contracts and booth rent on this site."}
              </p>
              <ActionForm action={handOver.bind(null, organizationId, id)} submitLabel="Hand over ownership" variant="destructive" />
            </Panel>
          )}
          <Panel group={id} label={<>Remove<span className="sr-only"> {name}</span></>}>
            <p className="text-sm text-muted-foreground">
              {name} loses access to this organization right away. Their own calendar, clients and sales stay with them.
              {qbg && " Their salon portal login and booth rent don’t change."}
            </p>
            <ActionForm action={removeMember.bind(null, organizationId, id)} submitLabel="Remove member" variant="destructive" />
          </Panel>
        </div>
      )}
    </li>
  );
}

function InvitationRow({ invitation, organizationId, viewer }: Organization & { invitation: OrganizationInvitation }) {
  const { invitation_id: id, email, role, expires_at } = invitation;
  const expired = hasExpired(invitation);
  return (
    <li className={rowClass}>
      <div className={rowHeader}>
        <div className="min-w-0 space-y-1 wrap-anywhere">
          <h3 className="font-semibold">{email}</h3>
          <p className="text-sm text-muted-foreground">{expired ? "Expired" : `Open until ${lastDay.format(new Date(expires_at))}`}</p>
        </div>
        <Badge variant="outline">{roleLabel(role)}</Badge>
      </div>
      {/* Only an owner may change an invitation to be a manager. */}
      {assignableRoles(viewer.role).includes(role) && (
        <div className="flex flex-wrap items-start gap-3">
          <ActionForm action={invitePerson.bind(null, organizationId)} submitLabel="Send again" variant={expired ? "default" : "outline"}>
            <input type="hidden" name="email" value={email} />
            <input type="hidden" name="role" value={role} />
          </ActionForm>
          <ActionForm action={withdrawInvitation.bind(null, organizationId, id)} submitLabel="Withdraw" variant="outline" />
        </div>
      )}
    </li>
  );
}

function RolesCard({ members, qbg = false }: { members?: OrganizationMember[]; qbg?: boolean }) {
  return (
    <DashboardSection id="roles" title="Roles" description="What each role can do, and how many people have it.">
      <dl className="divide-y divide-border">
        {ORGANIZATION_ROLES.map((role) => {
          const count = members?.filter((member) => member.role === role).length;
          if (role === "member" && !count) return null;
          return (
            <div key={role} className="space-y-1 py-4 first:pt-0 last:pb-0">
              <dt className="flex items-baseline justify-between gap-3 font-semibold">
                {roleLabel(role)}
                <span className="shrink-0 font-normal text-muted-foreground tabular-nums">
                  {count === undefined ? <Skeleton className="w-14" /> : count === 1 ? "1 person" : count ? `${count} people` : "Nobody yet"}
                </span>
              </dt>
              <dd className="text-sm text-muted-foreground">{describeRole(role, qbg)}</dd>
            </div>
          );
        })}
      </dl>
    </DashboardSection>
  );
}

/** Who is in the organization, the role each of them has, and the invitations still waiting. */
export function OrganizationMembers({ members, invitations, ...organization }: Organization & OrganizationPeople) {
  const { organizationId, viewer, qbg } = organization;
  const waiting = invitations.filter((invitation) => !members.some((member) => offerTo(member, [invitation])));

  return (
    <div className={grid}>
      <div className="space-y-6">
        <DashboardSection id="members" title="Members">
          {/* A removed person's row takes its own message with it, so the new total is announced instead. */}
          <LoadingStatus>{`Members: ${members.length}. Invitations waiting: ${waiting.length}.`}</LoadingStatus>
          <div className="space-y-5">
            <Editor label="Invite someone">
              <ActionForm action={invitePerson.bind(null, organizationId)} submitLabel="Send invitation" resetOnSuccess>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span className="block">Email</span>
                  <Input type="email" name="email" maxLength={254} autoComplete="off" required />
                </label>
                <RoleChoices roles={assignableRoles(viewer.role)} qbg={qbg} />
                <p className="text-sm text-muted-foreground">
                  We’ll email them a link to sign in with this address and accept. They can also accept in the BlendIQ app. The invitation is open for 14 days.
                </p>
              </ActionForm>
            </Editor>
            <ul className="divide-y divide-border">
              {members.map((member) => (
                <MemberRow key={member.member_id} member={member} offer={offerTo(member, invitations)} {...organization} />
              ))}
            </ul>
            {qbg && (
              <p className="border-t border-border pt-4 text-sm text-muted-foreground">
                Salon portal logins are a separate list, and changes here don’t affect them. Manage those in{" "}
                <Link href={ROSTER_PATH} className="font-medium text-primary hover:underline">Salon onboarding</Link>.
              </p>
            )}
          </div>
        </DashboardSection>
        {waiting.length > 0 && (
          <DashboardSection id="invitations" title="Invitations" description="People who haven’t joined yet.">
            <ul className="divide-y divide-border">
              {waiting.map((invitation) => (
                <InvitationRow key={invitation.invitation_id} invitation={invitation} {...organization} />
              ))}
            </ul>
          </DashboardSection>
        )}
      </div>
      <RolesCard members={members} qbg={qbg} />
    </div>
  );
}

/** Holds the page's shape until the members load. */
export function OrganizationMembersSkeleton() {
  return (
    <div className={grid}>
      <LoadingStatus>Loading the members…</LoadingStatus>
      <DashboardSection id="members" title="Members">
        <div className="space-y-5">
          <Skeleton className="block h-12.5 w-full rounded-xl" />
          <ul className="divide-y divide-border">
            {[1, 2, 3].map((placeholder) => (
              <li key={placeholder} className={rowClass}>
                <div className={rowHeader}>
                  <div className="flex min-w-0 items-start gap-3">
                    <Skeleton className="size-10 shrink-0 rounded-full" />
                    <div className="space-y-1">
                      <p><Skeleton className="w-32" /></p>
                      <p className="text-sm"><Skeleton className="w-48" /></p>
                    </div>
                  </div>
                  <Skeleton className="h-6.5 w-16 rounded-full" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </DashboardSection>
      <RolesCard />
    </div>
  );
}
