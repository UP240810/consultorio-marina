import { NextResponse } from "next/server";
import { SupabasePatientRepository } from "@/lib/repositories/PatientRepository";
import { errorResponse, readJson, requireUser, unauthorized } from "@/lib/http";
import { sanitizePatientInput } from "@/lib/patients";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return unauthorized();
  try {
    const patient = await new SupabasePatientRepository(session.supabase).findById(params.id);
    if (!patient) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    return NextResponse.json({ patient });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return unauthorized();
  const { data, error } = sanitizePatientInput(await readJson(request), true);
  if (error) return NextResponse.json({ error }, { status: 400 });
  try {
    const patient = await new SupabasePatientRepository(session.supabase).update(params.id, data);
    return NextResponse.json({ patient });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return unauthorized();
  try {
    await new SupabasePatientRepository(session.supabase).delete(params.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
