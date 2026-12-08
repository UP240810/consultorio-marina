import type { SupabaseClient } from "@supabase/supabase-js";
import type { Appointment, AppointmentStatus } from "@/types";

export interface NewAppointment {
  patient_id: string;
  scheduled_at: string;
  duration_minutes: number;
  price: number;
  doctor_id?: string;
}

export interface IAppointmentRepository {
  findByDateRange(from: string, to: string): Promise<Appointment[]>;
  findById(id: string): Promise<Appointment | null>;
  findByToken(token: string): Promise<Appointment | null>;
  findUpcomingForPatients(patientIds: string[], from: string, to: string): Promise<Appointment[]>;
  findPendingReminders(from: string, to: string): Promise<Appointment[]>;
  create(data: NewAppointment): Promise<Appointment>;
  update(id: string, data: Partial<Appointment>): Promise<Appointment>;
  updateStatus(id: string, status: AppointmentStatus, extra?: Partial<Appointment>): Promise<Appointment>;
  markReminderSent(id: string): Promise<void>;
  delete(id: string): Promise<void>;
}

const WITH_PATIENT = "*, patients(*)";

export class SupabaseAppointmentRepository implements IAppointmentRepository {
  constructor(private readonly db: SupabaseClient) {}

  async findByDateRange(from: string, to: string): Promise<Appointment[]> {
    const { data, error } = await this.db
      .from("appointments")
      .select(WITH_PATIENT)
      .gte("scheduled_at", from)
      .lt("scheduled_at", to)
      .order("scheduled_at", { ascending: true });
    if (error) throw error;
    return data as Appointment[];
  }

  async findById(id: string): Promise<Appointment | null> {
    const { data, error } = await this.db.from("appointments").select(WITH_PATIENT).eq("id", id).maybeSingle();
    if (error) throw error;
    return data as Appointment | null;
  }

  async findByToken(token: string): Promise<Appointment | null> {
    const { data, error } = await this.db
      .from("appointments")
      .select(WITH_PATIENT)
      .eq("confirm_token", token)
      .maybeSingle();
    if (error) throw error;
    return data as Appointment | null;
  }

  async findUpcomingForPatients(patientIds: string[], from: string, to: string): Promise<Appointment[]> {
    if (patientIds.length === 0) return [];
    const { data, error } = await this.db
      .from("appointments")
      .select(WITH_PATIENT)
      .in("patient_id", patientIds)
      .in("status", ["agendada", "confirmada"])
      .gte("scheduled_at", from)
      .lt("scheduled_at", to)
      .order("scheduled_at", { ascending: true });
    if (error) throw error;
    return data as Appointment[];
  }

  async findPendingReminders(from: string, to: string): Promise<Appointment[]> {
    const { data, error } = await this.db
      .from("appointments")
      .select(WITH_PATIENT)
      .gte("scheduled_at", from)
      .lt("scheduled_at", to)
      .is("reminder_sent_at", null)
      .eq("status", "agendada")
      .order("scheduled_at", { ascending: true });
    if (error) throw error;
    return data as Appointment[];
  }

  async create(data: NewAppointment): Promise<Appointment> {
    const { data: created, error } = await this.db.from("appointments").insert(data).select(WITH_PATIENT).single();
    if (error) throw error;
    return created as Appointment;
  }

  async update(id: string, data: Partial<Appointment>): Promise<Appointment> {
    const { patients: _omit, ...fields } = data;
    const { data: updated, error } = await this.db
      .from("appointments")
      .update(fields)
      .eq("id", id)
      .select(WITH_PATIENT)
      .single();
    if (error) throw error;
    return updated as Appointment;
  }

  updateStatus(id: string, status: AppointmentStatus, extra: Partial<Appointment> = {}): Promise<Appointment> {
    return this.update(id, { ...extra, status });
  }

  async markReminderSent(id: string): Promise<void> {
    const { error } = await this.db
      .from("appointments")
      .update({ reminder_sent_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.db.from("appointments").delete().eq("id", id);
    if (error) throw error;
  }
}
