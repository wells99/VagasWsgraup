"use client";

import { useState, type FormEvent } from "react";
import { TRACK_LABELS, type Mutation, type Track } from "@/lib/domain";
import { Modal } from "./modal";

export function NotesModal({ track, text, revision, saveError, onSave, onClose }: { track: Track; text: string; revision: number; saveError: string; onSave: (mutation: Mutation) => Promise<boolean>; onClose: () => void }) {
  const [value, setValue] = useState(text);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const ok = await onSave({ action: "notes", track, revision, text: value });
    setBusy(false); if (ok) onClose();
  }
  return <Modal title="Editar observações" onClose={onClose}>
    <form onSubmit={submit} className="grid gap-4">
      <label className="label">{TRACK_LABELS[track]}<textarea autoFocus value={value} onChange={(event) => setValue(event.target.value)} rows={12} maxLength={12000} className="field resize-y text-sm leading-relaxed" placeholder="Informe avisos, datas e orientações para os vendedores." /></label>
      <p className="text-xs text-muted">As observações ficam públicas e aparecem automaticamente para todos que estiverem com o quadro aberto.</p>
      {saveError && <p role="alert" className="text-sm text-[#9b3328]">{saveError}</p>}
      <div className="modal-actions flex justify-end gap-2"><button type="button" disabled={busy} onClick={onClose} className="button">Cancelar</button><button type="submit" disabled={busy} className="button primary">{busy ? "Salvando…" : "Salvar observações"}</button></div>
    </form>
  </Modal>;
}
