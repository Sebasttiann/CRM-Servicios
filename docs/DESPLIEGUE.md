# Desplegar CRM Light

Si nunca desplegaste nada, usa la **Ruta A**. La Ruta B (probar en tu PC con `npm run local` o con
Claude Code) está en el [README](../README.md).

| Ruta | Para quién | Qué necesitas | Cron de recordatorios |
|---|---|---|---|
| **A. Vercel + Supabase** | Cualquiera, solo con el navegador | Cuentas gratuitas de GitHub, Vercel y Supabase | `pg_cron` de Supabase (SQL que te da la app) |
| **C1. Docker Compose en un VPS** | Quien ya tiene un servidor | Un VPS con Docker y un dominio | Incluido: la app lo hace sola |
| **C2. Coolify** | Quien usa Coolify | Coolify y una base Postgres | Incluido: la app lo hace sola |

En todos los casos la app necesita estas variables de entorno:

| Variable | Qué es | Obligatoria |
|---|---|---|
| `DATABASE_URL` | Cadena de conexión de Postgres | Sí |
| `AUTH_SECRET` | Firma las sesiones | Sí |
| `ENCRYPTION_KEY` | Cifra las claves de IA y WhatsApp guardadas | Sí |
| `CRON_SECRET` | Protege `/api/cron/tick` | Sí |
| `APP_URL` | URL pública, sin barra final (`https://mi-crm.vercel.app`) | En Vercel se detecta sola; en las demás rutas, sí |
| `LLM_API_KEY`, `LLM_BASE_URL` | Clave de IA | No: se puede pegar en Ajustes → Agente IA |

Los tres secretos se generan con **[`docs/secretos.html`](secretos.html)**: funciona sin internet y
nada se envía a ningún servidor. GitHub muestra su código en lugar de la página, así que ábrelo de una
de estas formas:
- En GitHub, pulsa **Download raw file** y abre el archivo descargado con doble clic.
- Si el repositorio tiene GitHub Pages activado desde la carpeta `docs/`, en `https://TU-USUARIO.github.io/TU-REPO/secretos.html`.
- En tu PC, con `npm run local`, en http://localhost:3000/secretos.html.

En un servidor también sirve `openssl rand -hex 32`.

> **Nunca** pegues los secretos en un chat, en un video ni en GitHub. Si los mostraste, genera otros.

---

## Ruta A — Vercel + Supabase (~25 min, solo navegador)

### 1. Tu copia del código
En GitHub, abre este repositorio y pulsa **Use this template → Create a new repository**. Puede ser privado.

