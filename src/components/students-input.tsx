"use client";

import { useState, type FormEvent } from "react";
import { DAYS, type Role, type Slot } from "@/lib/domain";

export function StudentsInput({ slot, role, disabled, onSave }: { slot: Slot; role: Role; disabled: boolean; onSave: (students: number) => Promise<boolean> }) {
  const students = slot.available === null ? null : slot.capacity - slot.available;
  const [value, setValue] = useState(students?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const identity = slot.code ?? DAYS[slot.day];
  const label = `Alunos: ${identity}, ${slot.start} às ${slot.end}`;
  const min = role === "vendedor" ? students ?? 0 : 0;
  const max = role === "adm" && students !== null ? students : slot.capacity;
  const blocked = role === "vendedor" && slot.available === null;
  const valid = value !== "" && /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max;
  const changed = value !== (students?.toString() ?? "");
  const formId = `students-${slot.id}`;
  async function save(next: number) { setBusy(true); const ok = await onSave(next); if (ok) setValue(String(next)); setBusy(false); }
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (valid && changed) void save(Number(value)); }
  return <>
    <td className="table-cell">
      <input form={formId} aria-label={label} title={blocked ? "Aguardando o Adm preencher as vagas atuais" : `Informe entre ${min} e ${max} alunos`} type="number" min={min} max={max} step={1} placeholder="--" required disabled={disabled || busy || blocked}
        value={value} onChange={(e) => setValue(e.target.value)} className={`h-8 w-12 max-w-full rounded-md border px-1 text-center text-[.87rem] font-bold max-[620px]:w-9 ${slot.available === null ? "border-[#d5ab64] bg-[#fff7e8] text-[#744d14]" : "border-[#c8d6cb] bg-[#dfefe2] text-[#175538]"}`} />
    </td>
    <td className="table-cell">
      <form id={formId} onSubmit={submit} className="flex flex-nowrap items-center justify-center gap-1">
        {changed ? <button type="submit" aria-label={`Salvar alunos: ${identity}, ${slot.start}`} disabled={disabled || busy || !valid} className="h-8 rounded bg-green px-1.5 text-xs text-white">Salvar</button> : <>
          {(role === "adm" || role === "grade") && <button type="button" aria-label={`Remover um aluno: ${identity}, ${slot.start}`} disabled={disabled || busy || students === null || students <= 0} onClick={() => void save(students! - 1)} className="size-8 shrink-0 rounded border border-[#c8d6cb] bg-white text-xs text-green">−1</button>}
          {(role === "vendedor" || role === "grade") && <button type="button" aria-label={`Adicionar um aluno: ${identity}, ${slot.start}`} disabled={disabled || busy || students === null || students >= slot.capacity} onClick={() => void save(students! + 1)} className="size-8 shrink-0 rounded border border-[#c8d6cb] bg-white text-xs text-green">+1</button>}
        </>}
      </form>
    </td>
  </>;
}
