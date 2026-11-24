import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";

/** Estado básico de la instancia. La pantalla "Estado del sistema" (Fase 1) lo amplía. */
export async function GET() {
  await connection(); // siempre en tiempo de petición, nunca prerenderizado
  try {
    await getDb().execute(sql`select 1`);
    return Response.json({ ok: true, db: "ok" });
  } catch (error) {
    return Response.json(
      { ok: false, db: "error", message: error instanceof Error ? error.message : "desconocido" },
      { status: 503 },
    );
  }
}
