/** Nombre y color de cada estado de cita (una sola fuente para agenda, ficha e inicio). */
import type { AppointmentStatus } from "@/db/schema";
import { Badge, type Tone } from "./ui";

export const APPOINTMENT_STATUS: Record<AppointmentStatus, { label: string; tone: Tone }> = {
  scheduled: { label: "Agendada", tone: "blue" },
  confirmed: { label: "Confirmada", tone: "green" },
  completed: { label: "Atendida", tone: "neutral" },
  no_show: { label: "No asistió", tone: "amber" },
  cancelled: { label: "Cancelada", tone: "red" },
};

export function AppointmentBadge({ status }: { status: AppointmentStatus }) {
  const s = APPOINTMENT_STATUS[status];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}
