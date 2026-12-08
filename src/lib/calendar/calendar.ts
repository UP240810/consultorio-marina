import type { Appointment, AppointmentStatus, ScheduleBlock } from "@/types";
import { blocksSlot, CLINIC_CLOSE_HOUR, CLINIC_OPEN_HOUR, SLOT_MINUTES, SLOTS_PER_DAY } from "@/lib/utils/schedule";
import { addDays, zonedParts, zonedToUtcISO } from "@/lib/utils/timezone";

export type CalendarView = "dia" | "semana" | "mes";

export const CALENDAR_VIEWS: Array<{ id: CalendarView; label: string }> = [
  { id: "dia", label: "Día" },
  { id: "semana", label: "Semana" },
  { id: "mes", label: "Mes" },
];

export const HOUR_PX = 60;
export const GRID_START_MIN = CLINIC_OPEN_HOUR * 60;
export const GRID_END_MIN = (CLINIC_CLOSE_HOUR + 1) * 60;
export const GRID_HEIGHT_PX = ((GRID_END_MIN - GRID_START_MIN) / 60) * HOUR_PX;

export const STATUS_META: Record<
  AppointmentStatus,
  { label: string; block: string; dot: string; pill: string }
> = {
  agendada: {
    label: "Agendada",
    block: "bg-sched-bg text-sched-text border border-sched-line hover:border-sched-dot",
    dot: "bg-sched-dot",
    pill: "bg-sched-bg text-sched-text",
  },
  confirmada: {
    label: "Confirmada",
    block: "bg-conf-bg text-conf-text border border-conf-line hover:border-conf-dot",
    dot: "bg-conf-dot",
    pill: "bg-conf-bg text-conf-text",
  },
  completada: {
    label: "Completada",
    block: "bg-done-bg text-done-text border border-done-line hover:border-done-dot",
    dot: "bg-done-dot",
    pill: "bg-done-bg text-done-text",
  },
  no_asistio: {
    label: "No asistió",
    block: "bg-noshow-bg text-noshow-text border border-noshow-line hover:border-noshow-dot",
    dot: "bg-noshow-dot",
    pill: "bg-noshow-bg text-noshow-text",
  },
  cancelada: {
    label: "Cancelada",
    block: "bg-cancel-bg/60 text-cancel-text border border-dashed border-cancel-line line-through decoration-cancel-line",
    dot: "bg-cancel-dot",
    pill: "bg-cancel-bg text-cancel-text",
  },
};

export const STATUS_ORDER: AppointmentStatus[] = ["agendada", "confirmada", "completada", "no_asistio", "cancelada"];

export function groupByDate(appointments: Appointment[]): Map<string, Appointment[]> {
  const map = new Map<string, Appointment[]>();
  for (const a of appointments) {
    const key = zonedParts(a.scheduled_at).date;
    const list = map.get(key) ?? [];
    list.push(a);
    map.set(key, list);
  }
  map.forEach((list) => list.sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at)));
  return map;
}

export interface DayStats {
  active: number;
  cancelled: number;
  occupancy: number;
}

export function dayStats(list: Appointment[] = []): DayStats {
  const active = list.filter(blocksSlot).length;
  return {
    active,
    cancelled: list.length - active,
    occupancy: Math.min(1, active / SLOTS_PER_DAY),
  };
}

export function heatClass(occupancy: number): string {
  if (occupancy === 0) return "bg-white";
  if (occupancy < 0.15) return "bg-brand-50/50";
  if (occupancy < 0.25) return "bg-brand-50/40";
  if (occupancy < 0.5) return "bg-brand-50";
  if (occupancy < 0.75) return "bg-brand-100/70";
  return "bg-brand-100";
}

export interface PositionedBlock {
  block: ScheduleBlock;
  top: number;
  height: number;
}

function dayBounds(date: string) {
  return {
    start: new Date(zonedToUtcISO(date, "00:00")).getTime(),
    end: new Date(zonedToUtcISO(addDays(date, 1), "00:00")).getTime(),
  };
}

export function blocksOnDate(blocks: ScheduleBlock[], date: string): ScheduleBlock[] {
  const { start, end } = dayBounds(date);
  return blocks.filter((b) => new Date(b.starts_at).getTime() < end && new Date(b.ends_at).getTime() > start);
}

