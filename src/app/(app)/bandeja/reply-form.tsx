"use client";

import { useActionState, useEffect, useRef } from "react";
import { FormMessage, SubmitButton, inputClass } from "@/components/form";
import { Notice } from "@/components/ui";
import { replyAction } from "./actions";

export function ReplyForm({ conversationId, disabledReason }: { conversationId: string; disabledReason?: string }) {
  const [state, action] = useActionState(replyAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  if (disabledReason) return <Notice>{disabledReason}</Notice>;

  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="conversationId" value={conversationId} />
      <textarea
        name="body"
        rows={2}
        maxLength={4000}
        required
        placeholder="Escribe una respuesta… (Ctrl+Enter para enviar)"
        className={inputClass}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) ref.current?.requestSubmit();
        }}
      />
      <FormMessage error={state.error} />
      <SubmitButton pending="Enviando…">Enviar</SubmitButton>
    </form>
  );
}
