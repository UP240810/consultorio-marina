import { Resend } from "resend";
import type { MessageContent, MessageRecipient, NotificationChannel, SendResult } from "./types";

export class EmailChannel implements NotificationChannel {
  readonly name = "email" as const;
  private client: Resend | null;

  constructor(
    apiKey: string | undefined = process.env.RESEND_API_KEY,
    private readonly from: string = process.env.REMINDER_FROM_EMAIL || "Consultorio <onboarding@resend.dev>"
  ) {
    this.client = apiKey ? new Resend(apiKey) : null;
  }

  canReach(recipient: MessageRecipient): boolean {
    return Boolean(this.client && recipient.email);
  }

  async send(recipient: MessageRecipient, content: MessageContent): Promise<SendResult> {
    if (!this.client || !recipient.email) {
      return { channel: this.name, ok: false, detail: "Sin correo o sin RESEND_API_KEY" };
    }
    const { data, error } = await this.client.emails.send({
      from: this.from,
      to: recipient.email,
      subject: content.subject,
      html: content.html,
      text: content.text,
    });
    if (error) return { channel: this.name, ok: false, detail: error.message };
    return { channel: this.name, ok: true, externalId: data?.id };
  }
}
