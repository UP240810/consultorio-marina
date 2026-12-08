"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { PatientStatus } from "@/types";
import { PATIENT_STATUSES } from "@/lib/patients";
import { formatDateTime } from "@/lib/utils/timezone";
import { formatPhone } from "@/lib/utils/phone";
import Icon from "@/components/Icon";

export interface PatientRow {
  id: string;
  full_name: string;
  phone: string;
  occupation: string | null;
  status: PatientStatus;
  next_appointment: string | null;
}

const STATUS_STYLE: Record<PatientStatus, string> = {
  activo: "bg-conf-bg text-conf-text",
  pausado: "bg-noshow-bg text-noshow-text",
  de_alta: "bg-done-bg text-done-text",
};

function normalize(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export default function PatientList({ patients }: { patients: PatientRow[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<PatientStatus | "todos">("activo");

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    const digits = query.replace(/\D/g, "");
    return patients.filter((p) => {
      if (status !== "todos" && p.status !== status) return false;
      if (!q) return true;
      return normalize(p.full_name).includes(q) || (digits.length >= 3 && p.phone.replace(/\D/g, "").includes(digits));
    });
  }, [patients, query, status]);

  return (
    <div className="card">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <div className="relative min-w-[220px] flex-1">
          <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            className="input-field pl-9"
            placeholder="Buscar por nombre o teléfono"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar paciente"
          />
        </div>
        <div className="flex rounded-md border border-line-strong p-0.5 text-sm">
          {[{ id: "todos" as const, label: "Todos" }, ...PATIENT_STATUSES].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStatus(s.id)}
              className={`rounded-[5px] px-3 py-1 transition-colors ${status === s.id ? "bg-brand-600 text-white" : "text-ink-soft hover:text-ink"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-ink-muted">
          {patients.length === 0 ? "Aún no hay pacientes registrados." : "Ningún paciente coincide con la búsqueda."}
        </p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-ink-muted">
              <th className="px-5 py-2.5 font-medium">Nombre</th>
              <th className="hidden px-3 py-2.5 font-medium md:table-cell">Teléfono</th>
              <th className="hidden px-3 py-2.5 font-medium lg:table-cell">Próxima cita</th>
              <th className="px-5 py-2.5 text-right font-medium">Estatus</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((p) => (
              <tr key={p.id} className="group transition-colors hover:bg-paper/60">
                <td className="px-5 py-3">
                  <Link href={`/dashboard/pacientes/${p.id}`} className="font-medium text-ink group-hover:text-brand-700">
                    {p.full_name}
                  </Link>
                  <p className="text-xs text-ink-muted">{p.occupation || "Ocupación sin registrar"}</p>
                </td>
                <td className="hidden px-3 py-3 tabular-nums text-ink-soft md:table-cell">{formatPhone(p.phone)}</td>
                <td className="hidden px-3 py-3 text-ink-soft lg:table-cell">
                  {p.next_appointment ? (
                    <span className="inline-block first-letter:uppercase">
                      {formatDateTime(p.next_appointment, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    </span>
                  ) : (
                    <span className="text-ink-faint">Sin cita</span>
                  )}
                </td>
                <td className="px-5 py-3 text-right">
                  <span className={`badge ${STATUS_STYLE[p.status]}`}>{PATIENT_STATUSES.find((s) => s.id === p.status)?.label}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
