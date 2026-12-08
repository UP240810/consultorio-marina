import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { AppointmentService } from "@/lib/appointments/AppointmentService";
import { parseTwilioWebhook, twiml, verifyTwilioSignature } from "@/lib/notifications/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await request.formData();
  const params: Record<string, string> = {};
  form.forEach((value, key) => {
    params[key] = String(value);
  });

  const token = process.env.TWILIO_AUTH_TOKEN;
  const url = process.env.TWILIO_WEBHOOK_URL || request.url;
  if (!token || !verifyTwilioSignature(url, params, request.headers.get("x-twilio-signature"), token)) {
    return new NextResponse("Firma inválida", { status: 401 });
  }

  const incoming = parseTwilioWebhook(params);
  let reply: string | null = null;
  if (incoming) {
    try {
      const result = await new AppointmentService(getSupabaseAdminClient() as any).handleWhatsAppReply(incoming);
      reply = result.reply?.content.text ?? result.fallbackText ?? null;
    } catch (err) {
      console.error("[twilio] error al procesar respuesta", err);
    }
  }
  return new NextResponse(twiml(reply), { status: 200, headers: { "Content-Type": "text/xml" } });
}
