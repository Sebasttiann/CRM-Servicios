"use client";

import { useActionState } from "react";
import type { AppointmentStatus } from "@/db/schema";
import { changeStatusAction } from "./actions";

const ACTIONS: Record<AppointmentStatus, { status: AppointmentStatus; label: string }[]> = {
  scheduled: [
    { status: "confirmed", label: "Confirmar" },
    { status: "completed", label: "Atendida" },
    { status: "no_show", label: "No asistió" },
    { status: "cancelled", label: "Cancelar" },
  ],
  confirmed: [
    { status: "completed", label: "Atendida" },
    { status: "no_show", label: "No asistió" },
    { status: "cancelled", label: "Cancelar" },
  ],
  completed: [{ status: "scheduled", label: "Deshacer" }],
  no_show: [{ status: "scheduled", label: "Deshacer" }],
  cancelled: [],
};

export function StatusActions({ id, status }: { id: string; status: AppointmentStatus }) {
  const [state, action, pending] = useActionState(changeStatusAction, {});
  const options = ACTIONS[status];
  if (options.length === 0) return null;

  return (
    <form action={action} className="flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="id" value={id} />
      {options.map((o) => (
        <button
          key={o.status}
          type="submit"
          name="status"
          value={o.status}
          disabled={pending}
          onClick={(e) => {
            if (o.status === "cancelled" && !confirm("¿Cancelar esta cita? El horario quedará libre.")) {
              e.preventDefault();
            }
          }}
          className={`rounded-md border px-2 py-0.5 text-xs disabled:opacity-50 ${
            o.status === "cancelled"
              ? "border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950"
              : "border-black/15 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          }`}
        >
          {o.label}
        </button>
      ))}
      {state.error ? <span className="w-full text-xs text-red-600">{state.error}</span> : null}
    </form>
  );
}
