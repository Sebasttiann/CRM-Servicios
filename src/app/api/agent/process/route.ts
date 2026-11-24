/**
 * Procesa los trabajos pendientes del agente. Lo llama el cron "tick" (Fase 5) como red de
 * seguridad por si un `after()` no llegó a correr. Protegido con CRON_SECRET.
 */
import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/db/client";
import { processDueJobs, releaseStaleJobs } from "@/agent/queue";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!authorized(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const db = getDb();
  await releaseStaleJobs(db);
  const results = await processDueJobs(db, { limit: 20 });
  return Response.json({ processed: results.length, outcomes: results.map((r) => r.result.outcome) });
}
