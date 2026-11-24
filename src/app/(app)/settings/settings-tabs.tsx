"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/settings", label: "General" },
  { href: "/settings/nicho", label: "Nicho" },
  { href: "/settings/horario", label: "Horario y bloqueos" },
  { href: "/settings/servicios", label: "Servicios" },
  { href: "/settings/agente", label: "Agente IA" },
  { href: "/settings/whatsapp", label: "WhatsApp" },
] as const;

export function SettingsTabs() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-black/10 text-sm dark:border-white/15">
      {TABS.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`whitespace-nowrap border-b-2 px-3 py-2 ${active ? "border-blue-600 font-medium" : "border-transparent opacity-70 hover:opacity-100"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
