"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PatientStatus } from "@/types";
import { PATIENT_STATUSES } from "@/lib/patients";
import { useToast } from "@/components/Toast";

export default function PatientStatusSelect({ patientId, status }: { patientId: string; status: PatientStatus }) {
  const router = useRouter();
  const toast = useToast();
  const [value, setValue] = useState(status);
  const [busy, setBusy] = useState(false);

  async function change(next: PatientStatus) {
    const previous = value;
    setValue(next);
    setBusy(true);
    const res = await fetch(`/api/patients/${patientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    setBusy(false);
    if (!res.ok) {
      setValue(previous);
      return toast("No se pudo cambiar el estatus", "risk");
    }
    toast(`Estatus: ${PATIENT_STATUSES.find((s) => s.id === next)?.label}`, "success");
    router.refresh();
  }

  return (
    <select
      aria-label="Estatus del paciente"
      className="input-field w-auto py-1.5"
      value={value}
      disabled={busy}
      onChange={(e) => change(e.target.value as PatientStatus)}
    >
      {PATIENT_STATUSES.map((s) => (
        <option key={s.id} value={s.id}>
          {s.label}
        </option>
      ))}
    </select>
  );
}
