import type { SupabaseClient } from "@supabase/supabase-js";
import type { Appointment, AppointmentStatus, ScheduleBlock } from "@/types";
import { SupabaseAppointmentRepository, type IAppointmentRepository } from "@/lib/repositories/AppointmentRepository";
import { SupabasePatientRepository, type IPatientRepository } from "@/lib/repositories/PatientRepository";
import {
  SupabaseScheduleBlockRepository,
  type IScheduleBlockRepository,
} from "@/lib/repositories/ScheduleBlockRepository";
import { ChannelFactory } from "@/lib/notifications/ChannelFactory";
import { NotificationService } from "@/lib/notifications/NotificationService";
import { AppointmentMessageBuilder } from "@/lib/notifications/AppointmentMessageBuilder";
import { EmailChannel } from "@/lib/notifications/EmailChannel";
import type { MessageContent, MessageRecipient, SendResult } from "@/lib/notifications/types";
import { commandFor, parseReply } from "@/lib/notifications/ReplyCommands";
import { stateFor, InvalidTransitionError } from "./AppointmentState";
import { CLINIC_CLOSE_HOUR, CLINIC_OPEN_HOUR, SLOT_MINUTES } from "@/lib/utils/schedule";
import {
  addDays,
  dayRangeUtc,
  isValidDateStr,
  isValidTimeStr,
  todayInClinic,
  zonedParts,
  zonedToUtcISO,
} from "@/lib/utils/timezone";
import { waMeLink } from "@/lib/utils/phone";

export class AgendaError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "AgendaError";
  }
}

export interface ScheduleInput {
  patientId: string;
  date: string;
  time: string;
  durationMinutes?: number;
  price?: number;
  repeatWeeks?: number;
}

export interface ScheduleResult {
  created: Appointment[];
  skipped: Array<{ date: string; time: string; reason: string }>;
}

export interface ReplyOutcome {
  outcome: "confirmada" | "cancelada" | "sin_cambios" | "sin_cita";
  appointment?: Appointment;
  reply: { recipient: MessageRecipient; content: MessageContent } | null;
  fallbackText?: string;
}

interface Deps {
  appointments?: IAppointmentRepository;
  patients?: IPatientRepository;
  blocks?: IScheduleBlockRepository;
  notifications?: NotificationService;
  builder?: () => AppointmentMessageBuilder;
  now?: () => Date;
}

export class AppointmentService {
  private readonly appointments: IAppointmentRepository;
  private readonly patients: IPatientRepository;
  private readonly blocks: IScheduleBlockRepository;
  private readonly notifications: NotificationService;
  private readonly builder: () => AppointmentMessageBuilder;
  private readonly now: () => Date;

  constructor(private readonly db: SupabaseClient, deps: Deps = {}) {
    this.appointments = deps.appointments ?? new SupabaseAppointmentRepository(db);
    this.patients = deps.patients ?? new SupabasePatientRepository(db);
    this.blocks = deps.blocks ?? new SupabaseScheduleBlockRepository(db);
    this.notifications = deps.notifications ?? ChannelFactory.createService(db);
    this.builder = deps.builder ?? (() => new AppointmentMessageBuilder());
    this.now = deps.now ?? (() => new Date());
  }

  async schedule(input: ScheduleInput): Promise<ScheduleResult> {
    const duration = input.durationMinutes ?? SLOT_MINUTES;
    const price = input.price ?? 0;
    const repeat = Math.min(Math.max(Math.trunc(input.repeatWeeks ?? 1), 1), 12);

    this.validateSlot(input.date, input.time, duration);
    if (price < 0) throw new AgendaError("El costo no puede ser negativo.");

    const patient = await this.patients.findById(input.patientId);
    if (!patient) throw new AgendaError("El paciente no existe.", 404);
    if (patient.status === "de_alta") {
      throw new AgendaError("El paciente está dado de alta. Cambia su estatus a activo para agendarle.", 409);
    }

    const result: ScheduleResult = { created: [], skipped: [] };
    for (let i = 0; i < repeat; i++) {
      const date = addDays(input.date, i * 7);
      const startsAt = zonedToUtcISO(date, input.time);
      const conflict = await this.findConflict(startsAt, duration);
      if (conflict) {
        if (repeat === 1) throw new AgendaError(conflict, 409);
        result.skipped.push({ date, time: input.time, reason: conflict });
        continue;
      }
      try {
        const created = await this.appointments.create({
          patient_id: patient.id,
          scheduled_at: startsAt,
          duration_minutes: duration,
          price,
        });
        result.created.push(created);
      } catch (err: any) {
        if (err?.code !== "23P01") throw err;
        if (repeat === 1) throw new AgendaError("Ese horario acaba de ocuparse. Elige otro.", 409);
        result.skipped.push({ date, time: input.time, reason: "Horario ocupado" });
      }
    }
    return result;
  }

