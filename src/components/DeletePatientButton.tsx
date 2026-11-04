"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/Toast";

/** Baja de paciente (DELETE /api/patients/[id]) con confirmación previa. */
export default function DeletePatientButton({ patientId, name }: { patientId: string; name: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    const ok = window.confirm(
      `¿Eliminar a ${name}? Se borrarán también sus citas, notas, encuestas y documentos. Esta acción no se puede deshacer.`
    );
    if (!ok) return;
    setLoading(true);
    const res = await fetch(`/api/patients/${patientId}`, { method: "DELETE" });
    setLoading(false);
    if (res.ok) {
      toast("Paciente eliminado", "success");
      router.push("/dashboard/pacientes");
      router.refresh();
    } else {
      toast("No se pudo eliminar al paciente", "risk");
    }
  }

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="text-sm px-3 py-2 rounded-xl border border-risk/40 text-risk hover:bg-risk/10 transition-colors"
    >
      {loading ? "Eliminando…" : "Eliminar paciente"}
    </button>
  );
}
