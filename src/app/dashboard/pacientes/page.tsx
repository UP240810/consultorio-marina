import Link from "next/link";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { SupabasePatientRepository } from "@/lib/repositories/PatientRepository";
import PatientList, { type PatientRow } from "@/components/PatientList";
import Icon from "@/components/Icon";

export const dynamic = "force-dynamic";

export default async function PacientesPage() {
  const supabase = getSupabaseServerClient();
  const [patients, { data: upcoming }] = await Promise.all([
    new SupabasePatientRepository(supabase).findAll(),
    supabase
      .from("appointments")
      .select("patient_id, scheduled_at")
      .in("status", ["agendada", "confirmada"])
      .gte("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: true }),
  ]);

  const next = new Map<string, string>();
  for (const a of upcoming ?? []) if (!next.has(a.patient_id)) next.set(a.patient_id, a.scheduled_at);

  const rows: PatientRow[] = patients.map((p) => ({
    id: p.id,
    full_name: p.full_name,
    phone: p.phone,
    occupation: p.occupation,
    status: p.status,
    next_appointment: next.get(p.id) ?? null,
  }));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Pacientes</h1>
          <p className="page-subtitle">
            {patients.filter((p) => p.status === "activo").length} activos de {patients.length} registrados
          </p>
        </div>
        <Link href="/dashboard/pacientes/nuevo" className="btn-primary">
          <Icon name="plus" size={16} />
          Nuevo paciente
        </Link>
      </header>
      <PatientList patients={rows} />
    </div>
  );
}
