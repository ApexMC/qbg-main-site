"use client";

import { useOptimistic, type ReactNode } from "react";
import { MapPin } from "lucide-react";
import { editLocation } from "@/app/account/dashboard/locations/actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { RecordHeader } from "@/components/business-dashboard/dashboard-ui";
import { Editor, LocationFields } from "@/components/business-dashboard/record-fields";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { BusinessLocation } from "@/lib/booth-rentals";
import { formText } from "@/lib/utils";

/** The location's header and editor. An edit shows right away and is undone if it can't be saved. */
export function LocationProfile({ location: saved, children }: { location?: BusinessLocation; children: ReactNode }) {
  const [location, setLocation] = useOptimistic(saved);
  return (
    <>
      <RecordHeader
        eyebrow="Location dashboard"
        title={location?.name ?? <Skeleton className="w-52" />}
        badge={location
          ? <Badge variant="secondary">{location.kind === "salon" ? "Salon" : "Location"}</Badge>
          : <Skeleton className="h-6.5 w-14 rounded-full" />}
      >
        {(!location || location.address) && (
          <p className="mt-2 flex items-start gap-2 wrap-anywhere text-muted-foreground">
            <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            {location ? location.address : <span><Skeleton className="w-72" /> <Skeleton className="w-20 sm:hidden" /></span>}
          </p>
        )}
      </RecordHeader>
      <div className="mt-7 space-y-6">
        {children}
        <Editor label="Edit location details">
          {saved && (
            <ActionForm
              action={editLocation.bind(null, saved.id)}
              submitLabel="Save location"
              onOptimistic={(form) => setLocation({
                ...saved, name: formText(form, "name") || saved.name, address: formText(form, "address"),
              })}
            >
              <LocationFields location={saved} />
            </ActionForm>
          )}
        </Editor>
      </div>
    </>
  );
}
