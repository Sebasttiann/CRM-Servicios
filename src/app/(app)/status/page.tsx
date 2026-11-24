import { connection } from "next/server";
import { requireStaff } from "@/lib/session";
import { runSystemChecks, type CheckLevel } from "@/lib/system-checks";

export const metadata = { title: "Estado del sistema · CRM Light" };
// Página de panel: depende de la sesión, bloquea en el servidor.
export const instant = false;

const icon: Record<CheckLevel, { symbol: string; label: string; className: string }> = {
  ok: { symbol: "✓", label: "Bien", className: "text-green-600" },
  warn: { symbol: "!", label: "Atención", className: "text-amber-600" },
  error: { symbol: "✕", label: "Error", className: "text-red-600" },
};

export default async function StatusPage() {
  await connection();
  await requireStaff();
  const checks = await runSystemChecks();
  const problems = checks.filter((c) => c.level !== "ok").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Estado del sistema</h1>
        <p className="text-sm opacity-70">
          {problems === 0 ? "Todo está en orden." : `${problems} punto(s) requieren atención.`}
        </p>
      </div>
      <ul className="divide-y divide-black/10 rounded-xl border border-black/10 dark:divide-white/15 dark:border-white/15">
        {checks.map((c) => (
          <li key={c.id} className="flex gap-3 p-4">
            <span className={`mt-0.5 w-5 text-center font-bold ${icon[c.level].className}`} title={icon[c.level].label} aria-label={icon[c.level].label}>
              {icon[c.level].symbol}
            </span>
            <div className="space-y-1">
              <p className="font-medium">{c.label}</p>
              <p className="text-sm opacity-80">{c.detail}</p>
              {c.fix ? <p className="text-sm text-amber-700 dark:text-amber-400">Qué hacer: {c.fix}</p> : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
