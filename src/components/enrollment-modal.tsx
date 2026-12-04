"use client";

import { useState, type FormEvent } from "react";
import { DAYS, type Board, type Mutation, type Slot, type Track } from "@/lib/domain";
import { Modal } from "./modal";
import { TrackChoices } from "./track-choices";
import { SlotPicker } from "./slot-picker";

export function EnrollmentModal({ board, mode, canSetStudents = false, track: initialTrack, live, saveError, onClearError, onSave, onClose }: {
  board: Board; mode: "add" | "remove"; canSetStudents?: boolean; track: Track; live: boolean; saveError: string;
  onClearError: () => void; onSave: (mutation: Mutation) => Promise<boolean>; onClose: () => void;
}) {
  const [track, setTrack] = useState(initialTrack);
  const [selection, setSelection] = useState<{ slot: Slot; revision: number } | null>(null);
  const [initialStudents, setInitialStudents] = useState("");
  const [busy, setBusy] = useState(false);
  const [editCount, setEditCount] = useState(false);
  const add = mode === "add";
  const settingCount = canSetStudents && editCount;
  const current = board.slots.find((slot) => slot.id === selection?.slot.id);
  const stale = Boolean(selection && (selection.revision !== board.revision || !current));
  const pending = selection?.slot.available === null;
  const available = selection?.slot.available;
  const selectedStudents = selection && !pending ? selection.slot.capacity - available! : null;
  const validCount = Boolean(selection && /^\d+$/.test(initialStudents) && Number(initialStudents) <= selection.slot.capacity);
  const canSave = live && !busy && selection && !stale && (settingCount ? validCount && (pending || Number(initialStudents) !== selectedStudents) : pending ? !add && validCount : add ? available! > 0 : selectedStudents! > 0);
  function choose(slot: Slot) { setSelection({ slot, revision: board.revision }); setInitialStudents(settingCount && slot.available !== null ? String(slot.capacity - slot.available) : ""); onClearError(); }
  function changeMode(value: boolean) { setEditCount(value); setSelection(null); setInitialStudents(""); onClearError(); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || !selection) return;
    setBusy(true);
    const next = settingCount || pending ? selection.slot.capacity - Number(initialStudents) : selection.slot.available! + (add ? -1 : 1);
    const ok = await onSave({ action: "availability", id: selection.slot.id, revision: selection.revision, available: next });
    setBusy(false); if (ok) onClose();
  }
  return <Modal className="enrollment-modal" title={settingCount ? "Alterar quantidade de alunos" : add ? "Adicionar aluno" : "Remover aluno"} onClose={() => { if (!busy) onClose(); }}>
    <form onSubmit={submit} className="flex min-h-0 flex-col gap-4">
      <div className="grid min-h-0 gap-4 overflow-y-auto overscroll-contain">
        <TrackChoices value={track} disabled={busy} onChange={(value) => { setTrack(value); setSelection(null); setInitialStudents(""); onClearError(); }} />
        {canSetStudents && <div role="group" aria-label="Tipo de ajuste de alunos" className="grid grid-cols-2 gap-2">
          {[false, true].map((value) => <button key={String(value)} type="button" aria-pressed={settingCount === value} disabled={busy} onClick={() => changeMode(value)} className={`rounded-lg border px-3 py-2 text-sm font-semibold ${settingCount === value ? "border-green bg-[#e0efcf] text-green" : "border-line bg-white text-muted"}`}>{value ? "Quantidade total" : add ? "Adicionar 1" : "Remover 1"}</button>)}
        </div>}
        <SlotPicker key={`${track}-${settingCount}`} board={board} track={track} selectedId={selection?.slot.id ?? null} onSelect={choose} onClearSelection={() => { setSelection(null); setInitialStudents(""); onClearError(); }} mode={settingCount ? "count" : add ? "add" : "remove"} disabled={busy} />
        {selection && <div className="rounded-lg border border-line bg-[#f7f9f6] p-3 text-sm">
          <p className="font-semibold text-green">{selection.slot.code ?? DAYS[selection.slot.day]} · {selection.slot.start} às {selection.slot.end}</p>
          {settingCount ? <>
            <p className="mt-1 text-muted">Atual: {selectedStudents ?? "--"} aluno(s) · Capacidade: {selection.slot.capacity}</p>
            <label className="label mt-3">Quantidade de alunos<input type="number" inputMode="numeric" required min={0} max={selection.slot.capacity} step={1} className="field" value={initialStudents} disabled={busy || !live} onChange={(event) => setInitialStudents(event.target.value)} aria-describedby="students-count-help" /></label>
            <p id="students-count-help" className="mt-2 text-xs text-muted">Informe o total final de alunos, entre 0 e {selection.slot.capacity}. As vagas livres serão ajustadas automaticamente.</p>
          </> : <>
            {!pending && <p className="mt-1 text-muted">{add ? "Adicionar 1 aluno e consumir 1 vaga livre." : "Remover 1 aluno e liberar 1 vaga."}</p>}
            {pending && !add && <label className="label mt-2">Preencha a contagem atual de alunos<select required className="field" value={initialStudents} onChange={(event) => setInitialStudents(event.target.value)}><option value="">Selecione a quantidade</option>{Array.from({ length: selection.slot.capacity + 1 }, (_, index) => <option key={index} value={index}>{index} aluno(s)</option>)}</select></label>}
          </>}
        </div>}
        {!live && <p role="status" className="text-sm text-[#744d14]">Reconectando. Aguarde os dados atuais para confirmar.</p>}
        {stale && <p role="alert" className="text-sm text-[#744d14]">A grade mudou. Toque novamente na turma ou horário para conferir os valores atuais.</p>}
        {saveError && <p role="alert" className="text-sm text-[#9b3328]">{saveError}</p>}
      </div>
      <div className="modal-actions flex shrink-0 justify-end gap-2"><button type="button" onClick={onClose} disabled={busy} className="button">Cancelar</button><button type="submit" disabled={!canSave} className={`button ${settingCount || add ? "primary" : "border-[#e5bdb5] bg-[#fbe9e5] text-[#963e35] hover:enabled:bg-[#f5d8d1]"}`}>{busy ? "Salvando…" : settingCount ? "Salvar quantidade" : pending ? "Salvar contagem" : add ? "Adicionar 1 aluno" : "Remover 1 aluno"}</button></div>
    </form>
  </Modal>;
}
