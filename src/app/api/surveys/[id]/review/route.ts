import { NextResponse } from "next/server";
import { errorResponse, requireUser, unauthorized } from "@/lib/http";

export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return unauthorized();
  const { data, error } = await session.supabase
    .from("session_surveys")
    .update({ reviewed_at: new Date().toISOString() })
    .eq("id", params.id)
    .select("id, reviewed_at")
    .single();
  if (error) return errorResponse(error);
  return NextResponse.json({ survey: data });
}