  async reschedule(id: string, date: string, time: string): Promise<Appointment> {
    const appt = await this.requireAppointment(id);
    if (!stateFor(appt.status).canReschedule) {
      throw new AgendaError(`Una cita ${stateFor(appt.status).label.toLowerCase()} no se puede reagendar.`, 409);
    }
    this.validateSlot(date, time, appt.duration_minutes);
    const startsAt = zonedToUtcISO(date, time);
    const conflict = await this.findConflict(startsAt, appt.duration_minutes, appt.id);
    if (conflict) throw new AgendaError(conflict, 409);
    try {
      return await this.appointments.update(appt.id, {
        scheduled_at: startsAt,
        status: "agendada",
        confirmed_at: null,
        reminder_sent_at: null,
      });
    } catch (err: any) {
      if (err?.code === "23P01") throw new AgendaError("Ese horario acaba de ocuparse. Elige otro.", 409);
      throw err;
    }
  }

  async changeStatus(id: string, target: AppointmentStatus): Promise<Appointment> {
    if (target === "completada") return (await this.complete(id)).appointment;
    const appt = await this.requireAppointment(id);
    this.assertTransition(appt, target);
    const extra: Partial<Appointment> = {};
    if (target === "confirmada") extra.confirmed_at = this.now().toISOString();
    if (target === "agendada") {
      const conflict = await this.findConflict(appt.scheduled_at, appt.duration_minutes, appt.id);
      if (conflict) throw new AgendaError(conflict, 409);
      extra.confirmed_at = null;
    }
    try {
      return await this.appointments.updateStatus(appt.id, target, extra);
    } catch (err: any) {
      if (err?.code === "23P01") throw new AgendaError("Ese horario ya lo ocupa otra cita.", 409);
      throw err;
    }
  }

  async complete(id: string): Promise<{ appointment: Appointment; survey: SendResult[] }> {
    const appt = await this.requireAppointment(id);
    this.assertTransition(appt, "completada");
    const updated = await this.appointments.updateStatus(appt.id, "completada");

    if (Number(appt.price) > 0) {
      const { count } = await this.db
        .from("finance_entries")
        .select("id", { count: "exact", head: true })
        .eq("appointment_id", appt.id);
      if (!count) {
        await this.db.from("finance_entries").insert({
          kind: "ingreso",
          concept: `Sesión · ${appt.patients?.full_name ?? "Paciente"}`,
          amount: appt.price,
          appointment_id: appt.id,
          entry_date: todayInClinic(),
        });
      }
    }

    let survey: SendResult[] = [];
    if (appt.patients) {
      const message = this.builder().forPatient(appt.patients).aboutAppointment(appt).asSurveyInvitation();
      survey = await this.notifications.notify(message.recipient(), message.build());
    }
    return { appointment: updated, survey };
  }

  async sendReminder(id: string, channel: "auto" | "email" | "whatsapp"): Promise<SendResult[]> {
    const appt = await this.requireAppointment(id);
    if (!appt.patients) throw new AgendaError("La cita no tiene paciente.");
    if (!["agendada", "confirmada"].includes(appt.status)) {
      throw new AgendaError("Solo se envían recordatorios de citas activas.", 409);
    }
    const message = this.builder().forPatient(appt.patients).aboutAppointment(appt).asReminder();
    const results =
      channel === "auto"
        ? await this.notifications.notify(message.recipient(), message.build())
        : [await this.notifications.notifyVia(channel, message.recipient(), message.build())];
    if (results.some((r) => r.ok)) await this.appointments.markReminderSent(appt.id);
    return results;
  }

