/**
 * Conexión a Postgres. Funciona igual con Supabase, un Postgres propio o el modo local.
 *
 * Solo para uso en el servidor: nunca importar desde componentes de cliente.
 * Con el pooler de Supabase (modo transacción) hay que desactivar los prepared
 * statements — por eso `prepare: false`.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import postgres from "postgres";
import * as schema from "./schema";

/** Cualquier base Drizzle sobre Postgres (postgres-js en producción, PGlite en pruebas). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export function createDb(
  url: string | undefined = process.env.DATABASE_URL,
  options: { max?: number } = {},
) {
  if (!url) {
    throw new Error(
      "Falta DATABASE_URL. Copia .env.example a .env.local o ejecuta `npm run local`.",
    );
  }
  const sql = postgres(url, {
    prepare: false,
    // El modo local (PGlite) acepta una sola conexión a la vez. DB_POOL_MAX permite ajustarlo
    // (por ejemplo, en planes de Postgres con pocas conexiones).
    max: options.max ?? (Number(process.env.DB_POOL_MAX) || (process.env.LOCAL_MODE === "1" ? 1 : 5)),
  });
  return { db: drizzle(sql, { schema }), sql };
}

// Next.js compila cada ruta por separado y recarga módulos en desarrollo; guardar la
// conexión en `globalThis` evita abrir una por ruta (el modo local solo admite una).
const globalForDb = globalThis as unknown as { __crmDb?: ReturnType<typeof createDb> };

/** Instancia compartida (se crea la primera vez que se usa, no al importar). */
export function getDb(): Db {
  globalForDb.__crmDb ??= createDb();
  return globalForDb.__crmDb.db;
}
