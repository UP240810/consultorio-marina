import type { TemplateMessage } from "../types";
import type { FetchLike, ProviderResult, WhatsAppProvider } from "./WhatsAppProvider";

export interface MetaConfig {
  token: string;
  phoneNumberId: string;
  apiVersion?: string;
  language?: string;
  templates: Partial<Record<TemplateMessage["key"], string>>;
}

export class MetaCloudAdapter implements WhatsAppProvider {
  readonly id = "meta" as const;

  constructor(private readonly config: MetaConfig, private readonly http: FetchLike = fetch) {}

  static fromEnv(env: NodeJS.ProcessEnv = process.env): MetaCloudAdapter | null {
    if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) return null;
    return new MetaCloudAdapter({
      token: env.WHATSAPP_TOKEN,
      phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID,
      apiVersion: env.WHATSAPP_API_VERSION || "v21.0",
      language: env.WHATSAPP_TEMPLATE_LANG || "es_MX",
      templates: {
        recordatorio: env.WHATSAPP_TEMPLATE_RECORDATORIO,
        encuesta: env.WHATSAPP_TEMPLATE_ENCUESTA,
      },
    });
  }

  sendText(to: string, text: string): Promise<ProviderResult> {
    return this.post({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "text",
      text: { preview_url: true, body: text },
    });
  }

  sendTemplate(to: string, template: TemplateMessage, fallbackText: string): Promise<ProviderResult> {
    const name = this.config.templates[template.key];
    if (!name) return this.sendText(to, fallbackText);

    const components: unknown[] = [
      {
        type: "body",
        parameters: template.params.map((text) => ({ type: "text", text })),
      },
    ];
    (template.quickReplies ?? []).forEach((payload, index) => {
      components.push({
        type: "button",
        sub_type: "quick_reply",
        index: String(index),
        parameters: [{ type: "payload", payload }],
      });
    });

    return this.post({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name,
        language: { code: this.config.language || "es_MX" },
        components,
      },
    });
  }

  private async post(body: unknown): Promise<ProviderResult> {
    const url = `https://graph.facebook.com/${this.config.apiVersion || "v21.0"}/${this.config.phoneNumberId}/messages`;
    try {
      const res = await this.http(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.config.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data?.error?.message || `HTTP ${res.status}` };
      }
      return { ok: true, id: data?.messages?.[0]?.id };
    } catch (err: any) {
      return { ok: false, error: err?.message || "Error de red" };
    }
  }
}
