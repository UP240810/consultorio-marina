import { toWhatsAppNumber } from "@/lib/utils/phone";
import type { WhatsAppProvider } from "./providers/WhatsAppProvider";
import type { MessageContent, MessageRecipient, NotificationChannel, SendResult } from "./types";

export class WhatsAppChannel implements NotificationChannel {
  readonly name = "whatsapp" as const;

  constructor(private readonly provider: WhatsAppProvider | null) {}

  get providerId(): string | null {
    return this.provider?.id ?? null;
  }

  canReach(recipient: MessageRecipient): boolean {
    return Boolean(this.provider && recipient.whatsappOptIn !== false && toWhatsAppNumber(recipient.phone));
  }

  async send(recipient: MessageRecipient, content: MessageContent): Promise<SendResult> {
    const to = toWhatsAppNumber(recipient.phone);
    if (!this.provider) return { channel: this.name, ok: false, detail: "WhatsApp no configurado" };
    if (!to) return { channel: this.name, ok: false, detail: "Teléfono inválido" };
    if (recipient.whatsappOptIn === false) {
      return { channel: this.name, ok: false, detail: "El paciente no autorizó mensajes por WhatsApp" };
    }

    const result = content.template
      ? await this.provider.sendTemplate(to, content.template, content.text)
      : await this.provider.sendText(to, content.text);

    return {
      channel: this.name,
      ok: result.ok,
      externalId: result.id,
      detail: result.ok ? `${this.provider.id}` : `${this.provider.id}: ${result.error}`,
    };
  }
}
