"use client";

import { useState, type FormEvent } from "react";
import { DAYS, TRACK_LABELS, TRACKS, trackOf, type Mutation, type Slot, type Track } from "@/lib/domain";
import { Modal } from "./modal";

export function SlotModal({ slot, track: initialTrack, revision, saveError, onClose, onSave }: { slot: Slot | null; track: Track; revision: number; saveError: string; onClose: () => void; onSave: (mutation: Mutation) => Promise<boolean> }) {
  const [track, setTrack] = useState(slot ? trackOf(slot) : initialTrack);
  const [code, setCode] = useState(slot?.code ?? "");
  const [shift, setShift] = useState<NonNullable<Slot["shift"]>>(slot?.shift ?? "Manhã");
  const [inauguralDate, setInauguralDate] = useState(slot?.inauguralDate ?? "");
  const [openingDate, setOpeningDate] = useState(slot?.openingDate ?? "");
  const [day, setDay] = useState(slot?.day ?? 0);
  const [start, setStart] = useState(slot?.start ?? "08:00");
  const [end, setEnd] = useState(slot?.end ?? "10:00");
  const [capacity, setCapacity] = useState(String(slot?.capacity ?? 10));
  const [available, setAvailable] = useState(slot?.available?.toString() ?? "");
  const [active, setActive] = useState(slot?.active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (start >= end) { setError("O término deve ser depois do início."); return; }
    if (available !== "" && Number(available) > Number(capacity)) { setError("As vagas livres não podem superar a capacidade."); return; }
    setBusy(true); setError("");
    const success = await onSave({ action: "save", revision, id: slot?.id, slot: { track, day, start, end, capacity: Number(capacity), available: available === "" ? null : Number(available), active,
      ...(track === "presencial" ? { code: code.trim(), shift, ...(inauguralDate ? { inauguralDate } : {}), ...(openingDate ? { openingDate } : {}) } : {}) } });
    setBusy(false);
    if (success) onClose();
  }
  async function remove() {
    if (!slot) return;
    setBusy(true);
    const success = await onSave({ action: "delete", revision, id: slot.id });
    setBusy(false);
    if (success) onClose();
  }
  return <Modal title={slot ? "Editar horário" : "Novo horário"} onClose={onClose}>
    <form onSubmit={save} className="grid gap-4">
      <label className="label">Grade<select autoFocus className="field" value={track} onChange={(e) => setTrack(e.target.value as Track)}>{TRACKS.map((value) => <option key={value} value={value}>{TRACK_LABELS[value]}</option>)}</select></label>
      {track === "presencial" && <div className="grid grid-cols-2 gap-3"><label className="label">Turma<input required maxLength={30} className="field" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ex.: CEC03-M" /></label><label className="label">Turno<select className="field" value={shift} onChange={(e) => setShift(e.target.value as typeof shift)}>{["Manhã", "Tarde", "Noite", "Integral"].map((value) => <option key={value}>{value}</option>)}</select></label></div>}
      <label className="label">Dia da semana<select className="field" value={day} onChange={(e) => setDay(Number(e.target.value))}>{DAYS.map((name, i) => <option key={name} value={i}>{name}</option>)}</select></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Início<input required type="time" value={start} onChange={(e) => setStart(e.target.value)} className="field" /></label>
        <label className="label">Término<input required type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="field" /></label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Capacidade<input required type="number" min={0} max={10000} step={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} className="field" /></label>
        <label className="label">Vagas livres<input type="number" min={0} max={Number(capacity)} step={1} placeholder="--" value={available} onChange={(e) => setAvailable(e.target.value)} className="field" /></label>
      </div>
      <p className="-mt-2 text-xs text-muted">Deixe as vagas livres em branco para o Adm preencher depois.</p>
      {track === "presencial" && <div className="grid grid-cols-2 gap-3"><label className="label">Aula inaugural<input type="date" className="field" value={inauguralDate} onChange={(e) => setInauguralDate(e.target.value)} /></label><label className="label">Data de abertura<input type="date" className="field" value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} /></label></div>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-4 accent-green" /> Horário ativo</label>
      {(error || saveError) && <p role="alert" className="text-sm text-[#9b3328]">{error || saveError}</p>}
      <div className="modal-actions mt-1 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="button" disabled={busy}>Cancelar</button>
        <button type="submit" disabled={busy} className="button primary">{busy ? "Salvando…" : "Salvar horário"}</button>
      </div>
    </form>
    {slot && <div className="mt-5 border-t border-line pt-4">
      {deleting ? <div className="grid gap-3"><p className="text-sm text-[#9b3328]">Excluir este horário e suas vagas?</p><div className="flex gap-3"><button type="button" onClick={remove} disabled={busy} className="rounded-lg bg-[#9b3328] px-3 py-2 text-sm text-white">Confirmar exclusão</button><button type="button" onClick={() => setDeleting(false)} className="text-sm underline">Voltar</button></div></div>
        : <button type="button" onClick={() => setDeleting(true)} className="text-sm text-[#9b3328] underline underline-offset-2">Excluir horário</button>}
    </div>}
  </Modal>;
}
