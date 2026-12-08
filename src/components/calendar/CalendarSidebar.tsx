import Link from "next/link";
import type { Appointment } from "@/types";
import { STATUS_META, STATUS_ORDER, agendaHref, dayStats, type CalendarView, type RangeSummary } from "@/lib/calendar/calendar";
import { addMonths, formatDate, monthGridDates, startOfMonth } from "@/lib/utils/timezone";
import Icon from "@/components/Icon";
import BlockForm from "./BlockForm";

export default function CalendarSidebar({
  view,
  date,
  today,
  byDate,
  visibleDays,
  summary,
}: {
  view: CalendarView;
  date: string;
  today: string;
  byDate: Map<string, Appointment[]>;
  visibleDays: Set<string>;
  summary: RangeSummary;
}) {
  const month = date.slice(0, 7);
  const grid = monthGridDates(date);
  const initials = grid.slice(0, 7).map((d) => formatDate(d, { weekday: "narrow" }).toUpperCase());
  const target: CalendarView = view === "mes" ? "dia" : view;
  const active = summary.total - summary.byStatus.cancelada;

  return (
    <aside className="space-y-4">
      <Link href={`/dashboard/citas/nueva?fecha=${date >= today ? date : today}`} className="btn-primary w-full py-2.5">
        <Icon name="plus" size={16} />
        Nueva cita
      </Link>

      <div className="card p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-sm font-medium text-ink first-letter:uppercase">{formatDate(date, { month: "long", year: "numeric" })}</span>
          <div className="flex text-ink-muted">
            <Link href={agendaHref(view, addMonths(startOfMonth(date), -1))} className="rounded p-1 hover:bg-paper" aria-label="Mes anterior">
              <Icon name="chevronLeft" size={16} />
            </Link>
            <Link href={agendaHref(view, addMonths(startOfMonth(date), 1))} className="rounded p-1 hover:bg-paper" aria-label="Mes siguiente">
              <Icon name="chevronRight" size={16} />
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-7 text-center">
          {initials.map((w, i) => (
            <span key={i} className="pb-1 text-[10px] font-medium text-ink-faint">
              {w}
            </span>
          ))}
          {grid.map((d) => {
            const inMonth = d.startsWith(month);
            const isToday = d === today;
            const visible = visibleDays.has(d);
            const count = dayStats(byDate.get(d)).active;
            return (
              <Link
                key={d}
                href={agendaHref(target, d)}
                className={`relative mx-auto my-px flex h-7 w-7 items-center justify-center rounded-full text-[11.5px] tabular-nums transition-colors ${
                  isToday
                    ? "bg-brand-600 font-medium text-white"
                    : visible
                      ? "bg-brand-100 text-brand-800"
                      : inMonth
                        ? "text-ink hover:bg-paper"
                        : "text-ink-faint hover:bg-paper"
                }`}
                title={count ? `${count} ${count === 1 ? "cita" : "citas"}` : "Sin citas"}
              >
                {Number(d.slice(8))}
                {count > 0 && inMonth && !isToday && (
                  <span className={`absolute bottom-0.5 h-[3px] w-[3px] rounded-full ${count >= 4 ? "bg-clay-500" : "bg-brand-500"}`} />
                )}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="card p-4">
        <p className="eyebrow">Resumen del periodo</p>
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3">
          <Stat label="Citas activas" value={String(active)} />
          <Stat label="Ocupación" value={`${Math.round(summary.occupancy * 100)}%`} />
          <Stat label="Ingreso esperado" value={`$${summary.expectedIncome.toLocaleString("es-MX")}`} />
          <Stat
            label="Día más lleno"
            value={summary.busiestDay ? formatDate(summary.busiestDay.date, { weekday: "short", day: "numeric" }).replace(".", "") : "—"}
          />
        </dl>
        {summary.total > 0 && (
          <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-paper" aria-hidden>
            {STATUS_ORDER.map((s) =>
              summary.byStatus[s] ? (
                <div key={s} className={STATUS_META[s].dot} style={{ width: `${(summary.byStatus[s] / summary.total) * 100}%` }} />
              ) : null
            )}
          </div>
        )}
        <ul className="mt-3 space-y-1.5">
          {STATUS_ORDER.map((s) => (
            <li key={s} className="flex items-center justify-between text-[13px]">
              <span className="flex items-center gap-2 text-ink-soft">
                <span className={`h-2 w-2 rounded-full ${STATUS_META[s].dot}`} />
                {STATUS_META[s].label}
              </span>
              <span className="tabular-nums text-ink">{summary.byStatus[s]}</span>
            </li>
          ))}
        </ul>
      </div>

      <BlockForm defaultDate={date >= today ? date : today} />
    </aside>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] text-ink-muted">{label}</dt>
      <dd className="mt-0.5 font-display text-lg leading-tight text-brand-700 first-letter:uppercase tabular-nums">{value}</dd>
    </div>
  );
}
