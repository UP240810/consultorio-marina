import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { AppointmentService } from "@/lib/appointments/AppointmentService";
import { MetaCloudAdapter } from "@/lib/notifications/providers/MetaCloudAdapter";
import { parseMetaWebhook, verifyMetaSignature } from "@/lib/notifications/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  if (mode === "subscribe" && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(request: Request) {
  const raw = await request.text();
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !verifyMetaSignature(raw, request.headers.get("x-hub-signature-256"), secret)) {
    return new NextResponse("Firma inválida", { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return new NextResponse("JSON inválido", { status: 400 });
  }

  const messages = parseMetaWebhook(body);
  if (messages.length === 0) return NextResponse.json({ ok: true });

  const service = new AppointmentService(getSupabaseAdminClient() as any);
  const provider = MetaCloudAdapter.fromEnv();

  for (const message of messages) {
    try {
      const result = await service.handleWhatsAppReply(message);
      const text = result.reply?.content.text ?? result.fallbackText;
      if (provider && text) await provider.sendText(message.from, text);
    } catch (err) {
      console.error("[whatsapp] error al procesar respuesta", err);
    }
  }
  return NextResponse.json({ ok: true });
}
