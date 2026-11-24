import Link from "next/link";
import { connection } from "next/server";
import { asc, eq, gt } from "drizzle-orm";
import { getDb } from "@/db/client";
import { availabilityRules, resources, timeOff } from "@/db/schema";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { terminologyOf } from "@/lib/terminology";
import { getBusiness } from "@/scheduling/availability";
import { dateKey, localDateOf } from "@/scheduling/time";
import { deleteTimeOffAction } from "./actions";
import { HoursEditor } from "./hours-editor";
import { ResourceForm } from "./resource-form";
import { TimeOffForm } from "./time-off-form";

export const metadata = { title: "Horario · Ajustes · CRM Light" };
// Página de panel: depende de la sesión, bloquea en el servidor.
export const instant = false;

export default async function HoursPage({ searchParams }: PageProps<"/settings/horario">) {
  await connection();
  await requireAdmin();
  const db = getDb();
  const business = await getBusiness(db);
  const words = terminologyOf(business.nichePack);
  const params = await searchParams;

  const allResources = await db
    .select()
    .from(resources)
    .where(eq(resources.active, true))
    .orderBy(asc(resources.position), asc(resources.name));
  const current = allResources.find((r) => r.id === params.recurso) ?? allResources[0];

  const [rules, blocks] = await Promise.all([
    current ? db.select().from(availabilityRules).where(eq(availabilityRules.resourceId, current.id)) : [],
    db
      .select({ id: timeOff.id, startsAt: timeOff.startsAt, endsAt: timeOff.endsAt, reason: timeOff.reason, resourceName: resources.name })
      .from(timeOff)
      .leftJoin(resources, eq(resources.id, timeOff.resourceId))
      .where(gt(timeOff.endsAt, new Date()))
      .orderBy(asc(timeOff.startsAt)),
  ]);

  return (
    <div className="max-w-3xl space-y-10">
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Horario semanal</h2>
          <p className="text-sm opacity-70">
            En hora de {business.timezone}. El agente y la agenda solo ofrecen horarios dentro de estos tramos.
          </p>
        </div>
        {allResources.length > 1 ? (
          <div className="flex flex-wrap gap-2 text-sm">
            {allResources.map((r) => (
              <Link
                key={r.id}
                href={`/settings/horario?recurso=${r.id}`}
                className={`rounded-full border px-3 py-1 ${r.id === current?.id ? "border-blue-600 bg-blue-600 text-white" : "border-black/15 dark:border-white/20"}`}
              >
                {r.name}
              </Link>
            ))}
          </div>
        ) : null}
        {current ? (
          <>
            <ResourceForm key={`rename-${current.id}`} id={current.id} name={current.name} professionalWord={words.professional} />
            <HoursEditor key={current.id} resourceId={current.id} rules={rules} />
          </>
        ) : (
          <p className="text-sm opacity-70">No hay agendas. Crea una abajo.</p>
        )}
        <details className="text-sm">
          <summary className="cursor-pointer opacity-80">¿Atiende más de un {words.professional.toLowerCase()} o tienes varias salas? Crea otra agenda</summary>
          <div className="mt-3">
            <ResourceForm professionalWord={words.professional} />
          </div>
        </details>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Bloqueos</h2>
          <p className="text-sm opacity-70">Feriados, vacaciones o ausencias. Las citas ya agendadas en ese periodo no se cancelan solas.</p>
        </div>
        {blocks.length > 0 ? (
          <ul className="divide-y divide-black/10 rounded-xl border border-black/10 dark:divide-white/10 dark:border-white/15">
            {blocks.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <span>
                  {formatDateTime(b.startsAt, business.timezone)} → {formatDateTime(b.endsAt, business.timezone)}
                  <span className="opacity-70"> · {b.resourceName ?? "Todo el negocio"}{b.reason ? ` · ${b.reason}` : ""}</span>
                </span>
                <form action={deleteTimeOffAction}>
                  <input type="hidden" name="id" value={b.id} />
                  <button type="submit" className="text-red-600 hover:underline">Quitar</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm opacity-50">No hay bloqueos próximos.</p>
        )}
        <TimeOffForm
          resources={allResources.map((r) => ({ id: r.id, name: r.name }))}
          defaultDay={dateKey(localDateOf(business.timezone, new Date()))}
        />
      </section>
    </div>
  );
}
