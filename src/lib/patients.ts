import type { Patient, PatientStatus } from "@/types";
import { nationalNumber } from "@/lib/utils/phone";

export const PATIENT_STATUSES: Array<{ id: PatientStatus; label: string }> = [
  { id: "activo", label: "Activo" },
  { id: "pausado", label: "Pausado" },
  { id: "de_alta", label: "De alta" },
];

export function patientStatusLabel(status: PatientStatus): string {
  return PATIENT_STATUSES.find((s) => s.id === status)?.label ?? status;
}

type Editable = Pick<
  Patient,
  | "full_name"
  | "birth_date"
  | "occupation"
  | "phone"
  | "email"
  | "emergency_contact_name"
  | "emergency_contact_phone"
  | "current_medication"
  | "intake_notes"
  | "status"
  | "whatsapp_opt_in"
>;

export function sanitizePatientInput(body: Record<string, unknown>, partial: boolean): { data: Partial<Editable>; error?: string } {
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const data: Partial<Editable> = {};
  const required: Array<keyof Editable> = ["full_name", "phone", "emergency_contact_name", "emergency_contact_phone"];
  const labels: Record<string, string> = {
    full_name: "nombre completo",
    phone: "teléfono",
    emergency_contact_name: "contacto de emergencia",
    emergency_contact_phone: "teléfono de emergencia",
  };

  for (const key of ["full_name", "occupation", "phone", "email", "emergency_contact_name", "emergency_contact_phone", "current_medication", "intake_notes"] as const) {
    if (!(key in body)) continue;
    const value = text(body[key]);
    (data as Record<string, string | null>)[key] = value || null;
  }
  if ("birth_date" in body) {
    const v = text(body.birth_date);
    data.birth_date = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  }
  if ("status" in body && PATIENT_STATUSES.some((s) => s.id === body.status)) {
    data.status = body.status as PatientStatus;
  }
  if ("whatsapp_opt_in" in body) data.whatsapp_opt_in = body.whatsapp_opt_in === true;

  for (const key of required) {
    if (partial && !(key in body)) continue;
    if (!data[key]) return { data, error: `Falta el ${labels[key]}.` };
  }
  for (const key of ["phone", "emergency_contact_phone"] as const) {
    if (data[key] && !nationalNumber(data[key] as string)) {
      return { data, error: `El ${labels[key]} debe tener 10 dígitos.` };
    }
  }
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    return { data, error: "El correo no es válido." };
  }
  return { data };
}
