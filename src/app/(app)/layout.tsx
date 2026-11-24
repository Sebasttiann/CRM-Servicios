import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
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

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-black/10 dark:border-white/15">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <strong className="min-w-0 flex-1 truncate sm:flex-none">{state.businessName ?? "CRM Light"}</strong>
          <nav className="order-last flex w-full gap-4 whitespace-nowrap text-sm sm:order-none sm:w-auto sm:flex-1">
            <Link href="/" className="hover:underline">Inicio</Link>
            <Link href="/agenda" className="hover:underline">Agenda</Link>
            {me.role === "admin" ? (
              <Link href="/settings" className="hover:underline">Ajustes</Link>
            ) : null}
            <Link href="/status" className="hover:underline">Estado del sistema</Link>
          </nav>
          <span className="hidden text-sm opacity-70 sm:inline">{me.name}</span>
          <LogoutButton />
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
