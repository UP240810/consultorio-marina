import type { TemplateMessage } from "../types";
import type { FetchLike, ProviderResult, WhatsAppProvider } from "./WhatsAppProvider";

export interface TwilioConfig {
  accountSid: string;
  authToken: string;
  from: string;
  contentSids: Partial<Record<TemplateMessage["key"], string>>;
}

export class TwilioAdapter implements WhatsAppProvider {
  readonly id = "twilio" as const;

  constructor(private readonly config: TwilioConfig, private readonly http: FetchLike = fetch) {}

  static fromEnv(env: NodeJS.ProcessEnv = process.env): TwilioAdapter | null {
    if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_WHATSAPP_FROM) return null;
    return new TwilioAdapter({
      accountSid: env.TWILIO_ACCOUNT_SID,
      authToken: env.TWILIO_AUTH_TOKEN,
      from: env.TWILIO_WHATSAPP_FROM,
      contentSids: {
        recordatorio: env.TWILIO_CONTENT_SID_RECORDATORIO,
        encuesta: env.TWILIO_CONTENT_SID_ENCUESTA,
      },
    });
  }

  sendText(to: string, text: string): Promise<ProviderResult> {
    return this.post({ To: this.address(to), From: this.address(this.config.from), Body: text });
  }

  sendTemplate(to: string, template: TemplateMessage, fallbackText: string): Promise<ProviderResult> {
    const contentSid = this.config.contentSids[template.key];
    if (!contentSid) return this.sendText(to, fallbackText);
    const variables = Object.fromEntries(template.params.map((value, i) => [String(i + 1), value]));
    return this.post({
      To: this.address(to),
      From: this.address(this.config.from),
      ContentSid: contentSid,
      ContentVariables: JSON.stringify(variables),
    });
  }

  private address(number: string): string {
    if (number.startsWith("whatsapp:")) return number;
    return `whatsapp:+${number.replace(/\D/g, "")}`;
  }

  private async post(fields: Record<string, string>): Promise<ProviderResult> {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${this.config.accountSid}/Messages.json`;
    const auth = Buffer.from(`${this.config.accountSid}:${this.config.authToken}`).toString("base64");
    try {
      const res = await this.http(url, {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams(fields).toString(),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data?.message || `HTTP ${res.status}` };
      return { ok: true, id: data?.sid };
    } catch (err: any) {
      return { ok: false, error: err?.message || "Error de red" };
    }
  }
}
