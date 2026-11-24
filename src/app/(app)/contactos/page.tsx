import Link from "next/link";
import { connection } from "next/server";
import { asc } from "drizzle-orm";
import { getDb } from "@/db/client";
import { pipelineStages } from "@/db/schema";
import { inputClass } from "@/components/form";
import { listContacts } from "@/crm/contacts";
import { getNicheContext } from "@/lib/niche-context";
import { requireStaff } from "@/lib/session";
import { Badge, buttonClass, cardClass, Chip, ChipRow, ListBox, Muted, PageHeader } from "@/components/ui";
import { ContactForm } from "./contact-form";

export const metadata = { title: "Contactos · CRM Light" };
// Página de panel: depende de la sesión, bloquea en el servidor.
export const instant = false;

const PAGE = 50;

export default async function ContactsPage({ searchParams }: PageProps<"/contactos">) {
  await connection();
  await requireStaff();
  const db = getDb();
  const { words, customFields } = await getNicheContext(db);
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const stages = await db.select().from(pipelineStages).orderBy(asc(pipelineStages.position));
  const stageId = typeof params.etapa === "string" && stages.some((s) => s.id === params.etapa) ? params.etapa : undefined;
  const page = Math.max(1, Number(params.pagina) || 1);
  const { rows, total } = await listContacts(db, { q, stageId, limit: PAGE, offset: (page - 1) * PAGE });
  const stageName = new Map(stages.map((s) => [s.id, s.name]));

  const link = (extra: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const merged = { q: q || undefined, etapa: stageId, ...extra };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
    const s = sp.toString();
    return s ? `/contactos?${s}` : "/contactos";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={words.contacts}
        description={`${total} en total${q || stageId ? " (filtrados)" : ""}`}
        actions={
        <form className="flex w-full gap-2 sm:w-auto">
          {stageId ? <input type="hidden" name="etapa" value={stageId} /> : null}
          <input name="q" defaultValue={q} placeholder="Buscar por nombre, teléfono o correo" className={`${inputClass} sm:w-72`} />
          <button type="submit" className={buttonClass({ variant: "secondary" })}>Buscar</button>
        </form>
        }
      />

      <ChipRow>
        <Chip href={link({ etapa: undefined, pagina: undefined })} active={!stageId}>Todas</Chip>
        {stages.map((s) => (
          <Chip key={s.id} href={link({ etapa: s.id, pagina: undefined })} active={stageId === s.id}>
            {s.name}
          </Chip>
        ))}
      </ChipRow>

      <details className={cardClass}>
        <summary className="cursor-pointer text-sm font-medium text-blue-600">+ Nuevo {words.contact.toLowerCase()}</summary>
        <div className="mt-4">
          <ContactForm customFields={customFields} />
        </div>
      </details>

      {rows.length === 0 ? (
        <Muted>{q || stageId ? "Nadie coincide con la búsqueda." : `Aún no hay ${words.contacts.toLowerCase()}.`}</Muted>
      ) : (
        <ListBox>
          {rows.map((c) => (
            <li key={c.id}>
              <Link href={`/contactos/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3 hover:bg-black/5 dark:hover:bg-white/5">
                <span className="min-w-0 flex-1 font-medium">
                  {c.fullName ?? "Sin nombre"}
                  {c.needsHuman ? <Badge tone="amber" className="ml-2">Requiere atención</Badge> : null}
                </span>
                <span className="text-sm opacity-70">{c.phone ?? c.email ?? ""}</span>
                <Badge>{c.stageId ? stageName.get(c.stageId) : "Sin etapa"}</Badge>
              </Link>
            </li>
          ))}
        </ListBox>
      )}

      {total > PAGE ? (
        <div className="flex justify-between text-sm">
          {page > 1 ? <Link href={link({ pagina: String(page - 1) })} className="hover:underline">← Anteriores</Link> : <span />}
          {page * PAGE < total ? <Link href={link({ pagina: String(page + 1) })} className="hover:underline">Siguientes →</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
