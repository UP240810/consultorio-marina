import { NextResponse } from "next/server";
import { SupabaseScheduleBlockRepository } from "@/lib/repositories/ScheduleBlockRepository";
import { errorResponse, requireUser, unauthorized } from "@/lib/http";

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return unauthorized();
  try {
    await new SupabaseScheduleBlockRepository(session.supabase).delete(params.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
