"use client";

import { useState } from "react";
import { trackOf, type Board, type Slot, type Track } from "@/lib/domain";
import { Modal } from "./modal";
import { TrackChoices } from "./track-choices";
import { SlotPicker } from "./slot-picker";

export function ShortcutModal({ kind, board, track: initialTrack, live, onNotes, onSlot, onClose }: {
  kind: "notes" | "schedule"; board: Board; track: Track; live: boolean;
  onNotes: (track: Track) => void; onSlot: (track: Track, slot: Slot | null) => void; onClose: () => void;
}) {
  const [track, setTrack] = useState<Track>(kind === "notes" ? "presencial" : initialTrack);
  const [mode, setMode] = useState<"edit" | "new">("edit");
  const [id, setId] = useState<string | null>(null);
  const slot = board.slots.find((value) => value.id === id && trackOf(value) === track) ?? null;
  return <Modal title={kind === "notes" ? "Observações da grade" : "Editar grade"} onClose={onClose}>
    <TrackChoices value={track} onChange={(value) => { setTrack(value); setId(null); }} />
    {kind === "schedule" && <>
      <div role="group" aria-label="Tipo de edição" className="mb-4 flex gap-2">{(["edit", "new"] as const).map((value) => <button key={value} type="button" aria-pressed={mode === value} onClick={() => { setMode(value); setId(null); }} className={`rounded-lg border px-3 py-2 text-sm ${mode === value ? "border-green bg-[#e0efcf] text-green" : "border-line text-muted"}`}>{value === "edit" ? "Editar existente" : "Criar novo"}</button>)}</div>
      {mode === "edit" && <SlotPicker key={track} board={board} track={track} selectedId={id} onSelect={(value) => setId(value.id)} onClearSelection={() => setId(null)} mode="edit" />}
    </>}
    {kind === "notes" && <p className="mb-4 text-sm text-muted">Ao continuar, as observações atuais da grade selecionada serão abertas para edição.</p>}
    {!live && <p role="status" className="mt-3 text-sm text-[#744d14]">Reconectando ao quadro ao vivo…</p>}
    <div className="modal-actions mt-5 flex justify-end gap-2"><button type="button" onClick={onClose} className="button">Cancelar</button><button type="button" disabled={!live || (kind === "schedule" && mode === "edit" && !slot)} onClick={() => kind === "notes" ? onNotes(track) : onSlot(track, mode === "new" ? null : slot)} className="button primary">{kind === "notes" ? "Editar observações" : mode === "new" ? "Abrir cadastro" : "Editar horário"}</button></div>
  </Modal>;
}
