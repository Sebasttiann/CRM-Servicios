/** Burbujas de chat compartidas por la Bandeja y el Simulador. */
import { dayKey, formatDayHeader, formatTime } from "@/lib/format";

export type ChatMessage = {
  id: string;
  direction: "in" | "out";
  sender: "contact" | "agent" | "staff" | "system";
  body: string | null;
  status: string;
  error: string | null;
  createdAt: Date;
  staffName?: string | null;
};

const SENDER = { contact: "", agent: "IA", staff: "Equipo", system: "Sistema" } as const;

/** `perspective`: en la Bandeja el equipo está a la derecha; en el Simulador, el cliente. */
export function ChatThread({ items, timezone, perspective }: { items: ChatMessage[]; timezone: string; perspective: "staff" | "contact" }) {
  if (items.length === 0) return <p className="py-8 text-center text-sm text-muted">Todavía no hay mensajes.</p>;
  const now = new Date(); // las páginas que lo usan son dinámicas
  return (
    <ol className="space-y-2">
      {items.map((m, i) => {
        const mine = perspective === "staff" ? m.direction === "out" : m.direction === "in";
        const label = m.sender === "staff" ? (m.staffName ?? SENDER.staff) : SENDER[m.sender];
        const newDay = i === 0 || dayKey(items[i - 1].createdAt, timezone) !== dayKey(m.createdAt, timezone);
        return (
          <li key={m.id} className="space-y-2">
            {newDay ? (
              <p className="flex justify-center py-1">
                <span className="rounded-full bg-surface px-3 py-0.5 text-xs text-muted shadow-soft ring-1 ring-line ring-inset">
                  {formatDayHeader(m.createdAt, timezone, now)}
                </span>
              </p>
            ) : null}
            <div className={`animate-pop flex ${mine ? "justify-end" : "justify-start"}`} style={{ transformOrigin: mine ? "bottom right" : "bottom left" }}>
              <div
                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-soft ${
                  mine ? "rounded-br-sm bg-brand text-brand-fg" : "rounded-bl-sm bg-surface ring-1 ring-line ring-inset"
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={`mt-1 flex items-center justify-end gap-1.5 text-[11px] ${mine ? "text-brand-fg/80" : "text-muted"}`}>
                  {label && m.direction === "out" ? <span className="font-medium">{label}</span> : null}
                  <span>{formatTime(m.createdAt, timezone)}</span>
                  {m.status === "failed" ? <span>· no se envió{m.error ? `: ${m.error}` : ""}</span> : null}
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
