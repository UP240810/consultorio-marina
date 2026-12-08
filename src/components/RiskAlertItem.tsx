"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import type { SessionSurvey } from "@/types";
import { formatDateTime } from "@/lib/utils/timezone";
import { formatPhone } from "@/lib/utils/phone";
import { useToast } from "@/components/Toast";

export default function RiskAlertItem({ survey }: { survey: SessionSurvey }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(false);

  async function review() {
    setBusy(true);
    const res = await fetch(`/api/surveys/${survey.id}/review`, { method: "POST" });
    setBusy(false);
    if (!res.ok) return toast("No se pudo actualizar la alerta", "risk");
    setGone(true);
    toast("Alerta marcada como atendida", "success");
    router.refresh();
  }

  const p = survey.patients;
  return (
    <motion.li
      initial={false}
      animate={gone ? { opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0 } : { opacity: 1, height: "auto" }}
      className="flex flex-col gap-3 overflow-hidden py-3.5 sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="min-w-0 space-y-1">
        <p className="text-sm text-ink">
          <Link href={`/dashboard/pacientes/${survey.patient_id}`} className="font-semibold hover:underline">
            {p?.full_name ?? "Paciente"}
          </Link>
          <span className="text-ink-muted"> · {formatDateTime(survey.created_at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
        </p>
        {survey.risk_factor_detail && <p className="text-sm text-ink-soft">“{survey.risk_factor_detail}”</p>}
        {p && (
          <p className="text-xs text-ink-muted">
            Paciente: <a className="link" href={`tel:${p.phone}`}>{formatPhone(p.phone)}</a> · Emergencia: {p.emergency_contact_name},{" "}
            <a className="link" href={`tel:${p.emergency_contact_phone}`}>{formatPhone(p.emergency_contact_phone)}</a>
          </p>
        )}
      </div>
      <button type="button" onClick={review} disabled={busy} className="btn-secondary shrink-0 py-1.5 text-xs">
        {busy ? "…" : "Marcar como atendida"}
      </button>
    </motion.li>
  );
}
