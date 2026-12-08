import { notFound } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { SupabasePatientRepository } from "@/lib/repositories/PatientRepository";
import { SupabaseAppointmentRepository } from "@/lib/repositories/AppointmentRepository";
import NewAppointmentForm from "@/components/NewAppointmentForm";
import { formatDateTime, formatTime } from "@/lib/utils/timezone";

export const dynamic = "force-dynamic";

export default async function NuevaCitaPage({
  searchParams,
}: {
  searchParams: { paciente?: string; fecha?: string; hora?: string; reagendar?: string };
}) {
  const supabase = getSupabaseServerClient();
  const [patients, reschedule] = await Promise.all([
    new SupabasePatientRepository(supabase).findAll(),
    searchParams.reagendar ? new SupabaseAppointmentRepository(supabase).findById(searchParams.reagendar) : null,
  ]);
  if (searchParams.reagendar && !reschedule) notFound();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="page-title">{reschedule ? "Reagendar cita" : "Agendar cita"}</h1>
        <p className="page-subtitle">
          {reschedule
            ? `${reschedule.patients?.full_name} · actualmente el ${formatDateTime(reschedule.scheduled_at, {
                weekday: "long",
                day: "numeric",
                month: "long",
              })} a las ${formatTime(reschedule.scheduled_at)}`
            : "Sesiones de 50 minutos entre 8:00 a. m. y 8:00 p. m."}
        </p>
      </div>
      <NewAppointmentForm
        patients={patients.filter((p) => p.status !== "de_alta" || p.id === searchParams.paciente)}
        defaultPatientId={reschedule?.patient_id ?? searchParams.paciente}
        defaultDate={searchParams.fecha}
        defaultTime={searchParams.hora}
        reschedule={reschedule ? { id: reschedule.id, price: Number(reschedule.price) } : undefined}
      />
    </div>
  );
}
