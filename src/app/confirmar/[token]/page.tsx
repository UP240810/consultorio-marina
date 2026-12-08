import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { SupabaseAppointmentRepository } from "@/lib/repositories/AppointmentRepository";
import ConfirmButton from "@/components/ConfirmButton";
import PublicShell from "@/components/PublicShell";
import { formatDateTime, formatTime } from "@/lib/utils/timezone";
import { CLINIC } from "@/lib/clinic";

export const dynamic = "force-dynamic";

export default async function ConfirmarCitaPage({ params }: { params: { token: string } }) {
  const valid = /^[0-9a-f-]{36}$/i.test(params.token);
  const appointment = valid
    ? await new SupabaseAppointmentRepository(getSupabaseAdminClient() as any).findByToken(params.token)
    : null;

  if (!appointment) {
    return (
      <PublicShell title="Enlace no válido">
        <p className="text-sm text-ink-soft">
          No encontramos la cita de este enlace. Si crees que es un error, comunícate con el consultorio.
        </p>
      </PublicShell>
    );
  }

  const date = formatDateTime(appointment.scheduled_at, { weekday: "long", day: "numeric", month: "long" });
  const time = formatTime(appointment.scheduled_at);
  const first = appointment.patients?.full_name?.split(" ")[0] ?? "";
  const started = new Date(appointment.scheduled_at).getTime() <= Date.now();

  return (
    <PublicShell title={`Hola, ${first}`} subtitle={`Tu cita con ${CLINIC.doctorShort}`}>
      <dl className="mb-6 grid grid-cols-2 gap-4 border-b border-line pb-5">
        <div>
          <dt className="eyebrow">Fecha</dt>
          <dd className="mt-1 text-[15px] font-medium text-ink first-letter:uppercase">{date}</dd>
        </div>
        <div>
          <dt className="eyebrow">Hora</dt>
          <dd className="mt-1 text-[15px] font-medium text-ink">{time}</dd>
        </div>
      </dl>
      <ConfirmButton token={params.token} initialStatus={appointment.status} started={started} />
    </PublicShell>
  );
}
