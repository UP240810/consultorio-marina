"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Patient, PatientStatus } from "@/types";
import { PATIENT_STATUSES } from "@/lib/patients";
import { useToast } from "@/components/Toast";

export default function PatientForm({ patient }: { patient?: Patient }) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({
    full_name: patient?.full_name ?? "",
    birth_date: patient?.birth_date ?? "",
    occupation: patient?.occupation ?? "",
    phone: patient?.phone ?? "",
    email: patient?.email ?? "",
    emergency_contact_name: patient?.emergency_contact_name ?? "",
    emergency_contact_phone: patient?.emergency_contact_phone ?? "",
    current_medication: patient?.current_medication ?? "",
    intake_notes: patient?.intake_notes ?? "",
    status: (patient?.status ?? "activo") as PatientStatus,
    whatsapp_opt_in: patient?.whatsapp_opt_in ?? true,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch(patient ? `/api/patients/${patient.id}` : "/api/patients", {
      method: patient ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(data.error || "No se pudo guardar.");
    toast(patient ? "Cambios guardados" : "Paciente registrado", "success");
    router.push(`/dashboard/pacientes/${patient?.id ?? data.patient.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card divide-y divide-line">
      <Section title="Datos generales">
        <Field label="Nombre completo *" className="sm:col-span-2">
          <input className="input-field" required value={form.full_name} onChange={set("full_name")} autoComplete="off" />
        </Field>
        <Field label="Fecha de nacimiento">
          <input type="date" className="input-field" value={form.birth_date} onChange={set("birth_date")} />
        </Field>
        <Field label="Ocupación">
          <input className="input-field" value={form.occupation} onChange={set("occupation")} />
        </Field>
        {patient && (
          <Field label="Estatus">
            <select className="input-field" value={form.status} onChange={set("status")}>
              {PATIENT_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
        )}
      </Section>

      <Section title="Contacto">
        <Field label="Teléfono celular *" hint="10 dígitos. Se usa para WhatsApp.">
          <input className="input-field tabular-nums" required inputMode="tel" value={form.phone} onChange={set("phone")} placeholder="449 123 4567" />
        </Field>
        <Field label="Correo" hint="Opcional, para recordatorios por correo.">
          <input type="email" className="input-field" value={form.email} onChange={set("email")} />
        </Field>
        <label className="flex items-start gap-2.5 text-sm text-ink-soft sm:col-span-2">
          <input
            type="checkbox"
            className="mt-0.5 accent-brand-600"
            checked={form.whatsapp_opt_in}
            onChange={(e) => setForm((f) => ({ ...f, whatsapp_opt_in: e.target.checked }))}
          />
          <span>
            Autoriza recibir recordatorios y confirmaciones de cita por WhatsApp.
            <span className="block text-xs text-ink-muted">WhatsApp exige el consentimiento del paciente para mensajes automáticos.</span>
          </span>
        </label>
      </Section>

      <Section title="Contacto de emergencia">
        <Field label="Nombre *">
          <input className="input-field" required value={form.emergency_contact_name} onChange={set("emergency_contact_name")} />
        </Field>
        <Field label="Teléfono *">
          <input className="input-field tabular-nums" required inputMode="tel" value={form.emergency_contact_phone} onChange={set("emergency_contact_phone")} />
        </Field>
      </Section>

      <Section title="Información clínica">
        <Field label="Medicación actual" className="sm:col-span-2">
          <input className="input-field" value={form.current_medication} onChange={set("current_medication")} placeholder="Ninguna" />
        </Field>
        <Field label="Motivo de consulta y notas de admisión" className="sm:col-span-2">
          <textarea className="input-field" rows={4} value={form.intake_notes} onChange={set("intake_notes")} />
        </Field>
      </Section>

      <div className="flex items-center justify-between gap-3 bg-paper/50 px-5 py-3">
        <p className="text-sm text-risk">{error}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => router.back()} className="btn-ghost">
            Cancelar
          </button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? "Guardando…" : patient ? "Guardar cambios" : "Registrar paciente"}
          </button>
        </div>
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-x-4 gap-y-4 px-5 py-5 sm:grid-cols-2">
      <legend className="sr-only">{title}</legend>
      <p className="section-title sm:col-span-2">{title}</p>
      {children}
    </fieldset>
  );
}

function Field({ label, hint, className = "", children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint block">{hint}</span>}
    </label>
  );
}