### 2. La base de datos (Supabase)
1. En [supabase.com](https://supabase.com) crea un proyecto. Elige la región más cercana a tus clientes y guarda la contraseña de la base.
2. Pulsa **Connect** (arriba) → pestaña **Transaction pooler** y copia la cadena. Empieza por
   `postgresql://postgres.xxxx:[YOUR-PASSWORD]@aws-…pooler.supabase.com:6543/postgres`.
3. Reemplaza `[YOUR-PASSWORD]` por tu contraseña.

> Usa **siempre** la del *pooler* (puerto **6543**), no la conexión directa (5432). En Vercel la
> directa falla. Es el error más común.

### 3. Los secretos
Abre `docs/secretos.html` y deja la pestaña abierta.

### 4. Vercel
1. En [vercel.com](https://vercel.com) → **Add New → Project** → importa tu repositorio.
2. En **Environment Variables** agrega `DATABASE_URL` (paso 2) y `AUTH_SECRET`, `ENCRYPTION_KEY` y `CRON_SECRET` (paso 3).
3. **Deploy.** El build aplica solo las migraciones (crea las tablas) antes de compilar.

Debes ver el build en verde y una URL como `https://tu-proyecto.vercel.app`.

> Si el build falla en "Aplicando migraciones", revisa `DATABASE_URL` (ver errores 1 y 3).
> **Respaldo:** en Supabase → **SQL Editor → New query**, pega todo
> [`supabase/setup.sql`](../supabase/setup.sql) y pulsa **Run**. Después vuelve a desplegar.

### 5. Instalar
Abre tu URL. Te lleva a `/setup`:
1. Crea la cuenta de administrador. Después el registro se cierra solo.
2. Completa el asistente: nombre del negocio, **zona horaria** y nicho.

### 6. El agente
En **Ajustes → Agente IA** pega tu clave de [OpenRouter](https://openrouter.ai), con un crédito pequeño, elige el modelo y pulsa **Probar conexión**. Activa el agente.

Prueba en el **Simulador**: escribe "quiero una cita". El agente debe ofrecer horarios y agendar.

### 7. El cron (recordatorios)
Vercel en su plan gratuito solo permite cron diarios, así que el minuto a minuto lo hace Supabase:
1. En la app abre **Estado del sistema**. Al final aparece **Programar el cron en Supabase** → **Copiar SQL de pg_cron**.
2. Supabase → **SQL Editor → New query** → pega el SQL.
3. Reemplaza `PEGA_AQUI_TU_CRON_SECRET` por tu `CRON_SECRET` → **Run**.
4. En un minuto, "Cron (recordatorios)" se pone en verde en Estado del sistema.

### 8. WhatsApp (opcional)
**Ajustes → WhatsApp**: pega la clave de Zernio y configura el webhook con la URL que muestra la app.

> **Vercel Hobby (gratis) es solo para uso no comercial.** Si atiendes clientes reales necesitas un
> plan de pago de Vercel, o usa la Ruta C.

### Mi dominio propio
En Vercel → **Settings → Domains** agrega tu dominio. Luego define `APP_URL=https://tu-dominio.com`
en las variables de entorno y vuelve a desplegar. Actualiza también la URL del webhook en Zernio y
el SQL de `pg_cron`, que puedes volver a ejecutar sin problema.

---

## Ruta C1 — Docker Compose en un VPS

Incluye la app, Postgres y Caddy (HTTPS automático). El cron corre dentro de la app.

```bash
git clone https://github.com/TU-USUARIO/TU-REPO.git crm && cd crm
cp .env.docker.example .env
nano .env            # DOMAIN, POSTGRES_PASSWORD y los 3 secretos
docker compose up -d --build
docker compose logs -f app   # debe decir "Migraciones al día" y "Ready"
```

Antes, apunta tu dominio (registro **A**) a la IP del servidor y abre los puertos 80 y 443.
Después abre `https://TU-DOMINIO/setup`.

**Actualizar:** `git pull && docker compose up -d --build`. Las migraciones nuevas se aplican al arrancar.

**Respaldo de la base:**
```bash
docker compose exec db pg_dump -U crm crm > respaldo-$(date +%F).sql
```
Programa este comando a diario (cron del sistema) y guarda los archivos fuera del servidor.

¿Ya tienes Postgres o prefieres Supabase? Usa solo el `Dockerfile`:
```bash
docker build -t crm-light .
docker run -d -p 3000:3000 --env-file .env --name crm crm-light
```
En ese caso el `.env` lleva `DATABASE_URL` y `APP_URL` en lugar de `DOMAIN` y `POSTGRES_PASSWORD`.

**Sin Docker:** con Node 22, ejecuta `npm ci && npm run build && npm run serve` con las variables
definidas. `serve` aplica migraciones, arranca la app en `PORT` (3000) y llama al cron cada minuto.

---

## Ruta C2 — Coolify

1. En Coolify crea un recurso **PostgreSQL** (versión 15 o superior) y copia su URL interna.
2. Crea una **Application** desde tu repositorio de GitHub con **Build Pack: Dockerfile**. El puerto es `3000`.
3. Variables de entorno: `DATABASE_URL` (la del paso 1), `APP_URL` (el dominio que le asignes,
   con `https://`), `AUTH_SECRET`, `ENCRYPTION_KEY` y `CRON_SECRET`.
4. **Deploy.** Al arrancar aplica las migraciones; el *healthcheck* usa `/api/health`.
5. Abre `https://tu-dominio/setup`.

El cron ya corre dentro del contenedor: no configures nada más. Activa los respaldos de la base en Coolify.

---

## Errores frecuentes

| # | Síntoma | Causa y solución |
|---|---|---|
| 1 | El build de Vercel falla en "Aplicando migraciones" con *timeout* o *ENOTFOUND* | `DATABASE_URL` mal copiada o es la conexión directa. Usa la del **Transaction pooler** (puerto 6543) y reemplaza `[YOUR-PASSWORD]`. Si la contraseña tiene símbolos (`@`, `#`, `/`), cámbiala en Supabase por una solo de letras y números. |
| 2 | "Falta DATABASE_URL" en el build | No agregaste la variable o no aplica al entorno *Production*. Agrégala y vuelve a desplegar. |
| 3 | Todo funcionaba y ahora "no se pudo conectar a la base" | El proyecto gratuito de Supabase **se pausa** tras una semana sin uso. Reanúdalo desde su panel. |
| 4 | Faltan variables o algo está en rojo | Abre **Estado del sistema**: lista lo que falta y cómo arreglarlo. |
| 5 | El inicio de sesión falla con *Invalid origin* | `APP_URL` no coincide con la dirección que usas (por ejemplo, agregaste un dominio). Corrígela y redespliega. |
| 6 | La IA responde 401 o 402 | Clave inválida o sin saldo. Revisa Ajustes → Agente IA → Probar conexión. |
| 7 | El agente "no contesta" | Está desactivado, pausado en esa conversación o superó el tope diario de gasto (Ajustes → Agente IA). |
| 8 | El webhook de WhatsApp no verifica | URL o secreto mal copiados en Zernio. Cópialos de nuevo desde Ajustes → WhatsApp. |
| 9 | WhatsApp no deja responder | Pasaron más de 24 h desde el último mensaje del cliente. Solo se permiten plantillas aprobadas. |
| 10 | Las citas salen a la hora equivocada | Zona horaria del negocio mal elegida. Corrígela en Ajustes. |
| 11 | No llegan los recordatorios | El cron no corre. En Vercel + Supabase falta el SQL de `pg_cron` (Ruta A, paso 7) o el `CRON_SECRET` del SQL no coincide. "Cron (recordatorios)" en Estado del sistema dice cuándo fue el último latido. |
| 12 | `supabase/setup.sql` falla con *already exists* | Las tablas ya existen (el build ya migró). No hace falta ejecutarlo. |
| 13 | Docker: Caddy no obtiene el certificado | El dominio todavía no apunta a la IP del servidor, o los puertos 80/443 están cerrados. |

## Seguridad

- `.env` nunca se sube a GitHub (ya está en `.gitignore`).
- Si grabas un video, usa claves de prueba y **revócalas** al terminar.
- Con datos de salud o legales, eres responsable de tu instalación: revisa los respaldos de tu base
  (Supabase gratis no incluye recuperación a un punto en el tiempo) y quién tiene acceso.
