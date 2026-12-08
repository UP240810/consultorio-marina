"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useToast } from "@/components/Toast";

export default function BlockForm({ defaultDate }: { defaultDate: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [allDay, setAllDay] = useState(false);
  const [form, setForm] = useState({ date: defaultDate, end_date: defaultDate, from: "13:00", to: "15:00", reason: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        allDay
          ? { date: form.date, end_date: form.end_date, from: "00:00", to: "23:59", reason: form.reason }
          : { date: form.date, from: form.from, to: form.to, reason: form.reason }
      ),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "No se pudo bloquear el horario");
    toast("Horario bloqueado", "success");
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-ink"
      >
        Bloquear horario
        <span className={`text-ink-faint transition-transform ${open ? "rotate-45" : ""}`}>+</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.form
            onSubmit={submit}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="space-y-3 border-t border-line px-4 pb-4 pt-3">
              <label className="flex items-center gap-2 text-[13px] text-ink-soft">
                <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="accent-brand-600" />
                Días completos (vacaciones, congreso)
              </label>
              <div className={`grid gap-2 ${allDay ? "grid-cols-2" : "grid-cols-1"}`}>
                <div>
                  <label className="field-label">{allDay ? "Desde" : "Fecha"}</label>
                  <input type="date" required className="input-field" value={form.date} onChange={set("date")} />
                </div>
                {allDay && (
                  <div>
                    <label className="field-label">Hasta</label>
                    <input type="date" required min={form.date} className="input-field" value={form.end_date} onChange={set("end_date")} />
                  </div>
                )}
              </div>
              {!allDay && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="field-label">De</label>
                    <input type="time" required className="input-field" value={form.from} onChange={set("from")} />
                  </div>
                  <div>
                    <label className="field-label">A</label>
                    <input type="time" required className="input-field" value={form.to} onChange={set("to")} />
                  </div>
                </div>
              )}
              <div>
                <label className="field-label">Motivo</label>
                <input className="input-field" maxLength={120} placeholder="Supervisión, comida, curso…" value={form.reason} onChange={set("reason")} />
              </div>
              {error && <p className="text-xs text-risk">{error}</p>}
              <button type="submit" disabled={busy} className="btn-secondary w-full">
                {busy ? "Guardando…" : "Bloquear"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
