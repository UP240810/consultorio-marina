import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { AppointmentService } from "@/lib/appointments/AppointmentService";
import { errorResponse, readJson } from "@/lib/http";

export async function POST(request: Request, { params }: { params: { token: string } }) {
  const { action = "confirmar" } = await readJson<{ action?: "confirmar" | "cancelar" }>(request);
  const service = new AppointmentService(getSupabaseAdminClient() as any);
  try {
    const appointment =
      action === "cancelar" ? await service.cancelByToken(params.token) : await service.confirmByToken(params.token);
    return NextResponse.json({ status: appointment.status, scheduled_at: appointment.scheduled_at });
  } catch (err) {
    return errorResponse(err);
  }
}
