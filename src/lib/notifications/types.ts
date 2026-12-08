import type { ReminderChannel } from "@/types";

export interface MessageRecipient {
  name: string;
  email?: string | null;
  phone?: string | null;
  whatsappOptIn?: boolean;
}

export type TemplateKey = "recordatorio" | "encuesta";

export interface TemplateMessage {
  key: TemplateKey;
  params: string[];
  quickReplies?: string[];
}

export interface MessageContent {
  subject: string;
  html: string;
  text: string;
  template?: TemplateMessage;
  appointmentId?: string;
}

export interface SendResult {
  channel: ReminderChannel;
  ok: boolean;
  detail?: string;
  externalId?: string;
}

export interface NotificationChannel {
  readonly name: ReminderChannel;
  canReach(recipient: MessageRecipient): boolean;
  send(recipient: MessageRecipient, content: MessageContent): Promise<SendResult>;
}
