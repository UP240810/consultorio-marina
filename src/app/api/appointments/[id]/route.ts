import { NextResponse } from "next/server";
import { SupabaseAppointmentRepository } from "@/lib/repositories/AppointmentRepository";
import { AppointmentService } from "@/lib/appointments/AppointmentService";
import { errorResponse, readJson, requireUser, unauthorized } from "@/lib/http";
import type { AppointmentStatus } from "@/types";

const VALID: AppointmentStatus[] = ["agendada", "confirmada", "cancelada", "completada", "no_asistio"];

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return unauthorized();
  try {
    const appointment = await new SupabaseAppointmentRepository(session.supabase).findById(params.id);
    if (!appointment) return NextResponse.json({ error: "No encontrada" }, { status: 404 });
    return NextResponse.json({ appointment });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return unauthorized();
  const body = await readJson<{ status?: AppointmentStatus; date?: string; time?: string }>(request);
  const service = new AppointmentService(session.supabase);
  try {
    if (body.date && body.time) {
      const appointment = await service.reschedule(params.id, body.date, body.time);
      return NextResponse.json({ appointment });
    }
    if (!body.status || !VALID.includes(body.status)) {
      return NextResponse.json({ error: "Estatus no válido" }, { status: 400 });
    }
    const appointment = await service.changeStatus(params.id, body.status);
    return NextResponse.json({ appointment });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return unauthorized();
  try {
    await new SupabaseAppointmentRepository(session.supabase).delete(params.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
