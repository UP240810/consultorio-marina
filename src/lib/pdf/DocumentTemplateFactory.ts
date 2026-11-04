import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { DocumentRequest, DocumentType } from "@/types";

const PURPLE = rgb(0.30, 0.11, 0.58); // #4C1D95
const LILAC = rgb(0.545, 0.361, 0.965); // #8B5CF6
const INK = rgb(0.18, 0.16, 0.24);
const GREY = rgb(0.45, 0.45, 0.5);

const DOCTOR = {
  name: "Psic. Marina Velázquez Tristán",
  specialty: "Psicología Cognitivo-Conductual  |  Terapia Gestalt",
  professionalLicense: "13619201",
  mastersLicense: "9718535",
  city: "Calvillo, Aguascalientes",
};

function formatDateEs(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const meses = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
  ];
  return `${d} de ${meses[m - 1]} de ${y}`;
}

function periodText(req: DocumentRequest): string {
  const single = !req.period_end || req.period_end === req.period_start;
  return single
    ? `el día ${formatDateEs(req.period_start)}`
    : `el periodo comprendido del ${formatDateEs(req.period_start)} al ${formatDateEs(
        req.period_end!
      )}`;
}

function ageText(req: DocumentRequest): string {
  return req.patient_age ? `, de ${req.patient_age} años,` : ",";
}

function wrapText(text: string, font: any, size: number, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(test, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * HERENCIA + ABSTRACCIÓN: clase base abstracta. Implementa el algoritmo común
 * (membrete, título, firma, pie) en `render()` — patrón Template Method — y
 * obliga a cada subclase a definir su `title` y su `buildBody()`.
 */
export abstract class DocumentTemplate {
  protected abstract readonly title: string;
  protected abstract buildBody(req: DocumentRequest): string[];

  async render(req: DocumentRequest): Promise<Uint8Array> {
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([612, 792]); // carta
    const { width, height } = page.getSize();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const boldItalic = await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique);
    // Helvetica no tiene la letra griega Ψ (símbolo de la psicología): se usa la fuente Symbol.
    const symbol = await pdfDoc.embedFont(StandardFonts.Symbol);
  
    const marginX = 64;
    let y = height - 60;
  
    // --- Membrete ---
    page.drawCircle({ x: marginX + 20, y: y - 12, size: 22, color: LILAC });
    page.drawText("\u03A8", {
      x: marginX + 12,
      y: y - 21,
      size: 24,
      font: symbol,
      color: rgb(1, 1, 1),
    });
    page.drawText(DOCTOR.name, {
      x: marginX + 56,
      y: y - 8,
      size: 14,
      font: bold,
      color: PURPLE,
    });
    page.drawText(DOCTOR.specialty, {
      x: marginX + 56,
      y: y - 24,
      size: 9.5,
      font,
      color: INK,
    });
    page.drawText(
      `Cédula Profesional: ${DOCTOR.professionalLicense}    Cédula de Maestría: ${DOCTOR.mastersLicense}`,
      { x: marginX + 56, y: y - 38, size: 9, font, color: GREY }
    );
  
    y -= 56;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: width - marginX, y },
      thickness: 1.5,
      color: PURPLE,
    });
  
    // --- Título ---
    y -= 40;
    const title = this.title;
    const titleSize = 16;
    const titleWidth = bold.widthOfTextAtSize(title, titleSize);
    page.drawText(title, {
      x: (width - titleWidth) / 2,
      y,
      size: titleSize,
      font: bold,
      color: PURPLE,
    });
  
    y -= 20;
    const sub = "A QUIEN CORRESPONDA";
    const subWidth = font.widthOfTextAtSize(sub, 10);
    page.drawText(sub, { x: (width - subWidth) / 2, y, size: 10, font, color: GREY });
  
    // --- Cuerpo ---
    y -= 40;
    const bodySize = 11;
    const maxWidth = width - marginX * 2;
    for (const paragraph of this.buildBody(req)) {
      const lines = wrapText(paragraph, font, bodySize, maxWidth);
      for (const line of lines) {
        page.drawText(line, { x: marginX, y, size: bodySize, font, color: INK });
        y -= bodySize * 1.6;
      }
      y -= bodySize * 0.8;
    }
  
    // --- Cierre y firma ---
    y -= 30;
    page.drawText("Atentamente", { x: marginX, y, size: 11, font: bold, color: INK });
  
    y -= 20;
    const cityLine = `${req.issued_at_city || DOCTOR.city}, a ${formatDateEs(
      new Date().toISOString().slice(0, 10)
    )}.`;
    const cityWidth = font.widthOfTextAtSize(cityLine, 10.5);
    page.drawText(cityLine, {
      x: width - marginX - cityWidth,
      y,
      size: 10.5,
      font,
      color: INK,
    });
  
    // Línea y datos de firma
    const signY = 150;
    page.drawLine({
      start: { x: width / 2 - 110, y: signY },
      end: { x: width / 2 + 110, y: signY },
      thickness: 1,
      color: GREY,
    });
    const nameW = bold.widthOfTextAtSize(DOCTOR.name, 11);
    page.drawText(DOCTOR.name, {
      x: (width - nameW) / 2,
      y: signY - 16,
      size: 11,
      font: bold,
      color: PURPLE,
    });
    const specW = font.widthOfTextAtSize(DOCTOR.specialty, 9);
    page.drawText(DOCTOR.specialty, {
      x: (width - specW) / 2,
      y: signY - 30,
      size: 9,
      font,
      color: INK,
    });
    const licenseLine = `Cédula Profesional: ${DOCTOR.professionalLicense} \u2022 Cédula de Maestría: ${DOCTOR.mastersLicense}`;
    const licenseW = font.widthOfTextAtSize(licenseLine, 8.5);
    page.drawText(licenseLine, {
      x: (width - licenseW) / 2,
      y: signY - 42,
      size: 8.5,
      font,
      color: GREY,
    });
  
    // --- Pie de página ---
    const footer1 = "Documento de carácter confidencial. Válido únicamente para los fines señalados.";
    const footer1W = boldItalic.widthOfTextAtSize(footer1, 8.5);
    page.drawText(footer1, {
      x: (width - footer1W) / 2,
      y: 60,
      size: 8.5,
      font: boldItalic,
      color: GREY,
    });
    const footer2 = `${DOCTOR.city}, México`;
    const footer2W = font.widthOfTextAtSize(footer2, 8.5);
    page.drawText(footer2, { x: (width - footer2W) / 2, y: 48, size: 8.5, font, color: GREY });
    page.drawLine({
      start: { x: marginX, y: 72 },
      end: { x: width - marginX, y: 72 },
      thickness: 0.5,
      color: rgb(0.85, 0.83, 0.92),
    });
    return pdfDoc.save();
  }
}

