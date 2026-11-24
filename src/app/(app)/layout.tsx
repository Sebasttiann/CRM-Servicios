import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getDb } from "@/db/client";
import { totalUnread } from "@/crm/inbox";
import { getInstallState } from "@/lib/install-state";
import { requireStaff } from "@/lib/session";
import { LogoutButton } from "./logout-button";

// El panel depende siempre de la sesión: bloquea en el servidor y no se valida como "instantáneo".
export const instant = false;

/** Todo lo que está dentro exige instalación terminada y sesión iniciada. */
async function Shell({ children }: { children: ReactNode }) {
  await connection();
  const state = await getInstallState();
  if (!state.hasAdmin || !state.setupDone) redirect("/setup");
  const me = await requireStaff();
  const unread = await totalUnread(getDb());

  const links = [
    { href: "/", label: "Inicio" },
    { href: "/agenda", label: "Agenda" },
    { href: "/bandeja", label: unread > 0 ? `Bandeja (${unread})` : "Bandeja" },
    { href: "/contactos", label: "Contactos" },
    { href: "/pipeline", label: "Pipeline" },
    { href: "/simulador", label: "Simulador" },
    ...(me.role === "admin" ? [{ href: "/settings", label: "Ajustes" }] : []),
    { href: "/status", label: "Estado" },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-black/10 dark:border-white/15">
        <div className="mx-auto w-full max-w-5xl space-y-2 px-4 pt-3">
          <div className="flex items-center gap-4">
            <strong className="min-w-0 flex-1 truncate">{state.businessName ?? "CRM Light"}</strong>
            <span className="hidden text-sm opacity-70 sm:inline">{me.name}</span>
            <LogoutButton />
          </div>
          <nav className="-mx-4 flex gap-5 overflow-x-auto whitespace-nowrap px-4 pb-2 text-sm">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`py-1 hover:underline ${l.href === "/bandeja" && unread > 0 ? "font-semibold text-blue-600" : ""}`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm opacity-60">Cargando…</p>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
