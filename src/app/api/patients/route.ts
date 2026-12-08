import { NextResponse } from "next/server";
import { SupabasePatientRepository } from "@/lib/repositories/PatientRepository";
import { errorResponse, readJson, requireUser, unauthorized } from "@/lib/http";
import { sanitizePatientInput } from "@/lib/patients";

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return unauthorized();
  const { data, error } = sanitizePatientInput(await readJson(request), false);
  if (error) return NextResponse.json({ error }, { status: 400 });
  try {
    const patient = await new SupabasePatientRepository(session.supabase).create({
      full_name: data.full_name!,
      birth_date: data.birth_date ?? null,
      occupation: data.occupation ?? null,
      phone: data.phone!,
      email: data.email ?? null,
      emergency_contact_name: data.emergency_contact_name!,
      emergency_contact_phone: data.emergency_contact_phone!,
      current_medication: data.current_medication ?? null,
      intake_notes: data.intake_notes ?? null,
      status: "activo",
      whatsapp_opt_in: data.whatsapp_opt_in ?? true,
    });
    return NextResponse.json({ patient }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function GET() {
  const session = await requireUser();
  if (!session) return unauthorized();
  try {
    const patients = await new SupabasePatientRepository(session.supabase).findAll();
    return NextResponse.json({ patients });
  } catch (err) {
    return errorResponse(err);
  }
}
