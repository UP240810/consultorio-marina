import { NextResponse } from "next/server";
import { errorResponse, readJson, requireUser, unauthorized } from "@/lib/http";
import { isValidDateStr, todayInClinic } from "@/lib/utils/timezone";

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return unauthorized();
  const body = await readJson<{ kind?: string; concept?: string; amount?: number; entry_date?: string }>(request);
  const amount = Number(body.amount);
  const concept = (body.concept || "").trim();
  if ((body.kind !== "ingreso" && body.kind !== "gasto") || !concept || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Indica tipo, concepto y un monto mayor a cero." }, { status: 400 });
  }
  const { data, error } = await session.supabase
    .from("finance_entries")
    .insert({
      kind: body.kind,
      concept: concept.slice(0, 120),
      amount,
      entry_date: isValidDateStr(body.entry_date) ? body.entry_date : todayInClinic(),
    })
    .select()
    .single();
  if (error) return errorResponse(error);
  return NextResponse.json({ entry: data }, { status: 201 });
}
