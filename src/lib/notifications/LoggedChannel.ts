import type { ReminderChannel } from "@/types";
import type { MessageContent, MessageRecipient, NotificationChannel, SendResult } from "./types";

export interface MessageLogEntry {
  appointmentId: string;
  channel: ReminderChannel;
  status: "enviado" | "fallido" | "recibido";
  detail?: string | null;
}

export interface MessageLog {
  record(entry: MessageLogEntry): Promise<void>;
}

export class LoggedChannel implements NotificationChannel {
  constructor(private readonly inner: NotificationChannel, private readonly log: MessageLog) {}

  get name() {
    return this.inner.name;
  }

  canReach(recipient: MessageRecipient): boolean {
    return this.inner.canReach(recipient);
  }

  async send(recipient: MessageRecipient, content: MessageContent): Promise<SendResult> {
    let result: SendResult;
    try {
      result = await this.inner.send(recipient, content);
    } catch (err: any) {
      result = { channel: this.inner.name, ok: false, detail: err?.message || "Error desconocido" };
    }
    if (content.appointmentId) {
      await this.log
        .record({
          appointmentId: content.appointmentId,
          channel: result.channel,
          status: result.ok ? "enviado" : "fallido",
          detail: result.detail ?? null,
        })
        .catch(() => undefined);
    }
    return result;
  }
}

export class SupabaseMessageLog implements MessageLog {
  constructor(private readonly db: any) {}

  async record(entry: MessageLogEntry): Promise<void> {
    await this.db.from("reminder_logs").insert({
      appointment_id: entry.appointmentId,
      channel: entry.channel,
      status: entry.status,
      detail: entry.detail ?? null,
    });
  }
}
