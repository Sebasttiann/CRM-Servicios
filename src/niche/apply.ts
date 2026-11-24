/**
 * Aplica un paquete de nicho a la base de datos: etapas, servicios, horario,
 * configuración del agente y preguntas frecuentes. Es idempotente: se puede volver a
 * ejecutar sin duplicar nada (por eso sirve tanto para la instalación como para
 * cambiar de nicho desde el navegador).
 */
import { eq } from "drizzle-orm";
import type { Db } from "../db/client";
import {
  agentConfig,
  availabilityRules,
  businessSettings,
  knowledgeEntries,
  pipelineStages,
  resourceServices,
  resources,
  services,
} from "../db/schema";
import { expandDays, nichePackSchema, type NichePack } from "./schema";

export type ApplyOptions = {
  businessName?: string;
  timezone?: string;
};

export type ApplyResult = {
  pack: NichePack;
  stages: number;
  servicesCreated: number;
  resourceCreated: boolean;
  faqCreated: number;
};

/** `input` puede venir de un archivo, del navegador o de la IA: siempre se valida aquí. */
export async function applyNichePack(
  db: Db,
  input: unknown,
  options: ApplyOptions = {},
): Promise<ApplyResult> {
  const pack = nichePackSchema.parse(input);

  return db.transaction(async (tx) => {
    // 1. Negocio
    const businessPatch = {
      nicheKey: pack.key,
      nichePack: pack as unknown as Record<string, unknown>,
      ...(options.businessName ? { name: options.businessName } : {}),
      ...(options.timezone ? { timezone: options.timezone } : {}),
    };
    await tx
      .insert(businessSettings)
      .values({
        id: true,
        name: options.businessName ?? pack.label,
        timezone: options.timezone ?? "UTC",
        ...businessPatch,
      })
      .onConflictDoUpdate({ target: businessSettings.id, set: businessPatch });

    // 2. Etapas del pipeline (por clave)
    for (const [position, stage] of pack.pipeline.entries()) {
      await tx
        .insert(pipelineStages)
        .values({ key: stage.key, name: stage.name, kind: stage.kind, position })
        .onConflictDoUpdate({
          target: pipelineStages.key,
          set: { name: stage.name, kind: stage.kind, position },
        });
    }

    // 3. Servicios (por nombre; no se duplican)
    const existingServices = await tx.select().from(services);
    const byName = new Map(existingServices.map((s) => [s.name, s.id]));
    let servicesCreated = 0;
    for (const [position, svc] of pack.services.entries()) {
      if (byName.has(svc.name)) continue;
      const [row] = await tx
        .insert(services)
        .values({
          name: svc.name,
          description: svc.description,
          durationMin: svc.duration_min,
          bufferMin: svc.buffer_min ?? 0,
          priceCents: svc.price === undefined ? null : Math.round(svc.price * 100),
          position,
        })
        .returning({ id: services.id });
      byName.set(svc.name, row.id);
      servicesCreated++;
    }

    // 4. Recurso por defecto con el horario del paquete (solo si no hay ninguno)
    let resourceCreated = false;
    const existingResources = await tx.select().from(resources);
    if (existingResources.length === 0) {
      const [resource] = await tx
        .insert(resources)
        .values({ name: "Agenda principal", kind: "person" })
        .returning();
      existingResources.push(resource);
      resourceCreated = true;

      const rules = Object.entries(pack.availability_default).flatMap(([dayKey, ranges]) =>
        expandDays(dayKey).flatMap((weekday) =>
          ranges.map((range) => {
            const [start, end] = range.split("-");
            return { resourceId: resource.id, weekday, startTime: start, endTime: end };
          }),
        ),
      );
      if (rules.length > 0) await tx.insert(availabilityRules).values(rules);
    }

    // 5. Cada recurso ofrece todos los servicios del paquete
    const links = existingResources.flatMap((r) =>
      pack.services.map((s) => ({ resourceId: r.id, serviceId: byName.get(s.name)! })),
    );
    if (links.length > 0) await tx.insert(resourceServices).values(links).onConflictDoNothing();

    // 6. Agente (no toca `enabled` ni `model`: eso lo decide el asistente de instalación)
    const agentPatch = {
      name: pack.agent.name,
      tone: pack.agent.tone,
      instructions: pack.agent.instructions,
      disclaimers: pack.agent.disclaimers,
      greeting: pack.agent.greeting,
      handoffMessage: pack.agent.handoff_message,
    };
    await tx
      .insert(agentConfig)
      .values({ id: true, ...agentPatch })
      .onConflictDoUpdate({ target: agentConfig.id, set: agentPatch });

    // 7. Preguntas frecuentes (por pregunta; no se duplican)
    const existingFaq = await tx.select({ q: knowledgeEntries.question }).from(knowledgeEntries);
    const known = new Set(existingFaq.map((f) => f.q));
    const newFaq = pack.faq.filter((f) => !known.has(f.q));
    if (newFaq.length > 0) {
      await tx
        .insert(knowledgeEntries)
        .values(newFaq.map((f) => ({ question: f.q, answer: f.a, category: "general" })));
    }

    return {
      pack,
      stages: pack.pipeline.length,
      servicesCreated,
      resourceCreated,
      faqCreated: newFaq.length,
    };
  });
}

/** Lee el paquete guardado en la base (el que está activo en este negocio). */
export async function getActiveNichePack(db: Db): Promise<NichePack | null> {
  const [row] = await db
    .select({ pack: businessSettings.nichePack })
    .from(businessSettings)
    .where(eq(businessSettings.id, true));
  if (!row) return null;
  const parsed = nichePackSchema.safeParse(row.pack);
  return parsed.success ? parsed.data : null;
}
