"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { AppointmentStatus } from "@/types";
import { contentTransition } from "@/lib/motion";

export default function ConfirmButton({
  token,
  initialStatus,
  started,
}: {
  token: string;
  initialStatus: AppointmentStatus;
  started: boolean;
}) {
  const [status, setStatus] = useState<AppointmentStatus>(initialStatus);
  const [busy, setBusy] = useState<"confirmar" | "cancelar" | null>(null);
  const [askCancel, setAskCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(action: "confirmar" | "cancelar") {
    setBusy(action);
    setError(null);
    const res = await fetch(`/api/confirm/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return setError(data.error || "No se pudo actualizar la cita. Intenta de nuevo o llama al consultorio.");
    setStatus(data.status);
    setAskCancel(false);
  }

  let content: React.ReactNode;
  if (status === "cancelada") {
    content = <Message tone="muted">Esta cita está cancelada. Si quieres reagendar, comunícate con el consultorio.</Message>;
  } else if (status === "completada" || status === "no_asistio" || started) {
    content = <Message tone="muted">Esta cita ya no requiere confirmación.</Message>;
  } else if (status === "confirmada") {
    content = (
      <div className="space-y-4">
        <Message tone="ok">Tu asistencia está confirmada. Te esperamos.</Message>
        <button className="btn-ghost px-0 text-ink-muted" onClick={() => setAskCancel(true)}>
          Ya no puedo asistir
        </button>
      </div>
    );
  } else {
    content = (
      <div className="space-y-3">
        <button className="btn-primary w-full py-2.5" disabled={busy !== null} onClick={() => send("confirmar")}>
          {busy === "confirmar" ? "Confirmando…" : "Confirmar asistencia"}
        </button>
        <button className="btn-secondary w-full" disabled={busy !== null} onClick={() => setAskCancel(true)}>
          No podré asistir
        </button>
      </div>
    );
  }

  return (
    <div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={askCancel ? "ask" : status} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={contentTransition}>
          {askCancel ? (
            <div className="space-y-3">
              <p className="text-sm text-ink-soft">
                ¿Cancelar la cita? El horario quedará libre para otra persona y la psicóloga recibirá un aviso.
              </p>
              <div className="flex gap-2">
                <button className="btn-danger flex-1" disabled={busy !== null} onClick={() => send("cancelar")}>
                  {busy === "cancelar" ? "Cancelando…" : "Sí, cancelar"}
                </button>
                <button className="btn-secondary flex-1" onClick={() => setAskCancel(false)}>
                  Volver
                </button>
              </div>
            </div>
          ) : (
            content
          )}
        </motion.div>
      </AnimatePresence>
      {error && <p className="mt-3 text-sm text-risk">{error}</p>}
    </div>
  );
}

function Message({ tone, children }: { tone: "ok" | "muted"; children: React.ReactNode }) {
  return (
    <p className={`rounded-md px-3.5 py-3 text-sm ${tone === "ok" ? "bg-conf-bg text-conf-text" : "bg-paper text-ink-soft"}`}>
      {children}
    </p>
  );
}
