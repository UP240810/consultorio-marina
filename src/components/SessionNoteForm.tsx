"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/Toast";

export default function SessionNoteForm({
  patientId,
  sessions,
}: {
  patientId: string;
  sessions: Array<{ id: string; label: string }>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [content, setContent] = useState("");
  const [appointmentId, setAppointmentId] = useState(sessions[0]?.id ?? "");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setLoading(true);
    const res = await fetch("/api/session-notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patient_id: patientId, appointment_id: appointmentId || null, content }),
    });
    setLoading(false);
    if (!res.ok) return toast("No se pudo guardar la nota", "risk");
    setContent("");
    toast("Nota guardada", "success");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      <textarea
        className="input-field"
        rows={4}
        placeholder="Observaciones, intervenciones, acuerdos y tareas para la siguiente sesión."
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select className="input-field w-auto py-1.5 text-[13px]" value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)} aria-label="Sesión">
          <option value="">Sin sesión asociada</option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <button type="submit" disabled={loading || !content.trim()} className="btn-primary py-1.5">
          {loading ? "Guardando…" : "Guardar nota"}
        </button>
      </div>
    </form>
  );
}
