"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { todayInClinic } from "@/lib/utils/timezone";
import { useToast } from "@/components/Toast";

export default function FinanceEntryForm() {
  const router = useRouter();
  const toast = useToast();
  const [kind, setKind] = useState<"ingreso" | "gasto">("gasto");
  const [concept, setConcept] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayInClinic());
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!concept.trim() || !(Number(amount) > 0)) return toast("Escribe un concepto y un monto mayor a cero", "risk");
    setLoading(true);
    const res = await fetch("/api/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, concept, amount: Number(amount), entry_date: date }),
    });
    setLoading(false);
    if (!res.ok) return toast("No se pudo registrar el movimiento", "risk");
    setConcept("");
    setAmount("");
    toast(kind === "ingreso" ? "Ingreso registrado" : "Gasto registrado", "success");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-[140px_minmax(0,1fr)_140px_150px_auto] sm:items-end">
      <label className="block">
        <span className="field-label">Tipo</span>
        <select className="input-field" value={kind} onChange={(e) => setKind(e.target.value as "ingreso" | "gasto")}>
          <option value="gasto">Gasto</option>
          <option value="ingreso">Ingreso</option>
        </select>
      </label>
      <label className="block">
        <span className="field-label">Concepto</span>
        <input className="input-field" value={concept} maxLength={120} onChange={(e) => setConcept(e.target.value)} placeholder="Renta, material, sesión particular…" />
      </label>
      <label className="block">
        <span className="field-label">Monto</span>
        <input type="number" min="0" step="0.01" className="input-field tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <label className="block">
        <span className="field-label">Fecha</span>
        <input type="date" className="input-field" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <button type="submit" disabled={loading} className="btn-primary">
        {loading ? "Guardando…" : "Registrar"}
      </button>
    </form>
  );
}
