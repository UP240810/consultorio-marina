import type { TemplateMessage } from "../types";

export interface ProviderResult {
  ok: boolean;
  id?: string;
  error?: string;
}

export interface WhatsAppProvider {
  readonly id: "meta" | "twilio";
  sendText(to: string, text: string): Promise<ProviderResult>;
  sendTemplate(to: string, template: TemplateMessage, fallbackText: string): Promise<ProviderResult>;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
