/** Formatos de fecha y hora para la interfaz, siempre en la zona del negocio. */
import { formatMinutes, wallClock, type LocalDate } from "@/scheduling/time";

export function formatTime(instant: Date, timeZone: string): string {
  return formatMinutes(wallClock(timeZone, instant).minuteOfDay);
}

/** "lunes 2 de marzo" */
export function formatDayLabel(date: LocalDate): string {
  return new Intl.DateTimeFormat("es", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(date.year, date.month - 1, date.day)));
}

/** "lun 2 mar, 09:30" */
export function formatDateTime(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("es", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(instant);
}

export function formatMoney(cents: number | null, currency: string): string {
  if (cents === null) return "";
  return new Intl.NumberFormat("es", { style: "currency", currency }).format(cents / 100);
}
