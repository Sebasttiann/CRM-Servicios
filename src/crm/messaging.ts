/**
 * Mensajes entrantes y salientes. `receiveInbound` es la ÚNICA puerta de entrada de mensajes:
 * la usan el Simulador (ahora) y los webhooks de WhatsApp (Fase 5).
 *
 * Invariante: un mensaje del proveedor se guarda una sola vez, aunque el webhook llegue
 * repetido (restricción única conversación + external_id).
 */
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import {
  contacts,
  conversations,
  messages,
  type Channel,
  type ContactSource,
  type ConversationProvider,
} from "@/db/schema";
import { canSendFreeText, getAdapter } from "@/channels";
import { normalizePhone } from "@/lib/phone";
import { firstStageId } from "./contacts";

export type InboundInput = {
  provider: ConversationProvider;
  channel: Channel;
  /** Id de la conversación en el proveedor (en el Simulador: `sim-<contactId>`). */
  externalConversationId: string;
  /** Id del mensaje en el proveedor: es lo que evita duplicados. */
  externalMessageId: string;
  body: string;
  contact: { id?: string; phone?: string | null; name?: string | null };
  receivedAt?: Date;
};

const SOURCE_BY_CHANNEL: Record<Channel, ContactSource> = {
  whatsapp: "whatsapp",
  instagram: "whatsapp",
  messenger: "whatsapp",
  web: "web_form",
  simulator: "simulator",
};

export class MessagingError extends Error {}

export async function receiveInbound(db: Db, input: InboundInput) {
  const body = input.body.trim();
  if (!body) throw new MessagingError("Mensaje vacío.");
  const at = input.receivedAt ?? new Date();

  return db.transaction(async (tx) => {
    // 1. Contacto: por id, por teléfono o nuevo.
    let contactId = input.contact.id;
    if (!contactId) {
      const phone = normalizePhone(input.contact.phone);
      const name = input.contact.name?.trim() || null;
      const stageId = await firstStageId(tx as unknown as Db);
      if (phone) {
        const [row] = await tx
          .insert(contacts)
          .values({ phone, fullName: name, source: SOURCE_BY_CHANNEL[input.channel], stageId })
          .onConflictDoUpdate({
            target: contacts.phone,
            // No pisa el nombre que puso el personal; solo completa si estaba vacío.
            set: { fullName: sql`coalesce(${contacts.fullName}, excluded.full_name)` },
          })
          .returning({ id: contacts.id });
        contactId = row.id;
      } else {
        const [row] = await tx
          .insert(contacts)
          .values({ fullName: name, source: SOURCE_BY_CHANNEL[input.channel], stageId })
          .returning({ id: contacts.id });
        contactId = row.id;
      }
    }

    // 2. Conversación (única por proveedor + id externo).
    await tx
      .insert(conversations)
      .values({
        contactId,
        channel: input.channel,
        provider: input.provider,
        externalId: input.externalConversationId,
      })
      .onConflictDoNothing({ target: [conversations.provider, conversations.externalId] });
    const [conversation] = await tx
      .select()
      .from(conversations)
      .where(and(eq(conversations.provider, input.provider), eq(conversations.externalId, input.externalConversationId)));

    // 3. Mensaje (una sola vez).
    const [message] = await tx
      .insert(messages)
      .values({
        conversationId: conversation.id,
        direction: "in",
        sender: "contact",
        body,
        externalId: input.externalMessageId,
        status: "delivered",
        createdAt: at,
      })
      .onConflictDoNothing({ target: [messages.conversationId, messages.externalId] })
      .returning();

    if (!message) {
      const [existing] = await tx
        .select()
        .from(messages)
        .where(and(eq(messages.conversationId, conversation.id), eq(messages.externalId, input.externalMessageId)));
      return { duplicate: true as const, conversation, message: existing, contactId };
    }

    // 4. Ventana de 24 h, orden de la bandeja y no leídos.
    const [updated] = await tx
      .update(conversations)
      .set({
        lastInboundAt: at,
        lastMessageAt: at,
        unreadCount: sql`${conversations.unreadCount} + 1`,
        status: "open",
      })
      .where(eq(conversations.id, conversation.id))
      .returning();
    await tx.update(contacts).set({ updatedAt: at }).where(eq(contacts.id, contactId));

    return { duplicate: false as const, conversation: updated, message, contactId };
  });
}

/**
 * Guarda un mensaje que envió el CRM. El aviso `message.sent` del proveedor puede llegar antes y
 * haberlo guardado ya como si fuera del equipo: en ese caso se corrige esa fila en vez de fallar.
 * El estado no se pisa, porque el proveedor puede haberlo avanzado (entregado, leído).
 */
export async function saveOutbound(db: Db, values: typeof messages.$inferInsert) {
  const [message] = await db
    .insert(messages)
    .values(values)
    .onConflictDoUpdate({
      target: [messages.conversationId, messages.externalId],
      set: { sender: values.sender, senderStaffId: values.senderStaffId ?? null, body: values.body },
    })
    .returning();
  return message;
}

/** Respuesta escrita por una persona del equipo desde la bandeja. */
export async function sendStaffReply(db: Db, input: { conversationId: string; staffId: string; body: string }) {
  const body = input.body.trim();
  if (!body) throw new MessagingError("Escribe un mensaje.");
  if (body.length > 4000) throw new MessagingError("El mensaje es demasiado largo (máximo 4000 caracteres).");

  const [conversation] = await db.select().from(conversations).where(eq(conversations.id, input.conversationId));
  if (!conversation) throw new MessagingError("La conversación no existe.");
  const [contact] = await db.select({ phone: contacts.phone }).from(contacts).where(eq(contacts.id, conversation.contactId));

  const adapter = await getAdapter(db, conversation.provider);
  if (!canSendFreeText(conversation.provider, conversation.lastInboundAt)) {
    throw new MessagingError("Pasaron más de 24 h desde el último mensaje del cliente: WhatsApp solo permite plantillas aprobadas (envíala desde Zernio).");
  }
  const sent = await adapter.sendText({ externalConversationId: conversation.externalId, to: contact?.phone ?? null, text: body });

  const now = new Date();
  const message = await saveOutbound(db, {
    conversationId: conversation.id,
    direction: "out",
    sender: "staff",
    senderStaffId: input.staffId,
    body,
    externalId: sent.externalId ?? null,
    status: sent.status,
    createdAt: now,
  });
  await db
    .update(conversations)
    .set({ lastMessageAt: now, unreadCount: 0 })
    .where(eq(conversations.id, conversation.id));
  return message;
}

export async function markRead(db: Db, conversationId: string) {
  await db.update(conversations).set({ unreadCount: 0 }).where(eq(conversations.id, conversationId));
}

/** Simulador: la conversación simulada de un contacto (se crea al primer mensaje). */
export function simulatorConversationId(contactId: string) {
  return `sim-${contactId}`;
}
