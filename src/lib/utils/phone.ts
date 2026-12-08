const DEFAULT_COUNTRY_CODE = "52";

export function digitsOnly(value: string | null | undefined): string {
  return (value || "").replace(/\D/g, "");
}

export function nationalNumber(value: string | null | undefined): string | null {
  const d = digitsOnly(value);
  if (d.length === 10) return d;
  if (d.length === 12 && d.startsWith("52")) return d.slice(2);
  if (d.length === 13 && d.startsWith("521")) return d.slice(3);
  return null;
}

export function toWhatsAppNumber(
  value: string | null | undefined,
  prefix: string = process.env.WHATSAPP_MX_PREFIX || DEFAULT_COUNTRY_CODE
): string | null {
  const national = nationalNumber(value);
  if (national) return `${prefix}${national}`;
  const d = digitsOnly(value);
  return d.length >= 11 && d.length <= 15 ? d : null;
}

export function samePhone(a: string | null | undefined, b: string | null | undefined): boolean {
  const na = nationalNumber(a) ?? digitsOnly(a);
  const nb = nationalNumber(b) ?? digitsOnly(b);
  return na.length >= 10 && na === nb;
}

export function formatPhone(value: string | null | undefined): string {
  const n = nationalNumber(value);
  if (!n) return value || "";
  return `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
}

export function waMeLink(phone: string | null | undefined, text: string): string | null {
  const number = toWhatsAppNumber(phone, DEFAULT_COUNTRY_CODE);
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
