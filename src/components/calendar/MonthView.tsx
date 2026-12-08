import Link from "next/link";
import type { Appointment, ScheduleBlock } from "@/types";
import { agendaHref, blocksOnDate, dayStats, heatClass } from "@/lib/calendar/calendar";
import { SLOTS_PER_DAY } from "@/lib/utils/schedule";
import { formatDate } from "@/lib/utils/timezone";
import AppointmentEvent from "./AppointmentEvent";

const MAX_VISIBLE = 3;

export default function MonthView({
  gridDates,
  month,
  byDate,
  blocks,
  today,
  whatsappApi,
}: {
  gridDates: string[];
  month: string;
  byDate: Map<string, Appointment[]>;
  blocks: ScheduleBlock[];
  today: string;
  whatsappApi: boolean;
}) {
  const weeks: string[][] = [];
  for (let i = 0; i < gridDates.length; i += 7) weeks.push(gridDates.slice(i, i + 7));
  const visibleWeeks = weeks.filter((w) => w.some((d) => d.startsWith(month)));
  const weekdayNames = gridDates.slice(0, 7).map((d) => formatDate(d, { weekday: "short" }).replace(".", ""));
  const columns = "grid grid-cols-[repeat(7,minmax(0,1fr))_64px]";

  return (
    <div className="card overflow-x-auto">
      <div className="min-w-[780px]">
        <div className={`${columns} border-b border-line`}>
          {weekdayNames.map((n) => (
            <div key={n} className="eyebrow py-2.5 text-center">
              {n}
            </div>
          ))}
          <div className="eyebrow border-l border-line py-2.5 text-center">Total</div>
        </div>

        {visibleWeeks.map((week, wIdx) => {
          const weekTotal = week.filter((d) => d.startsWith(month)).reduce((sum, d) => sum + dayStats(byDate.get(d)).active, 0);
          return (
            <div key={week[0]} className={`${columns} border-b border-line last:border-b-0`}>
              {week.map((d, dIdx) => {
                const inMonth = d.startsWith(month);
                const list = byDate.get(d) ?? [];
                const stats = dayStats(list);
                const isToday = d === today;
                const dayBlocks = blocksOnDate(blocks, d);
                const shown = list.slice(0, MAX_VISIBLE);
                const hidden = list.length - shown.length;

                return (
                  <div
                    key={d}
                    className={`group relative min-h-[116px] border-r border-line p-1.5 ${inMonth ? heatClass(stats.occupancy) : "bg-paper/70"}`}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <Link
                        href={agendaHref("dia", d)}
                        className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[13px] tabular-nums transition-colors ${
                          isToday ? "bg-brand-600 font-medium text-white" : inMonth ? "text-ink hover:bg-white" : "text-ink-faint hover:bg-white"
                        }`}
                        title={formatDate(d, { weekday: "long", day: "numeric", month: "long" })}
                      >
                        {Number(d.slice(8))}
                      </Link>
                      {stats.active > 0 ? (
                        <span
                          className={`text-[11px] font-medium tabular-nums ${inMonth ? "text-brand-700" : "text-ink-faint"}`}
                          title={`${stats.active} de ${SLOTS_PER_DAY} horarios ocupados (${Math.round(stats.occupancy * 100)}%)`}
                        >
                          {stats.active} {stats.active === 1 ? "cita" : "citas"}
                        </span>
                      ) : (
                        d >= today &&
                        inMonth && (
                          <Link
                            href={`/dashboard/citas/nueva?fecha=${d}`}
                            className="rounded px-1.5 text-[11px] text-brand-600 opacity-0 transition-opacity hover:bg-white group-hover:opacity-100"
                          >
                            Agendar
                          </Link>
                        )
                      )}
                    </div>

                    <div className={`space-y-px ${inMonth ? "" : "opacity-50"}`}>
                      {dayBlocks.length > 0 && inMonth && (
                        <p className="truncate rounded bg-paper px-1.5 py-0.5 text-[11px] text-ink-muted" title={dayBlocks[0].reason || "Bloqueado"}>
                          {dayBlocks[0].reason || "Bloqueado"}
                        </p>
                      )}
                      {shown.map((a) => (
                        <AppointmentEvent
                          key={a.id}
                          appt={a}
                          variant="pill"
                          whatsappApi={whatsappApi}
                          popoverRight={dIdx >= 4}
                          popoverUp={wIdx >= visibleWeeks.length - 2}
                        />
                      ))}
                      {hidden > 0 && (
                        <Link href={agendaHref("dia", d)} className="block rounded px-1.5 py-0.5 text-[11px] font-medium text-brand-600 hover:bg-white">
                          {hidden} más
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}

              <Link
                href={agendaHref("semana", week[0])}
                className="flex flex-col items-center justify-center bg-paper/60 text-ink transition-colors hover:bg-brand-50"
                title="Ver la semana"
              >
                <span className="font-display text-xl tabular-nums">{weekTotal}</span>
                <span className="text-[10px] text-ink-muted">citas</span>
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
