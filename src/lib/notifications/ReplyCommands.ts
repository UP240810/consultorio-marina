export type ReplyIntent = "confirmar" | "cancelar" | "desconocido";

export interface ParsedReply {
  intent: ReplyIntent;
  token?: string;
}

const CONFIRM_WORDS = new Set(["si", "sí", "s", "1", "confirmo", "confirmar", "confirmado", "ok", "va", "claro", "asistire", "asistiré"]);
const CANCEL_WORDS = new Set(["no", "n", "2", "cancelar", "cancelo", "cancela", "no puedo", "no podre", "no podré"]);

export function parseReply(input: { text?: string | null; payload?: string | null }): ParsedReply {
  const payload = (input.payload || "").trim();
  const payloadMatch = payload.match(/^(CONFIRMAR|CANCELAR):([0-9a-f-]{36})$/i);
  if (payloadMatch) {
    return {
      intent: payloadMatch[1].toUpperCase() === "CONFIRMAR" ? "confirmar" : "cancelar",
      token: payloadMatch[2].toLowerCase(),
    };
  }

  const normalized = (input.text || payload)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return { intent: "desconocido" };

  const accentless = (w: string) => w.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const has = (set: Set<string>) =>
    [...set].some((w) => normalized === accentless(w) || normalized.startsWith(`${accentless(w)} `));

  if (has(CANCEL_WORDS)) return { intent: "cancelar" };
  if (has(CONFIRM_WORDS)) return { intent: "confirmar" };
  return { intent: "desconocido" };
}

export interface ReplyContext {
  confirm(): Promise<void>;
  cancel(): Promise<void>;
}

export interface ReplyCommand {
  readonly intent: ReplyIntent;
  execute(ctx: ReplyContext): Promise<"confirmada" | "cancelada" | "sin_cambios">;
}

class ConfirmCommand implements ReplyCommand {
  readonly intent = "confirmar" as const;
  async execute(ctx: ReplyContext) {
    await ctx.confirm();
    return "confirmada" as const;
  }
}

class CancelCommand implements ReplyCommand {
  readonly intent = "cancelar" as const;
  async execute(ctx: ReplyContext) {
    await ctx.cancel();
    return "cancelada" as const;
  }
}

class UnknownCommand implements ReplyCommand {
  readonly intent = "desconocido" as const;
  async execute() {
    return "sin_cambios" as const;
  }
}

export function commandFor(intent: ReplyIntent): ReplyCommand {
  if (intent === "confirmar") return new ConfirmCommand();
  if (intent === "cancelar") return new CancelCommand();
  return new UnknownCommand();
}
