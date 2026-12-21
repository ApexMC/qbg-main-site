// `example` fills the SMS preview. `longest` stands in for the longest value in a stylist's
// account (client names, appointment dates and times): like the app, the demo counts a
// message's length with these so every client's text fits within the character limit.
export const messageVariables = {
  clientFirstName: { label: "Client first name", example: "Maya", longest: "Alexandria" },
  clientFullName: { label: "Client full name", example: "Maya Chen", longest: "Alexandria Montgomery" },
  stylistFirstName: { label: "Stylist first name", example: "Jordan", longest: "Jordan" },
  appointmentDate: { label: "Appointment date", example: "Tuesday, Nov. 10th", longest: "Wednesday, Dec. 23rd" },
  appointmentTime: { label: "Appointment time", example: "2:30 PM", longest: "11:45 AM" },
};

export type MessageVariable = keyof typeof messageVariables;

export const variableChipClass = "inline-block rounded-full px-[0.55em] py-[0.08em] align-baseline leading-snug font-semibold tracking-normal whitespace-nowrap";
