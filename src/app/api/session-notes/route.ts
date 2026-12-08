import { NextResponse } from "next/server";
import { errorResponse, readJson, requireUser, unauthorized } from "@/lib/http";

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return unauthorized();
  const body = await readJson<{ patient_id?: string; appointment_id?: string; content?: string }>(request);
  const content = (body.content || "").trim();
  if (!body.patient_id || !content) {
    return NextResponse.json({ error: "Escribe el contenido de la nota." }, { status: 400 });
  }
  const { data, error } = await session.supabase
    .from("session_notes")
    .insert({ patient_id: body.patient_id, appointment_id: body.appointment_id || null, content })
    .select()
    .single();
  if (error) return errorResponse(error);
  return NextResponse.json({ note: data }, { status: 201 });
}
