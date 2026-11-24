/**
 * Autenticación con better-auth sobre el mismo Postgres (no depende de Supabase Auth).
 *
 * Regla de la versión light: el PRIMER usuario que se registra es el administrador y,
 * a partir de ahí, el registro público queda cerrado (lo exige el hook de abajo, así que
 * tampoco se puede saltar llamando directamente a /api/auth/sign-up/email).
 *
 * Solo servidor. `getAuth()` es perezosa: no toca la base ni exige secretos al importar,
 * para que `next build` funcione sin variables de entorno.
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { count } from "drizzle-orm";
import { APIError } from "better-auth/api";
import { getDb, type Db } from "@/db/client";
import {
  authAccount,
  authSession,
  authUser,
  authVerification,
  staff,
} from "@/db/schema";
import { MIN_PASSWORD_LENGTH } from "./password-policy";

export type AuthOptions = { appUrl: string; secret?: string; localMode?: boolean };

/** Separada de `getAuth()` para poder probarla con una base en memoria. */
export function createAuth(db: Db, { appUrl, secret, localMode = false }: AuthOptions) {
  return betterAuth({
    baseURL: appUrl,
    secret,
    // En local se acepta también 127.0.0.1 (es el mismo equipo).
    trustedOrigins: localMode
      ? [appUrl, appUrl.replace("localhost", "127.0.0.1")]
      : [appUrl],
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: authUser,
        session: authSession,
        account: authAccount,
        verification: authVerification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      autoSignIn: true,
    },
    databaseHooks: {
      user: {
        create: {
          before: async () => {
            const [{ total }] = await db.select({ total: count() }).from(authUser);
            if (total > 0) {
              throw new APIError("FORBIDDEN", {
                message: "El registro está cerrado: este CRM ya tiene administrador.",
              });
            }
          },
          after: async (user) => {
            await db
              .insert(staff)
              .values({ authUserId: user.id, fullName: user.name, role: "admin" })
              .onConflictDoNothing();
          },
        },
      },
    },
    // Debe ir al final: permite fijar cookies desde Server Actions.
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as unknown as { __crmAuth?: Auth };

export function getAuth(): Auth {
  globalForAuth.__crmAuth ??= createAuth(getDb(), {
    appUrl: (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
    secret: process.env.AUTH_SECRET,
    localMode: process.env.LOCAL_MODE === "1",
  });
  return globalForAuth.__crmAuth;
}
