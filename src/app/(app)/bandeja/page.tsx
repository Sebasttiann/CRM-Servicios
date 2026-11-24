import Link from "next/link";
import { connection } from "next/server";
import { getDb } from "@/db/client";
import { AutoRefresh } from "@/components/auto-refresh";
import { Badge, Chip, ChipRow, EmptyState, ListBox, PageHeader } from "@/components/ui";
import { CHANNEL_LABEL } from "@/channels/labels";
import { listConversations } from "@/crm/inbox";
import { formatDateTime } from "@/lib/format";
import { getNicheContext } from "@/lib/niche-context";
import { requireStaff } from "@/lib/session";

export const metadata = { title: "Bandeja · CRM Light" };
// Página de panel: depende de la sesión, bloquea en el servidor.
export const instant = false;


export default async function InboxPage({ searchParams }: PageProps<"/bandeja">) {
  await connection();
  await requireStaff();
  const db = getDb();
  const { business } = await getNicheContext(db);
  const params = await searchParams;
  const onlyUnread = params.filtro === "sin-leer";
  const rows = await listConversations(db, { onlyUnread });

  return (
    <div className="space-y-4">
      <AutoRefresh />
      <PageHeader
        title="Bandeja"
        description="Conversaciones de todos los canales. Se actualiza sola."
        actions={
          <ChipRow>
            <Chip href="/bandeja" active={!onlyUnread}>Todas</Chip>
            <Chip href="/bandeja?filtro=sin-leer" active={onlyUnread}>Sin leer</Chip>
            <Chip href="/simulador">Abrir Simulador</Chip>
          </ChipRow>
        }
      />

      {rows.length === 0 ? (
        <EmptyState className="p-6 text-center">
          {onlyUnread ? "No hay mensajes sin leer." : <>Aún no hay conversaciones. Prueba el <Link href="/simulador" className="underline">Simulador</Link>: escribe como si fueras un cliente.</>}
        </EmptyState>
      ) : (
        <ListBox>
          {rows.map((c) => (
            <li key={c.id}>
              <Link href={`/bandeja/${c.id}`} className="flex gap-3 p-3 hover:bg-black/5 dark:hover:bg-white/5">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className={c.unreadCount > 0 ? "font-semibold" : "font-medium"}>{c.contactName ?? c.contactPhone ?? "Sin nombre"}</span>
                    <Badge>{CHANNEL_LABEL[c.channel]}</Badge>
                    {c.agentState !== "active" ? <Badge tone="amber">Agente pausado</Badge> : null}
                  </p>
                  <p className={`truncate text-sm ${c.unreadCount > 0 ? "" : "opacity-60"}`}>
                    {c.last ? `${c.last.direction === "out" ? "Tú: " : ""}${c.last.body ?? ""}` : "—"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-xs opacity-60">{c.lastMessageAt ? formatDateTime(c.lastMessageAt, business.timezone) : ""}</span>
                  {c.unreadCount > 0 ? <span className="rounded-full bg-blue-600 px-2 text-xs font-medium text-white">{c.unreadCount}</span> : null}
                </div>
              </Link>
            </li>
          ))}
        </ListBox>
      )}
    </div>
  );
}
