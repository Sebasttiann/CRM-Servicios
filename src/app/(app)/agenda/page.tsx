import { connection } from "next/server";
import { and, asc, eq, gt, isNull, lt, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { appointments, contacts, resources, services, timeOff } from "@/db/schema";
import { formatDayLabel, formatTime } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { terminologyOf } from "@/lib/terminology";
import { getBusiness } from "@/scheduling/availability";
import {
  addDays,
  dateKey,
  localDateOf,
  parseDateKey,
  startOfLocalDay,
  startOfWeek,
} from "@/scheduling/time";
import { AppointmentBadge } from "@/components/appointment-status";
import { ButtonLink, Muted, PageHeader } from "@/components/ui";
import { StatusActions } from "./status-actions";

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const metadata = { title: "Agenda · CRM Light" };
// Página de panel: depende de la sesión, bloquea en el servidor.
export const instant = false;


export default async function AgendaPage({ searchParams }: PageProps<"/agenda">) {
  await connection();
  await requireStaff();
  const db = getDb();
  const business = await getBusiness(db);
  const tz = business.timezone;
  const words = terminologyOf(business.nichePack);

  const params = await searchParams;
  const today = localDateOf(tz, new Date());
  const requested = typeof params.semana === "string" ? parseDateKey(params.semana) : null;
  const monday = startOfWeek(requested ?? today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const weekStart = startOfLocalDay(tz, monday);
  const weekEnd = startOfLocalDay(tz, addDays(monday, 7));

  const [rows, blocks] = await Promise.all([
    db
      .select({
        id: appointments.id,
        startsAt: appointments.startsAt,
        endsAt: appointments.endsAt,
        status: appointments.status,
        notes: appointments.notes,
        contactName: contacts.fullName,
        contactPhone: contacts.phone,
        serviceName: services.name,
        resourceName: resources.name,
      })
      .from(appointments)
      .innerJoin(contacts, eq(contacts.id, appointments.contactId))
      .innerJoin(services, eq(services.id, appointments.serviceId))
      .innerJoin(resources, eq(resources.id, appointments.resourceId))
      .where(and(gt(appointments.endsAt, weekStart), lt(appointments.startsAt, weekEnd)))
      .orderBy(asc(appointments.startsAt)),
    db
      .select({ startsAt: timeOff.startsAt, endsAt: timeOff.endsAt, reason: timeOff.reason, resourceName: resources.name })
      .from(timeOff)
      .leftJoin(resources, eq(resources.id, timeOff.resourceId))
      .where(and(gt(timeOff.endsAt, weekStart), lt(timeOff.startsAt, weekEnd), or(isNull(timeOff.resourceId), eq(resources.active, true)))),
  ]);
  const multipleResources = new Set(rows.map((r) => r.resourceName)).size > 1;

  const byDay = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = dateKey(localDateOf(tz, row.startsAt));
    byDay.set(key, [...(byDay.get(key) ?? []), row]);
  }

  const active = rows.filter((r) => r.status === "scheduled" || r.status === "confirmed").length;
  const label = `${formatDayLabel(days[0])} – ${formatDayLabel(days[6])}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agenda"
        description={`${capitalize(label)} · ${active} ${active === 1 ? `${words.appointment.toLowerCase()} activa` : `${words.appointment.toLowerCase()}s activas`}`}
        actions={
          <>
            <ButtonLink variant="secondary" href={`/agenda?semana=${dateKey(addDays(monday, -7))}`}>← Anterior</ButtonLink>
            <ButtonLink variant="secondary" href="/agenda">Hoy</ButtonLink>
            <ButtonLink variant="secondary" href={`/agenda?semana=${dateKey(addDays(monday, 7))}`}>Siguiente →</ButtonLink>
            <ButtonLink href="/agenda/nueva">+ Nueva {words.appointment.toLowerCase()}</ButtonLink>
          </>
        }
      />

      <div className="space-y-3">
        {days.map((day) => {
          const key = dateKey(day);
          const items = byDay.get(key) ?? [];
          const dayStart = startOfLocalDay(tz, day).getTime();
          const dayEnd = startOfLocalDay(tz, addDays(day, 1)).getTime();
          const dayBlocks = blocks.filter((b) => b.startsAt.getTime() < dayEnd && b.endsAt.getTime() > dayStart);
          const isToday = key === dateKey(today);
          return (
            <section key={key} className={`rounded-xl border p-4 ${isToday ? "border-blue-500" : "border-black/10 dark:border-white/15"}`}>
              <h2 className="mb-2 font-semibold first-letter:uppercase">
                {formatDayLabel(day)} {isToday ? <span className="ml-1 text-xs font-normal text-blue-600">hoy</span> : null}
              </h2>
              {dayBlocks.map((b, i) => (
                <p key={i} className="mb-2 rounded-md bg-black/5 px-3 py-1.5 text-sm dark:bg-white/10">
                  Bloqueado {formatTime(new Date(Math.max(b.startsAt.getTime(), dayStart)), tz)}–
                  {b.endsAt.getTime() >= dayEnd ? "fin del día" : formatTime(b.endsAt, tz)}
                  {b.reason ? ` · ${b.reason}` : ""}
                  {b.resourceName ? ` · ${b.resourceName}` : " · todo el negocio"}
                </p>
              ))}
              {items.length === 0 ? (
                <Muted>Sin {words.appointment.toLowerCase()}s.</Muted>
              ) : (
                <ul className="divide-y divide-black/10 dark:divide-white/10">
                  {items.map((a) => (
                    <li key={a.id} className={`flex flex-wrap items-start gap-x-4 gap-y-2 py-2 ${a.status === "cancelled" ? "opacity-50" : ""}`}>
                      <span className="w-24 shrink-0 font-mono text-sm">
                        {formatTime(a.startsAt, tz)}–{formatTime(a.endsAt, tz)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`font-medium ${a.status === "cancelled" ? "line-through" : ""}`}>
                          {a.contactName ?? "Sin nombre"}{" "}
                          <span className="text-sm font-normal opacity-60">{a.contactPhone ?? ""}</span>
                        </p>
                        <p className="text-sm opacity-70">
                          {a.serviceName}
                          {multipleResources ? ` · ${a.resourceName}` : ""}
                          {a.notes ? ` · ${a.notes}` : ""}
                        </p>
                      </div>
                      <AppointmentBadge status={a.status} />
                      <div className="w-full sm:w-auto">
                        <StatusActions id={a.id} status={a.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
