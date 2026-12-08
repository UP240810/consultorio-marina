export const CLINIC_TZ = "America/Mexico_City";

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CLINIC_TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  weekday: "short",
});

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export interface ZonedParts {
  date: string;
  time: string;
  hour: number;
  minute: number;
  minutesOfDay: number;
  weekday: number;
}

export function zonedParts(input: string | Date | number): ZonedParts {
  const d = input instanceof Date ? input : new Date(input);
  const p: Record<string, string> = {};
  for (const part of partsFormatter.formatToParts(d)) p[part.type] = part.value;
  const hour = Number(p.hour) % 24;
  const minute = Number(p.minute);
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    time: `${String(hour).padStart(2, "0")}:${p.minute}`,
    hour,
    minute,
    minutesOfDay: hour * 60 + minute,
    weekday: WEEKDAY_INDEX[p.weekday] ?? 0,
  };
}

function offsetMinutes(utcMs: number): number {
  const p: Record<string, string> = {};
  for (const part of partsFormatter.formatToParts(new Date(utcMs))) p[part.type] = part.value;
  const asUtc = Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day),
    Number(p.hour) % 24,
    Number(p.minute),
    Number(p.second)
  );
  return Math.round((asUtc - utcMs) / 60000);
}

export function zonedToUtcISO(date: string, time = "00:00"): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const off1 = offsetMinutes(guess);
  let utc = guess - off1 * 60000;
  const off2 = offsetMinutes(utc);
  if (off2 !== off1) utc = guess - off2 * 60000;
  return new Date(utc).toISOString();
}

export function todayInClinic(): string {
  return zonedParts(new Date()).date;
}

export function dayRangeUtc(date: string): { start: string; end: string } {
  return { start: zonedToUtcISO(date), end: zonedToUtcISO(addDays(date, 1)) };
}

export function rangeUtc(fromDate: string, toDateInclusive: string): { start: string; end: string } {
  return { start: zonedToUtcISO(fromDate), end: zonedToUtcISO(addDays(toDateInclusive, 1)) };
}

function toUtcDate(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtcDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function isValidDateStr(date: unknown): date is string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return fromUtcDate(toUtcDate(date)) === date;
}

export function isValidTimeStr(time: unknown): time is string {
  return typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function addDays(date: string, n: number): string {
  const d = toUtcDate(date);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUtcDate(d);
}

export function addMonths(date: string, n: number): string {
  const [y, m] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  return fromUtcDate(target);
}

export function weekdayOf(date: string): number {
  return toUtcDate(date).getUTCDay();
}

export function startOfWeek(date: string): string {
  return addDays(date, -weekdayOf(date));
}

export function startOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export function endOfMonth(date: string): string {
  return addDays(addMonths(startOfMonth(date), 1), -1);
}

export function monthGridDates(date: string): string[] {
  const first = startOfWeek(startOfMonth(date));
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

export function eachDay(from: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(from, i));
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: CLINIC_TZ,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function formatTime24(iso: string): string {
  return zonedParts(iso).time.replace(/^0/, "");
}

export function formatDateTime(iso: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("es-MX", { timeZone: CLINIC_TZ, ...opts }).format(new Date(iso));
}

export function formatDate(date: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", ...opts }).format(toUtcDate(date));
}

export function hourLabel(hour: number): string {
  const suffix = hour < 12 ? "a.m." : "p.m.";
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${suffix}`;
}
