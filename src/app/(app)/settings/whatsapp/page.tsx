import { connection } from "next/server";
import { getDb } from "@/db/client";
import { Badge, Card, Notice, SectionTitle } from "@/components/ui";
import { getZernioConnection } from "@/channels/connection";
import { maskSecret } from "@/lib/crypto";
import { requireAdmin } from "@/lib/session";
import { disconnectWhatsappAction } from "./actions";
import { WhatsappForm } from "./whatsapp-form";

export const metadata = { title: "WhatsApp · Ajustes · CRM Light" };
// Página de panel: depende de la sesión, bloquea en el servidor.
export const instant = false;

const STATUS = {
  active: { label: "Conectado", tone: "green" },
  error: { label: "Con error", tone: "red" },
  pending: { label: "Sin verificar", tone: "amber" },
} as const;

export default async function WhatsappPage() {
  await connection();
  await requireAdmin();
  const conn = await getZernioConnection(getDb());
  const appUrl = (process.env.APP_URL ?? "").replace(/\/$/, "");
  const webhookUrl = `${appUrl || "https://TU-DOMINIO"}/api/webhooks/zernio`;
  const isLocal = !appUrl || appUrl.includes("localhost") || appUrl.includes("127.0.0.1");

  return (
    <div className="space-y-10">
      <Card className="max-w-2xl space-y-2">
        <p className="flex items-center gap-2 font-medium">
          WhatsApp vía Zernio {conn ? <Badge tone={STATUS[conn.status].tone}>{STATUS[conn.status].label}</Badge> : <Badge>Sin conectar</Badge>}
        </p>
        {conn?.lastError ? <p className="text-sm text-red-600 dark:text-red-400">{conn.lastError}</p> : null}
        <p className="text-sm opacity-70">
          Prueba todo primero con el Simulador: el agente funciona igual. WhatsApp es el último paso.
        </p>
      </Card>

      <WhatsappForm
        values={{
          accountId: conn?.accountId ?? "",
          displayName: conn?.displayName ?? "",
          templateName: conn?.settings.reminderTemplate?.name ?? "",
          templateLanguage: conn?.settings.reminderTemplate?.language ?? "es",
        }}
        keyStatus={conn?.apiKey ? `guardada (${maskSecret(conn.apiKey)})` : "sin configurar"}
        hasSecret={Boolean(conn?.webhookSecret)}
      />

      <section className="max-w-2xl space-y-3">
        <SectionTitle description="En Zernio → Webhooks crea uno con esta URL, este secreto y los eventos message.received, message.sent, message.delivered, message.read y message.failed.">
          4 · Configurar el webhook en Zernio
        </SectionTitle>
        <Card className="space-y-2 text-sm">
          <p><span className="opacity-60">URL:</span> <code className="break-all">{webhookUrl}</code></p>
          {conn?.webhookSecret ? (
            <details>
              <summary className="cursor-pointer opacity-80">Mostrar secreto (no lo muestres al grabar)</summary>
              <code className="mt-2 block break-all">{conn.webhookSecret}</code>
            </details>
          ) : (
            <p className="opacity-60">El secreto aparece aquí después de guardar.</p>
          )}
        </Card>
        {isLocal ? (
          <Notice tone="amber">
            Estás en tu PC (modo local): Zernio no puede llegar a <code>localhost</code>. Para recibir mensajes reales
            despliega la app (Fase 7) o usa un túnel como Cloudflare Tunnel y pon su URL en APP_URL.
          </Notice>
        ) : null}
      </section>

      {conn ? (
        <form action={disconnectWhatsappAction}>
          <button type="submit" className="text-sm text-red-600 hover:underline">Desconectar WhatsApp (borra las credenciales guardadas)</button>
        </form>
      ) : null}
    </div>
  );
}
