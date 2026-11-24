import Link from "next/link";
import { connection } from "next/server";
import { asc, desc } from "drizzle-orm";
import { getDb } from "@/db/client";
import { contacts, pipelineStages } from "@/db/schema";
import { getNicheContext } from "@/lib/niche-context";
import { requireStaff } from "@/lib/session";
import { Badge, PageHeader } from "@/components/ui";
import { MoveSelect } from "./move-select";

export const metadata = { title: "Pipeline · CRM Light" };
// Página de panel: depende de la sesión, bloquea en el servidor.
export const instant = false;

const PER_STAGE = 100;
const KIND_STYLE = {
  open: "border-t-blue-500",
  won: "border-t-green-500",
  lost: "border-t-gray-400",
} as const;

export default async function PipelinePage() {
  await connection();
  await requireStaff();
  const db = getDb();
  const { words } = await getNicheContext(db);
  const [stages, rows] = await Promise.all([
    db.select().from(pipelineStages).orderBy(asc(pipelineStages.position)),
    db
      .select({ id: contacts.id, fullName: contacts.fullName, phone: contacts.phone, stageId: contacts.stageId, needsHuman: contacts.needsHuman })
      .from(contacts)
      .orderBy(desc(contacts.updatedAt))
      .limit(2000),
  ]);
  const options = stages.map((s) => ({ id: s.id, name: s.name }));
  const withoutStage = rows.filter((r) => !r.stageId).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Pipeline"
        description={`En qué punto está cada ${words.contact.toLowerCase()}. Las etapas vienen del nicho.${withoutStage ? ` ${withoutStage} sin etapa (asígnala desde su ficha).` : ""}`}
      />
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4">
        {stages.map((stage) => {
          const items = rows.filter((r) => r.stageId === stage.id);
          return (
            <section key={stage.id} className={`flex w-64 shrink-0 snap-start flex-col rounded-xl border border-t-4 border-black/10 bg-black/[0.02] dark:border-white/15 dark:bg-white/[0.03] ${KIND_STYLE[stage.kind]}`}>
              <h2 className="flex items-center justify-between px-3 py-2 text-sm font-semibold">
                {stage.name} <Badge className="font-normal">{items.length}</Badge>
              </h2>
              <ul className="flex-1 space-y-2 px-2 pb-2">
                {items.slice(0, PER_STAGE).map((c) => (
                  <li key={c.id} className="space-y-2 rounded-lg border border-black/10 bg-[var(--background)] p-2 text-sm dark:border-white/15">
                    <Link href={`/contactos/${c.id}`} className="block font-medium hover:underline">
                      {c.fullName ?? "Sin nombre"}
                    </Link>
                    {c.phone ? <p className="text-xs opacity-60">{c.phone}</p> : null}
                    {c.needsHuman ? <p className="text-xs text-amber-700 dark:text-amber-400">Requiere atención</p> : null}
                    <MoveSelect contactId={c.id} stageId={stage.id} stages={options} />
                  </li>
                ))}
                {items.length > PER_STAGE ? <li className="px-1 text-xs opacity-60">y {items.length - PER_STAGE} más (usa el filtro en {words.contacts})</li> : null}
                {items.length === 0 ? <li className="px-1 py-4 text-center text-xs opacity-40">Vacío</li> : null}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
