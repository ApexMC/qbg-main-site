"use client";

import { MapPin, MonitorPlay } from "lucide-react";
import { useState } from "react";
import {
  Field,
  ContactFields,
  AddressFields,
  addressLine,
  selectClass,
  ContactSubmit,
  useContactForm,
} from "@/components/team/contact-fields";
import CLASS_SUBJECTS from "@/utils/class_subjects";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type BookingType = "virtual" | "inPerson";

export default function BookAClassSelector() {
  const [bookingType, setBookingType] = useState<BookingType>("virtual");
  const state = useContactForm((data) => {
    const details = [
      `Primary subject: ${data.get("primaryClassSubject")}`,
      `Attendees: ${data.get("numberOfAttendees")}`,
      `Role: ${data.get("role")}`,
      `Venue: ${data.get("venueName")}`,
    ];
    if (bookingType === "inPerson") details.push(`Venue type: ${data.get("venueType")}`, addressLine(data));
    return {
      subject: `Class request: ${bookingType === "virtual" ? "Virtual" : "In person"}`,
      message: details.join("\n"),
    };
  }, "Your request is in! Our education team will follow up about the details.");

  function chooseFormat(format: BookingType) {
    state.clearNotice();
    setBookingType(format);
  }

  return (
    <div className="mx-auto mt-10 max-w-3xl">
      <div
        className="mx-auto mb-6 grid max-w-md grid-cols-2 rounded-xl bg-muted p-1"
        role="group"
        aria-label="Class format"
      >
        <Button
          type="button"
          variant={bookingType === "virtual" ? "default" : "ghost"}
          disabled={state.sending}
          onClick={() => chooseFormat("virtual")}
          aria-pressed={bookingType === "virtual"}
        >
          <MonitorPlay />
          Virtual
        </Button>
        <Button
          type="button"
          variant={bookingType === "inPerson" ? "default" : "ghost"}
          disabled={state.sending}
          onClick={() => chooseFormat("inPerson")}
          aria-pressed={bookingType === "inPerson"}
        >
          <MapPin />
          In person
        </Button>
      </div>
      <Card className="border-primary/10 bg-card/90 py-0 text-left shadow-xl shadow-primary/5">
        <CardContent className="p-6 sm:p-8">
          <form onSubmit={state.submit} onChange={state.clearNotice}>
            <fieldset disabled={state.sending} className="min-w-0 space-y-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <ContactFields prefix="booking" />
                <Field id="booking-attendees" label="Number of attendees">
                  <Input
                    id="booking-attendees"
                    name="numberOfAttendees"
                    type="number"
                    min={1}
                    placeholder="12"
                    required
                  />
                </Field>
                <Field id="booking-role" label="Your role">
                  <Input
                    id="booking-role"
                    name="role"
                    maxLength={120}
                    placeholder="Owner, director, stylist…"
                    required
                  />
                </Field>
              </div>
              <Field id="booking-subject" label="Primary class subject">
                <select id="booking-subject" name="primaryClassSubject" required className={selectClass}>
                  <option value="">Choose a subject</option>
                  {CLASS_SUBJECTS.map((subject) => (
                    <option key={subject.value} value={subject.value}>
                      {subject.label}
                    </option>
                  ))}
                </select>
              </Field>
              <div className={bookingType === "inPerson" ? "grid gap-6 sm:grid-cols-2" : ""}>
                {bookingType === "inPerson" && (
                  <Field id="booking-venue-type" label="Venue type">
                    <Input
                      id="booking-venue-type"
                      name="venueType"
                      maxLength={120}
                      placeholder="School, salon, or other"
                      required
                    />
                  </Field>
                )}
                <Field
                  id="booking-venue"
                  label={bookingType === "virtual" ? "School or salon name" : "Venue name"}
                >
                  <Input
                    id="booking-venue"
                    name="venueName"
                    autoComplete="organization"
                    maxLength={160}
                    required
                  />
                </Field>
              </div>
              {bookingType === "inPerson" && <AddressFields prefix="booking" />}
              <ContactSubmit state={state} label="Submit request" />
            </fieldset>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