/** POLIMORFISMO: cada subclase redefine el cuerpo del mismo método abstracto. */
export class JustificanteTemplate extends DocumentTemplate {
  protected readonly title = "JUSTIFICANTE DE ATENCIÓN PSICOLÓGICA";

  protected buildBody(req: DocumentRequest): string[] {
    return [
      `Por medio de la presente, hago constar que el/la paciente ${req.patient_name}${ageText(req)} ` +
        `se encuentra en proceso de atención psicológica y, debido a una situación relacionada ` +
        `con su bienestar emocional, requirió acompañamiento profesional durante ${periodText(req)}.`,
      `Por lo anterior, se extiende el presente justificante para los fines académicos o ` +
        `laborales que a la persona interesada convengan, solicitando atentamente se consideren ` +
        `justificadas sus inasistencias durante el periodo señalado.`,
      req.custom_reason ? `Nota adicional: ${req.custom_reason}` : "",
    ].filter(Boolean);
  }
}

export class ConstanciaTemplate extends DocumentTemplate {
  protected readonly title = "CONSTANCIA DE ASISTENCIA A TERAPIA PSICOLÓGICA";

  protected buildBody(req: DocumentRequest): string[] {
    return [
      `Por medio de la presente, hago constar que el/la paciente ${req.patient_name}${ageText(req)} ` +
        `ha asistido de manera regular a terapia psicológica en este consultorio durante ${periodText(req)}.`,
      req.diagnosis_text ? `Diagnóstico / motivo de atención: ${req.diagnosis_text}.` : "",
      `Se extiende la presente constancia para los fines que a la persona interesada convengan.`,
      req.custom_reason ? `Nota adicional: ${req.custom_reason}` : "",
    ].filter(Boolean);
  }
}

export class PermisoEscolarTemplate extends DocumentTemplate {
  protected readonly title = "PERMISO / SOLICITUD DE JUSTIFICACIÓN ESCOLAR";

  protected buildBody(req: DocumentRequest): string[] {
    return [
      `Por medio de la presente, solicito atentamente se conceda permiso o se justifique la ` +
        `inasistencia del/de la alumno(a) ${req.patient_name}${ageText(req)} durante ${periodText(req)}, debido a que ` +
        `se encuentra bajo atención psicológica en este consultorio.`,
      req.custom_reason ? `Motivo adicional: ${req.custom_reason}` : "",
      `Agradezco de antemano las facilidades que la institución educativa pueda brindar.`,
    ].filter(Boolean);
  }
}

/** Factory Method: decide qué subclase concreta instanciar según el tipo. */
export class DocumentTemplateFactory {
  static create(type: DocumentType): DocumentTemplate {
    switch (type) {
      case "justificante":
        return new JustificanteTemplate();
      case "constancia":
        return new ConstanciaTemplate();
      case "permiso_escolar":
        return new PermisoEscolarTemplate();
    }
  }
}

/** Atajo usado por la API: la ruta no conoce ninguna clase concreta. */
export async function generateDocumentPdf(req: DocumentRequest): Promise<Uint8Array> {
  return DocumentTemplateFactory.create(req.document_type).render(req);
}
