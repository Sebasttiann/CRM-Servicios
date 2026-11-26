import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { applyNichePack } from "../src/niche/apply";
import { bundledNiches } from "../src/niche/packs";
import { activities, appointments, businessSettings, contacts, conversations, messages, services, webhookEvents } from "../src/db/schema";
import { ChannelError } from "../src/channels";
import { saveZernioConnection } from "../src/channels/connection";
import { createZernioAdapter, signZernioBody, verifyZernioSignature } from "../src/channels/zernio";
import { handleZernioWebhook } from "../src/channels/zernio-webhook";
import { receiveInbound } from "../src/crm/messaging";
import { sendAgentMessage } from "../src/agent/runner";
import { findSlots, bookAppointment } from "../src/scheduling/availability";
import { sendDueReminders } from "../src/scheduling/reminders";
import { runTick } from "../src/scheduling/tick";
import type { Db } from "../src/db/client";
import { createTestDb } from "./helpers";

const SECRET = "secreto-del-webhook-de-prueba";
const HOUR = 3_600_000;
let db: Db;

/** Respuesta de red simulada para Zernio. */
function stubFetch(handler: (url: string, init: RequestInit) => { status?: number; json: unknown }) {
  const calls: { url: string; init: RequestInit; body: Record<string, unknown> | null }[] = [];
  const fn = vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input);
    calls.push({ url, init, body: init.body ? JSON.parse(String(init.body)) : null });
    const r = handler(url, init);
    return new Response(JSON.stringify(r.json), { status: r.status ?? 200, headers: { "content-type": "application/json" } });
  });
  vi.stubGlobal("fetch", fn);
  return calls;
}

const okSend = () => ({ json: { success: true, data: { messageId: `zm-${Math.random().toString(36).slice(2)}` } } });

async function connect(extra: Partial<Parameters<typeof saveZernioConnection>[1]> = {}) {
  await saveZernioConnection(db, { apiKey: "zk_test", accountId: "acc-1", webhookSecret: SECRET, status: "active", ...extra });
}

function event(body: Record<string, unknown>) {
  const rawBody = JSON.stringify(body);
  return handleZernioWebhook(db, { rawBody, signature: signZernioBody(rawBody, SECRET) });
}

const received = (id: string, text = "Hola, ¿tienen turno mañana?", messageId = `m-${id}`) => ({
  id,
  event: "message.received",
  account: { accountId: "acc-1", platform: "whatsapp" },
  conversation: { id: "zconv-1", participantName: "Lucía" },
  message: { id: messageId, text, sender: { id: "51987654321", name: "Lucía" } },
});

beforeEach(async () => {
  ({ db } = await createTestDb());
  process.env.ENCRYPTION_KEY = "clave-de-cifrado-de-prueba-123456";
  await applyNichePack(db, bundledNiches.dental, { businessName: "Clínica Test", timezone: "America/Lima" });
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.ENCRYPTION_KEY;
});

describe("webhook de Zernio", () => {
  it("verifica la firma HMAC", () => {
    const body = '{"id":"e1"}';
    expect(verifyZernioSignature(body, signZernioBody(body, SECRET), SECRET)).toBe(true);
    expect(verifyZernioSignature(body, signZernioBody(body, "otro"), SECRET)).toBe(false);
    expect(verifyZernioSignature(body + " ", signZernioBody(body, SECRET), SECRET)).toBe(false);
    expect(verifyZernioSignature(body, null, SECRET)).toBe(false);
  });

  it("rechaza firmas inválidas y responde 503 si WhatsApp no está configurado", async () => {
    expect((await handleZernioWebhook(db, { rawBody: "{}", signature: "x" })).status).toBe(503);
    await connect();
    expect((await handleZernioWebhook(db, { rawBody: JSON.stringify(received("e1")), signature: "malo" })).status).toBe(401);
    expect(await db.select().from(webhookEvents)).toHaveLength(0);
  });

  it("un mensaje entrante crea contacto (con su teléfono) y pide respuesta del agente", async () => {
    await connect();
    const r = await event(received("e1"));
    expect(r.status).toBe(200);
    expect(r.replyTo).toBeTruthy();
    const [contact] = await db.select().from(contacts);
    expect(contact.phone).toBe("+51987654321");
    expect(contact.fullName).toBe("Lucía");
    const [conv] = await db.select().from(conversations);
    expect(conv.provider).toBe("zernio");
    expect(conv.channel).toBe("whatsapp");
    expect(conv.externalId).toBe("zconv-1");
  });

  it("7 · el mismo evento repetido se procesa una sola vez", async () => {
    await connect();
    await event(received("e1"));
    const again = await event(received("e1"));
    expect(again.body).toMatchObject({ duplicate: true });
    expect(again.replyTo).toBeUndefined();
    expect(await db.select().from(messages)).toHaveLength(1);
    expect(await db.select().from(webhookEvents)).toHaveLength(1);
  });

  it("7 · un evento que falló a medias se vuelve a procesar en el reintento", async () => {
    await connect();
    await db.insert(webhookEvents).values({ provider: "zernio", externalId: "e9", payload: {}, error: "falló" });
    const r = await event(received("e9"));
    expect(r.body).not.toHaveProperty("duplicate");
    expect(await db.select().from(messages)).toHaveLength(1);
  });

  it("ignora eventos de otra cuenta de Zernio", async () => {
    await connect();
    const r = await event({ ...received("e1"), account: { accountId: "otra", platform: "whatsapp" } });
    expect(r.body).toMatchObject({ ignored: "other_account" });
    expect(await db.select().from(messages)).toHaveLength(0);
  });

  it("si responden desde la app de WhatsApp Business, el agente se pausa", async () => {
    await connect();
    await event(received("e1"));
    const sent = {
      id: "e2",
      event: "message.sent",
      account: { accountId: "acc-1" },
      conversation: { id: "zconv-1" },
      message: { id: "out-1", text: "Hola Lucía, sí tenemos", source: "whatsapp_business_app" },
    };
    await event(sent);
    await event({ ...sent, id: "e3" }); // mismo mensaje en otro evento: no se duplica
    const out = await db.select().from(messages).where(eq(messages.direction, "out"));
    expect(out).toHaveLength(1);
    const [conv] = await db.select().from(conversations);
    expect(conv.agentState).toBe("paused");
  });

  it("actualiza el estado de entrega", async () => {
    await connect();
    const r = await event(received("e1"));
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, r.replyTo!));
    await db.insert(messages).values({ conversationId: conv.id, direction: "out", sender: "agent", body: "Hola", externalId: "zm-1", status: "sent" });
    await event({ id: "e2", event: "message.read", account: { accountId: "acc-1" }, conversation: { id: "zconv-1" }, message: { id: "zm-1" } });
    const [msg] = await db.select().from(messages).where(eq(messages.externalId, "zm-1"));
    expect(msg.status).toBe("read");
  });
});

