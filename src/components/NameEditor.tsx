"use client";

import { useRef, useState } from "react";

import { MAX_PACKAGE_NAME_LENGTH } from "@/lib/packageStore";

interface NameEditorProps {
  initialName: string;
  onSave: (name: string) => void;
  onClose: () => void;
}

/** Campo per rinominare un pacco in linea. Invio salva, Esc annulla, uscendo dal campo salva. */
export function NameEditor({ initialName, onSave, onClose }: NameEditorProps) {
  const [value, setValue] = useState(initialName);
  // Evita un doppio salvataggio (Invio + blur) o un salvataggio dopo Esc.
  const doneRef = useRef(false);

  const finish = (shouldSave: boolean) => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (shouldSave) onSave(value);
    onClose();
  };
  const save = () => finish(true);

  return (
    <input
      type="text"
      autoFocus
      value={value}
      maxLength={MAX_PACKAGE_NAME_LENGTH}
      onChange={(event) => setValue(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          save();
        } else if (event.key === "Escape") {
          event.preventDefault();
          finish(false);
        }
      }}
      onClick={(event) => event.stopPropagation()}
      aria-label="Nome del pacco"
      placeholder="Es. Cuffie"
      name="trkName"
      autoComplete="off"
      autoCorrect="off"
      enterKeyHint="done"
      data-1p-ignore
      data-lpignore="true"
      data-form-type="other"
      className="h-10 w-full min-w-0 rounded-xl border border-orange-500 bg-white px-3 text-base font-semibold text-zinc-900 ring-4 ring-orange-500/15 outline-none dark:bg-zinc-900 dark:text-zinc-50"
    />
  );
}
