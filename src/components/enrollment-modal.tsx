"use client";

import { useState, type FormEvent } from "react";
import { DAYS, type Board, type Mutation, type Slot, type Track } from "@/lib/domain";
import { Modal } from "./modal";
import { TrackChoices } from "./track-choices";
import { SlotPicker } from "./slot-picker";

export function EnrollmentModal({ board, role, track: initialTrack, live, saveError, onClearError, onSave, onClose }: {
  board: Board; role: "adm" | "vendedor"; track: Track; live: boolean; saveError: string;
  onClearError: () => void; onSave: (mutation: Mutation) => Promise<boolean>; onClose: () => void;
}) {
  const [track, setTrack] = useState(initialTrack);
  const [selection, setSelection] = useState<{ slot: Slot; revision: number } | null>(null);
  const [initialStudents, setInitialStudents] = useState("");
  const [busy, setBusy] = useState(false);
  const add = role === "vendedor";
  const current = board.slots.find((slot) => slot.id === selection?.slot.id);
  const stale = Boolean(selection && (selection.revision !== board.revision || !current));
  const pending = selection?.slot.available === null;
  const available = selection?.slot.available;
  const canSave = live && !busy && selection && !stale && (pending ? !add && initialStudents !== "" : add ? available! > 0 : selection.slot.capacity - available! > 0);
  function choose(slot: Slot) { setSelection({ slot, revision: board.revision }); setInitialStudents(""); onClearError(); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || !selection) return;
    setBusy(true);
    const next = pending ? selection.slot.capacity - Number(initialStudents) : selection.slot.available! + (add ? -1 : 1);
    const ok = await onSave({ action: "availability", id: selection.slot.id, revision: selection.revision, available: next });
    setBusy(false); if (ok) onClose();
  }
  return <Modal title={add ? "Adicionar aluno" : "Remover aluno"} onClose={() => { if (!busy) onClose(); }}>
    <form onSubmit={submit} className="grid gap-4">
      <TrackChoices value={track} disabled={busy} onChange={(value) => { setTrack(value); setSelection(null); setInitialStudents(""); onClearError(); }} />
      <SlotPicker key={track} board={board} track={track} selectedId={selection?.slot.id ?? null} onSelect={choose} onClearSelection={() => { setSelection(null); setInitialStudents(""); onClearError(); }} mode={add ? "add" : "remove"} disabled={busy} />
      {selection && <div className="rounded-lg border border-line bg-[#f7f9f6] p-3 text-sm">
        <p className="font-semibold text-green">{selection.slot.code ?? DAYS[selection.slot.day]} · {selection.slot.start} às {selection.slot.end}</p>
        {!pending && <p className="mt-1 text-muted">{add ? "Adicionar 1 aluno e consumir 1 vaga livre." : "Remover 1 aluno e liberar 1 vaga."}</p>}
        {pending && !add && <label className="label mt-2">Preencha a contagem atual de alunos<select required className="field" value={initialStudents} onChange={(event) => setInitialStudents(event.target.value)}><option value="">Selecione a quantidade</option>{Array.from({ length: selection.slot.capacity + 1 }, (_, index) => <option key={index} value={index}>{index} aluno(s)</option>)}</select></label>}
      </div>}
      {!live && <p role="status" className="text-sm text-[#744d14]">Reconectando. Aguarde os dados atuais para confirmar.</p>}
      {stale && <p role="alert" className="text-sm text-[#744d14]">A grade mudou. Toque novamente na turma ou horário para conferir os valores atuais.</p>}
      {saveError && <p role="alert" className="text-sm text-[#9b3328]">{saveError}</p>}
      <div className="modal-actions flex justify-end gap-2"><button type="button" onClick={onClose} disabled={busy} className="button">Cancelar</button><button type="submit" disabled={!canSave} className={`button ${add ? "primary" : "border-[#e5bdb5] bg-[#fbe9e5] text-[#963e35] hover:enabled:bg-[#f5d8d1]"}`}>{busy ? "Salvando…" : pending ? "Salvar contagem" : add ? "Adicionar 1 aluno" : "Remover 1 aluno"}</button></div>
    </form>
  </Modal>;
}
