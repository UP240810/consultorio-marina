import { NextResponse } from "next/server";
import { SupabaseScheduleBlockRepository } from "@/lib/repositories/ScheduleBlockRepository";
import { errorResponse, readJson, requireUser, unauthorized } from "@/lib/http";
import { isValidDateStr, isValidTimeStr, zonedToUtcISO } from "@/lib/utils/timezone";

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return unauthorized();
  const body = await readJson<{ date?: string; end_date?: string; from?: string; to?: string; reason?: string }>(request);
  const endDate = body.end_date || body.date;
  const from = body.from || "00:00";
  const to = body.to || "23:59";
  if (!isValidDateStr(body.date) || !isValidDateStr(endDate) || !isValidTimeStr(from) || !isValidTimeStr(to)) {
    return NextResponse.json({ error: "Fecha u hora inválida" }, { status: 400 });
  }
  const startsAt = zonedToUtcISO(body.date, from);
  const endsAt = zonedToUtcISO(endDate, to);
  if (new Date(endsAt) <= new Date(startsAt)) {
    return NextResponse.json({ error: "El final debe ser posterior al inicio" }, { status: 400 });
  }
  try {
    const block = await new SupabaseScheduleBlockRepository(session.supabase).create({
      starts_at: startsAt,
      ends_at: endsAt,
      reason: body.reason?.trim().slice(0, 120) || null,
    });
    return NextResponse.json({ block }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
