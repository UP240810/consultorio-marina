import type { Patient, SessionSurvey } from "@/types";
import { EmailChannel } from "@/lib/notifications/EmailChannel";
import type { NotificationChannel } from "@/lib/notifications/types";
import { escapeHtml } from "@/lib/utils/html";

export interface SurveyObserver {
  onSurveySubmitted(survey: SessionSurvey, patient: Patient): Promise<void>;
}

export class RiskAlertObserver implements SurveyObserver {
  constructor(
    private readonly channel: NotificationChannel = new EmailChannel(),
    private readonly doctorEmail: string | undefined = process.env.DOCTOR_ALERT_EMAIL
  ) {}

  async onSurveySubmitted(survey: SessionSurvey, patient: Patient): Promise<void> {
    if (!survey.risk_factor || !this.doctorEmail) return;
    const detail = survey.risk_factor_detail || "Sin detalle adicional.";
    await this.channel.send(
      { name: "Consultorio", email: this.doctorEmail },
      {
        subject: `Atención: ${patient.full_name} señaló un posible riesgo`,
        text:
          `${patient.full_name} indicó en su encuesta post-sesión que hay algo que pone en riesgo su seguridad.\n` +
          `Detalle: ${detail}\n` +
          `Contacto de emergencia: ${patient.emergency_contact_name}, ${patient.emergency_contact_phone}`,
        html:
          `<p><strong>${escapeHtml(patient.full_name)}</strong> indicó en su encuesta post-sesión que hay algo que pone en riesgo su seguridad.</p>` +
          `<p><strong>Detalle:</strong> ${escapeHtml(detail)}</p>` +
          `<p><strong>Contacto de emergencia:</strong> ${escapeHtml(patient.emergency_contact_name)}, ${escapeHtml(patient.emergency_contact_phone)}</p>` +
          `<p>La alerta queda pendiente en el panel hasta que la marques como atendida.</p>`,
      }
    );
  }
}

export interface SurveyHistory {
  recentReadiness(patientId: string, limit: number): Promise<number[]>;
}

export class DischargeReadinessObserver implements SurveyObserver {
  constructor(
    private readonly history: SurveyHistory,
    private readonly channel: NotificationChannel = new EmailChannel(),
    private readonly doctorEmail: string | undefined = process.env.DOCTOR_ALERT_EMAIL,
    private readonly threshold = 8,
    private readonly streak = 3
  ) {}

  async onSurveySubmitted(survey: SessionSurvey, patient: Patient): Promise<void> {
    if (!this.doctorEmail || survey.risk_factor) return;
    const values = await this.history.recentReadiness(patient.id, this.streak);
    if (values.length < this.streak || values.some((v) => v < this.threshold)) return;
    await this.channel.send(
      { name: "Consultorio", email: this.doctorEmail },
      {
        subject: `${patient.full_name}: posible cierre de proceso`,
        text: `En sus últimas ${this.streak} encuestas, ${patient.full_name} se calificó con ${this.threshold} o más en disposición para concluir la terapia.`,
        html: `<p>En sus últimas ${this.streak} encuestas, <strong>${escapeHtml(patient.full_name)}</strong> se calificó con ${this.threshold} o más en disposición para concluir la terapia. Puede ser buen momento para hablar del cierre del proceso.</p>`,
      }
    );
  }
}

export class SupabaseSurveyHistory implements SurveyHistory {
  constructor(private readonly db: any) {}

  async recentReadiness(patientId: string, limit: number): Promise<number[]> {
    const { data } = await this.db
      .from("session_surveys")
      .select("discharge_readiness")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false })
      .limit(limit);
    return (data ?? []).map((r: { discharge_readiness: number }) => r.discharge_readiness);
  }
}

export class SurveyService {
  private observers: SurveyObserver[] = [];

  subscribe(observer: SurveyObserver): this {
    this.observers.push(observer);
    return this;
  }

  unsubscribe(observer: SurveyObserver): this {
    this.observers = this.observers.filter((o) => o !== observer);
    return this;
  }

  async notifyAll(survey: SessionSurvey, patient: Patient): Promise<void> {
    await Promise.allSettled(this.observers.map((o) => o.onSurveySubmitted(survey, patient)));
  }
}
