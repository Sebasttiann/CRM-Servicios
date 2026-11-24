/**
 * Piezas visuales compartidas. TODO el estilo repetido vive aquí: el rediseño (fase de
 * diseño, ver docs/ESPECIFICACION.md punto 9) se hace cambiando este archivo, no cada pantalla.
 *
 * Sin "use client": sirven en componentes de servidor y de cliente.
 */
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Une clases ignorando vacíos. */
export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/* ───────── Botones ───────── */

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-blue-600 font-medium text-white hover:bg-blue-700",
  secondary: "border border-black/15 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10",
  danger:
    "border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950",
  ghost: "opacity-70 hover:opacity-100 hover:underline",
};
const SIZE: Record<ButtonSize, string> = {
  sm: "rounded-md px-2 py-0.5 text-xs",
  md: "rounded-lg px-3 py-1.5 text-sm",
  lg: "rounded-lg px-4 py-2 text-sm",
};

export function buttonClass({ variant = "primary", size = "md" }: { variant?: ButtonVariant; size?: ButtonSize } = {}) {
  return cx("inline-flex items-center justify-center disabled:cursor-not-allowed disabled:opacity-60", VARIANT[variant], SIZE[size]);
}

/** Enlace con aspecto de botón. */
export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link {...props} className={cx(buttonClass({ variant, size }), className)} />;
}

/* ───────── Chips de filtro ───────── */

export function Chip({ active, className, ...props }: ComponentProps<typeof Link> & { active?: boolean }) {
  return (
    <Link
      {...props}
      aria-current={active ? "true" : undefined}
      className={cx(
        "rounded-full border px-3 py-1",
        active ? "border-blue-600 bg-blue-600 text-white" : "border-black/15 dark:border-white/20",
        className,
      )}
    />
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2 text-sm">{children}</div>;
}

/* ───────── Etiquetas ───────── */

export type Tone = "neutral" | "blue" | "green" | "amber" | "red";

const BADGE: Record<Tone, string> = {
  neutral: "bg-black/5 dark:bg-white/10",
  blue: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  green: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  red: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
};

export function Badge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return <span className={cx("rounded-full px-2 py-0.5 text-xs", BADGE[tone], className)}>{children}</span>;
}

/* ───────── Avisos ───────── */

const NOTICE: Record<Exclude<Tone, "blue" | "neutral"> | "info", string> = {
  info: "bg-black/5 dark:bg-white/10",
  green: "bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200",
  amber: "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  red: "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200",
};

export function Notice({
  tone = "info",
  role,
  className,
  children,
}: {
  tone?: keyof typeof NOTICE;
  role?: "alert" | "status";
  className?: string;
  children: ReactNode;
}) {
  return <p role={role} className={cx("rounded-lg px-3 py-2 text-sm", NOTICE[tone], className)}>{children}</p>;
}

/** Caja punteada para "todavía no hay nada aquí". */
export function EmptyState({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx("rounded-lg border border-dashed border-black/20 p-4 text-sm opacity-70 dark:border-white/25", className)}>
      {children}
    </p>
  );
}

/* ───────── Contenedores ───────── */

export const cardClass = "rounded-xl border border-black/10 p-4 dark:border-white/15";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cx(cardClass, className)} />;
}

/** Lista con separadores (filas de contactos, conversaciones, bloqueos…). */
export function ListBox({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      {...props}
      className={cx("divide-y divide-black/10 rounded-xl border border-black/10 dark:divide-white/10 dark:border-white/15", className)}
    />
  );
}

/* ───────── Textos ───────── */

/** Encabezado de página: volver, título, descripción y acciones a la derecha. */
export function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {back ? (
          <Link href={back.href} className="text-sm opacity-70 hover:underline">
            ← {back.label}
          </Link>
        ) : null}
        <h1 className="text-2xl font-bold">{title}</h1>
        {description ? <p className="text-sm opacity-70">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 text-sm">{actions}</div> : null}
    </div>
  );
}

export function SectionTitle({ children, description }: { children: ReactNode; description?: ReactNode }) {
  return (
    <div>
      <h2 className="text-lg font-semibold">{children}</h2>
      {description ? <p className="text-sm opacity-70">{description}</p> : null}
    </div>
  );
}

/** Texto secundario (fechas, ayudas, "sin datos"). */
export function Muted({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("text-sm opacity-60", className)}>{children}</p>;
}
