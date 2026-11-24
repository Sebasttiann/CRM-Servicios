"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, SubmitButton, TextInput, inputClass } from "@/components/form";
import { bookAction } from "../actions";

type Props = {
  serviceId: string;
  slots: { value: string; label: string }[];
  contacts: { id: string; label: string }[];
  contactWord: string;
  defaultContactId?: string;
};

export function BookForm({ serviceId, slots, contacts, contactWord, defaultContactId }: Props) {
  const [state, action] = useActionState(bookAction, {});
  const [contactId, setContactId] = useState(defaultContactId ?? (contacts.length ? "" : "new"));

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="serviceId" value={serviceId} />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Horario</legend>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
          {slots.map((s, i) => (
            <label key={s.value} className="cursor-pointer">
              <input type="radio" name="slot" value={s.value} required defaultChecked={i === 0 && slots.length === 1} className="peer sr-only" />
              <span className="block rounded-lg border border-black/15 px-2 py-2 text-center text-sm peer-checked:border-blue-600 peer-checked:bg-blue-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-blue-600/40 dark:border-white/20">
                {s.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">{contactWord}</legend>
        <select name="contactId" value={contactId} onChange={(e) => setContactId(e.target.value)} className={inputClass} required>
          <option value="" disabled>Elige…</option>
          <option value="new">+ Nuevo ({contactWord.toLowerCase()} que no está en la lista)</option>
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
        {contactId === "new" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nombre">
              <TextInput name="newName" required maxLength={120} />
            </Field>
            <Field label="Teléfono (opcional)" hint="Con código de país, p. ej. +51 999 888 777">
              <TextInput name="newPhone" type="tel" inputMode="tel" />
            </Field>
          </div>
        ) : null}
      </fieldset>

      <Field label="Notas (opcional)">
        <textarea name="notes" rows={2} maxLength={1000} className={inputClass} />
      </Field>

      <FormMessage error={state.error} />
      <SubmitButton pending="Agendando…">Agendar</SubmitButton>
    </form>
  );
}
