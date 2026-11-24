"use client";
/** Piezas pequeñas de formulario compartidas por login, asistente y ajustes. */
import { useFormStatus } from "react-dom";
import type { ComponentProps, ReactNode } from "react";

export const inputClass =
  "w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm outline-none " +
  "focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-white/20";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint ? <span className="block text-xs opacity-60">{hint}</span> : null}
    </label>
  );
}

export function TextInput(props: ComponentProps<"input">) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function FormMessage({ error, ok, warning }: { error?: string; ok?: string; warning?: string }) {
  if (error) {
    return (
      <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
        {error}
      </p>
    );
  }
  if (warning) {
    return (
      <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
        {warning}
      </p>
    );
  }
  if (ok) {
    return (
      <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">
        {ok}
      </p>
    );
  }
  return null;
}

const buttonClass =
  "rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 " +
  "disabled:cursor-not-allowed disabled:opacity-60";

/** Botón para <form action={...}>: se desactiva mientras se envía. */
export function SubmitButton({ children, pending }: { children: ReactNode; pending?: string }) {
  const status = useFormStatus();
  return (
    <button type="submit" disabled={status.pending} className={buttonClass}>
      {status.pending ? (pending ?? "Guardando…") : children}
    </button>
  );
}

/** Botón para formularios que se envían con onSubmit (cliente de better-auth). */
export function Button({ busy, children, ...rest }: ComponentProps<"button"> & { busy?: boolean }) {
  return (
    <button {...rest} disabled={busy || rest.disabled} className={buttonClass}>
      {children}
    </button>
  );
}
