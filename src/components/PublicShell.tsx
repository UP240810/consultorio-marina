import { CLINIC } from "@/lib/clinic";

export default function PublicShell({
  title,
  subtitle,
  children,
  wide = false,
}: {
  title?: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <main className="flex min-h-screen flex-col bg-paper">
      <header className="flex items-center gap-2.5 bg-brand-900 px-6 py-4 sm:px-10">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-white font-display text-lg leading-none text-brand-700">Ψ</span>
        <span className="text-sm font-semibold text-white">Consultorio Marina Velázquez</span>
      </header>
      <div className="flex flex-1 items-start justify-center px-5 pb-16 pt-4 sm:items-center sm:pt-0">
        <div className={`w-full ${wide ? "max-w-xl" : "max-w-[420px]"}`}>
          {title && <h1 className="page-title">{title}</h1>}
          {subtitle && <div className="page-subtitle">{subtitle}</div>}
          <div className="card mt-6 p-6">{children}</div>
        </div>
      </div>
      <footer className="border-t border-line bg-brand-50 px-6 py-4 text-xs text-brand-600 sm:px-10">
        {CLINIC.doctorName} · {CLINIC.city}
      </footer>
    </main>
  );
}
