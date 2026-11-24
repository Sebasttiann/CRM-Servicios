import Link from "next/link";
import { connection } from "next/server";
import { count } from "drizzle-orm";
import { getDb } from "@/db/client";
import { requireStaff } from "@/lib/session";
import { appointments, businessSettings, contacts, services } from "@/db/schema";

export const metadata = { title: "Inicio · CRM Light" };
// Página de panel: depende de la sesión, bloquea en el servidor.
export const instant = false;

export default async function HomePage() {
  await connection();
  await requireStaff(); // cada página comprueba la sesión: no se confía solo en el layout
  const db = getDb();
  const [business] = await db.select().from(businessSettings).limit(1);
  const [[c], [a], [s]] = await Promise.all([
    db.select({ n: count() }).from(contacts),
    db.select({ n: count() }).from(appointments),
    db.select({ n: count() }).from(services),
  ]);

  const stats = [
    { label: "Contactos", value: c.n },
    { label: "Citas", value: a.n },
    { label: "Servicios", value: s.n },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Inicio</h1>
        <p className="text-sm opacity-70">
          Nicho <code>{business?.nicheKey}</code> · zona horaria <code>{business?.timezone}</code>
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {stats.map((st) => (
          <div key={st.label} className="rounded-lg border border-black/10 p-4 dark:border-white/15">
            <dt className="text-sm opacity-70">{st.label}</dt>
            <dd className="text-3xl font-semibold">{st.value}</dd>
          </div>
        ))}
      </dl>
      <p className="rounded-lg border border-dashed border-black/20 p-4 text-sm opacity-70 dark:border-white/25">
        La bandeja de conversaciones y el pipeline llegan en la Fase 3. Mientras tanto, gestiona las citas en la <Link href="/agenda" className="underline">Agenda</Link>.
      </p>
    </div>
  );
}
