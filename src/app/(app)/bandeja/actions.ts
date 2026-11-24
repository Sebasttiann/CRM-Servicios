"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { AGENT_STATES, conversations } from "@/db/schema";
import { ChannelError } from "@/channels";
import { ContactError, createContact } from "@/crm/contacts";
import { markRead, MessagingError, receiveInbound, sendStaffReply, simulatorConversationId } from "@/crm/messaging";
import type { FormState } from "@/lib/form-state";
import { requireStaff } from "@/lib/session";
import { scheduleAgentReply } from "@/agent/schedule";

const replySchema = z.object({ conversationId: z.uuid(), body: z.string().max(4000) });

export async function replyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireStaff();
  const parsed = replySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Mensaje no válido." };
  try {
    await sendStaffReply(getDb(), { conversationId: parsed.data.conversationId, staffId: me.staffId, body: parsed.data.body });
  } catch (err) {
    if (err instanceof MessagingError || err instanceof ChannelError) return { error: err.message };
    throw err;
  }
  revalidatePath(`/bandeja/${parsed.data.conversationId}`);
  revalidatePath("/bandeja");
  return { ok: true };
}

export async function markReadAction(conversationId: string) {
  await requireStaff();
  if (!z.uuid().safeParse(conversationId).success) return;
  await markRead(getDb(), conversationId);
  revalidatePath("/bandeja");
}

const agentSchema = z.object({ conversationId: z.uuid(), agentState: z.enum(AGENT_STATES) });

/** Pausar o reactivar al agente de IA en una conversación. */
export async function setAgentStateAction(formData: FormData) {
  await requireStaff();
  const parsed = agentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  await getDb()
    .update(conversations)
    .set({ agentState: parsed.data.agentState, handoffReason: parsed.data.agentState === "active" ? null : undefined })
    .where(eq(conversations.id, parsed.data.conversationId));
  revalidatePath(`/bandeja/${parsed.data.conversationId}`);
}

const simulateSchema = z.object({
  contactId: z.string(),
  newName: z.string().trim().max(120).optional(),
  body: z.string().trim().min(1, "Escribe un mensaje.").max(4000),
});

/** Simulador: escribe como si fueras el cliente. Entra por la misma puerta que WhatsApp. */
export async function simulateAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireStaff();
  const parsed = simulateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos no válidos." };
  const db = getDb();

  let contactId = parsed.data.contactId;
  try {
    if (contactId === "new") {
      if (!parsed.data.newName) return { error: "Escribe el nombre del cliente de prueba." };
      const created = await createContact(db, {
        fullName: parsed.data.newName,
        notes: "Creado desde el Simulador",
        source: "simulator",
      });
      contactId = created.id;
    } else if (!z.uuid().safeParse(contactId).success) {
      return { error: "Elige un cliente." };
    }
    const inbound = await receiveInbound(db, {
      provider: "simulator",
      channel: "simulator",
      externalConversationId: simulatorConversationId(contactId),
      externalMessageId: crypto.randomUUID(),
      body: parsed.data.body,
      contact: { id: contactId },
    });
    // El agente responde unos segundos después (agrupa mensajes seguidos).
    if (!inbound.duplicate) await scheduleAgentReply(inbound.conversation.id);
  } catch (err) {
    if (err instanceof MessagingError || err instanceof ContactError) return { error: err.message };
    throw err;
  }
  revalidatePath("/simulador");
  revalidatePath("/bandeja");
  if (parsed.data.contactId === "new") redirect(`/simulador?contacto=${contactId}`);
  return { ok: true };
}
