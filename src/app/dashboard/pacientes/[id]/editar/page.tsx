import { notFound } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { SupabasePatientRepository } from "@/lib/repositories/PatientRepository";
import PatientForm from "@/components/PatientForm";

export default async function EditarPacientePage({ params }: { params: { id: string } }) {
  const patient = await new SupabasePatientRepository(getSupabaseServerClient()).findById(params.id);
  if (!patient) notFound();
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">Editar expediente</h1>
        <p className="page-subtitle">{patient.full_name}</p>
      </div>
      <PatientForm patient={patient} />
    </div>
  );
}
