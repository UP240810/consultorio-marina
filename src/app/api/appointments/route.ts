import { NextResponse } from "next/server";
import { SupabaseAppointmentRepository } from "@/lib/repositories/AppointmentRepository";
import { AppointmentService } from "@/lib/appointments/AppointmentService";
import { errorResponse, readJson, requireUser, unauthorized } from "@/lib/http";
import { isValidDateStr, rangeUtc } from "@/lib/utils/timezone";

export async function GET(request: Request) {
  const session = await requireUser();
  if (!session) return unauthorized();

  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to") || from;
  if (!isValidDateStr(from) || !isValidDateStr(to)) {
    return NextResponse.json({ error: "Parámetros from/to inválidos (AAAA-MM-DD)" }, { status: 400 });
  }
  try {
    const { start, end } = rangeUtc(from, to);
    const appointments = await new SupabaseAppointmentRepository(session.supabase).findByDateRange(start, end);
    return NextResponse.json({ appointments });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return unauthorized();

  const body = await readJson<{
    patient_id?: string;
    date?: string;
    time?: string;
    duration_minutes?: number;
    price?: number;
    repeat_weeks?: number;
  }>(request);
  if (!body.patient_id || !body.date || !body.time) {
    return NextResponse.json({ error: "Faltan datos de la cita" }, { status: 400 });
  }
  try {
    const result = await new AppointmentService(session.supabase).schedule({
      patientId: body.patient_id,
      date: body.date,
      time: body.time,
      durationMinutes: Number(body.duration_minutes) || undefined,
      price: Number(body.price) || 0,
      repeatWeeks: Number(body.repeat_weeks) || 1,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
