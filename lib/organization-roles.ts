import { formatRole } from "@/lib/utils";

/**
 * The roles in a BlendIQ team. The shared database decides what each one may do, in the
 * functions added by BlendIQ's `teams` migration. The rules and descriptions here only decide
 * what this site offers and says, so keep them true to it.
 */
export const ASSIGNABLE_ROLES = ["admin", "front_desk", "stylist", "booth_renter"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

/** `member` is from before teams. Someone may still have it, but it can't be given to anyone. */
export const ORGANIZATION_ROLES = ["owner", ...ASSIGNABLE_ROLES, "member"] as const;
export type OrganizationRole = (typeof ORGANIZATION_ROLES)[number];

const ROLES: Record<OrganizationRole, {
  label: string;
  access: string;
  /** What the role also opens on this site in the Quantum Beauty Group organization. */
  qbgAccess?: string;
}> = {
  owner: {
    label: "Owner",
    access: "Manages everyone and their roles, books for the team and sees its sales.",
    qbgAccess: "On this site, also runs locations, contracts and booth rent.",
  },
  admin: {
    label: "Manager",
    access: "Manages everyone except the owner and other managers, books for the team and sees its sales.",
    qbgAccess: "On this site, also opens the business dashboard and salon onboarding.",
  },
  front_desk: {
    label: "Front desk",
    access: "Books, moves and cancels appointments for people who share their calendar. Doesn’t see sales.",
  },
  stylist: {
    label: "Stylist",
    access: "Keeps their own calendar, which the owner, managers and front desk can see and book. The owner and managers see their sales.",
  },
  booth_renter: {
    label: "Booth renter",
    access: "Keeps their own calendar private. The team only sees their booking hours and when they’re busy.",
  },
  member: {
    label: "Member",
    access: "Only sees names and busy times. Choose one of the other roles for them.",
    qbgAccess: "On this site, also opens the business dashboard.",
  },
};

const sharesCalendar =
  "The owner, managers and front desk will see, book and change your BlendIQ appointments from today on, and can look up your clients’ names and phone numbers. The owner and managers will also see your sales. Appointments and sales from before today stay private.";

/** What someone agrees to by accepting a role. */
export const ROLE_TERMS: Record<AssignableRole, string> = {
  admin: `You’ll manage the team and book for it. ${sharesCalendar}`,
  front_desk: "You’ll book, move and cancel appointments for the team. Your own BlendIQ calendar stays private.",
  stylist: sharesCalendar,
  booth_renter: "Your BlendIQ calendar stays private. The team only sees your booking hours and when you’re busy.",
};

/** The role's name in the BlendIQ app, where an admin is a manager. */
export function roleLabel(role: string) {
  return ROLES[role as OrganizationRole]?.label ?? formatRole(role);
}

export function describeRole(role: OrganizationRole, qbg: boolean) {
  const { access, qbgAccess } = ROLES[role];
  return qbg && qbgAccess ? `${access} ${qbgAccess}` : access;
}

export function managesPeople(role: string) {
  return role === "owner" || role === "admin";
}

/** The roles that someone with the role `mine` may give. Only an owner chooses managers. */
export function assignableRoles(mine: string): readonly AssignableRole[] {
  if (mine === "owner") return ASSIGNABLE_ROLES;
  return mine === "admin" ? ASSIGNABLE_ROLES.filter((role) => role !== "admin") : [];
}

/** Whether someone with the role `mine` may change or remove a person with the role `theirs`. */
export function canChangePerson(mine: string, theirs: string) {
  return theirs !== "owner" && (mine === "owner" || (mine === "admin" && theirs !== "admin"));
}
