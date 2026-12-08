import Link from "next/link";
import { notFound } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { SupabasePatientRepository } from "@/lib/repositories/PatientRepository";
import SessionNoteForm from "@/components/SessionNoteForm";
import DeletePatientButton from "@/components/DeletePatientButton";
import PatientStatusSelect from "@/components/PatientStatusSelect";
import EvolutionChart, { type EvolutionPoint } from "@/components/EvolutionChart";
import Icon from "@/components/Icon";
import { STATUS_META } from "@/lib/calendar/calendar";
import { SURVEY_QUESTIONS, type Appointment, type SessionNote, type SessionSurvey } from "@/types";
import { formatDateTime, todayInClinic, zonedParts } from "@/lib/utils/timezone";
import { formatPhone, waMeLink } from "@/lib/utils/phone";

export const dynamic = "force-dynamic";

function ageFrom(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const [y, m, d] = birthDate.split("-").map(Number);
  const [ty, tm, td] = todayInClinic().split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

function wellbeing(answers: Record<string, string>): number | null {
  const scores = SURVEY_QUESTIONS.map((q) => q.options.indexOf(answers[q.id])).filter((i) => i >= 0);
  if (scores.length === 0) return null;
  return (scores.reduce((a, b) => a + b, 0) / scores.length / 4) * 10;
}

export default async function PatientDetailPage({ params }: { params: { id: string } }) {
  const supabase = getSupabaseServerClient();
  const patient = await new SupabasePatientRepository(supabase).findById(params.id);
  if (!patient) notFound();

  const [{ data: notes }, { data: appointments }, { data: surveys }] = await Promise.all([
    supabase.from("session_notes").select("*").eq("patient_id", params.id).order("created_at", { ascending: false }),
    supabase.from("appointments").select("*").eq("patient_id", params.id).order("scheduled_at", { ascending: false }).limit(40),
    supabase.from("session_surveys").select("*").eq("patient_id", params.id).order("created_at", { ascending: true }),
  ]);

  const appts = (appointments ?? []) as Appointment[];
  const now = Date.now();
  const upcoming = appts.filter((a) => new Date(a.scheduled_at).getTime() >= now && a.status !== "cancelada").reverse();
  const past = appts.filter((a) => new Date(a.scheduled_at).getTime() < now);
  const completed = past.filter((a) => a.status === "completada");
  const noShows = past.filter((a) => a.status === "no_asistio").length;
  const attendance = completed.length + noShows > 0 ? Math.round((completed.length / (completed.length + noShows)) * 100) : null;
  const age = ageFrom(patient.birth_date);

  const evolution: EvolutionPoint[] = ((surveys ?? []) as SessionSurvey[]).map((s) => ({
    label: formatDateTime(s.created_at, { day: "numeric", month: "short" }),
    bienestar: wellbeing(s.mood_answers),
    alta: s.discharge_readiness,
    riesgo: s.risk_factor,
  }));

  const sessionsForNotes = completed.slice(0, 10).map((a) => ({
    id: a.id,
    label: `Sesión del ${formatDateTime(a.scheduled_at, { day: "numeric", month: "short" })}`,
  }));
  const apptLabel = new Map(appts.map((a) => [a.id, formatDateTime(a.scheduled_at, { day: "numeric", month: "short" })]));
  const whatsapp = waMeLink(patient.phone, `Hola ${patient.full_name.split(" ")[0]}, `);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/dashboard/pacientes" className="text-[13px] text-ink-muted hover:text-ink">
            Pacientes
          </Link>
          <h1 className="page-title mt-1">{patient.full_name}</h1>
          <p className="page-subtitle">
            {[age !== null ? `${age} años` : null, patient.occupation, `${completed.length} sesiones`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PatientStatusSelect patientId={patient.id} status={patient.status} />
          <Link href={`/dashboard/pacientes/${patient.id}/editar`} className="btn-secondary">
            Editar
          </Link>
          <Link href={`/dashboard/documentos?paciente=${patient.id}`} className="btn-secondary">
            Documento
          </Link>
          {patient.status !== "de_alta" && (
            <Link href={`/dashboard/citas/nueva?paciente=${patient.id}`} className="btn-primary">
              <Icon name="plus" size={16} />
              Agendar
            </Link>
          )}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="card divide-y divide-line">
            <div className="px-5 py-4">
              <p className="eyebrow mb-3">Contacto</p>
              <dl className="space-y-2.5 text-sm">
                <Row label="Teléfono">
                  <a className="link tabular-nums" href={`tel:${patient.phone}`}>{formatPhone(patient.phone)}</a>
                  {whatsapp && (
                    <a className="ml-2 text-xs text-ink-muted hover:text-brand-700" href={whatsapp} target="_blank" rel="noreferrer">
                      WhatsApp
                    </a>
                  )}
                </Row>
                <Row label="Correo">{patient.email || <span className="text-ink-faint">Sin registrar</span>}</Row>
                <Row label="Recordatorios">{patient.whatsapp_opt_in ? "WhatsApp autorizado" : "Sin autorización de WhatsApp"}</Row>
              </dl>
            </div>
            <div className="px-5 py-4">
              <p className="eyebrow mb-3">Emergencia</p>
              <dl className="space-y-2.5 text-sm">
                <Row label="Nombre">{patient.emergency_contact_name}</Row>
                <Row label="Teléfono">
                  <a className="link tabular-nums" href={`tel:${patient.emergency_contact_phone}`}>{formatPhone(patient.emergency_contact_phone)}</a>
                </Row>
              </dl>
            </div>
            <div className="px-5 py-4">
              <p className="eyebrow mb-3">Clínico</p>
              <dl className="space-y-2.5 text-sm">
                <Row label="Medicación">{patient.current_medication || "Ninguna registrada"}</Row>
                <Row label="Asistencia">{attendance === null ? "—" : `${attendance}% (${noShows} inasistencias)`}</Row>
              </dl>
              {patient.intake_notes && <p className="mt-3 whitespace-pre-line text-sm text-ink-soft">{patient.intake_notes}</p>}
            </div>
          </section>

          <section className="card">
            <div className="border-b border-line px-5 py-3.5">
              <h2 className="section-title">Próximas citas</h2>
            </div>
            {upcoming.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-muted">Sin citas próximas.</p>
            ) : (
              <ul className="divide-y divide-line">
                {upcoming.slice(0, 6).map((a) => (
                  <li key={a.id} className="flex items-center justify-between px-5 py-2.5 text-sm">
                    <Link href={`/dashboard/agenda?vista=dia&fecha=${zonedParts(a.scheduled_at).date}`} className="hover:underline first-letter:uppercase">
                      {formatDateTime(a.scheduled_at, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    </Link>
                    <span className={`badge ${STATUS_META[a.status].pill}`}>{STATUS_META[a.status].label}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="px-1">
            <DeletePatientButton patientId={patient.id} name={patient.full_name} />
          </div>
        </div>

        <div className="space-y-6">
          <section className="card">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-3.5">
              <h2 className="section-title">Evolución</h2>
              <div className="flex gap-4 text-xs text-ink-muted">
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 bg-brand-600" /> Bienestar (encuesta)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 border-t-2 border-dashed border-clay-500" /> Disposición al alta
                </span>
              </div>
            </div>
            <div className="px-3 py-4">
              {evolution.length < 2 ? (
                <p className="px-2 py-6 text-sm text-ink-muted">
                  La gráfica aparece cuando hay al menos dos encuestas respondidas. Llevan {evolution.length}.
                </p>
              ) : (
                <EvolutionChart data={evolution} />
              )}
            </div>
          </section>

          <section className="card">
            <div className="border-b border-line px-5 py-3.5">
              <h2 className="section-title">Notas de sesión</h2>
            </div>
            <div className="border-b border-line px-5 py-4">
              <SessionNoteForm patientId={patient.id} sessions={sessionsForNotes} />
            </div>
            {(notes ?? []).length === 0 ? (
              <p className="px-5 py-5 text-sm text-ink-muted">Aún no hay notas.</p>
            ) : (
              <ul className="divide-y divide-line">
                {((notes ?? []) as SessionNote[]).map((n) => (
                  <li key={n.id} className="px-5 py-4">
                    <p className="text-xs text-ink-muted">
                      {formatDateTime(n.created_at, { dateStyle: "medium", timeStyle: "short" })}
                      {n.appointment_id && apptLabel.has(n.appointment_id) ? ` · sesión del ${apptLabel.get(n.appointment_id)}` : ""}
                    </p>
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink">{n.content}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="border-b border-line px-5 py-3.5">
              <h2 className="section-title">Historial de citas</h2>
            </div>
            {past.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-muted">Sin citas anteriores.</p>
            ) : (
              <ul className="divide-y divide-line">
                {past.slice(0, 12).map((a) => (
                  <li key={a.id} className="flex items-center justify-between px-5 py-2.5 text-sm">
                    <span className="text-ink-soft first-letter:uppercase">
                      {formatDateTime(a.scheduled_at, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                    </span>
                    <span className={`badge ${STATUS_META[a.status].pill}`}>{STATUS_META[a.status].label}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] gap-2">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-ink">{children}</dd>
    </div>
  );
}
