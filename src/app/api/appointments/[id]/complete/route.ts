import { NextResponse } from "next/server";
import { AppointmentService } from "@/lib/appointments/AppointmentService";
import { errorResponse, requireUser, unauthorized } from "@/lib/http";

export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return unauthorized();
  try {
    const result = await new AppointmentService(session.supabase).complete(params.id);
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
