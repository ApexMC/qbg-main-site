import {
  CircleUser,
} from "lucide-react";

type ClientSmsConfigurationProps = {
  appointmentCreationEnabled?: boolean;
  remindersEnabled?: boolean;
  reminderLeadDays?: 1 | 2 | 3 | 4 | 5;
};

const panelClass = "rounded-2xl border border-border bg-muted/40 p-5";
const insetClass = "rounded-xl bg-background p-4 shadow-sm ring-1 ring-border";

export default function ClientSmsConfiguration({
  appointmentCreationEnabled = true,
  remindersEnabled = true,
  reminderLeadDays = 2,
}: ClientSmsConfigurationProps) {
  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="mx-auto max-w-5xl rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-2xl shadow-black/5 dark:shadow-black/40">
        <div className="mb-6 flex flex-col items-center">
          <p className="text-sm font-medium text-muted-foreground">
            Client Messaging
          </p>
          <h2 className="text-2xl font-semibold tracking-tight">
            SMS Configuration
          </h2>
          <p className="mt-2 max-w-xl text-center text-sm text-muted-foreground">
            Control which automated text messages are sent to each of your clients for their appointments.
          </p>
        </div>

        <div className="mb-4 rounded-2xl border border-border bg-muted/40 p-3">
          <div className="rounded-lg bg-background p-2 text-sm text-muted-foreground shadow-sm ring-1 ring-border">
            <div className="flex flex-col items-center">
              <div className="flex items-center justify-center gap-2">
                <CircleUser className="text-primary" />
                <p className="font-medium text-foreground">
                  Doe, Jane
                </p>
              </div>
              <p className="mt-1">
                +1(123)456-7890
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Appointment Creation SMS */}
          <div className={panelClass}>
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-semibold">
                  Appointment Creation
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Send a confirmation text when a new appointment is booked.
                </p>
              </div>

              <StatusToggle enabled={appointmentCreationEnabled} />
            </div>

            <div className={`${insetClass} text-sm text-muted-foreground`}>
              <p className="font-medium text-foreground">
                Message status
              </p>
              <p className="mt-1">
                {appointmentCreationEnabled
                  ? "Clients will receive an SMS when their appointment is created."
                  : "No creation confirmation SMS will be sent."}
              </p>
            </div>
          </div>

          {/* Reminder Lead Days SMS */}
          <div className={panelClass}>
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-semibold">
                  Appointment Reminder
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Send a reminder before the upcoming appointment.
                </p>
              </div>

              <StatusToggle enabled={remindersEnabled}/>
            </div>

            <div className={insetClass}>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-medium">
                  Reminder lead days
                </p>
                <span className="text-sm text-muted-foreground">
                  {remindersEnabled ? `${reminderLeadDays} days prior` : "Disabled"}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((day) => {
                  const isSelected = remindersEnabled && reminderLeadDays === day;

                  return (
                    <div
                      key={day}
                      className={`flex h-10 items-center justify-center rounded-xl border text-sm font-medium ${
                        isSelected
                          ? "border-blendiq-sms bg-blendiq-sms text-white"
                          : "border-border bg-muted/50 text-muted-foreground"
                      }`}
                    >
                      {day}
                    </div>
                  );
                })}
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                Select how many days before the appointment the client should be
                reminded.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusToggle({ enabled }: { enabled: boolean }) {
  return (
    <div
      className={[
        "relative flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition",
        enabled ? "bg-blendiq-sms" : "bg-foreground/35",
      ].join(" ")}
      aria-label={enabled ? "Enabled" : "Disabled"}
    >
      <div
        className={[
          "h-5 w-5 rounded-full shadow-sm transition",
          enabled ? "translate-x-5 bg-white" : "bg-foreground",
        ].join(" ")}
      />
    </div>
  );
}
