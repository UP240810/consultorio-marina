import { NextResponse } from "next/server";
import { requireUser, unauthorized } from "@/lib/http";
import { generateDocumentPdf } from "@/lib/pdf/DocumentTemplateFactory";
import type { DocumentRequest } from "@/types";

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return unauthorized();
  const supabase = session.supabase;

  const body = (await request.json().catch(() => ({}))) as DocumentRequest & { patient_id?: string };

  if (!["justificante", "constancia", "permiso_escolar"].includes(body.document_type) || !body.patient_name || !/^\d{4}-\d{2}-\d{2}$/.test(body.period_start || "")) {
    return NextResponse.json({ error: "Faltan datos del documento" }, { status: 400 });
  }

  const pdfBytes = await generateDocumentPdf(body);

  if (body.patient_id) {
    await supabase.from("issued_documents").insert({
      patient_id: body.patient_id,
      document_type: body.document_type,
      period_start: body.period_start,
      period_end: body.period_end || body.period_start,
      diagnosis_text: body.diagnosis_text || null,
      custom_reason: body.custom_reason || null,
    });
  }

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${body.document_type}-${body.patient_name
        .normalize("NFD")
        .replace(/[^\w\s-]/g, "")
        .replace(/\s+/g, "_")}.pdf"`,
    },
  });
}
