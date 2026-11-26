# CRM Light

Agenda + agente de IA por WhatsApp para negocios de servicios (clínicas dentales, estudios
jurídicos, estética, talleres…). Una instalación = un negocio. Se adapta a tu nicho con un
*paquete de nicho* (vocabulario, servicios, etapas, prompt del agente) sin escribir código.

> **Estado: Fase 7 de 8 (despliegue).** Ya funcionan el login, el asistente de
> instalación, la agenda, los contactos, el pipeline, la bandeja, el Simulador y el agente de
> IA, la conexión con WhatsApp (Zernio), los recordatorios automáticos y el despliegue en
> Vercel + Supabase, Docker o Coolify.
> El plan completo está en [`docs/ESPECIFICACION.md`](docs/ESPECIFICACION.md).

## Probarlo en tu PC (sin cuentas, sin Docker)

Necesitas [Node.js](https://nodejs.org) 22, 23 o 24 (se recomienda la versión LTS).

```bash
npm install
npm run local
```

Abre http://localhost:3000. La primera vez te pedirá crear tu cuenta de administrador y
terminar un asistente de 2 pasos (nombre, zona horaria y nicho). El registro se cierra después
de crear esa primera cuenta. Verás un negocio de demostración (clínica dental) con contactos,
servicios y una cita. La base de datos es un Postgres embebido guardado en `~/.crm-light/db` (fuera del proyecto, para que Next no recargue la página en bucle; los secretos locales siguen en `.local/`, que no se sube a Git).

| Comando | Qué hace |
|---|---|
| `npm run local -- --reset` | Borra la base local y empieza de cero |
| `npm run local -- --sin-datos` | Sin datos de demostración |
| `npm run local -- --puerto 3001` | Otro puerto |
| `npm run local -- --produccion` | Versión compilada: más rápida y sin recargas |
| `npm run local -- --limpiar` | Borra la caché de Next si la página se recarga en bucle |
| `npm run admin:reset-password` | ¿Olvidaste la contraseña? Genera una temporal |
| `npm test` | Ejecuta las pruebas |
| `npm run serve` | Producción sin Vercel: migra, arranca y corre el cron (tras `npm run build`) |
| `npm run db:setup-sql` | Regenera `supabase/setup.sql` tras una migración nueva |

## Qué incluye hoy

- Inicio de sesión (better-auth), primer administrador y asistente `/setup`.
- **Agenda semanal**: crear citas en horarios libres, confirmar, marcar atendida o no asistió, cancelar.
- **Tu marca**: el color que elijas en Ajustes se aplica a toda la interfaz, en claro y oscuro, y se ve bien en el móvil.
- **Contactos** con búsqueda, campos propios de tu nicho y línea de tiempo (notas, citas, cambios de etapa).
- **Pipeline** por etapas y **Bandeja** de conversaciones que se actualiza sola.
- **Simulador**: escribe como si fueras un cliente y prueba todo sin conectar WhatsApp.
- **Agente de IA** que ofrece horarios reales, agenda, cancela y deriva a una persona. Solo reserva
  horarios que el sistema ofreció y la confirmación la escribe el sistema, no la IA. Se configura en
  Ajustes → Agente IA con una clave de OpenRouter (u otra API compatible con OpenAI).
- **Cualquier rubro**: elige un nicho incluido (dental, abogados, otro negocio de servicios) o
  descríbele tu negocio a la IA en Ajustes → Nicho y arma servicios, etapas y agente por ti.
- **WhatsApp vía Zernio** (Ajustes → WhatsApp) y **recordatorios** 24 h y 2 h antes de cada cita.
- Horario de atención por día (con turno mañana/tarde), bloqueos (feriados, vacaciones), varias agendas y servicios editables.
- Ajustes del negocio y pantalla **Estado del sistema** (qué falta y cómo arreglarlo).
- 24 tablas en Postgres (contactos, conversaciones, citas, servicios, agente…) con migraciones.
- La base de datos impide por sí misma que dos citas activas se solapen.
- Paquetes de nicho validados: **dental** y **abogados**. Aplicarlos es idempotente.
- Modo local con Postgres embebido y datos de demostración.
- Pruebas automáticas de las reglas de la base de datos.

## Despliegue

[![Desplegar en Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FSebasttiann%2FCRM-Servicios&env=DATABASE_URL,AUTH_SECRET,ENCRYPTION_KEY,CRON_SECRET&envDescription=DATABASE_URL%3A%20cadena%20del%20Transaction%20pooler%20de%20Supabase%20(puerto%206543).%20Los%203%20secretos%3A%20genera%20cada%20uno%20con%20docs%2Fsecretos.html.&envLink=https%3A%2F%2Fgithub.com%2FSebasttiann%2FCRM-Servicios%2Fblob%2Fmain%2Fdocs%2FDESPLIEGUE.md&project-name=crm-light&repository-name=crm-light)

Guía paso a paso y errores frecuentes: **[`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md)**.

| Ruta | Cómo | Cron de recordatorios |
|---|---|---|
| **A. Vercel + Supabase** (recomendada) | Botón de arriba. Las migraciones corren solas en el build | SQL de `pg_cron` que entrega la app en Estado del sistema |
| **C1. VPS con Docker** (Contabo, Hetzner…) | `docker compose up -d` (app + Postgres + HTTPS con Caddy) | Incluido |
| **C2. Coolify en un VPS** (Contabo, Hetzner…) | Instalas Coolify en el servidor y despliegas desde GitHub con el `Dockerfile` | Incluido |

Secretos (`AUTH_SECRET`, `ENCRYPTION_KEY`, `CRON_SECRET`): genéralos con
[`docs/secretos.html`](docs/secretos.html), en tu navegador y sin enviar nada a ningún servidor.
Si el build no pudo crear las tablas, pega [`supabase/setup.sql`](supabase/setup.sql) en el SQL
Editor de Supabase.

## Aviso

Si lo usas con datos de pacientes o clientes, eres responsable de tu instalación, tus
credenciales y de lo que el agente le responda a las personas. Revisa qué respaldos incluye tu
plan de base de datos.
