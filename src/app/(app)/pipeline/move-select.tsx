"use client";

import { useRef } from "react";
import { moveStageAction } from "../contactos/actions";

/** Selector que mueve la tarjeta apenas se elige otra etapa (sin arrastrar). */
export function MoveSelect({ contactId, stageId, stages }: { contactId: string; stageId: string; stages: { id: string; name: string }[] }) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} action={moveStageAction}>
      <input type="hidden" name="contactId" value={contactId} />
      <select
        name="stageId"
        defaultValue={stageId}
        aria-label="Mover a otra etapa"
        onChange={() => ref.current?.requestSubmit()}
        className="w-full rounded-md border border-black/15 bg-transparent px-2 py-1 text-xs dark:border-white/20"
      >
        {stages.map((s) => (
          <option key={s.id} value={s.id}>{s.id === stageId ? `En: ${s.name}` : `Mover a: ${s.name}`}</option>
        ))}
      </select>
    </form>
  );
}
