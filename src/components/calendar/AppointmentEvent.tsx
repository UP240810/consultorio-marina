"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import type { Appointment, AppointmentStatus } from "@/types";
import { STATUS_META, shortName } from "@/lib/calendar/calendar";
import { stateFor } from "@/lib/appointments/AppointmentState";
import { formatDateTime, formatTime, formatTime24 } from "@/lib/utils/timezone";
import { formatPhone } from "@/lib/utils/phone";
import { popoverMotion } from "@/lib/motion";
import { useToast } from "@/components/Toast";
import Icon from "@/components/Icon";

type Variant = "block" | "pill";

const ACTION_LABELS: Partial<Record<AppointmentStatus, string>> = {
  confirmada: "Confirmar",
  completada: "Finalizar sesión",
  no_asistio: "No asistió",
  cancelada: "Cancelar",
  agendada: "Reactivar",
};

export default function AppointmentEvent({
  appt,
  variant = "block",
  style,
  compact = false,
  popoverUp = false,
  popoverRight = false,
  whatsappApi = false,
  showTime = true,
}: {
  appt: Appointment;
  variant?: Variant;
  style?: React.CSSProperties;
  compact?: boolean;
  popoverUp?: boolean;
  popoverRight?: boolean;
  whatsappApi?: boolean;
  showTime?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const toast = useToast();
  const meta = STATUS_META[appt.status];
  const endIso = new Date(new Date(appt.scheduled_at).getTime() + appt.duration_minutes * 60000).toISOString();
  const start = formatTime(appt.scheduled_at);
  const end = formatTime(endIso);
  const shortRange = `${formatTime24(appt.scheduled_at)}–${formatTime24(endIso)}`;
  const name = appt.patients?.full_name ?? "Paciente";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const state = stateFor(appt.status);
  const transitions = open
    ? state.availableTransitions({ startsAt: new Date(appt.scheduled_at), now: new Date() })
    : [];
  const canRemind = (appt.status === "agendada" || appt.status === "confirmada") && new Date(appt.scheduled_at) > new Date();

  async function call(label: string, method: "POST" | "PATCH", url: string, body: unknown, okMsg: string) {
    setBusy(label);
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      toast(data.error || "No se pudo actualizar la cita", "risk");
      return null;
    }
    toast(okMsg, "success");
    return data;
  }

  async function transition(target: AppointmentStatus) {
    const ok =
      target === "completada"
        ? await call(target, "POST", `/api/appointments/${appt.id}/complete`, {}, "Sesión finalizada. Se envió la encuesta.")
        : await call(target, "PATCH", `/api/appointments/${appt.id}`, { status: target }, `Cita: ${STATUS_META[target].label.toLowerCase()}`);
    if (ok) {
      setOpen(false);
      router.refresh();
    }
  }

  async function remindManual() {
    const win = window.open("about:blank", "_blank");
    const data = await call("manual", "POST", `/api/appointments/${appt.id}/reminder`, { channel: "manual" }, "Abriendo WhatsApp");
    if (data?.url && win) win.location.href = data.url;
    else win?.close();
    router.refresh();
  }

  async function remindApi(channel: "whatsapp" | "email") {
    const data = await call(channel, "POST", `/api/appointments/${appt.id}/reminder`, { channel }, "Recordatorio enviado");
    if (data) router.refresh();
  }

  return (
    <div
      ref={ref}
      className={variant === "block" ? "absolute" : "relative"}
      style={{ ...style, ...(open ? { zIndex: 60 } : {}) }}
    >
      {variant === "block" ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className={`h-full w-full overflow-hidden rounded-[5px] px-2 py-1 text-left text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 ${meta.block}`}
          title={`${name} · ${start}–${end} · ${meta.label}`}
        >
          <span className="block truncate font-medium">{compact ? shortName(name) : name}</span>
          <span className="block truncate tabular-nums opacity-80">{compact ? shortRange : `${start} – ${end}`}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className={`flex w-full items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-left text-[11.5px] hover:bg-white ${
            appt.status === "cancelada" ? "text-ink-faint line-through" : "text-ink"
          }`}
          title={`${name} · ${start} · ${meta.label}`}
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dot}`} />
          {showTime && <span className="tabular-nums text-ink-muted">{formatTime24(appt.scheduled_at)}</span>}
          <span className="truncate">{showTime ? shortName(name) : name}</span>
        </button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label={`Cita de ${name}`}
            {...popoverMotion}
            style={{ transformOrigin: `${popoverRight ? "right" : "left"} ${popoverUp ? "bottom" : "top"}` }}
            className={`absolute z-50 w-[300px] rounded-card border border-line bg-white p-4 text-sm text-ink shadow-pop ${
              popoverUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
            } ${popoverRight ? "right-0" : "left-0"}`}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-ink">{name}</p>
                <p className="text-ink-muted first-letter:uppercase">
                  {formatDateTime(appt.scheduled_at, { weekday: "long", day: "numeric", month: "long" })}
                </p>
                <p className="tabular-nums text-ink-muted">
                  {start} – {end}
                </p>
              </div>
              <span className={`badge shrink-0 ${meta.pill}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                {meta.label}
              </span>
            </div>

            <dl className="mb-4 grid grid-cols-[88px_1fr] gap-y-1 text-[13px]">
              {appt.patients?.phone && (
                <>
                  <dt className="text-ink-muted">Teléfono</dt>
                  <dd>
                    <a className="link" href={`tel:${appt.patients.phone}`}>
                      {formatPhone(appt.patients.phone)}
                    </a>
                  </dd>
                </>
              )}
              {Number(appt.price) > 0 && (
                <>
                  <dt className="text-ink-muted">Costo</dt>
                  <dd className="tabular-nums">${Number(appt.price).toLocaleString("es-MX")}</dd>
                </>
              )}
              <dt className="text-ink-muted">Recordatorio</dt>
              <dd>{appt.reminder_sent_at ? "Enviado" : "Pendiente"}</dd>
            </dl>

            {transitions.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {transitions.map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={busy !== null}
                    onClick={() => transition(t)}
                    className={
                      t === "completada"
                        ? "btn-primary px-3 py-1.5 text-xs"
                        : t === "cancelada"
                          ? "btn-danger px-3 py-1.5 text-xs"
                          : "btn-secondary px-3 py-1.5 text-xs"
                    }
                  >
                    {busy === t ? "…" : ACTION_LABELS[t]}
                  </button>
                ))}
              </div>
            )}

            {canRemind && (
              <div className="mt-3 border-t border-line pt-3">
                <p className="eyebrow mb-2">Enviar recordatorio</p>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" disabled={busy !== null} onClick={remindManual} className="btn-secondary px-2.5 py-1.5 text-xs">
                    <Icon name="whatsapp" size={14} className="text-conf-dot" />
                    {busy === "manual" ? "…" : "WhatsApp"}
                  </button>
                  {whatsappApi && (
                    <button type="button" disabled={busy !== null} onClick={() => remindApi("whatsapp")} className="btn-secondary px-2.5 py-1.5 text-xs">
                      {busy === "whatsapp" ? "…" : "WhatsApp automático"}
                    </button>
                  )}
                  {appt.patients?.email && (
                    <button type="button" disabled={busy !== null} onClick={() => remindApi("email")} className="btn-secondary px-2.5 py-1.5 text-xs">
                      <Icon name="mail" size={14} className="text-ink-muted" />
                      {busy === "email" ? "…" : "Correo"}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[13px]">
              <Link href={`/dashboard/pacientes/${appt.patient_id}`} className="link">
                Ver expediente
              </Link>
              {state.canReschedule && new Date(appt.scheduled_at) > new Date() && (
                <Link href={`/dashboard/citas/nueva?reagendar=${appt.id}`} className="link">
                  Reagendar
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
