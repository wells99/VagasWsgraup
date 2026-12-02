"use client";

import { useState } from "react";
import { DAYS, trackOf, type Board, type Slot, type Track } from "@/lib/domain";

export function SlotPicker({ board, track, selectedId, onSelect, onClearSelection, mode, disabled = false }: {
  board: Board; track: Track; selectedId: string | null; onSelect: (slot: Slot) => void; onClearSelection: () => void;
  mode: "add" | "remove" | "count" | "edit"; disabled?: boolean;
}) {
  const [day, setDay] = useState<number | null>(null);
  const slots = board.slots.filter((slot) => trackOf(slot) === track && (mode === "edit" || slot.active))
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start) || (a.code ?? "").localeCompare(b.code ?? ""));
  const days = DAYS.map((_, index) => index).filter((index) => slots.some((slot) => slot.day === index));
  return <fieldset className="min-w-0">
    <legend className="mb-2 text-sm font-semibold text-muted">Escolha a turma ou horário</legend>
    <div role="group" aria-label="Dias dos horários" className="mb-3 flex flex-wrap gap-1.5">
      {[null, ...days].map((value) => <button key={value ?? "todos"} type="button" aria-pressed={day === value} disabled={disabled} onClick={() => { setDay(value); onClearSelection(); }} className={`rounded-md border px-2.5 py-1.5 text-xs ${day === value ? "border-green bg-green text-white" : "border-line bg-[#f7f9f6] text-green"}`}>{value === null ? "Todos" : DAYS[value].replace("-feira", "")}</button>)}
    </div>
    <div className="max-h-[32dvh] overflow-y-auto overscroll-contain rounded-lg border border-line p-2">
      {!slots.length && <p className="p-3 text-sm text-muted">Nenhum horário cadastrado nesta grade.</p>}
      {days.filter((value) => day === null || day === value).map((value) => <div key={value} className="mb-3 last:mb-0">
        <p className="mb-1.5 px-1 text-xs font-semibold text-green">{DAYS[value]}</p>
        <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">{slots.filter((slot) => slot.day === value).map((slot) => {
          const students = slot.available === null ? null : slot.capacity - slot.available;
          const blocked = mode === "add" ? slot.available === null || slot.available === 0 : mode === "remove" ? students === 0 : false;
          const description = !slot.active ? "Inativo" : slot.available === null ? "A preencher" : mode === "count" ? `${students} de ${slot.capacity} aluno(s)` : mode === "remove" ? `${students} aluno(s)` : `${slot.available} vaga(s) livre(s)`;
          return <button key={slot.id} type="button" disabled={disabled || blocked} aria-pressed={selectedId === slot.id} aria-label={`Selecionar ${slot.code ?? DAYS[slot.day]}, ${slot.start} às ${slot.end}`} onClick={() => onSelect(slot)} className={`min-h-20 rounded-lg border p-2.5 text-left text-sm ${selectedId === slot.id ? "border-green bg-[#e0efcf] text-green" : "border-line bg-white text-ink hover:enabled:bg-[#f3f6f2]"}`}>
            {slot.code && <span className="mb-1 block text-xs font-bold">{slot.code} · {slot.shift}</span>}
            <span className="block whitespace-nowrap text-[.8rem] font-medium min-[380px]:text-sm">{slot.start} às {slot.end}</span>
            <span className="mt-1 block text-xs text-muted">{description}{mode === "add" && slot.available === 0 ? " · Lotado" : ""}</span>
          </button>;
        })}</div>
      </div>)}
    </div>
  </fieldset>;
}
