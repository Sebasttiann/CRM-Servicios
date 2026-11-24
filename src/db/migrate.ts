/**
 * Aplica las migraciones de ./drizzle a la base indicada por DATABASE_URL.
 * Uso: `npm run db:migrate`. En Vercel se ejecuta dentro del build.
 */
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "./client";

export async function runMigrations(url = process.env.DATABASE_URL) {
  const { db, sql } = createDb(url, { max: 1 });
  try {
    await migrate(db, { migrationsFolder: "./drizzle" });
  } finally {
    await sql.end();
  }
}

// Ejecución directa: `tsx src/db/migrate.ts`
const isMain = process.argv[1]?.replace(/\\/g, "/").endsWith("src/db/migrate.ts");
if (isMain) {
  runMigrations()
    .then(() => console.log("✓ Migraciones aplicadas"))
    .catch((err) => {
      console.error("✗ Error al migrar:", err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
