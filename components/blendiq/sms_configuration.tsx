"use client";
import { useState } from "react";
import { CircleUser } from "lucide-react";

type ClientSmsConfigurationProps = {
  appointmentCreationEnabled?: boolean;
  remindersEnabled?: boolean;
  reminderLeadDays?: 1 | 2 | 3 | 4 | 5;
};

const panelClass = "rounded-2xl border border-border bg-muted/40 p-3 sm:p-5";
const insetClass = "rounded-xl bg-background p-3 shadow-sm ring-1 ring-border";

export default function ClientSmsConfiguration({
  appointmentCreationEnabled: initialConfirmation = true,
  remindersEnabled: initialReminders = true,
  reminderLeadDays: initialDays = 2,
}: ClientSmsConfigurationProps) {
  const [appointmentCreationEnabled, setConfirmation] = useState(initialConfirmation);
  const [remindersEnabled, setReminders] = useState(initialReminders);
  const [reminderLeadDays, setDays] = useState<number>(initialDays);
  return (
    <div className="mx-auto w-full max-w-5xl">
      <div data-snow="card" className="mx-auto max-w-5xl rounded-3xl border border-border bg-card p-4 sm:p-6 text-card-foreground shadow-2xl shadow-black/5 dark:shadow-black/40">
        <div className="mb-6 flex flex-col items-center">
          <p className="text-sm font-medium text-muted-foreground">Interactive preview</p>
          <h2 className="text-2xl font-semibold tracking-tight">SMS settings</h2>
          <p className="mt-2 max-w-xl text-center text-sm text-muted-foreground">
            Try the settings for a sample client. No messages will be sent.
          </p>
        </div>

        <div className="mb-4 rounded-2xl border border-border bg-muted/40 p-3">
          <div className="rounded-lg bg-background p-2 text-sm text-muted-foreground shadow-sm ring-1 ring-border">
            <div className="flex flex-col items-center">
              <div className="flex items-center justify-center gap-2">
                <CircleUser className="text-primary" />
                <p className="font-medium text-foreground">Jane Doe</p>
              </div>
              <p className="mt-1">(812) 555-0142</p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {/* Booking confirmation SMS */}
          <div className={panelClass}>
            <div className="mb-5 flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">Booking confirmation</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Send a confirmation text when a new appointment is booked.
                </p>
              </div>

              <StatusToggle
                label="Booking confirmation"
                enabled={appointmentCreationEnabled}
                onChange={setConfirmation}
              />
            </div>

            <div className={`${insetClass} text-sm text-muted-foreground`}>
              <p className="font-medium text-foreground">Message status</p>
              <p className="mt-1">
                {appointmentCreationEnabled
                  ? "Clients will receive an SMS when their appointment is created."
                  : "Booking confirmations are off."}
              </p>
            </div>
          </div>

          {/* Reminder Lead Days SMS */}
          <div className={panelClass}>
            <div className="mb-5 flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">Appointment reminder</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Send a reminder before the upcoming appointment.
                </p>
              </div>

              <StatusToggle label="Appointment reminder" enabled={remindersEnabled} onChange={setReminders} />
            </div>

            <div className={insetClass}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-1">
                <p className="text-sm font-medium">Remind client</p>
                <span className="text-sm text-muted-foreground">
                  {remindersEnabled
                    ? `${reminderLeadDays} ${reminderLeadDays === 1 ? "day" : "days"} before`
                    : "Disabled"}
                </span>
              </div>

              <div role="group" aria-label="Days before appointment" className="grid grid-cols-5 gap-1">
                {[1, 2, 3, 4, 5].map((day) => {
                  const isSelected = remindersEnabled && reminderLeadDays === day;

                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${day} ${day === 1 ? "day" : "days"} before`}
                      disabled={!remindersEnabled}
                      onClick={() => setDays(day)}
                      className={`flex h-10 items-center justify-center rounded-lg border text-sm font-medium enabled:cursor-pointer enabled:hover:border-blendiq-sms disabled:opacity-50 ${
                        isSelected
                          ? "border-blendiq-sms bg-blendiq-sms text-white"
                          : "border-border bg-muted/50 text-muted-foreground"
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                Select how many days before the appointment the client should be reminded.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusToggle({
  enabled,
  onChange,
  label,
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={enabled}
      onClick={() => onChange(!enabled)}
      className="flex h-11 shrink-0 cursor-pointer items-center"
    >
      <span
        className={`flex h-7 w-12 items-center rounded-full p-1 ${enabled ? "bg-blendiq-sms" : "bg-foreground/35"}`}
      >
        <span
          className={`size-5 rounded-full bg-white shadow-sm transition-transform ${enabled ? "translate-x-5" : ""}`}
        />
      </span>
    </button>
  );
}
