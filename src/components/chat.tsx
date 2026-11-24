/** Burbujas de chat compartidas por la Bandeja y el Simulador. */
import { formatDateTime } from "@/lib/format";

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

const SENDER = { contact: "", agent: "Agente IA", staff: "Equipo", system: "Sistema" } as const;

/** `perspective`: en la Bandeja el equipo está a la derecha; en el Simulador, el cliente. */
export function ChatThread({ items, timezone, perspective }: { items: ChatMessage[]; timezone: string; perspective: "staff" | "contact" }) {
  if (items.length === 0) return <p className="py-8 text-center text-sm opacity-50">Todavía no hay mensajes.</p>;
  return (
    <ol className="space-y-2">
      {items.map((m) => {
        const mine = perspective === "staff" ? m.direction === "out" : m.direction === "in";
        const label = m.sender === "staff" ? (m.staffName ?? SENDER.staff) : SENDER[m.sender];
        return (
          <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                mine ? "rounded-br-sm bg-blue-600 text-white" : "rounded-bl-sm bg-black/5 dark:bg-white/10"
              }`}
            >
              {label && m.direction === "out" ? <p className={`mb-0.5 text-xs font-medium ${mine ? "text-white/80" : "opacity-60"}`}>{label}</p> : null}
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={`mt-1 text-right text-[10px] ${mine ? "text-white/70" : "opacity-50"}`}>
                {formatDateTime(m.createdAt, timezone)}
                {m.status === "failed" ? ` · no se envió${m.error ? `: ${m.error}` : ""}` : ""}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
