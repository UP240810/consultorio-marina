import type { Appointment, Patient, ScheduleBlock } from "../src/types";
import type { IAppointmentRepository, NewAppointment } from "../src/lib/repositories/AppointmentRepository";
import type { IPatientRepository } from "../src/lib/repositories/PatientRepository";
import type { IScheduleBlockRepository } from "../src/lib/repositories/ScheduleBlockRepository";
import type { MessageContent, MessageRecipient, NotificationChannel, SendResult } from "../src/lib/notifications/types";
import { NotificationService } from "../src/lib/notifications/NotificationService";
import { nationalNumber } from "../src/lib/utils/phone";

export function patient(overrides: Partial<Patient> = {}): Patient {
  return {
    id: "p1",
    doctor_id: "d1",
    full_name: "Ana Sofía Ramírez",
    birth_date: "2001-03-14",
    occupation: null,
    phone: "449 123 4567",
    email: "ana@example.com",
    emergency_contact_name: "Laura",
    emergency_contact_phone: "449 765 4321",
    current_medication: null,
    status: "activo",
    intake_notes: null,
    whatsapp_opt_in: true,
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

let seq = 0;
export function appointment(overrides: Partial<Appointment> = {}): Appointment {
  seq++;
  return {
    id: `a${seq}`,
    doctor_id: "d1",
    patient_id: "p1",
    scheduled_at: "2026-12-10T16:00:00.000Z",
    duration_minutes: 50,
    status: "agendada",
    confirm_token: `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
    confirmed_at: null,
    reminder_sent_at: null,
    price: 700,
    created_at: "",
    patients: patient(),
    ...overrides,
  };
}

export class MemoryAppointments implements IAppointmentRepository {
  constructor(public items: Appointment[] = [], private readonly people: Patient[] = [patient()]) {}
  private t = (iso: string) => new Date(iso).getTime();
  async findByDateRange(from: string, to: string) {
    return this.items.filter((a) => this.t(a.scheduled_at) >= this.t(from) && this.t(a.scheduled_at) < this.t(to));
  }
  async findById(id: string) {
    return this.items.find((a) => a.id === id) ?? null;
  }
  async findByToken(token: string) {
    return this.items.find((a) => a.confirm_token === token) ?? null;
  }
  async findUpcomingForPatients(ids: string[], from: string, to: string) {
    return (await this.findByDateRange(from, to))
      .filter((a) => ids.includes(a.patient_id) && ["agendada", "confirmada"].includes(a.status))
      .sort((a, b) => this.t(a.scheduled_at) - this.t(b.scheduled_at));
  }
  async findPendingReminders(from: string, to: string) {
    return (await this.findByDateRange(from, to)).filter((a) => !a.reminder_sent_at && a.status === "agendada");
  }
  async create(data: NewAppointment) {
    const created = appointment({ ...data, patients: this.people.find((p) => p.id === data.patient_id) });
    this.items.push(created);
    return created;
  }
  async update(id: string, data: Partial<Appointment>) {
    const a = this.items.find((x) => x.id === id)!;
    Object.assign(a, data);
    return a;
  }
  async updateStatus(id: string, status: Appointment["status"], extra: Partial<Appointment> = {}) {
    return this.update(id, { ...extra, status });
  }
  async markReminderSent(id: string) {
    await this.update(id, { reminder_sent_at: new Date().toISOString() });
  }
  async delete(id: string) {
    this.items = this.items.filter((a) => a.id !== id);
  }
}

export class MemoryPatients implements IPatientRepository {
  constructor(public items: Patient[] = [patient()]) {}
  async findAll() {
    return this.items;
  }
  async findById(id: string) {
    return this.items.find((p) => p.id === id) ?? null;
  }
  async create(): Promise<Patient> {
    throw new Error("no usado");
  }
  async update(): Promise<Patient> {
    throw new Error("no usado");
  }
  async delete() {}
  async findByPhone(phone: string) {
    const n = nationalNumber(phone);
    return this.items.filter((p) => n && nationalNumber(p.phone) === n);
  }
}

export class MemoryBlocks implements IScheduleBlockRepository {
  constructor(public items: ScheduleBlock[] = []) {}
  async findOverlapping(from: string, to: string) {
    const f = new Date(from).getTime();
    const t = new Date(to).getTime();
    return this.items.filter((b) => new Date(b.starts_at).getTime() < t && new Date(b.ends_at).getTime() > f);
  }
  async create(data: { starts_at: string; ends_at: string; reason: string | null }) {
    const b = { id: `b${this.items.length}`, doctor_id: "d1", created_at: "", ...data };
    this.items.push(b);
    return b;
  }
  async delete() {}
}

export class SpyChannel implements NotificationChannel {
  sent: Array<{ to: MessageRecipient; content: MessageContent }> = [];
  constructor(readonly name: "email" | "whatsapp", private readonly reachable = true) {}
  canReach() {
    return this.reachable;
  }
  async send(to: MessageRecipient, content: MessageContent): Promise<SendResult> {
    this.sent.push({ to, content });
    return { channel: this.name, ok: true };
  }
}

export function spyNotifications() {
  const email = new SpyChannel("email");
  const whatsapp = new SpyChannel("whatsapp");
  return { email, whatsapp, service: new NotificationService([email, whatsapp]) };
}

export function fakeDb() {
  const calls: Array<{ table: string; op: string; payload?: unknown }> = [];
  const counts: Record<string, number> = {};
  const builder = (table: string): any => {
    const chain: any = {
      select: () => chain,
      eq: () => chain,
      is: () => chain,
      in: () => chain,
      order: () => chain,
      limit: () => chain,
      insert: (payload: unknown) => {
        calls.push({ table, op: "insert", payload });
        return Promise.resolve({ data: null, error: null });
      },
      then: (resolve: (v: unknown) => void) => resolve({ data: [], count: counts[table] ?? 0, error: null }),
    };
    return chain;
  };
  return { db: { from: (t: string) => builder(t) } as any, calls, counts };
}
