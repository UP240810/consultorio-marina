import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { SupabaseAppointmentRepository } from "@/lib/repositories/AppointmentRepository";
import {
  DischargeReadinessObserver,
  RiskAlertObserver,
  SupabaseSurveyHistory,
  SurveyService,
} from "@/lib/surveys/SurveyObserver";
import { SURVEY_QUESTIONS, type SessionSurvey } from "@/types";

export async function POST(request: Request, { params }: { params: { appointmentId: string } }) {
  if (!/^[0-9a-f-]{36}$/i.test(params.appointmentId)) {
    return NextResponse.json({ error: "Cita no encontrada" }, { status: 404 });
  }

  const admin = getSupabaseAdminClient();
  const apptRepo = new SupabaseAppointmentRepository(admin as any);

  const appointment = await apptRepo.findByToken(params.appointmentId);
  if (!appointment) {
    return NextResponse.json({ error: "Cita no encontrada" }, { status: 404 });
  }
  if (appointment.status !== "completada") {
    return NextResponse.json({ error: "La encuesta se habilita al terminar la sesión." }, { status: 409 });
  }

  const { count } = await admin
    .from("session_surveys")
    .select("id", { count: "exact", head: true })
    .eq("appointment_id", appointment.id);
  if ((count ?? 0) > 0) {
    return NextResponse.json({ error: "Esta encuesta ya fue respondida. ¡Gracias!" }, { status: 409 });
  }

  const body = await request.json().catch(() => ({}));

  const readiness = Number(body.discharge_readiness);
  if (!Number.isInteger(readiness) || readiness < 1 || readiness > 10) {
    return NextResponse.json({ error: "La escala debe ser un número del 1 al 10." }, { status: 400 });
  }

  const rawAnswers = (body.mood_answers ?? {}) as Record<string, unknown>;
  const moodAnswers: Record<string, string> = {};
  for (const q of SURVEY_QUESTIONS) {
    const v = rawAnswers[q.id];
    if (typeof v === "string" && q.options.includes(v)) moodAnswers[q.id] = v;
  }

  const riskFactor = body.risk_factor === true;
  const riskDetail =
    riskFactor && typeof body.risk_factor_detail === "string"
      ? body.risk_factor_detail.slice(0, 2000)
      : null;

  const { data: survey, error } = await admin
    .from("session_surveys")
    .insert({
      appointment_id: appointment.id,
      patient_id: appointment.patient_id,
      doctor_id: appointment.doctor_id,
      mood_answers: moodAnswers,
      discharge_readiness: readiness,
      risk_factor: riskFactor,
      risk_factor_detail: riskDetail,
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "Esta encuesta ya fue respondida. ¡Gracias!" }, { status: 409 });
    }
    return NextResponse.json({ error: "No se pudo guardar la encuesta." }, { status: 500 });
  }

  if (appointment.patients) {
    await new SurveyService()
      .subscribe(new RiskAlertObserver())
      .subscribe(new DischargeReadinessObserver(new SupabaseSurveyHistory(admin)))
      .notifyAll(survey as SessionSurvey, appointment.patients);
  }

  return NextResponse.json({ ok: true });
}
