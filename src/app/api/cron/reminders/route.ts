import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { AppointmentService } from "@/lib/appointments/AppointmentService";
import { errorResponse } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const daysAhead = Math.min(Math.max(Number(process.env.REMINDER_DAYS_AHEAD) || 1, 0), 3);
    const report = await new AppointmentService(getSupabaseAdminClient() as any).sendPendingReminders(daysAhead);
    return NextResponse.json({ processed: report.length, report });
  } catch (err) {
    return errorResponse(err);
  }
}