describe("mensajes enviados por el CRM y sus avisos", () => {
  // Zernio manda dos ids: `id` (interno) y `platformMessageId` (el que devuelve el envío).
  const notice = (eventId: string, name = "message.sent") => ({
    id: eventId,
    event: name,
    account: { accountId: "acc-1" },
    conversation: { id: "zconv-1" },
    message: { id: "interno-1", platformMessageId: "wamid-1", text: "Hola, soy Sofía", source: "cloud_api" },
  });

  async function setup() {
    await connect();
    const r = await event(received("e1"));
    stubFetch(() => ({ json: { success: true, data: { messageId: "wamid-1" } } }));
    return r.replyTo!;
  }
  const outgoing = () => db.select().from(messages).where(eq(messages.direction, "out"));

  it("el aviso de un mensaje propio no lo duplica y actualiza su estado", async () => {
    const conversationId = await setup();
    await sendAgentMessage(db, conversationId, "Hola, soy Sofía");
    await event(notice("e2"));
    await event(notice("e3", "message.delivered"));
    const out = await outgoing();
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ sender: "agent", externalId: "wamid-1", status: "delivered" });
  });

  it("si el aviso llega antes de guardar la respuesta, queda una sola y como del agente", async () => {
    const conversationId = await setup();
    await event(notice("e2"));
    await sendAgentMessage(db, conversationId, "Hola, soy Sofía");
    const out = await outgoing();
    expect(out).toHaveLength(1);
    expect(out[0].sender).toBe("agent");
    const [conv] = await db.select().from(conversations);
    expect(conv.agentState).toBe("active");
  });
});

describe("adaptador de Zernio", () => {
  it("envía texto con la cuenta, la clave y una clave de idempotencia", async () => {
    const calls = stubFetch(okSend);
    const res = await createZernioAdapter({ apiKey: "zk", accountId: "acc-1" }).sendText({ externalConversationId: "zconv 1", to: null, text: "Hola" });
    expect(res.status).toBe("sent");
    expect(res.externalId).toMatch(/^zm-/);
    expect(calls[0].url).toBe("https://zernio.com/api/v1/inbox/conversations/zconv%201/messages");
    expect(calls[0].body).toEqual({ accountId: "acc-1", message: "Hola" });
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.authorization).toBe("Bearer zk");
    expect(headers["idempotency-key"]).toBeTruthy();
  });

  it("envía plantillas con sus variables", async () => {
    const calls = stubFetch(okSend);
    await createZernioAdapter({ apiKey: "zk", accountId: "acc-1" }).sendTemplate({
      externalConversationId: "c1",
      template: { name: "recordatorio_cita", language: "es", params: ["Ana", "Limpieza, lunes 9:00"] },
    });
    expect(calls[0].body).toEqual({
      accountId: "acc-1",
      template: {
        elements: [
          {
            name: "recordatorio_cita",
            language: "es",
            components: [{ type: "body", parameters: [{ type: "text", text: "Ana" }, { type: "text", text: "Limpieza, lunes 9:00" }] }],
          },
        ],
      },
    });
  });

  it("errores claros: clave rechazada o envío no confirmado", async () => {
    stubFetch(() => ({ status: 401, json: {} }));
    await expect(createZernioAdapter({ apiKey: "x", accountId: "a" }).sendText({ externalConversationId: "c", to: null, text: "h" })).rejects.toThrow(/clave/);
    stubFetch(() => ({ json: { success: true, data: { partialFailure: true } } }));
    await expect(createZernioAdapter({ apiKey: "x", accountId: "a" }).sendText({ externalConversationId: "c", to: null, text: "h" })).rejects.toBeInstanceOf(ChannelError);
  });
});

