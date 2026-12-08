import Link from "next/link";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { SupabaseAppointmentRepository } from "@/lib/repositories/AppointmentRepository";
import { SupabaseScheduleBlockRepository } from "@/lib/repositories/ScheduleBlockRepository";
import { ChannelFactory } from "@/lib/notifications/ChannelFactory";
import {
  CALENDAR_VIEWS,
  STATUS_META,
  agendaHref,
  dayStats,
  groupByDate,
  summarize,
  type CalendarView,
} from "@/lib/calendar/calendar";
import {
  addDays,
  addMonths,
  eachDay,
  formatDate,
  formatTime,
  isValidDateStr,
  monthGridDates,
  rangeUtc,
  startOfWeek,
  todayInClinic,
} from "@/lib/utils/timezone";
import CalendarSidebar from "@/components/calendar/CalendarSidebar";
import TimeGridView from "@/components/calendar/TimeGridView";
import MonthView from "@/components/calendar/MonthView";
import AppointmentEvent from "@/components/calendar/AppointmentEvent";
import PeriodTransition from "@/components/calendar/PeriodTransition";
import Icon from "@/components/Icon";

export const dynamic = "force-dynamic";

function parseView(v?: string): CalendarView {
  return v === "dia" || v === "mes" ? v : "semana";
}

function periodTitle(view: CalendarView, date: string, days: string[]): string {
  if (view === "dia") return formatDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  if (view === "mes") return formatDate(date, { month: "long", year: "numeric" });
  const first = days[0];
  const last = days[days.length - 1];
  if (first.slice(0, 7) === last.slice(0, 7)) {
    return `${Number(first.slice(8))} – ${formatDate(last, { day: "numeric", month: "long", year: "numeric" })}`;
  }
  return `${formatDate(first, { day: "numeric", month: "short" })} – ${formatDate(last, { day: "numeric", month: "short", year: "numeric" })}`;
}

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: { vista?: string; fecha?: string; date?: string; canceladas?: string };
}) {
  const today = todayInClinic();
  const view = parseView(searchParams.vista);
  const raw = searchParams.fecha || searchParams.date;
  const date = isValidDateStr(raw) ? raw : today;
  const hideCancelled = searchParams.canceladas === "ocultar";

  const gridDates = monthGridDates(date);
  const supabase = getSupabaseServerClient();
  const { start, end } = rangeUtc(gridDates[0], gridDates[gridDates.length - 1]);
  const [appointments, blocks] = await Promise.all([
    new SupabaseAppointmentRepository(supabase).findByDateRange(start, end),
    new SupabaseScheduleBlockRepository(supabase).findOverlapping(start, end),
  ]);
  const whatsappApi = ChannelFactory.whatsAppEnabled();

  const byDateAll = groupByDate(appointments);
  const byDate = hideCancelled ? groupByDate(appointments.filter((a) => a.status !== "cancelada")) : byDateAll;

  const visibleDays =
    view === "dia" ? [date] : view === "semana" ? eachDay(startOfWeek(date), 7) : gridDates.filter((d) => d.startsWith(date.slice(0, 7)));
  const summary = summarize(visibleDays, byDateAll);
  const title = periodTitle(view, date, visibleDays);

  const prev = view === "dia" ? addDays(date, -1) : view === "semana" ? addDays(date, -7) : addMonths(date, -1);
  const next = view === "dia" ? addDays(date, 1) : view === "semana" ? addDays(date, 7) : addMonths(date, 1);
  const keep: Record<string, string> = hideCancelled ? { canceladas: "ocultar" } : {};
  const dayList = byDateAll.get(date) ?? [];
  const dayCounts = dayStats(dayList);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="page-title">Agenda</h1>
        <div className="flex items-center gap-1">
          <Link href={agendaHref(view, today, keep)} className="btn-secondary py-1.5">
            Hoy
          </Link>
          <Link href={agendaHref(view, prev, keep)} className="btn-ghost px-2" aria-label="Periodo anterior">
            <Icon name="chevronLeft" />
          </Link>
          <Link href={agendaHref(view, next, keep)} className="btn-ghost px-2" aria-label="Periodo siguiente">
            <Icon name="chevronRight" />
          </Link>
        </div>
        <h2 className="text-lg text-ink first-letter:uppercase">{title}</h2>

        <div className="ml-auto flex items-center gap-3">
          <Link href={agendaHref(view, date, hideCancelled ? {} : { canceladas: "ocultar" })} className="text-xs text-ink-muted hover:text-ink">
            {hideCancelled ? "Mostrar canceladas" : "Ocultar canceladas"}
          </Link>
          <nav className="flex rounded-md border border-line-strong bg-white p-0.5" aria-label="Vista">
            {CALENDAR_VIEWS.map((v) => (
              <Link
                key={v.id}
                href={agendaHref(v.id, date, keep)}
                aria-current={view === v.id ? "page" : undefined}
                className={`rounded-[5px] px-3.5 py-1 text-sm transition-colors ${
                  view === v.id ? "bg-brand-600 text-white" : "text-ink-soft hover:text-ink"
                }`}
              >
                {v.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[248px_minmax(0,1fr)]">
        <CalendarSidebar
          view={view}
          date={date}
          today={today}
          byDate={byDateAll}
          visibleDays={new Set(view === "mes" ? [] : visibleDays)}
          summary={summary}
        />

        <section className="min-w-0">
          <PeriodTransition id={`${view}-${visibleDays[0]}-${hideCancelled}`}>
            {view === "mes" && (
              <MonthView gridDates={gridDates} month={date.slice(0, 7)} byDate={byDate} blocks={blocks} today={today} whatsappApi={whatsappApi} />
            )}
            {view === "semana" && <TimeGridView days={visibleDays} byDate={byDate} blocks={blocks} today={today} whatsappApi={whatsappApi} />}
            {view === "dia" && (
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
                <TimeGridView days={[date]} byDate={byDate} blocks={blocks} today={today} whatsappApi={whatsappApi} />
                <div className="card h-fit">
                  <div className="border-b border-line px-4 py-3">
                    <h3 className="section-title">Citas del día</h3>
                    <p className="text-xs text-ink-muted">
                      {dayCounts.active} activas{dayCounts.cancelled ? ` · ${dayCounts.cancelled} canceladas` : ""}
                    </p>
                  </div>
                  {dayList.length === 0 ? (
                    <p className="px-4 py-4 text-sm text-ink-muted">
                      No hay citas.{" "}
                      {date >= today && (
                        <Link href={`/dashboard/citas/nueva?fecha=${date}`} className="link">
                          Agendar una
                        </Link>
                      )}
                    </p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {dayList.map((a) => (
                        <li key={a.id} className="flex items-center gap-2 px-3 py-2">
                          <span className="w-16 shrink-0 text-xs tabular-nums text-ink-muted">{formatTime(a.scheduled_at)}</span>
                          <div className="min-w-0 flex-1">
                            <AppointmentEvent appt={a} variant="pill" showTime={false} popoverRight whatsappApi={whatsappApi} />
                          </div>
                          <span className={`badge shrink-0 ${STATUS_META[a.status].pill}`}>{STATUS_META[a.status].label}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </PeriodTransition>
        </section>
      </div>
    </div>
  );
}
