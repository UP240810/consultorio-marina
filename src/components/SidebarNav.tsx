"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon, { type IconName } from "@/components/Icon";

const NAV: Array<{ href: string; label: string; icon: IconName }> = [
  { href: "/dashboard", label: "Inicio", icon: "home" },
  { href: "/dashboard/agenda", label: "Agenda", icon: "calendar" },
  { href: "/dashboard/pacientes", label: "Pacientes", icon: "users" },
  { href: "/dashboard/documentos", label: "Documentos", icon: "file" },
  { href: "/dashboard/estadisticas", label: "Finanzas", icon: "chart" },
];

export default function SidebarNav({ alerts = 0 }: { alerts?: number }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Secciones">
      {NAV.map((item) => {
        const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors ${
              active ? "bg-white/[0.12] font-medium text-white" : "text-brand-100 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <Icon name={item.icon} className={active ? "text-brand-200" : "text-brand-300"} />
            <span className="flex-1">{item.label}</span>
            {item.href === "/dashboard" && alerts > 0 && (
              <span className="rounded bg-[#E06C5F] px-1.5 text-[11px] font-semibold leading-5 text-white">{alerts}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
