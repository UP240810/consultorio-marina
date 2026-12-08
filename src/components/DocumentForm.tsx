"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { DocumentType, Patient } from "@/types";
import { todayInClinic } from "@/lib/utils/timezone";
import { useToast } from "@/components/Toast";

const TYPES: Array<{ id: DocumentType; label: string; description: string }> = [
  { id: "justificante", label: "Justificante", description: "Justifica inasistencias escolares o laborales." },
  { id: "constancia", label: "Constancia", description: "Hace constar la asistencia regular a terapia." },
  { id: "permiso_escolar", label: "Permiso escolar", description: "Solicita a la escuela un permiso o justificación." },
];

function ageFrom(birth: string | null): number | undefined {
  if (!birth) return undefined;
  const [y, m, d] = birth.split("-").map(Number);
  const [ty, tm, td] = todayInClinic().split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

export default function DocumentForm({ patients, defaultPatientId }: { patients: Patient[]; defaultPatientId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [patientId, setPatientId] = useState(defaultPatientId || "");
  const [type, setType] = useState<DocumentType>("justificante");
  const [periodStart, setPeriodStart] = useState(todayInClinic());
  const [periodEnd, setPeriodEnd] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const patient = patients.find((p) => p.id === patientId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!patient || !periodStart) return setError("Selecciona un paciente y la fecha.");
    if (periodEnd && periodEnd < periodStart) return setError("La fecha final no puede ser anterior a la inicial.");
    setLoading(true);
    const res = await fetch("/api/pdf/justificante", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patient_id: patient.id,
        patient_name: patient.full_name,
        patient_age: ageFrom(patient.birth_date),
        document_type: type,
        period_start: periodStart,
        period_end: periodEnd || periodStart,
        diagnosis_text: diagnosis || undefined,
        custom_reason: note || undefined,
      }),
    });
    setLoading(false);
    if (!res.ok) return setError("No se pudo generar el documento.");
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `${type}-${patient.full_name.normalize("NFD").replace(/[^\w\s-]/g, "").replace(/\s+/g, "_")}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Documento generado", "success");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card divide-y divide-line">
      <div className="px-5 py-5">
        <span className="field-label">Tipo de documento</span>
        <div className="grid gap-2 sm:grid-cols-3">
          {TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setType(t.id)}
              className={`rounded-md border px-3 py-2.5 text-left transition-colors ${
                type === t.id ? "border-brand-500 bg-brand-50" : "border-line-strong hover:border-brand-300"
              }`}
            >
              <span className={`block text-sm font-medium ${type === t.id ? "text-brand-700" : "text-ink"}`}>{t.label}</span>
              <span className="mt-0.5 block text-xs text-ink-muted">{t.description}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="field-label">Paciente</span>
          <select className="input-field" value={patientId} onChange={(e) => setPatientId(e.target.value)} required>
            <option value="">Selecciona un paciente</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="field-label">Desde</span>
          <input type="date" className="input-field" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} required />
        </label>
        <label className="block">
          <span className="field-label">Hasta</span>
          <input type="date" className="input-field" min={periodStart} value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
          <span className="field-hint block">Déjalo vacío si es un solo día.</span>
        </label>
        {type === "constancia" && (
          <label className="block sm:col-span-2">
            <span className="field-label">Motivo de atención</span>
            <input className="input-field" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
            <span className="field-hint block">Aparece en el documento. Incluye solo lo que el paciente autorizó compartir.</span>
          </label>
        )}
        <label className="block sm:col-span-2">
          <span className="field-label">Nota adicional</span>
          <textarea className="input-field" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>

      <div className="flex items-center justify-between gap-3 bg-paper/50 px-5 py-3">
        <p className="text-sm text-risk">{error}</p>
        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? "Generando…" : "Descargar PDF"}
        </button>
      </div>
    </form>
  );
}
