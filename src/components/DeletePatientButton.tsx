"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/Toast";

export default function DeletePatientButton({ patientId, name }: { patientId: string; name: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    const typed = window.prompt(
      `Esto borra a ${name} junto con sus citas, notas, encuestas y documentos. No se puede deshacer.\n\nEscribe ELIMINAR para continuar.`
    );
    if (typed?.trim().toUpperCase() !== "ELIMINAR") return;
    setLoading(true);
    const res = await fetch(`/api/patients/${patientId}`, { method: "DELETE" });
    setLoading(false);
    if (!res.ok) return toast("No se pudo eliminar al paciente", "risk");
    toast("Paciente eliminado", "success");
    router.push("/dashboard/pacientes");
    router.refresh();
  }

  return (
    <button onClick={handleDelete} disabled={loading} className="text-[13px] text-ink-muted hover:text-risk">
      {loading ? "Eliminando…" : "Eliminar expediente"}
    </button>
  );
}
