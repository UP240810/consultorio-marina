import PatientForm from "@/components/PatientForm";

export default function NuevoPacientePage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">Nuevo paciente</h1>
        <p className="page-subtitle">Los campos marcados con * son obligatorios.</p>
      </div>
      <PatientForm />
    </div>
  );
}
