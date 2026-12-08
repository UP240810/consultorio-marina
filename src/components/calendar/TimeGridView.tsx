import Link from "next/link";
import type { Appointment, ScheduleBlock } from "@/types";
import {
  GRID_END_MIN,
  GRID_HEIGHT_PX,
  GRID_START_MIN,
  HOUR_PX,
  agendaHref,
  dayStats,
  layoutBlocks,
  layoutDay,
} from "@/lib/calendar/calendar";
import { SLOT_MINUTES, SLOTS_PER_DAY, buildDaySlots } from "@/lib/utils/schedule";
import { formatDate, hourLabel } from "@/lib/utils/timezone";
import AppointmentEvent from "./AppointmentEvent";
import BlockChip from "./BlockChip";
import NowIndicator from "./NowIndicator";

export default function TimeGridView({
  days,
  byDate,
  blocks,
  today,
  whatsappApi,
}: {
  days: string[];
  byDate: Map<string, Appointment[]>;
  blocks: ScheduleBlock[];
  today: string;
  whatsappApi: boolean;
}) {
  const hours: number[] = [];
  for (let m = GRID_START_MIN; m < GRID_END_MIN; m += 60) hours.push(m / 60);
  const single = days.length === 1;
  const nowMs = Date.now();
  const columns = `56px repeat(${days.length}, minmax(0, 1fr))`;

  return (
    <div className="card overflow-x-auto">
      <div style={{ minWidth: single ? 360 : 780 }}>
        <div className="grid border-b border-line" style={{ gridTemplateColumns: columns }}>
          <div />
          {days.map((d) => {
            const isToday = d === today;
            const stats = dayStats(byDate.get(d));
            return (
              <div key={d} className="flex flex-col items-center gap-1 border-l border-line px-1 pb-2.5 pt-3">
                <span className={`eyebrow ${isToday ? "text-brand-600" : ""}`}>
                  {formatDate(d, { weekday: "short" }).replace(".", "")}
                </span>
                <Link
                  href={agendaHref("dia", d)}
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-lg tabular-nums transition-colors ${
                    isToday ? "bg-brand-600 font-medium text-white" : "text-ink hover:bg-paper"
                  }`}
                  title="Ver el día"
                >
                  {Number(d.slice(8))}
                </Link>
                <span
                  className={`text-[11px] tabular-nums ${stats.active ? "text-ink-soft" : "text-ink-faint"}`}
                  title={`${stats.active} de ${SLOTS_PER_DAY} horarios ocupados${stats.cancelled ? ` · ${stats.cancelled} cancelada(s)` : ""}`}
                >
                  {stats.active === 0 ? "Sin citas" : `${stats.active} ${stats.active === 1 ? "cita" : "citas"}`}
                </span>
                <div className="h-[3px] w-10 overflow-hidden rounded-full bg-paper" aria-hidden>
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.round(stats.occupancy * 100)}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="relative grid" style={{ gridTemplateColumns: columns, height: GRID_HEIGHT_PX + 8 }}>
          <div className="relative">
            {hours.map((h, i) => (
              <span
                key={h}
                className={`absolute right-2 text-[11px] tabular-nums text-ink-faint ${i === 0 ? "translate-y-0.5" : "-translate-y-1/2"}`}
                style={{ top: i * HOUR_PX }}
              >
                {hourLabel(h)}
              </span>
            ))}
          </div>

          {days.map((d, dayIdx) => {
            const list = byDate.get(d) ?? [];
            const events = layoutDay(list);
            const dayBlocks = layoutBlocks(blocks, d);
            const freeSlots = buildDaySlots(d, list).filter((s) => {
              if (s.taken || new Date(s.iso).getTime() <= nowMs) return false;
              const [hh, mm] = s.time.split(":").map(Number);
              const top = ((hh * 60 + mm - GRID_START_MIN) / 60) * HOUR_PX;
              const bottom = top + (SLOT_MINUTES / 60) * HOUR_PX;
              return !dayBlocks.some((b) => b.top < bottom && top < b.top + b.height);
            });
            const isRightSide = dayIdx >= days.length - 2 && !single;

            return (
              <div key={d} className={`relative border-l border-line ${d === today ? "bg-brand-50/30" : ""}`}>
                {hours.map((h, i) => (
                  <div key={h} className="pointer-events-none absolute inset-x-0 border-t border-line/70" style={{ top: i * HOUR_PX }} />
                ))}

                {dayBlocks.map((b) => (
                  <BlockChip key={b.block.id} block={b.block} style={{ top: b.top, height: b.height }} />
                ))}

                {freeSlots.map((s) => {
                  const [hh, mm] = s.time.split(":").map(Number);
                  const top = ((hh * 60 + mm - GRID_START_MIN) / 60) * HOUR_PX;
                  return (
                    <Link
                      key={s.time}
                      href={`/dashboard/citas/nueva?fecha=${d}&hora=${s.time}`}
                      className="absolute inset-x-1 z-0 flex items-start rounded-[5px] px-2 py-1 text-[11px] text-transparent transition-colors hover:bg-brand-50 hover:text-brand-700"
                      style={{ top: top + 1, height: (SLOT_MINUTES / 60) * HOUR_PX - 3 }}
                      title={`Agendar a las ${s.time}`}
                    >
                      + {s.time}
                    </Link>
                  );
                })}

                {events.map((ev) => {
                  const widthPct = 100 / ev.cols;
                  return (
                    <AppointmentEvent
                      key={ev.appt.id}
                      appt={ev.appt}
                      compact={!single}
                      whatsappApi={whatsappApi}
                      popoverUp={ev.top > GRID_HEIGHT_PX * 0.5}
                      popoverRight={isRightSide}
                      style={{
                        top: ev.top + 1,
                        height: ev.height,
                        left: `calc(${ev.col * widthPct}% + 3px)`,
                        width: `calc(${widthPct}% - 6px)`,
                        zIndex: 10 + ev.col,
                      }}
                    />
                  );
                })}

                {d === today && <NowIndicator date={d} />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
