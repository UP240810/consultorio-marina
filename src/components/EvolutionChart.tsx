"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface EvolutionPoint {
  label: string;
  bienestar: number | null;
  alta: number;
  riesgo: boolean;
}

export default function EvolutionChart({ data }: { data: EvolutionPoint[] }) {
  return (
    <div className="h-[220px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
          <CartesianGrid stroke="#E6DDF0" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#716486" }} tickLine={false} axisLine={{ stroke: "#E6DDF0" }} />
          <YAxis domain={[0, 10]} ticks={[0, 5, 10]} tick={{ fontSize: 11, fill: "#716486" }} tickLine={false} axisLine={false} />
          <Tooltip
            contentStyle={{ borderRadius: 6, border: "1px solid #E6DDF0", fontSize: 12 }}
            formatter={(value: number, name: string) => [value?.toFixed?.(1) ?? value, name === "alta" ? "Disposición al alta" : "Bienestar"]}
          />
          <Line type="monotone" dataKey="bienestar" stroke="#62448A" strokeWidth={2} dot={{ r: 3 }} connectNulls />
          <Line
            type="monotone"
            dataKey="alta"
            stroke="#B5643C"
            strokeWidth={2}
            strokeDasharray="4 3"
            dot={(props: any) => (
              <circle
                key={props.key}
                cx={props.cx}
                cy={props.cy}
                r={props.payload.riesgo ? 5 : 3}
                fill={props.payload.riesgo ? "#B5483D" : "#B5643C"}
                stroke="white"
                strokeWidth={1}
              />
            )}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
