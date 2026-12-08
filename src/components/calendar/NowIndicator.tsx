"use client";

import { useEffect, useState } from "react";
import { GRID_END_MIN, GRID_START_MIN, HOUR_PX } from "@/lib/calendar/calendar";
import { zonedParts } from "@/lib/utils/timezone";

export default function NowIndicator({ date }: { date: string }) {
  const [minutes, setMinutes] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => {
      const now = zonedParts(new Date());
      setMinutes(now.date === date ? now.minutesOfDay : null);
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [date]);

  if (minutes === null || minutes < GRID_START_MIN || minutes > GRID_END_MIN) return null;
  const top = ((minutes - GRID_START_MIN) / 60) * HOUR_PX;

  return (
    <div className="pointer-events-none absolute inset-x-0 z-30 transition-[top] duration-700" style={{ top }} aria-hidden>
      <div className="relative h-[2px] bg-clay-500">
        <span className="absolute -left-[5px] -top-[4px] h-2.5 w-2.5 rounded-full bg-clay-500" />
      </div>
    </div>
  );
}
