import Link from "next/link";
import { connection } from "next/server";
import { and, asc, eq, gt, isNull, lt, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { appointments, contacts, resources, services, timeOff, type AppointmentStatus } from "@/db/schema";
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
import { StatusActions } from "./status-actions";

export const metadata = { title: "Agenda · CRM Light" };
// Página de panel: depende de la sesión, bloquea en el servidor.
export const instant = false;

const STATUS: Record<AppointmentStatus, { label: string; className: string }> = {
  scheduled: { label: "Agendada", className: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200" },
  confirmed: { label: "Confirmada", className: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200" },
  completed: { label: "Atendida", className: "bg-black/10 text-black/70 dark:bg-white/10 dark:text-white/70" },
  no_show: { label: "No asistió", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200" },
  cancelled: { label: "Cancelada", className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200" },
};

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Agenda</h1>
          <p className="text-sm opacity-70 first-letter:uppercase">
            {label} · {active} {active === 1 ? `${words.appointment.toLowerCase()} activa` : `${words.appointment.toLowerCase()}s activas`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link href={`/agenda?semana=${dateKey(addDays(monday, -7))}`} className="rounded-lg border border-black/15 px-3 py-1.5 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10">
            ← Anterior
          </Link>
          <Link href="/agenda" className="rounded-lg border border-black/15 px-3 py-1.5 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10">
            Hoy
          </Link>
          <Link href={`/agenda?semana=${dateKey(addDays(monday, 7))}`} className="rounded-lg border border-black/15 px-3 py-1.5 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10">
            Siguiente →
          </Link>
          <Link href="/agenda/nueva" className="rounded-lg bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700">
            + Nueva {words.appointment.toLowerCase()}
          </Link>
        </div>
      </div>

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
                <p className="text-sm opacity-50">Sin {words.appointment.toLowerCase()}s.</p>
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
                      <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS[a.status].className}`}>{STATUS[a.status].label}</span>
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
