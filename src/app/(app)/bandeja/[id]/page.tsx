import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { contacts, conversations } from "@/db/schema";
import { AutoRefresh } from "@/components/auto-refresh";
import { ChatThread } from "@/components/chat";
import { buttonClass, ButtonLink, Card, Notice, PageHeader } from "@/components/ui";
import { CHANNEL_LABEL } from "@/channels/labels";
import { canSendFreeText } from "@/channels";
import { getZernioConnection } from "@/channels/connection";
import { getThread } from "@/crm/inbox";
import { agentBlockedReason, getAgentSettings } from "@/agent/settings";
import { getNicheContext } from "@/lib/niche-context";
import { requireStaff } from "@/lib/session";
import { setAgentStateAction } from "../actions";
import { MarkRead } from "../mark-read";
import { ReplyForm } from "../reply-form";

export const metadata = { title: "Conversación · CRM Light" };
// Página de panel: depende de la sesión, bloquea en el servidor.
export const instant = false;


export default async function ConversationPage({ params }: PageProps<"/bandeja/[id]">) {
  await connection();
  await requireStaff();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = getDb();
  const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
  if (!conversation) notFound();
  const [[contact], items, { business, words }] = await Promise.all([
    db.select().from(contacts).where(eq(contacts.id, conversation.contactId)),
    getThread(db, id),
    getNicheContext(db),
  ]);

  const paused = conversation.agentState !== "active";
  const agentBlocked = agentBlockedReason(await getAgentSettings(db));
  const whatsapp = conversation.provider === "zernio" ? await getZernioConnection(db) : null;
  const replyBlocked =
    conversation.provider === "simulator"
      ? undefined
      : whatsapp?.status !== "active"
        ? "Para responder por WhatsApp desde aquí, conéctalo en Ajustes → WhatsApp."
        : !canSendFreeText(conversation.provider, conversation.lastInboundAt)
          ? "Pasaron más de 24 h desde el último mensaje del cliente: WhatsApp solo permite plantillas aprobadas (envíala desde Zernio)."
          : undefined;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <AutoRefresh />
      <MarkRead conversationId={id} unread={conversation.unreadCount} />
      <PageHeader
        back={{ href: "/bandeja", label: "Bandeja" }}
        title={<Link href={`/contactos/${contact.id}`} className="hover:underline">{contact.fullName ?? contact.phone ?? "Sin nombre"}</Link>}
        description={`${CHANNEL_LABEL[conversation.channel]}${contact.phone ? ` · ${contact.phone}` : ""}`}
        actions={
          <>
          <form action={setAgentStateAction}>
            <input type="hidden" name="conversationId" value={id} />
            <input type="hidden" name="agentState" value={paused ? "active" : "paused"} />
            <button type="submit" className={buttonClass({ variant: "secondary" })}>
              {paused ? "Reactivar agente IA" : "Pausar agente IA"}
            </button>
          </form>
          <ButtonLink href={`/agenda/nueva?contacto=${contact.id}`}>Agendar {words.appointment.toLowerCase()}</ButtonLink>
          </>
        }
      />

      {agentBlocked ? (
        <Notice tone="amber">
          {agentBlocked} <Link href="/settings/agente" className="underline">Configúralo en Ajustes → Agente IA</Link>.
        </Notice>
      ) : null}
      {paused ? (
        <Notice tone="amber">
          El agente IA está pausado en esta conversación: solo responde el equipo.{conversation.handoffReason ? ` Motivo: ${conversation.handoffReason}` : ""}
        </Notice>
      ) : null}

      <Card className="p-3">
        <ChatThread items={items} timezone={business.timezone} perspective="staff" />
      </Card>

      <ReplyForm
        conversationId={id}
        disabledReason={replyBlocked}
      />
    </div>
  );
}