describe("recordatorios", () => {
  async function appointmentAt(startsAt: Date, contactId: string, createdAt: Date) {
    const [svc] = await db.select().from(services).where(eq(services.name, "Limpieza dental"));
    const [slot] = (await findSlots(db, { serviceId: svc.id, from: startsAt, to: new Date(startsAt.getTime() + 3 * HOUR), now: new Date(startsAt.getTime() - 30 * HOUR) }));
    const appt = await bookAppointment(db, { contactId, serviceId: svc.id, resourceId: slot.resourceId, startsAt: slot.startsAt, source: "staff", now: new Date(startsAt.getTime() - 30 * HOUR) });
    await db.update(appointments).set({ createdAt }).where(eq(appointments.id, appt.id));
    return { ...appt, startsAt: slot.startsAt };
  }

  async function simulatorContact() {
    const r = await receiveInbound(db, { provider: "simulator", channel: "simulator", externalConversationId: "sim-x", externalMessageId: "s1", body: "Hola", contact: { name: "Ana Torres" } });
    return r.contactId;
  }

  it("envía el de 24 h una sola vez y luego el de 2 h", async () => {
    const contactId = await simulatorContact();
    const start = new Date("2026-12-09T10:00:00-05:00"); // miércoles
    const appt = await appointmentAt(start, contactId, new Date(start.getTime() - 72 * HOUR));

    const at20h = new Date(appt.startsAt.getTime() - 20 * HOUR);
    expect(await sendDueReminders(db, at20h)).toEqual({ sent: 1, skipped: 0, failed: 0 });
    expect(await sendDueReminders(db, new Date(at20h.getTime() + 60_000))).toEqual({ sent: 0, skipped: 0, failed: 0 });

    const at90m = new Date(appt.startsAt.getTime() - 1.5 * HOUR);
    expect(await sendDueReminders(db, at90m)).toEqual({ sent: 1, skipped: 0, failed: 0 });

    const sent = await db.select().from(messages).where(eq(messages.sender, "system"));
    expect(sent).toHaveLength(2);
    expect(sent[0].body).toMatch(/^Hola Ana, te recordamos tu cita de Limpieza dental el miércoles, 9 de diciembre, 10:00/);
  });

  it("no recuerda una cita agendada hace un rato (ya dentro del plazo)", async () => {
    const contactId = await simulatorContact();
    const start = new Date("2026-12-09T10:00:00-05:00");
    const appt = await appointmentAt(start, contactId, new Date(start.getTime() - 5 * HOUR));
    expect(await sendDueReminders(db, new Date(appt.startsAt.getTime() - 4 * HOUR))).toEqual({ sent: 0, skipped: 1, failed: 0 });
  });

  it("WhatsApp fuera de la ventana: sin plantilla lo anota; con plantilla la envía", async () => {
    await connect();
    await event(received("e1"));
    const [conv] = await db.select().from(conversations);
    const start = new Date("2026-12-09T10:00:00-05:00");
    const appt = await appointmentAt(start, conv.contactId, new Date(start.getTime() - 72 * HOUR));
    // El último mensaje del cliente fue hace 3 días.
    await db.update(conversations).set({ lastInboundAt: new Date(appt.startsAt.getTime() - 72 * HOUR) });

    const at20h = new Date(appt.startsAt.getTime() - 20 * HOUR);
    expect(await sendDueReminders(db, at20h)).toEqual({ sent: 0, skipped: 1, failed: 0 });
    const notes = await db.select().from(activities).where(and(eq(activities.contactId, conv.contactId), eq(activities.kind, "system")));
    expect(notes.at(-1)?.body).toMatch(/plantilla/);

    await connect({ reminderTemplate: { name: "recordatorio_cita", language: "es" } });
    const calls = stubFetch(okSend);
    const at90m = new Date(appt.startsAt.getTime() - 1.5 * HOUR);
    expect(await sendDueReminders(db, at90m)).toEqual({ sent: 1, skipped: 0, failed: 0 });
    expect(calls[0].body).toMatchObject({ template: { elements: [{ name: "recordatorio_cita", language: "es" }] } });
  });

  it("el tick deja su latido", async () => {
    const now = new Date("2026-12-07T12:00:00Z");
    await runTick(db, now);
    const [b] = await db.select().from(businessSettings);
    expect(b.lastTickAt?.toISOString()).toBe(now.toISOString());
  });
});
