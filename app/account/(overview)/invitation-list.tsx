"use client";

import { startTransition, useActionState } from "react";
import type { FormResult } from "@/app/account/dashboard/locations/actions";
import { answerInvitation } from "@/app/account/organizations/actions";
import { connectionError } from "@/components/business-dashboard/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ROLE_TERMS, roleLabel } from "@/lib/organization-roles";
import type { MyInvitation } from "@/lib/organizations";

/**
 * Invitations waiting for this person, and what accepting each one shares. An answered
 * invitation goes away, so the result is kept here rather than next to its buttons.
 */
export function InvitationList({ invitations }: { invitations: MyInvitation[] }) {
  const [result, answer, pending] = useActionState(
    (_: FormResult, { invitation, accept }: { invitation: MyInvitation; accept: boolean }) =>
      answerInvitation(invitation.invitation_id, invitation.role, accept).catch(connectionError),
    {},
  );

  return (
    <>
      {invitations.length > 0 && (
        <ul className="space-y-3" aria-label="Invitations">
          {invitations.map((invitation) => {
            const { invitation_id: id, name, role, current_role: current, invited_by: sender, invited_by_email: address } = invitation;
            return (
              <li key={id} className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 wrap-anywhere">
                    <p className="font-medium text-foreground">{current ? "New role at" : "Invitation to join"} {name || "an organization"}</p>
                    <p className="text-xs text-muted-foreground">From {sender}{address && ` (${address})`}</p>
                  </div>
                  <Badge variant="outline">{roleLabel(role)}</Badge>
                </div>
                <p>{ROLE_TERMS[role]}</p>
                {current && <p>If you decline, your role stays {roleLabel(current)}.</p>}
                <div className="flex flex-wrap gap-2">
                  <Button disabled={pending} onClick={() => startTransition(() => answer({ invitation, accept: true }))}>Accept</Button>
                  <Button variant="outline" disabled={pending} onClick={() => startTransition(() => answer({ invitation, accept: false }))}>Decline</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {!pending && result.error && <p role="alert" className="font-medium text-destructive">{result.error}</p>}
      {!pending && result.success && <p role="status" className="font-medium">{result.success}</p>}
    </>
  );
}
