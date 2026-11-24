/** El "tick" que corre cada minuto: respuestas pendientes del agente, recordatorios y latido. */
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { businessSettings } from "@/db/schema";
import { processDueJobs, releaseStaleJobs } from "@/agent/queue";
import { sendDueReminders } from "./reminders";

export async function runTick(db: Db, now = new Date()) {
  await releaseStaleJobs(db, now);
  const jobs = await processDueJobs(db, { limit: 20 });
  const reminders = await sendDueReminders(db, now);
  await db.update(businessSettings).set({ lastTickAt: now }).where(eq(businessSettings.id, true));
  return { agentJobs: jobs.length, reminders };
}
