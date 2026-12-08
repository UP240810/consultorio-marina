import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import SidebarNav from "@/components/SidebarNav";
import SignOutButton from "@/components/SignOutButton";
import { CLINIC } from "@/lib/clinic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const { count } = await supabase
    .from("session_surveys")
    .select("id", { count: "exact", head: true })
    .eq("risk_factor", true)
    .is("reviewed_at", null);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <div className="bg-brand-900 text-white">
      <aside className="flex flex-col gap-6 px-4 py-5 lg:sticky lg:top-0 lg:h-screen">
        <div className="flex items-center gap-2.5 px-1">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-white font-display text-lg leading-none text-brand-700">Ψ</span>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-white">Consultorio</p>
            <p className="text-xs text-brand-200">Marina Velázquez</p>
          </div>
        </div>
        <SidebarNav alerts={count ?? 0} />
        <div className="mt-auto hidden space-y-3 border-t border-white/10 pt-4 lg:block">
          <div className="px-1 text-xs leading-relaxed text-brand-200">
            <p className="font-medium text-white">{CLINIC.doctorName}</p>
            <p>Céd. prof. {CLINIC.professionalLicense}</p>
          </div>
          <SignOutButton />
        </div>
      </aside>
      </div>
      <main className="min-w-0 px-5 py-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
