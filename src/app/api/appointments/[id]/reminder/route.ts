import { NextResponse } from "next/server";
import { AppointmentService } from "@/lib/appointments/AppointmentService";
import { errorResponse, readJson, requireUser, unauthorized } from "@/lib/http";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return unauthorized();
  const { channel = "auto" } = await readJson<{ channel?: "auto" | "email" | "whatsapp" | "manual" }>(request);
  const service = new AppointmentService(session.supabase);
  try {
    if (channel === "manual") {
      const url = await service.manualWhatsAppLink(params.id);
      return NextResponse.json({ url });
    }
    if (!["auto", "email", "whatsapp"].includes(channel)) {
      return NextResponse.json({ error: "Canal no válido" }, { status: 400 });
    }
    const results = await service.sendReminder(params.id, channel);
    const ok = results.some((r) => r.ok);
    return NextResponse.json({ results }, { status: ok ? 200 : 502 });
  } catch (err) {
    return errorResponse(err);
  }
}