  async manualWhatsAppLink(id: string): Promise<string> {
    const appt = await this.requireAppointment(id);
    if (!appt.patients) throw new AgendaError("La cita no tiene paciente.");
    const content = this.builder().forPatient(appt.patients).aboutAppointment(appt).asReminder().build();
    const url = waMeLink(appt.patients.phone, content.text);
    if (!url) throw new AgendaError("El teléfono del paciente no es válido para WhatsApp.");
    await this.appointments.markReminderSent(appt.id);
    await this.db
      .from("reminder_logs")
      .insert({ appointment_id: appt.id, channel: "whatsapp_manual", status: "enviado", detail: "Enlace wa.me" });
    return url;
  }

  async sendPendingReminders(daysAhead = 1): Promise<Array<{ appointment_id: string; results: SendResult[] }>> {
    const now = this.now();
    const until = dayRangeUtc(addDays(todayInClinic(), daysAhead)).end;
    const pending = await this.appointments.findPendingReminders(now.toISOString(), until);
    const report: Array<{ appointment_id: string; results: SendResult[] }> = [];
    for (const appt of pending) {
      if (!appt.patients) continue;
      const message = this.builder().forPatient(appt.patients).aboutAppointment(appt).asReminder();
      const results = await this.notifications.notify(message.recipient(), message.build());
      if (results.some((r) => r.ok)) await this.appointments.markReminderSent(appt.id);
      report.push({ appointment_id: appt.id, results });
    }
    return report;
  }

  async confirmByToken(token: string): Promise<Appointment> {
    const appt = await this.requireByToken(token);
    if (appt.status === "confirmada") return appt;
    this.assertTransition(appt, "confirmada");
    return this.appointments.updateStatus(appt.id, "confirmada", { confirmed_at: this.now().toISOString() });
  }

  async cancelByToken(token: string): Promise<Appointment> {
    const appt = await this.requireByToken(token);
    if (appt.status === "cancelada") return appt;
    if (new Date(appt.scheduled_at).getTime() <= this.now().getTime()) {
      throw new AgendaError("La cita ya comenzó; comunícate con el consultorio.", 409);
    }
    this.assertTransition(appt, "cancelada");
    const updated = await this.appointments.updateStatus(appt.id, "cancelada");
    await this.notifyDoctorOfCancellation(appt);
    return updated;
  }

  async handleWhatsAppReply(input: { from: string; text?: string | null; payload?: string | null }): Promise<ReplyOutcome> {
    const parsed = parseReply(input);
    let appt: Appointment | null = null;

    if (parsed.token) {
      appt = await this.appointments.findByToken(parsed.token);
    } else {
      const matches = await this.patients.findByPhone(input.from);
      const now = this.now();
      const upcoming = await this.appointments.findUpcomingForPatients(
        matches.map((p) => p.id),
        now.toISOString(),
        new Date(now.getTime() + 7 * 86400000).toISOString()
      );
      appt = upcoming[0] ?? null;
    }

    if (!appt || !appt.patients) {
      return {
        outcome: "sin_cita",
        reply: null,
        fallbackText:
          "Hola. No encontramos una cita próxima con este número. Si necesitas ayuda, comunícate directamente al consultorio.",
      };
    }

    await this.db
      .from("reminder_logs")
      .insert({
        appointment_id: appt.id,
        channel: "whatsapp",
        status: "recibido",
        detail: (input.payload || input.text || "").slice(0, 200),
      })
      .then(
        () => undefined,
        () => undefined
      );

    const current = appt;
    const command = commandFor(parsed.intent);
    let outcome: ReplyOutcome["outcome"];
    try {
      outcome = await command.execute({
        confirm: async () => {
          await this.confirmByToken(current.confirm_token);
        },
        cancel: async () => {
          await this.cancelByToken(current.confirm_token);
        },
      });
    } catch (err) {
      if (!(err instanceof AgendaError)) throw err;
      outcome = "sin_cambios";
    }

    const builder = this.builder().forPatient(current.patients!).aboutAppointment(current);
    if (outcome === "confirmada") builder.asConfirmedReply();
    else if (outcome === "cancelada") builder.asCancelledReply();
    else builder.asHelpReply();

    return {
      outcome,
      appointment: current,
      reply: { recipient: builder.recipient(), content: builder.build() },
    };
  }

