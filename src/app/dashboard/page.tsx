import Link from "next/link";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { StatisticsService } from "@/lib/services/StatisticsService";
import { SupabaseAppointmentRepository } from "@/lib/repositories/AppointmentRepository";
import { ChannelFactory } from "@/lib/notifications/ChannelFactory";
import StatsRow from "@/components/StatsRow";
import RiskAlertItem from "@/components/RiskAlertItem";
import AppointmentEvent from "@/components/calendar/AppointmentEvent";
import Icon from "@/components/Icon";
import { STATUS_META } from "@/lib/calendar/calendar";
import type { SessionSurvey } from "@/types";
import { addDays, dayRangeUtc, endOfMonth, formatDate, formatDateTime, formatTime, startOfMonth, todayInClinic } from "@/lib/utils/timezone";

export const dynamic = "force-dynamic";

export default async function DashboardHome() {
  const supabase = getSupabaseServerClient();
  const repo = new SupabaseAppointmentRepository(supabase);
  const today = todayInClinic();
  const { start: dayStart, end: dayEnd } = dayRangeUtc(today);
  const twoDaysEnd = dayRangeUtc(addDays(today, 2)).end;
  const whatsappApi = ChannelFactory.whatsAppEnabled();

  const [todayAppts, upcoming, summary, { data: alerts }] = await Promise.all([
    repo.findByDateRange(dayStart, dayEnd),
    repo.findByDateRange(new Date().toISOString(), twoDaysEnd),
    new StatisticsService(supabase).monthSummary(startOfMonth(today), endOfMonth(today)),
    supabase
      .from("session_surveys")
      .select("*, patients(id, full_name, phone, emergency_contact_name, emergency_contact_phone)")
      .eq("risk_factor", true)
      .is("reviewed_at", null)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const active = todayAppts.filter((a) => a.status !== "cancelada");
  const unconfirmed = upcoming.filter((a) => a.status === "agendada");
  const nextUp = active.find((a) => new Date(a.scheduled_at).getTime() + a.duration_minutes * 60000 > Date.now());

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Hoy</p>
          <h1 className="page-title mt-1 first-letter:uppercase">{formatDate(today, { weekday: "long", day: "numeric", month: "long" })}</h1>
          <p className="page-subtitle">
            {active.length === 0 ? "Sin citas para hoy" : `${active.length} ${active.length === 1 ? "cita" : "citas"}`}
            {nextUp ? ` · siguiente a las ${formatTime(nextUp.scheduled_at)} con ${nextUp.patients?.full_name.split(" ")[0]}` : ""}
          </p>
        </div>
        <Link href="/dashboard/citas/nueva" className="btn-primary">
          <Icon name="plus" size={16} />
          Nueva cita
        </Link>
      </header>

      {alerts && alerts.length > 0 && (
        <section className="rounded-card border border-risk/25 bg-white">
          <div className="flex items-center gap-2 border-b border-risk/15 bg-risk-bg px-5 py-3">
            <Icon name="alert" size={16} className="text-risk" />
            <h2 className="text-sm font-semibold text-risk">
              {alerts.length === 1 ? "Una encuesta señaló riesgo" : `${alerts.length} encuestas señalaron riesgo`}
            </h2>
          </div>
          <ul className="divide-y divide-line px-5">
            {(alerts as SessionSurvey[]).map((s) => (
              <RiskAlertItem key={s.id} survey={s} />
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="card">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h2 className="section-title">Agenda de hoy</h2>
            <Link href="/dashboard/agenda?vista=dia" className="text-[13px] text-brand-600 hover:underline">
              Abrir agenda
            </Link>
          </div>
          {todayAppts.length === 0 ? (
            <p className="px-5 py-8 text-sm text-ink-muted">No hay citas agendadas para hoy.</p>
          ) : (
            <ol className="divide-y divide-line">
              {todayAppts.map((a) => {
                const past = new Date(a.scheduled_at).getTime() + a.duration_minutes * 60000 < Date.now();
                return (
                  <li key={a.id} className={`grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-3 px-5 py-2.5 ${past ? "opacity-60" : ""}`}>
                    <span className="text-[13px] tabular-nums text-ink-soft">{formatTime(a.scheduled_at)}</span>
                    <AppointmentEvent appt={a} variant="pill" showTime={false} whatsappApi={whatsappApi} />
                    <span className={`badge ${STATUS_META[a.status].pill}`}>{STATUS_META[a.status].label}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <section className="card h-fit">
          <div className="border-b border-line px-5 py-3.5">
            <h2 className="section-title">Sin confirmar</h2>
            <p className="text-xs text-ink-muted">Próximas 48 horas. Abre una cita para mandar el recordatorio.</p>
          </div>
          {unconfirmed.length === 0 ? (
            <p className="px-5 py-6 text-sm text-ink-muted">Todas las citas próximas están confirmadas.</p>
          ) : (
            <ul className="divide-y divide-line">
              {unconfirmed.slice(0, 8).map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="w-[88px] shrink-0 text-xs tabular-nums text-ink-muted first-letter:uppercase">
                    {formatDateTime(a.scheduled_at, { weekday: "short" }).replace(".", "")} {formatTime(a.scheduled_at)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <AppointmentEvent appt={a} variant="pill" showTime={false} popoverRight whatsappApi={whatsappApi} />
                  </div>
                  {a.reminder_sent_at ? (
                    <span className="text-[11px] text-ink-faint">enviado</span>
                  ) : (
                    <span className="text-[11px] text-warn">pendiente</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div>
        <h2 className="section-title mb-3">Este mes</h2>
        <StatsRow
          items={[
            { label: "Sesiones completadas", value: String(summary.appointmentsCompleted) },
            { label: "Inasistencias", value: String(summary.appointmentsNoShow), hint: `${summary.appointmentsCancelled} canceladas` },
            { label: "Ingresos", value: `$${summary.income.toLocaleString("es-MX")}` },
            {
              label: "Balance",
              value: `$${summary.balance.toLocaleString("es-MX")}`,
              tone: summary.balance >= 0 ? "ok" : "risk",
              hint: `Gastos $${summary.expenses.toLocaleString("es-MX")}`,
            },
          ]}
        />
      </div>
    </div>
  );
}
