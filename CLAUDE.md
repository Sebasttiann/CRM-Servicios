@AGENTS.md

# CRM Light — guía para Claude Code

Agenda + agente de IA por WhatsApp, adaptable a cualquier negocio de servicios.
**La especificación completa está en `docs/ESPECIFICACION.md`: léela antes de cambiar el esquema, el agente o la instalación.**

## Estado

- **Fase 0 terminada:** esquema, migraciones, paquetes de nicho (dental, abogados), modo local, pruebas.
- **Fase 1 terminada:** login con better-auth, primer admin (el registro se cierra solo), asistente `/setup`, Ajustes y "Estado del sistema".
- **Fase 2 terminada:** motor de horarios (`src/scheduling/engine.ts`, función pura), agenda semanal, nueva cita, horario semanal, bloqueos, agendas (recursos) y servicios.
- **Fase 3 terminada:** contactos (lista, búsqueda, ficha con línea de tiempo y campos del nicho), pipeline, bandeja y Simulador. Mensajes entrantes por `receiveInbound` (`src/crm/messaging.ts`); adaptadores de canal en `src/channels/`.
- **Fase 4 terminada:** agente (`src/agent/`): cliente OpenAI-compatible, 11 herramientas validadas, ejecutor con las reglas, cola con debounce y Ajustes → Agente IA (clave cifrada, FAQ, registro de respuestas).
- **Fase 5 terminada:** WhatsApp vía Zernio (`src/channels/zernio*.ts`): adaptador, webhook firmado e idempotente, ventana de 24 h, recordatorios 24 h/2 h con plantilla, `/api/cron/tick` y Ajustes → WhatsApp. **Contrato de Zernio tomado del CRM Laravel; falta probarlo con una cuenta real.**
- **Fase 6 terminada:** Ajustes → Nicho: cambiar de nicho con vista previa y "cambio limpio" (`applyNichePack(..., { replace })`), generador con IA (`src/niche/generate.ts`, valida con Zod y reintenta), exportar/importar JSON y paquete `general` ("Otro negocio de servicios").
- **Fase 6D terminada:** diseño: tokens de color (`bg-brand`, `text-muted`, `text-brand-ink` en `globals.css`), color de marca aplicado a todo el panel, menú con página activa y barra inferior móvil (`src/components/app-nav.tsx`), buscador (`search-select.tsx`) y Pipeline arrastrable.
- **Siguiente: Fase 7** — despliegue (Vercel + Supabase, Docker, Coolify), `setup.sql` y guía de errores.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run local` | Base embebida + migraciones + datos demo + app en http://localhost:3000 (`-- --reset`, `-- --sin-datos`, `-- --puerto 3001`) |
| `npm test` | Pruebas (Vitest). Usan Postgres en memoria con las migraciones reales |
| `npm run typecheck` / `npm run lint` | Comprobaciones |
| `npm run db:generate` | Genera una migración a partir de `src/db/schema.ts` |
| `npm run db:migrate` | Aplica migraciones a `DATABASE_URL` |
| `npm run db:seed` | Carga datos demo en `DATABASE_URL` |
| `npm run local -- --produccion` | Modo local con `next build` + `next start` (sin recarga en caliente) |
| `npm run admin:reset-password` | Contraseña temporal para el admin (`-- --correo x`, `-- --remoto` para `DATABASE_URL`) |

## Reglas del proyecto

1. **El esquema vive en `src/db/schema.ts`.** Para cambiarlo: editar → `npm run db:generate` → revisar el SQL → `npm test`. Lo que Drizzle no expresa va en migraciones escritas a mano (`drizzle-kit generate --custom`), como `drizzle/0001_constraints.sql`.
2. **Los paquetes de nicho son datos, no código.** Formato en `src/niche/schema.ts` (Zod). Archivos en `src/niche/packs/`. Todo paquete —de archivo, de usuario o generado por IA— pasa por `applyNichePack`, que lo valida.
3. **El modelo de IA nunca toca la base de datos.** Solo llama herramientas validadas; el servidor inyecta `contact_id` y `conversation_id`.
4. **Invariantes que no se rompen** (cada una con prueba): solo se reserva un horario ofrecido; nunca se confirma una cita que no se creó; dos citas activas no se solapan; el agente no ve datos de otros contactos; un mensaje del proveedor se procesa una sola vez.
5. **Postgres estándar.** No usar el cliente de Supabase en el navegador ni funciones exclusivas de Supabase fuera de `docs/` y los scripts de despliegue.
6. **Sin secretos en el repo.** Solo `.env.example`. Nunca imprimir claves en logs.
7. **Textos de la interfaz en español; nombres de código y tablas en inglés.**
8. **Cada página y cada acción protegida llama a `requireStaff()` / `requireAdmin()` (`src/lib/session.ts`) por sí misma.** El layout también redirige, pero no basta: la página se ejecuta en paralelo y puede filtrar datos (pasó con el Inicio). Una página nueva del panel va en `src/app/(app)/`.
9. **Solo el primer usuario puede registrarse.** Lo exige un hook en `src/lib/auth.ts`, no la interfaz; añadir personal (Fase posterior) debe pasar por una invitación del admin, nunca abriendo el registro.
10. **Las citas solo se crean con `bookAppointment` (`src/scheduling/availability.ts`)**, que exige que el horario salga del motor. El motor no usa la hora del servidor: todo se calcula en la zona del negocio con `src/scheduling/time.ts`. Para un cambio en el motor, primero la prueba en `tests/scheduling.test.ts`.
11. **Colores solo con tokens** (`globals.css`): `bg-canvas`, `bg-surface`, `bg-surface-2`, `border-line`, `bg-sidebar`, `bg-brand`/`text-brand-fg`/`text-brand-ink`, `text-muted`. Nunca `blue-600`, `border-black/10` ni `opacity-60` para texto: el color de marca lo elige el negocio y debe verse bien en claro y oscuro. **Animaciones** con las clases de `globals.css` (`animate-enter` con `--i` para escalonar, `animate-pop`, `animate-grow`, `lift`, `press`); respetan "reducir movimiento". **Estilos repetidos solo en `src/components/ui.tsx`** (`ButtonLink`, `Chip`, `Badge`, `Notice`, `Card`, `ListBox`, `PageHeader`…). En una pantalla nueva, úsalos en vez de copiar clases de Tailwind: el rediseño de la Fase 6D se hace en ese archivo. Los pendientes de UX se anotan en la especificación (punto 9).

## Cosas que sorprenden

- **Next.js 16 con Cache Components activado.** Cualquier lectura a la base debe estar dentro de `<Suspense>` o llamar antes a `await connection()` (de `next/server`). Antes de escribir código de Next, lee la guía en `node_modules/next/dist/docs/` (ver AGENTS.md).
- **El proyecto es CommonJS** (sin `"type": "module"`): los scripts con `tsx` no admiten `await` en el nivel superior ni `import.meta`. Envuelve en `async function main()`.
- **El modo local (PGlite) acepta una sola conexión.** Por eso `getDb()` guarda la conexión en `globalThis` y usa `max: 1` cuando `LOCAL_MODE=1`. No crear conexiones nuevas por ruta.
- **Con el pooler de Supabase** hay que usar `prepare: false` (ya está en `src/db/client.ts`).
- En Windows, `Ctrl+C` sobre `npm run local` puede dejar procesos de Node vivos en los puertos 3000 y 54329; ciérralos antes de reiniciar.
- **Auth y Cache Components:** las páginas del panel declaran `export const instant = false` (dependen de la sesión). El inicio y cierre de sesión van por el cliente de better-auth (`/api/auth/*`) para que aplique la limitación de intentos; el resto de formularios usan Server Actions.
- **Lanzar `npm run local` desde una herramienta/script:** hazlo desde un terminal normal o PowerShell. Lanzado en segundo plano desde un subshell de Git Bash, Turbopack falla con `exit code 0xc0000142` al arrancar el procesador de CSS.
- **Probar el agente sin gastar:** `tests/agent.test.ts` usa un modelo simulado (`fakeLlm`) que sigue un guion. Toda regla nueva del agente necesita una prueba ahí. El modelo real solo se usa en la app.
- **El agente responde en segundo plano** con `after()` (`src/agent/schedule.ts`) tras el debounce; `/api/agent/process` (con `CRON_SECRET`) procesa lo pendiente si algo quedó colgado.
- **El tick** (`/api/cron/tick`, `Authorization: Bearer CRON_SECRET`) procesa el agente pendiente, envía recordatorios y deja `last_tick_at`. En modo local lo llama `npm run local` cada minuto.
- **Zernio no llega a localhost:** para probar WhatsApp real hace falta una URL pública (despliegue o túnel) en `APP_URL`.
- **Todo mensaje entrante pasa por `receiveInbound`** (Simulador hoy, webhooks en la Fase 5): es la que garantiza que un mensaje del proveedor se guarde una sola vez. No insertes en `messages` por otro camino.
- **Saltos de línea:** `.gitattributes` fuerza LF también en Windows. Si algún archivo aparece en CRLF, los scripts que buscan `\n` fallan en silencio: haz que tus reemplazos fallen si no encuentran el texto.
- Clonar en una ruta corta: con carpetas muy anidadas el compilador puede fallar por el límite de caracteres de Windows.
