import Link from "next/link";
import { connection } from "next/server";
import { and, asc, count, eq, gte, inArray, lt } from "drizzle-orm";
import { getDb } from "@/db/client";
import { appointments, contacts, services } from "@/db/schema";
import { totalUnread } from "@/crm/inbox";
import { formatTime } from "@/lib/format";
import { EmptyState, ListBox, Muted, PageHeader, SectionTitle } from "@/components/ui";
import { getNicheContext } from "@/lib/niche-context";
import { requireStaff } from "@/lib/session";
import { ACTIVE_STATUSES } from "@/scheduling/availability";
import { addDays, localDateOf, startOfLocalDay } from "@/scheduling/time";

export const metadata = { title: "Inicio · CRM Light" };
// Página de panel: depende de la sesión, bloquea en el servidor.
export const instant = false;

export default async function HomePage() {
  await connection();
  await requireStaff(); // cada página comprueba la sesión: no se confía solo en el layout
  const db = getDb();
  const { business, words } = await getNicheContext(db);
  const tz = business.timezone;
  const today = localDateOf(tz, new Date());
  const dayStart = startOfLocalDay(tz, today);
  const dayEnd = startOfLocalDay(tz, addDays(today, 1));

  const [todayAppointments, unread, [{ needsHuman }], [{ total }]] = await Promise.all([
    db
      .select({ id: appointments.id, startsAt: appointments.startsAt, contactName: contacts.fullName, service: services.name, contactId: contacts.id })
      .from(appointments)
      .innerJoin(contacts, eq(contacts.id, appointments.contactId))
      .innerJoin(services, eq(services.id, appointments.serviceId))
      .where(and(gte(appointments.startsAt, dayStart), lt(appointments.startsAt, dayEnd), inArray(appointments.status, [...ACTIVE_STATUSES])))
      .orderBy(asc(appointments.startsAt)),
    totalUnread(db),
    db.select({ needsHuman: count() }).from(contacts).where(eq(contacts.needsHuman, true)),
    db.select({ total: count() }).from(contacts),
  ]);

  const stats = [
    { label: `${words.appointment}s hoy`, value: todayAppointments.length, href: "/agenda" },
    { label: "Mensajes sin leer", value: unread, href: "/bandeja?filtro=sin-leer" },
    { label: "Requieren atención", value: needsHuman, href: "/contactos" },
    { label: words.contacts, value: total, href: "/contactos" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inicio"
        description={<>Nicho <code>{business.nicheKey}</code> · zona horaria <code>{tz}</code></>}
      />

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((st) => (
          <Link key={st.label} href={st.href} className="rounded-lg border border-black/10 p-4 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5">
            <dt className="text-sm opacity-70">{st.label}</dt>
            <dd className="text-3xl font-semibold">{st.value}</dd>
          </Link>
        ))}
      </dl>

      <section className="space-y-2">
        <SectionTitle>Hoy</SectionTitle>
        {todayAppointments.length === 0 ? (
          <Muted>
            No hay {words.appointment.toLowerCase()}s hoy. <Link href="/agenda/nueva" className="underline">Agendar una</Link>
          </Muted>
        ) : (
          <ListBox>
            {todayAppointments.map((a) => (
              <li key={a.id} className="flex gap-4 p-3 text-sm">
                <span className="w-12 font-mono">{formatTime(a.startsAt, tz)}</span>
                <Link href={`/contactos/${a.contactId}`} className="flex-1 font-medium hover:underline">{a.contactName ?? "Sin nombre"}</Link>
                <span className="opacity-70">{a.service}</span>
              </li>
            ))}
          </ListBox>
        )}
      </section>

      <EmptyState>
        ¿Primera vez? Abre el <Link href="/simulador" className="underline">Simulador</Link> y escribe como si fueras un {words.contact.toLowerCase()}:
        el mensaje llega a la <Link href="/bandeja" className="underline">Bandeja</Link>. Si activas el agente IA en Ajustes, responderá solo.
      </EmptyState>
    </div>
  );
}
