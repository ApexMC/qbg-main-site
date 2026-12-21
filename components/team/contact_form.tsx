"use client";

import { limits } from "@/lib/contact";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ContactFields, Field, ContactSubmit, useContactForm } from "./contact-fields";

export default function ContactForm() {
  const state = useContactForm(
    (data) => ({ subject: String(data.get("subject")), message: String(data.get("message")) }),
    "Thanks for reaching out. We’ll be in touch soon.",
  );
  return (
    <Card className="mt-10 bg-card/90 py-0 shadow-xl shadow-primary/5">
      <CardContent className="p-6 sm:p-8">
        <form onSubmit={state.submit} onChange={state.clearNotice}>
          <fieldset disabled={state.sending} className="min-w-0 space-y-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <ContactFields prefix="contact" />
            </div>
            <Field id="contact-subject" label="Subject">
              <Input id="contact-subject" name="subject" maxLength={limits.subject} required />
            </Field>
            <Field id="contact-message" label="Message">
              <Textarea id="contact-message" name="message" maxLength={limits.message} rows={6} required />
            </Field>
            <ContactSubmit state={state} label="Send message" />
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}
