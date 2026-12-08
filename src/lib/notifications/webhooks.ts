import { createHmac, timingSafeEqual } from "crypto";

export interface IncomingWhatsApp {
  id: string;
  from: string;
  text: string | null;
  payload: string | null;
}

export function parseMetaWebhook(body: any): IncomingWhatsApp[] {
  const out: IncomingWhatsApp[] = [];
  for (const entry of body?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      for (const m of change?.value?.messages ?? []) {
        if (!m?.from) continue;
        out.push({
          id: String(m.id ?? ""),
          from: String(m.from),
          text: m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? null,
          payload: m.button?.payload ?? m.interactive?.button_reply?.id ?? null,
        });
      }
    }
  }
  return out;
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function verifyMetaSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header || !header.startsWith("sha256=")) return false;
  const expected = "sha256=" + createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  return safeEqual(expected, header);
}

export function verifyTwilioSignature(
  url: string,
  params: Record<string, string>,
  header: string | null,
  authToken: string
): boolean {
  if (!header) return false;
  const data = Object.keys(params)
    .sort()
    .reduce((acc, key) => acc + key + params[key], url);
  const expected = createHmac("sha1", authToken).update(Buffer.from(data, "utf8")).digest("base64");
  return safeEqual(expected, header);
}

export function parseTwilioWebhook(params: Record<string, string>): IncomingWhatsApp | null {
  const from = (params.From || "").replace(/^whatsapp:/, "").replace(/\D/g, "");
  if (!from) return null;
  return {
    id: params.MessageSid || "",
    from,
    text: params.Body || null,
    payload: params.ButtonPayload || null,
  };
}

export function twiml(message: string | null): string {
  const escaped = (message || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return message
    ? `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escaped}</Message></Response>`
    : `<?xml version="1.0" encoding="UTF-8"?><Response></Response>`;
}
