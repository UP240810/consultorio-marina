"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ScheduleBlock } from "@/types";
import { formatTime } from "@/lib/utils/timezone";
import { useToast } from "@/components/Toast";

export default function BlockChip({ block, style }: { block: ScheduleBlock; style: React.CSSProperties }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!window.confirm("¿Quitar este bloqueo de la agenda?")) return;
    setBusy(true);
    const res = await fetch(`/api/blocks/${block.id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) return toast("No se pudo quitar el bloqueo", "risk");
    toast("Bloqueo eliminado", "success");
    router.refresh();
  }

  return (
    <div
      className="group absolute inset-x-1 z-[5] overflow-hidden rounded-[5px] border border-line-strong px-2 py-1 text-[11px] text-ink-muted"
      style={{
        ...style,
        backgroundImage: "repeating-linear-gradient(135deg, #F0EDF0 0 6px, #F8F7F7 6px 12px)",
      }}
      title={block.reason || "Bloqueado"}
    >
      <p className="truncate font-medium text-ink-soft">{block.reason || "Bloqueado"}</p>
      <p className="truncate tabular-nums">
        {formatTime(block.starts_at)} – {formatTime(block.ends_at)}
      </p>
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        className="absolute right-1 top-1 hidden rounded px-1 text-[11px] text-ink-muted hover:bg-white hover:text-risk group-hover:block"
      >
        Quitar
      </button>
    </div>
  );
}