  async findConflict(startsAt: string, minutes: number, excludeId?: string): Promise<string | null> {
    const start = new Date(startsAt).getTime();
    const end = start + minutes * 60000;
    const date = zonedParts(startsAt).date;
    const { start: dayStart, end: dayEnd } = dayRangeUtc(date);

    const [sameDay, blocks] = await Promise.all([
      this.appointments.findByDateRange(dayStart, dayEnd),
      this.blocks.findOverlapping(new Date(start).toISOString(), new Date(end).toISOString()),
    ]);

    const clash = sameDay.find((a) => {
      if (a.id === excludeId || !stateFor(a.status).blocksSchedule) return false;
      const aStart = new Date(a.scheduled_at).getTime();
      const aEnd = aStart + (a.duration_minutes || SLOT_MINUTES) * 60000;
      return aStart < end && start < aEnd;
    });
    if (clash) return `Ese horario se empalma con la cita de ${clash.patients?.full_name ?? "otro paciente"}.`;

    const block = blocks[0] as ScheduleBlock | undefined;
    if (block) return `Ese horario está bloqueado${block.reason ? ` (${block.reason})` : ""}.`;
    return null;
  }

  private validateSlot(date: string, time: string, duration: number) {
    if (!isValidDateStr(date) || !isValidTimeStr(time)) throw new AgendaError("Fecha u hora con formato inválido.");
    if (duration < 10 || duration > 240) throw new AgendaError("La duración debe estar entre 10 y 240 minutos.");
    const [hh, mm] = time.split(":").map(Number);
    const minutes = hh * 60 + mm;
    if (minutes < CLINIC_OPEN_HOUR * 60 || minutes >= CLINIC_CLOSE_HOUR * 60) {
      throw new AgendaError("El horario de atención es de 8:00 a. m. a 8:00 p. m.");
    }
    if (new Date(zonedToUtcISO(date, time)).getTime() < this.now().getTime() - 5 * 60000) {
      throw new AgendaError("No se pueden agendar citas en el pasado.");
    }
  }

  private assertTransition(appt: Appointment, target: AppointmentStatus) {
    try {
      stateFor(appt.status).transitionTo(target, { startsAt: new Date(appt.scheduled_at), now: this.now() });
    } catch (err) {
      if (err instanceof InvalidTransitionError) {
        const started = new Date(appt.scheduled_at).getTime() <= this.now().getTime();
        const hint =
          (target === "completada" || target === "no_asistio") && !started
            ? " La cita todavía no empieza."
            : (target === "confirmada" || target === "agendada") && started
              ? " La cita ya pasó."
              : "";
        throw new AgendaError(err.message + hint, 409);
      }
      throw err;
    }
  }

  private async requireAppointment(id: string): Promise<Appointment> {
    const appt = await this.appointments.findById(id);
    if (!appt) throw new AgendaError("La cita no existe.", 404);
    return appt;
  }

  private async requireByToken(token: string): Promise<Appointment> {
    if (!/^[0-9a-f-]{36}$/i.test(token)) throw new AgendaError("Enlace inválido.", 404);
    const appt = await this.appointments.findByToken(token);
    if (!appt) throw new AgendaError("Enlace inválido o cita no encontrada.", 404);
    return appt;
  }

  private async notifyDoctorOfCancellation(appt: Appointment) {
    const to = process.env.DOCTOR_ALERT_EMAIL;
    if (!to || !appt.patients) return;
    const content = this.builder().forPatient(appt.patients).aboutAppointment(appt).asDoctorCancellationNotice().build();
    await new EmailChannel()
      .send({ name: "Consultorio", email: to }, { ...content, appointmentId: undefined })
      .catch(() => undefined);
  }
}
