"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Appointment, Patient } from "@/types";
import { buildDaySlots } from "@/lib/utils/schedule";
import { formatDate, todayInClinic } from "@/lib/utils/timezone";
import { useToast } from "@/components/Toast";

interface Skipped {
  date: string;
  time: string;
  reason: string;
}

export default function NewAppointmentForm({
  patients,
  defaultPatientId,
  defaultDate,
  defaultTime,
  reschedule,
}: {
  patients: Patient[];
  defaultPatientId?: string;
  defaultDate?: string;
  defaultTime?: string;
  reschedule?: { id: string; price: number };
}) {
  const router = useRouter();
  const toast = useToast();
  const today = todayInClinic();
  const [patientId, setPatientId] = useState(defaultPatientId || "");
  const [date, setDate] = useState(defaultDate && defaultDate >= today ? defaultDate : today);
  const [time, setTime] = useState(defaultTime || "");
  const [price, setPrice] = useState(reschedule ? String(reschedule.price || "") : "700");
  const [repeat, setRepeat] = useState(1);
  const [dayAppointments, setDayAppointments] = useState<Appointment[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<Skipped[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingSlots(true);
    fetch(`/api/appointments?from=${date}&to=${date}`)
      .then((r) => (r.ok ? r.json() : { appointments: [] }))
      .then((d) => !cancelled && setDayAppointments(d.appointments || []))
      .finally(() => !cancelled && setLoadingSlots(false));
    return () => {
      cancelled = true;
    };
  }, [date]);

  const nowMs = Date.now();
  const others = reschedule ? dayAppointments.filter((a) => a.id !== reschedule.id) : dayAppointments;
  const slots = buildDaySlots(date, others).map((s) => ({ ...s, past: new Date(s.iso).getTime() < nowMs }));
  const selected = slots.find((s) => s.time === time);
  const patient = patients.find((p) => p.id === patientId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSkipped([]);
    if (!patientId || !date || !time) return setError("Selecciona paciente, fecha y hora.");
    if (selected && (selected.taken || selected.past)) return setError("Ese horario ya no está disponible.");
    setLoading(true);

    const res = reschedule
      ? await fetch(`/api/appointments/${reschedule.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, time }),
        })
      : await fetch("/api/appointments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ patient_id: patientId, date, time, price: Number(price) || 0, repeat_weeks: repeat }),
        });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(data.error || "No se pudo guardar la cita.");

    if (!reschedule && data.skipped?.length) {
      setSkipped(data.skipped);
      toast(`Se agendaron ${data.created.length} de ${repeat} citas`, "default");
      router.refresh();
      return;
    }
    toast(reschedule ? "Cita reagendada" : repeat > 1 ? `Se agendaron ${data.created.length} citas` : "Cita agendada", "success");
    router.push(`/dashboard/agenda?vista=semana&fecha=${date}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card divide-y divide-line">
      <div className="space-y-4 p-5">
        <div>
          <label className="field-label" htmlFor="patient">Paciente</label>
          <select id="patient" className="input-field" value={patientId} onChange={(e) => setPatientId(e.target.value)} required disabled={Boolean(reschedule)}>
            <option value="">Selecciona un paciente</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
                {p.status === "pausado" ? " (pausado)" : ""}
              </option>
            ))}
          </select>
          {patient?.status === "pausado" && <p className="field-hint">Este paciente está en pausa; al agendar conviene reactivarlo en su expediente.</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="date">Fecha</label>
            <input id="date" type="date" min={today} className="input-field" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div>
            <label className="field-label" htmlFor="price">Costo de la sesión</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-muted">$</span>
              <input id="price" type="number" min="0" step="50" className="input-field pl-7 tabular-nums" value={price} onChange={(e) => setPrice(e.target.value)} disabled={Boolean(reschedule)} />
            </div>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="field-label mb-0">Horario</span>
            <span className="text-xs text-ink-muted first-letter:uppercase">
              {loadingSlots ? "Cargando…" : formatDate(date, { weekday: "long", day: "numeric", month: "long" })}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
            {slots.map((s) => {
              const disabled = s.taken || s.past;
              const active = time === s.time;
              return (
                <button
                  key={s.time}
                  type="button"
                  disabled={disabled}
                  onClick={() => setTime(s.time)}
                  title={s.taken ? `Ocupado: ${s.appointment?.patients?.full_name ?? "cita"}` : s.past ? "Ya pasó" : `Agendar a las ${s.time}`}
                  className={`rounded-md border px-2 py-2 text-sm tabular-nums transition-colors ${
                    active
                      ? "border-brand-600 bg-brand-600 text-white"
                      : disabled
                        ? "cursor-not-allowed border-line bg-paper text-ink-faint line-through"
                        : "border-line-strong bg-white text-ink hover:border-brand-500"
                  }`}
                >
                  {s.time}
                </button>
              );
            })}
          </div>
        </div>

        {!reschedule && (
          <div>
            <label className="field-label" htmlFor="repeat">Repetir</label>
            <select id="repeat" className="input-field sm:w-64" value={repeat} onChange={(e) => setRepeat(Number(e.target.value))}>
              <option value={1}>Solo esta cita</option>
              {[4, 6, 8, 12].map((n) => (
                <option key={n} value={n}>
                  Cada semana, {n} sesiones
                </option>
              ))}
            </select>
            {repeat > 1 && <p className="field-hint">Las semanas con el horario ocupado o bloqueado se omiten y te las mostramos al final.</p>}
          </div>
        )}
      </div>

      {(error || skipped.length > 0) && (
        <div className="space-y-2 px-5 py-4">
          {error && <p className="text-sm text-risk">{error}</p>}
          {skipped.length > 0 && (
            <div className="text-sm text-ink-soft">
              <p className="font-medium text-ink">No se agendaron estas fechas:</p>
              <ul className="mt-1 list-inside list-disc">
                {skipped.map((s) => (
                  <li key={s.date}>
                    {formatDate(s.date, { weekday: "short", day: "numeric", month: "short" })}: {s.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 bg-paper/50 px-5 py-3">
        <button type="button" onClick={() => router.back()} className="btn-ghost">
          Cancelar
        </button>
        <button type="submit" disabled={loading || !time} className="btn-primary">
          {loading ? "Guardando…" : reschedule ? "Reagendar" : repeat > 1 ? `Agendar ${repeat} citas` : "Agendar cita"}
        </button>
      </div>
    </form>
  );
}