export function layoutBlocks(blocks: ScheduleBlock[], date: string): PositionedBlock[] {
  const { start, end } = dayBounds(date);
  return blocksOnDate(blocks, date)
    .map((b) => {
      const bStart = new Date(b.starts_at).getTime();
      const bEnd = new Date(b.ends_at).getTime();
      const startMin = bStart <= start ? 0 : zonedParts(b.starts_at).minutesOfDay;
      const endMin = bEnd >= end ? 24 * 60 : zonedParts(b.ends_at).minutesOfDay;
      const from = Math.max(startMin, GRID_START_MIN);
      const to = Math.min(endMin, GRID_END_MIN);
      return { block: b, top: ((from - GRID_START_MIN) / 60) * HOUR_PX, height: ((to - from) / 60) * HOUR_PX };
    })
    .filter((b) => b.height > 0);
}

export interface RangeSummary {
  total: number;
  byStatus: Record<AppointmentStatus, number>;
  expectedIncome: number;
  busiestDay: { date: string; count: number } | null;
  occupancy: number;
  workingDays: number;
}

export function summarize(days: string[], byDate: Map<string, Appointment[]>): RangeSummary {
  const byStatus = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0])) as Record<AppointmentStatus, number>;
  let total = 0;
  let expectedIncome = 0;
  let busiest: RangeSummary["busiestDay"] = null;
  let activeSum = 0;
  let workingDays = 0;

  for (const d of days) {
    const list = byDate.get(d) ?? [];
    const stats = dayStats(list);
    if (!isSunday(d)) workingDays++;
    activeSum += stats.active;
    for (const a of list) {
      byStatus[a.status]++;
      total++;
      if (blocksSlot(a) && a.status !== "no_asistio") expectedIncome += Number(a.price) || 0;
    }
    if (stats.active > 0 && (!busiest || stats.active > busiest.count)) {
      busiest = { date: d, count: stats.active };
    }
  }

  return {
    total,
    byStatus,
    expectedIncome,
    busiestDay: busiest,
    occupancy: workingDays ? activeSum / (workingDays * SLOTS_PER_DAY) : 0,
    workingDays,
  };
}

function isSunday(date: string): boolean {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0;
}

export interface PositionedEvent {
  appt: Appointment;
  startMin: number;
  endMin: number;
  top: number;
  height: number;
  col: number;
  cols: number;
}

export function layoutDay(list: Appointment[]): PositionedEvent[] {
  const events = list
    .map((appt) => {
      const startMin = zonedParts(appt.scheduled_at).minutesOfDay;
      const endMin = startMin + (appt.duration_minutes || SLOT_MINUTES);
      const clampedStart = Math.max(startMin, GRID_START_MIN);
      const clampedEnd = Math.min(Math.max(endMin, clampedStart + 15), GRID_END_MIN);
      return {
        appt,
        startMin,
        endMin,
        top: ((clampedStart - GRID_START_MIN) / 60) * HOUR_PX,
        height: Math.max(((clampedEnd - clampedStart) / 60) * HOUR_PX - 2, 18),
        col: 0,
        cols: 1,
      };
    })
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  let cluster: PositionedEvent[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const colEnds: number[] = [];
    for (const ev of cluster) {
      let col = colEnds.findIndex((end) => end <= ev.startMin);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(ev.endMin);
      } else {
        colEnds[col] = ev.endMin;
      }
      ev.col = col;
    }
    for (const ev of cluster) ev.cols = colEnds.length;
    cluster = [];
  };

  for (const ev of events) {
    if (cluster.length && ev.startMin >= clusterEnd) flush();
    cluster.push(ev);
    clusterEnd = Math.max(clusterEnd, ev.endMin);
  }
  if (cluster.length) flush();
  return events;
}

export function agendaHref(view: CalendarView, date: string, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams({ vista: view, fecha: date, ...extra });
  return `/dashboard/agenda?${params.toString()}`;
}

export function shortName(fullName: string | undefined | null): string {
  const parts = (fullName || "").trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] || "Paciente";
  return `${parts[0]} ${parts[1][0]}.`;
}
