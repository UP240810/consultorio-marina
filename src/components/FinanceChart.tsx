"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export default function FinanceChart({ data }: { data: Array<{ month: string; ingreso: number; gasto: number }> }) {
  const rows = data.map((d) => ({ ...d, label: MONTHS[Number(d.month.slice(5, 7)) - 1] }));
  return (
    <div className="h-[260px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} barGap={4} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#E6DDF0" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#716486" }} tickLine={false} axisLine={{ stroke: "#E6DDF0" }} />
          <YAxis
            tick={{ fontSize: 11, fill: "#716486" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => (v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`)}
            width={48}
          />
          <Tooltip
            cursor={{ fill: "#F5F1FA" }}
            contentStyle={{ borderRadius: 6, border: "1px solid #E6DDF0", fontSize: 12 }}
            formatter={(v: number, name: string) => [`$${v.toLocaleString("es-MX")}`, name === "ingreso" ? "Ingresos" : "Gastos"]}
          />
          <Bar dataKey="ingreso" fill="#62448A" radius={[3, 3, 0, 0]} maxBarSize={28} />
          <Bar dataKey="gasto" fill="#D7C8E6" radius={[3, 3, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
