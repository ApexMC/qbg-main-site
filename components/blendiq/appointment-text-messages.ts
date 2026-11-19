import { messageVariables, type MessageVariable } from "./appointment-text-variables";

export type MessagePart = string | { variable: MessageVariable };

export type AppointmentTextTypeId = "booked" | "cancelled" | "updated" | "reminder";

export type AppointmentTextType = {
  id: AppointmentTextTypeId;
  title: string;
  description: string;
  template: readonly MessagePart[];
};

/** One SMS segment, matching the limit BlendIQ enforces in the app. */
export const smsCharacterLimit = 160;

export const appointmentTextTypes: readonly AppointmentTextType[] = [
  {
    id: "booked",
    title: "Appointment booked",
    description: "Sent when you book a client in the Scheduler or they book online.",
    template: [
      "Hi ", { variable: "clientFirstName" }, ", your stylist ", { variable: "stylistFirstName" },
      " booked an appointment for you. See you on ", { variable: "appointmentDate" },
      " at ", { variable: "appointmentTime" }, ". Please reach out with any questions!",
    ],
  },
  {
    id: "cancelled",
    title: "Appointment / series cancellation",
    description: "Sent when you cancel a single appointment or a recurring series.",
    template: [
      "Hi ", { variable: "clientFirstName" }, ", your appointment with ", { variable: "stylistFirstName" },
      " on ", { variable: "appointmentDate" }, " at ", { variable: "appointmentTime" },
      " has been cancelled. Please reach out if you'd like to rebook.",
    ],
  },
  {
    id: "updated",
    title: "Appointment updated",
    description: "Sent when you change the date or time of an appointment.",
    template: [
      "Hi ", { variable: "clientFirstName" }, ", ", { variable: "stylistFirstName" },
      " updated your appointment. You're now booked for ", { variable: "appointmentDate" },
      " at ", { variable: "appointmentTime" }, ". Please reach out with any questions!",
    ],
  },
  {
    id: "reminder",
    title: "Appointment reminder",
    description: "Sent ahead of each appointment, based on your reminder lead days.",
    template: [
      "Hi ", { variable: "clientFirstName" }, ", this is a reminder of your appointment with ",
      { variable: "stylistFirstName" }, " on ", { variable: "appointmentDate" },
      " at ", { variable: "appointmentTime" }, ". See you soon!",
    ],
  },
];

/** Fills each variable with its preview example or with the longest value it can take. */
export function fillMessage(parts: readonly MessagePart[], value: "example" | "longest") {
  return parts.map((part) => typeof part === "string" ? part : messageVariables[part.variable][value]).join("");
}

/** Worst-case length: what the longest client name, date, and time would produce. */
export function messageLength(parts: readonly MessagePart[]) {
  return fillMessage(parts, "longest").length;
}
