import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { SupabaseAppointmentRepository } from "@/lib/repositories/AppointmentRepository";
import type { AppointmentStatus } from "@/types";

const VALID: AppointmentStatus[] = ["agendada", "confirmada", "cancelada", "completada", "no_asistio"];

async function authed() {
  const supabase = getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? supabase : null;
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const supabase = await authed();
  if (!supabase) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const appointment = await new SupabaseAppointmentRepository(supabase).findById(params.id);
    if (!appointment) return NextResponse.json({ error: "No encontrada" }, { status: 404 });
    return NextResponse.json({ appointment });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/** Modificación: cambia el estatus de la cita (cancelar, marcar no asistió, etc.). */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const supabase = await authed();
  if (!supabase) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { status } = await request.json();
  if (!VALID.includes(status)) {
    return NextResponse.json({ error: "Estatus no válido" }, { status: 400 });
  }
  try {
    const appointment = await new SupabaseAppointmentRepository(supabase).updateStatus(params.id, status);
    return NextResponse.json({ appointment });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const supabase = await authed();
  if (!supabase) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    await new SupabaseAppointmentRepository(supabase).delete(params.id);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
