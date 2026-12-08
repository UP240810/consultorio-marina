import type { Appointment } from "@/types";
import { zonedParts, zonedToUtcISO } from "@/lib/utils/timezone";
import { stateFor } from "@/lib/appointments/AppointmentState";

export const CLINIC_OPEN_HOUR = 8;
export const CLINIC_CLOSE_HOUR = 20;
export const SLOT_MINUTES = 50;

export function blocksSlot(appt: Pick<Appointment, "status">): boolean {
  return stateFor(appt.status).blocksSchedule;
}

export interface DaySlot {
  time: string;
  iso: string;
  taken: boolean;
  appointment?: Appointment;
}

export function slotTimes(): string[] {
  const times: string[] = [];
  for (let m = CLINIC_OPEN_HOUR * 60; m < CLINIC_CLOSE_HOUR * 60; m += SLOT_MINUTES) {
    times.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return times;
}

export const SLOTS_PER_DAY = slotTimes().length;

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function buildDaySlots(dateISO: string, appointments: Appointment[]): DaySlot[] {
  const active = appointments
    .filter(blocksSlot)
    .map((a) => {
      const p = zonedParts(a.scheduled_at);
      return { appt: a, date: p.date, start: p.minutesOfDay, end: p.minutesOfDay + (a.duration_minutes || SLOT_MINUTES) };
    })
    .filter((a) => a.date === dateISO);

  return slotTimes().map((time) => {
    const start = toMinutes(time);
    const end = start + SLOT_MINUTES;
    const hit = active.find((a) => a.start < end && start < a.end);
    return {
      time,
      iso: zonedToUtcISO(dateISO, time),
      taken: Boolean(hit),
      appointment: hit?.appt,
    };
  });
}

export function overlaps(
  aStartIso: string,
  aMinutes: number,
  bStartIso: string,
  bMinutes: number
): boolean {
  const a0 = new Date(aStartIso).getTime();
  const b0 = new Date(bStartIso).getTime();
  return a0 < b0 + bMinutes * 60000 && b0 < a0 + aMinutes * 60000;
}
