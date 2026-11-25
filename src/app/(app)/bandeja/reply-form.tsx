"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { FormMessage } from "@/components/form";
import { replyAction } from "./actions";

function SendButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={pending ? "Enviando…" : "Enviar"}
      className="press grid size-10 shrink-0 place-items-center rounded-full bg-brand text-brand-fg shadow-soft hover:brightness-105 disabled:opacity-60"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m22 2-7 20-4-9-9-4Z" />
        <path d="M22 2 11 13" />
      </svg>
    </button>
  );
}

export function ReplyForm({ conversationId, disabledReason, hint }: { conversationId: string; disabledReason?: string; hint?: string }) {
  const [state, action] = useActionState(replyAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  if (disabledReason) {
    return <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{disabledReason}</p>;
  }

  return (
    <form ref={ref} action={action} className="space-y-1.5">
      <input type="hidden" name="conversationId" value={conversationId} />
      <div className="flex items-end gap-2">
        <textarea
          name="body"
          rows={1}
          maxLength={4000}
          required
          aria-label="Escribe una respuesta"
          placeholder="Escribe una respuesta…"
          className="max-h-32 min-h-10 w-full resize-none rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-4 focus:ring-brand/15"
          onKeyDown={(e) => {
            // Enter envía; Mayús+Enter hace salto de línea.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              ref.current?.requestSubmit();
            }
          }}
        />
        <SendButton />
      </div>
      <FormMessage error={state.error} />
      <p className="text-right text-[11px] text-muted">{hint ? `${hint} · ` : ""}Enter envía · Mayús+Enter salto de línea</p>
    </form>
  );
}
