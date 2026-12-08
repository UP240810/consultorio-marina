import { getSupabaseServerClient } from "@/lib/supabase/server";
import { StatisticsService } from "@/lib/services/StatisticsService";
import FinanceChart from "@/components/FinanceChart";
import FinanceEntryForm from "@/components/FinanceEntryForm";
import StatsRow from "@/components/StatsRow";
import { endOfMonth, formatDate, startOfMonth, todayInClinic } from "@/lib/utils/timezone";

export const dynamic = "force-dynamic";

export default async function FinanzasPage() {
  const supabase = getSupabaseServerClient();
  const stats = new StatisticsService(supabase);
  const today = todayInClinic();

  const [summary, chartData, { data: entries }] = await Promise.all([
    stats.monthSummary(startOfMonth(today), endOfMonth(today)),
    stats.incomeVsExpenseByMonth(6),
    supabase.from("finance_entries").select("*").order("entry_date", { ascending: false }).order("created_at", { ascending: false }).limit(15),
  ]);

  const attended = summary.appointmentsCompleted + summary.appointmentsNoShow;
  const noShowRate = attended ? Math.round((summary.appointmentsNoShow / attended) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Finanzas</h1>
        <p className="page-subtitle first-letter:uppercase">{formatDate(today, { month: "long", year: "numeric" })}</p>
      </div>

      <StatsRow
        items={[
          { label: "Ingresos del mes", value: `$${summary.income.toLocaleString("es-MX")}` },
          { label: "Gastos del mes", value: `$${summary.expenses.toLocaleString("es-MX")}` },
          { label: "Balance", value: `$${summary.balance.toLocaleString("es-MX")}`, tone: summary.balance >= 0 ? "ok" : "risk" },
          {
            label: "Sesiones completadas",
            value: String(summary.appointmentsCompleted),
            hint: `${noShowRate}% de inasistencia · ${summary.appointmentsCancelled} canceladas`,
          },
        ]}
      />

      <section className="card">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-3.5">
          <h2 className="section-title">Últimos seis meses</h2>
          <div className="flex gap-4 text-xs text-ink-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-brand-600" /> Ingresos
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-brand-200" /> Gastos
            </span>
          </div>
        </div>
        <div className="px-3 py-4">
          <FinanceChart data={chartData} />
        </div>
      </section>

      <section className="card">
        <div className="border-b border-line px-5 py-3.5">
          <h2 className="section-title">Movimientos</h2>
          <p className="text-xs text-ink-muted">Las sesiones completadas con costo se registran solas como ingreso.</p>
        </div>
        <div className="border-b border-line px-5 py-4">
          <FinanceEntryForm />
        </div>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-line">
            {(entries ?? []).map((e) => (
              <tr key={e.id}>
                <td className="w-28 px-5 py-2.5 text-xs tabular-nums text-ink-muted">
                  {formatDate(e.entry_date, { day: "numeric", month: "short" })}
                </td>
                <td className="py-2.5 text-ink">
                  {e.concept}
                  {e.appointment_id && <span className="ml-2 text-xs text-ink-faint">automático</span>}
                </td>
                <td className={`px-5 py-2.5 text-right tabular-nums ${e.kind === "ingreso" ? "text-ok" : "text-ink-soft"}`}>
                  {e.kind === "ingreso" ? "+" : "−"}${Number(e.amount).toLocaleString("es-MX")}
                </td>
              </tr>
            ))}
            {(entries ?? []).length === 0 && (
              <tr>
                <td className="px-5 py-5 text-sm text-ink-muted">Sin movimientos registrados.</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
