import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { SupabaseAppointmentRepository } from "@/lib/repositories/AppointmentRepository";
import SurveyForm from "@/components/SurveyForm";
import PublicShell from "@/components/PublicShell";

export const dynamic = "force-dynamic";

export default async function EncuestaPage({ params }: { params: { appointmentId: string } }) {
  const admin = getSupabaseAdminClient();
  const valid = /^[0-9a-f-]{36}$/i.test(params.appointmentId);
  const appointment = valid ? await new SupabaseAppointmentRepository(admin as any).findByToken(params.appointmentId) : null;

  let answered = false;
  if (appointment) {
    const { count } = await admin
      .from("session_surveys")
      .select("id", { count: "exact", head: true })
      .eq("appointment_id", appointment.id);
    answered = (count ?? 0) > 0;
  }

  if (!appointment) {
    return (
      <PublicShell title="Enlace no válido">
        <p className="text-sm text-ink-soft">Este enlace de encuesta no es válido.</p>
      </PublicShell>
    );
  }
  if (answered) {
    return (
      <PublicShell title="Encuesta respondida">
        <p className="text-sm text-ink-soft">Ya registramos tus respuestas. Gracias por tomarte el tiempo.</p>
      </PublicShell>
    );
  }
  if (appointment.status !== "completada") {
    return (
      <PublicShell title="Encuesta no disponible">
        <p className="text-sm text-ink-soft">La encuesta se habilita cuando termina tu sesión.</p>
      </PublicShell>
    );
  }

  return (
    <PublicShell
      wide
      title="¿Cómo te fue hoy?"
      subtitle="Son seis preguntas breves. Tus respuestas solo las ve tu psicóloga."
    >
      <SurveyForm token={params.appointmentId} patientName={appointment.patients?.full_name || ""} />
    </PublicShell>
  );
}
