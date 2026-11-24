/**
 * Adaptadores de canal: todos tienen la misma interfaz. Ver docs/ESPECIFICACION.md, punto 7.
 * Simulador (ahora) · Zernio y Meta (Fase 5).
 */
import type { ConversationProvider, MESSAGE_STATUSES } from "@/db/schema";

export type SendResult = { externalId?: string; status: (typeof MESSAGE_STATUSES)[number] };

export interface ChannelAdapter {
  provider: ConversationProvider;
  sendText(args: { externalConversationId: string | null; to: string | null; text: string }): Promise<SendResult>;
}

export class ChannelError extends Error {}

/** El Simulador no envía nada fuera: el mensaje queda en la base y se ve en el chat simulado. */
const simulator: ChannelAdapter = {
  provider: "simulator",
  async sendText() {
    return { status: "delivered" };
  },
};

const WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Ventana de 24 h de WhatsApp: solo se puede enviar texto libre si el cliente escribió en las
 * últimas 24 h. Fuera de ella, solo plantillas aprobadas (Fase 5). El Simulador no tiene ventana.
 */
export function canSendFreeText(provider: ConversationProvider, lastInboundAt: Date | null, now = new Date()): boolean {
  if (provider === "simulator") return true;
  if (!lastInboundAt) return false;
  return now.getTime() - lastInboundAt.getTime() < WINDOW_MS;
}

export function getAdapter(provider: ConversationProvider): ChannelAdapter {
  if (provider === "simulator") return simulator;
  throw new ChannelError("Este canal todavía no está conectado (WhatsApp llega en la Fase 5).");
}
