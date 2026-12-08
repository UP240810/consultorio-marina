import { getSupabaseServerClient } from "@/lib/supabase/server";
import { SupabasePatientRepository } from "@/lib/repositories/PatientRepository";
import DocumentForm from "@/components/DocumentForm";
import { formatDate } from "@/lib/utils/timezone";

export const dynamic = "force-dynamic";

const TYPE_LABELS: Record<string, string> = {
  justificante: "Justificante",
  constancia: "Constancia",
  permiso_escolar: "Permiso escolar",
};

export default async function DocumentosPage({ searchParams }: { searchParams: { paciente?: string } }) {
  const supabase = getSupabaseServerClient();
  const [patients, { data: issued }] = await Promise.all([
    new SupabasePatientRepository(supabase).findAll(),
    supabase
      .from("issued_documents")
      .select("id, document_type, period_start, period_end, created_at, patients(full_name)")
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Documentos</h1>
        <p className="page-subtitle">Justificantes, constancias y permisos escolares en PDF con membrete y cédulas.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <DocumentForm patients={patients} defaultPatientId={searchParams.paciente} />
        <section className="card h-fit">
          <div className="border-b border-line px-5 py-3.5">
            <h2 className="section-title">Emitidos recientemente</h2>
          </div>
          {(issued ?? []).length === 0 ? (
            <p className="px-5 py-5 text-sm text-ink-muted">Todavía no se ha emitido ningún documento.</p>
          ) : (
            <ul className="divide-y divide-line">
              {(issued ?? []).map((d: any) => (
                <li key={d.id} className="px-5 py-2.5 text-sm">
                  <p className="font-medium text-ink">{d.patients?.full_name ?? "Paciente"}</p>
                  <p className="text-xs text-ink-muted">
                    {TYPE_LABELS[d.document_type]} · {formatDate(d.period_start, { day: "numeric", month: "short", year: "numeric" })}
                    {d.period_end && d.period_end !== d.period_start
                      ? ` al ${formatDate(d.period_end, { day: "numeric", month: "short", year: "numeric" })}`
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
