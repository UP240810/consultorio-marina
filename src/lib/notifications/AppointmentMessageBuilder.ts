import type { Appointment, Patient } from "@/types";
import { escapeHtml } from "@/lib/utils/html";
import { formatDateTime, formatTime } from "@/lib/utils/timezone";
import { CLINIC } from "@/lib/clinic";
import type { MessageContent, MessageRecipient } from "./types";

type Kind = "recordatorio" | "encuesta" | "confirmada" | "cancelada" | "ayuda" | "aviso_cancelacion";

export class AppointmentMessageBuilder {
  private patient?: Pick<Patient, "full_name" | "email" | "phone"> & { whatsapp_opt_in?: boolean };
  private appointment?: Pick<Appointment, "id" | "scheduled_at" | "confirm_token">;
  private kind: Kind = "recordatorio";

  constructor(private readonly appUrl: string = process.env.NEXT_PUBLIC_APP_URL || "") {}

  forPatient(patient: Pick<Patient, "full_name" | "email" | "phone"> & { whatsapp_opt_in?: boolean }): this {
    this.patient = patient;
    return this;
  }

  aboutAppointment(appointment: Pick<Appointment, "id" | "scheduled_at" | "confirm_token">): this {
    this.appointment = appointment;
    return this;
  }

  asReminder(): this {
    this.kind = "recordatorio";
    return this;
  }

  asSurveyInvitation(): this {
    this.kind = "encuesta";
    return this;
  }

  asConfirmedReply(): this {
    this.kind = "confirmada";
    return this;
  }

  asCancelledReply(): this {
    this.kind = "cancelada";
    return this;
  }

  asHelpReply(): this {
    this.kind = "ayuda";
    return this;
  }

  asDoctorCancellationNotice(): this {
    this.kind = "aviso_cancelacion";
    return this;
  }

  recipient(): MessageRecipient {
    this.assertReady();
    return {
      name: this.patient!.full_name,
      email: this.patient!.email,
      phone: this.patient!.phone,
      whatsappOptIn: this.patient!.whatsapp_opt_in !== false,
    };
  }

  build(): MessageContent {
    this.assertReady();
    const first = this.patient!.full_name.trim().split(/\s+/)[0];
    const date = formatDateTime(this.appointment!.scheduled_at, { weekday: "long", day: "numeric", month: "long" });
    const time = formatTime(this.appointment!.scheduled_at);
    const confirmUrl = `${this.appUrl}/confirmar/${this.appointment!.confirm_token}`;
    const surveyUrl = `${this.appUrl}/encuesta/${this.appointment!.confirm_token}`;
    const base = { appointmentId: this.appointment!.id };

    switch (this.kind) {
      case "recordatorio": {
        const text =
          `Hola ${first}, te recordamos tu cita con ${CLINIC.doctorShort} el ${date} a las ${time}.\n\n` +
          `Confirma o cancela aquí: ${confirmUrl}\n\n` +
          `También puedes responder SI para confirmar o NO para cancelar.`;
        return {
          ...base,
          subject: `Recordatorio de cita: ${date}, ${time}`,
          text,
          html: this.html([
            `Hola ${escapeHtml(first)},`,
            `te recordamos tu cita con ${escapeHtml(CLINIC.doctorShort)} el <strong>${escapeHtml(date)}</strong> a las <strong>${escapeHtml(time)}</strong>.`,
            `<a href="${confirmUrl}" style="${BUTTON}">Confirmar o cancelar</a>`,
            `Si no puedes asistir, avísanos con anticipación para ofrecer el horario a otra persona.`,
          ]),
          template: {
            key: "recordatorio",
            params: [first, date, time, confirmUrl],
            quickReplies: process.env.WHATSAPP_TEMPLATE_BUTTONS === "1"
              ? [`CONFIRMAR:${this.appointment!.confirm_token}`, `CANCELAR:${this.appointment!.confirm_token}`]
              : undefined,
          },
        };
      }
      case "encuesta": {
        const text =
          `Hola ${first}, gracias por tu sesión de hoy. ` +
          `Nos ayudaría mucho que respondas una encuesta breve (2 minutos): ${surveyUrl}`;
        return {
          ...base,
          subject: "¿Cómo te sentiste en tu sesión de hoy?",
          text,
          html: this.html([
            `Hola ${escapeHtml(first)},`,
            `gracias por tu sesión de hoy. Nos ayudaría mucho que respondas una encuesta breve; toma unos dos minutos.`,
            `<a href="${surveyUrl}" style="${BUTTON}">Responder encuesta</a>`,
          ]),
          template: { key: "encuesta", params: [first, surveyUrl] },
        };
      }
      case "confirmada": {
        const text = `Listo, ${first}. Tu cita del ${date} a las ${time} quedó confirmada. Te esperamos.`;
        return { ...base, subject: "Cita confirmada", text, html: this.html([escapeHtml(text)]) };
      }
      case "cancelada": {
        const text =
          `Entendido, ${first}. Cancelamos tu cita del ${date} a las ${time}. ` +
          `Si quieres reagendar, responde a este mensaje o llama al consultorio.`;
        return { ...base, subject: "Cita cancelada", text, html: this.html([escapeHtml(text)]) };
      }
      case "ayuda": {
        const text =
          `Hola ${first}. Para tu cita del ${date} a las ${time} responde SI para confirmar o NO para cancelar. ` +
          `También puedes usar este enlace: ${confirmUrl}`;
        return { ...base, subject: "Tu cita", text, html: this.html([escapeHtml(text)]) };
      }
      case "aviso_cancelacion": {
        const name = this.patient!.full_name;
        const text = `${name} canceló su cita del ${date} a las ${time}. El horario quedó libre en la agenda.`;
        return {
          ...base,
          subject: `Cancelación: ${name}, ${date} ${time}`,
          text,
          html: this.html([escapeHtml(text)]),
        };
      }
    }
  }

  private html(paragraphs: string[]): string {
    const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${p}</p>`).join("");
    return (
      `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#241F2B;max-width:520px">` +
      body +
      `<p style="margin:24px 0 0;font-size:13px;color:#6E6878">${escapeHtml(CLINIC.doctorName)} · ${escapeHtml(CLINIC.city)}</p>` +
      `</div>`
    );
  }

  private assertReady() {
    if (!this.patient || !this.appointment) {
      throw new Error("AppointmentMessageBuilder: faltan paciente o cita");
    }
  }
}

const BUTTON =
  "display:inline-block;background:#62448A;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:600";
