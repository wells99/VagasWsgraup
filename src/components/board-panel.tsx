"use client";

import { Fragment, useEffect, useState } from "react";
import { DAYS, ROLE_LABELS, TRACK_LABELS, trackOf, type Slot, type Track } from "@/lib/domain";
import { useBoard } from "@/hooks/use-board";
import { StudentsInput } from "./students-input";
import { LoginModal } from "./login-modal";
import { NotesModal } from "./notes-modal";
import { BoardNotes } from "./board-notes";
import { SlotModal } from "./slot-modal";

const number = new Intl.NumberFormat("pt-BR");
const date = (value?: string) => value ? value.split("-").reverse().join("/") : "--";

export function BoardPanel() {
  const { board, role, live, error, notice, setError, setNotice, refreshSession, mutate, logout } = useBoard();
  const [track, setTrack] = useState<Track>("interativo");
  const [day, setDay] = useState<number | null>(null);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [editor, setEditor] = useState<{ slot: Slot | null; revision: number } | null>(null);
  const [notesEditor, setNotesEditor] = useState<{ track: Track; text: string; revision: number } | null>(null);
  useEffect(() => { if (role !== "grade") setEditor(null); if (role !== "grade" && role !== "adm") setNotesEditor(null); }, [role]);
  useEffect(() => { if (day !== null && board && !board.slots.some((s) => trackOf(s) === track && s.day === day)) setDay(null); }, [board, day, track]);

  const category = board?.slots.filter((s) => trackOf(s) === track) ?? [];
  const active = category.filter((s) => s.active);
  const pending = active.filter((s) => s.available === null).length;
  const capacity = active.reduce((total, s) => total + s.capacity, 0);
  const free = active.reduce((total, s) => total + (s.available ?? 0), 0);
  const totals = [board && !pending ? number.format(free) : "--", board && !pending ? number.format(capacity - free) : "--", board ? number.format(capacity) : "--"];
  const shown = category.filter((s) => (day === null || s.day === day) && (!onlyAvailable || (s.active && (s.available ?? 0) > 0)));
  const notes = board?.notes[track] ?? "";
  const canEditNotes = role === "adm" || role === "grade";
  const columnCount = role ? 5 : 4;

  return <>
    <header className="bg-[#183b2b] text-white">
      <div className="page-width flex h-[67px] items-center justify-between gap-4 max-[620px]:h-[56px]">
        <div className="flex items-center gap-[11px] font-semibold tracking-[-.025em]">
          <span aria-hidden="true" className="grid size-[30px] shrink-0 grid-cols-2 gap-[3px] rounded-lg bg-[#d9edb6] p-[7px]">{[0, 1, 2, 3].map((i) => <i key={i} className={`rounded-[2px] border-[1.5px] border-[#27503b] ${i === 3 ? "bg-[#27503b]" : ""}`} />)}</span>
          <span>Painel de vagas</span>
        </div>
        <div className="flex items-center justify-end gap-[18px] text-[.84rem] max-[620px]:gap-3">
          {role ? <><span className="font-medium">{ROLE_LABELS[role]}</span><button type="button" onClick={() => void logout()} className="rounded-md border border-white/35 px-3 py-1.5 hover:bg-white/10">Sair</button></>
            : <button type="button" onClick={() => setLoginOpen(true)} className="rounded-md border border-white/35 px-3 py-1.5 hover:bg-white/10">Login</button>}
        </div>
      </div>
    </header>

    <main className="page-width pb-[60px] pt-[46px] max-[620px]:py-[30px]">
      <h1 className="m-0 text-[clamp(2rem,5vw,3.25rem)] leading-[1.06] font-semibold tracking-[-.07em]">Horários e vagas</h1>
      <div role="tablist" aria-label="Escolher grade" className="mt-5 flex w-fit flex-wrap gap-1 rounded-lg border border-line bg-white p-1">
        {(["interativo", "tecnico"] as const).map((value) => <button key={value} id={`aba-${value}`} type="button" role="tab" aria-selected={track === value} aria-controls={`quadro-${value}`} onClick={() => { setTrack(value); setDay(null); }} className={`rounded-md px-3 py-2 text-sm font-semibold ${track === value ? "bg-green text-white" : "text-green hover:bg-[#e8f1e8]"}`}>{value === "interativo" ? "Grade semanal" : "Grade Técnico"}</button>)}
      </div>
      <BoardNotes key={track} track={track} text={notes} loading={!board} canEdit={canEditNotes} disabled={!board || !live} onEdit={() => { if (board) { setError(""); setNotesEditor({ track, text: notes, revision: board.revision }); } }} />
      {error && <p role="alert" className="mb-4 text-sm text-[#9b3328]">{error}</p>}
      {!live && <p role="status" className="mb-4 rounded-lg border border-[#ead3a9] bg-[#fff7e8] px-3 py-2 text-sm text-[#744d14]">{board ? "Reconectando automaticamente. As edições ficam pausadas até confirmar os dados atuais." : "Conectando ao quadro ao vivo…"}</p>}
      {pending > 0 && <p role="status" className="mb-4 text-sm text-[#744d14]">{pending} horário(s) aguardando o Adm preencher os dados atuais.</p>}
      {notice && <p role="status" className="mb-4 text-sm text-green">{notice}</p>}

      <dl aria-label={`Resumo de vagas: ${TRACK_LABELS[track]}`} className="mb-[25px] grid grid-cols-3 gap-[14px] max-[620px]:gap-[6px]">
        {["Vagas livres", "Vagas ocupadas", "Capacidade"].map((label, i) => <div key={label} className={`rounded-[13px] border px-5 py-[18px] max-[620px]:p-[10px] ${i === 0 ? "border-[#cfe4bb] bg-[#e0efcf]" : "border-line bg-white"}`}>
          <dt className={`text-[.88rem] font-medium max-[620px]:text-[.73rem] ${i === 0 ? "text-[#33543e]" : "text-muted"}`}>{label}</dt>
          <dd className="mt-[6px] text-[2.2rem] leading-[1.15] font-semibold tracking-[-.06em] tabular-nums max-[620px]:text-[1.6rem]">{totals[i]}</dd>
        </div>)}
      </dl>

      <section aria-label="Quadros de vagas" className="overflow-hidden rounded-[14px] border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-[22px] pt-5 pb-[14px] max-[620px]:px-[10px] max-[620px]:pt-[15px] max-[620px]:pb-[10px]">
          <h2 className="text-xl font-semibold tracking-[-.035em]">{track === "tecnico" ? "Grade Técnico" : "Grade semanal"}</h2>
          <div className="flex flex-wrap items-center gap-3">
            <span aria-label={live ? "Atualização automática ativa" : "Atualização automática reconectando"} className={`flex items-center gap-1.5 text-xs ${live ? "text-green" : "text-[#744d14]"}`}><span aria-hidden="true" className={`size-1.5 rounded-full ${live ? "bg-[#4f8a60]" : "bg-[#9d6a20]"}`} />{live ? "Ao vivo" : "Reconectando"}</span>
            {role === "grade" && <button type="button" disabled={!board || !live} onClick={() => { if (board) { setError(""); setEditor({ slot: null, revision: board.revision }); } }} className="button py-1.5 text-sm">{track === "tecnico" ? "Nova turma" : "Novo horário"}</button>}
          </div>
        </div>
        <div role="tabpanel" id={`quadro-${track}`} aria-labelledby={`aba-${track}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-[22px] max-[620px]:px-[10px]">
            <p className="text-xs text-muted">{TRACK_LABELS[track]} · {active.length} {track === "tecnico" ? "turmas" : "horários"}</p>
            <label className="flex items-center gap-[7px] text-[.86rem] text-green"><input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} disabled={!board} className="size-4 accent-[#24563d]" /> Somente com vagas</label>
          </div>
          {board && <div role="group" aria-label="Filtrar por dia" className="flex flex-wrap gap-[6px] px-[22px] pb-4 max-[620px]:px-[10px] max-[620px]:pb-3">
            {[null, ...DAYS.map((_, i) => i).filter((d) => category.some((s) => s.day === d))].map((d) => <button key={d ?? "all"} type="button" aria-pressed={day === d} onClick={() => setDay(d)} className={`rounded-[7px] border px-3 py-[7px] text-[.85rem] font-medium ${day === d ? "border-green bg-green text-white" : "border-[#e1e9e1] bg-[#f7f9f6] text-green hover:bg-[#e8f1e8]"}`}>{d === null ? "Todos" : DAYS[d].replace("-feira", "")}</button>)}
          </div>}
          {!board || !shown.length ? <p className="border-t border-line px-[18px] py-[30px] text-center text-muted">{!board ? "Carregando horários…" : onlyAvailable ? "Nenhum horário com vagas neste filtro." : "Nenhum horário cadastrado."}</p>
            : <div className="overflow-x-auto"><table aria-label={`Horários e vagas: ${TRACK_LABELS[track]}`} className="w-full table-fixed border-collapse tabular-nums">
              <colgroup>
                <col style={{ width: role === "grade" ? "28%" : role ? "32%" : "42%" }} />
                <col style={{ width: role === "grade" ? "14%" : role ? "16%" : "20%" }} />
                <col style={{ width: "22%" }} />
                <col style={{ width: role === "grade" ? "12%" : role ? "14%" : "16%" }} />
                {role && <col style={{ width: role === "grade" ? "24%" : "16%" }} />}
              </colgroup>
              <thead><tr>{[track === "tecnico" ? "Turma / Horário" : "Horário", "Vagas livres", "Capacidade", "Alunos", ...(role ? ["Ação"] : [])].map((title, i) => <th key={title} scope="col" className={`border-y border-line bg-[#f4f7f3] px-4 py-3 text-center text-[.8rem] font-semibold text-muted max-[620px]:px-0.5 max-[620px]:py-[9px] max-[620px]:text-[.65rem] ${i === 0 ? "pl-[22px] text-left! max-[620px]:pl-2" : ""}`}>{title}</th>)}</tr></thead>
              {DAYS.map((name, d) => {
                const slots = shown.filter((s) => s.day === d);
                return slots.length > 0 && <tbody key={name}>
                  <tr><th colSpan={columnCount} scope="rowgroup" className="border-b border-[#e7ede6] bg-[#f8faf7] px-4 py-3 pl-[22px] text-left text-[.81rem] font-semibold text-green max-[620px]:py-[9px] max-[620px]:pl-2">{name}</th></tr>
                  {slots.map((slot) => <Fragment key={slot.id}>
                    <tr className={slot.active ? "" : "bg-[#f8faf7] text-muted"}>
                      <td className="table-cell table-first">
                        {slot.code && <div className="mb-1 text-[.85rem] font-bold text-green">{slot.code}<span className="ml-1 text-xs font-normal text-muted">{slot.shift}</span></div>}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="whitespace-nowrap max-[380px]:text-[.72rem]">{slot.start} às {slot.end}</span>
                          {!slot.active && <span className="text-xs font-normal">Inativo</span>}
                          {role === "grade" && <button type="button" disabled={!live} aria-label={`Editar horário: ${slot.code ?? name}, ${slot.start}`} onClick={() => { setError(""); setEditor({ slot, revision: board.revision }); }} className="text-xs font-normal text-green underline underline-offset-2">Editar</button>}
                        </div>
                      </td>
                      <td className="table-cell"><span title={slot.available === null ? "Aguardando preenchimento pelo Adm" : undefined} className={`inline-grid min-w-[34px] place-items-center rounded-[6px] px-2 py-1 text-[.87rem] font-bold max-[620px]:min-w-[26px] max-[620px]:px-[5px] ${slot.available === null ? "bg-[#fff0d6] text-[#744d14]" : slot.available === 0 ? "bg-[#f2ebe8] text-[#7c4233]" : "bg-[#dfefe2] text-[#175538]"}`}>{slot.available === null ? "--" : number.format(slot.available)}</span></td>
                      <td className="table-cell">{number.format(slot.capacity)}</td>
                      {role ? <StudentsInput key={`${slot.id}-${role}-${slot.available}`} slot={slot} role={role} disabled={!live} onSave={(students) => mutate({ action: "availability", id: slot.id, revision: board.revision, available: slot.capacity - students })} /> : <td className="table-cell">{slot.available === null ? "--" : number.format(slot.capacity - slot.available)}</td>}
                    </tr>
                    {track === "tecnico" && <tr className="bg-[#fafcf9]"><td colSpan={columnCount} className="border-b border-line px-[22px] pb-3 pt-1 text-xs text-muted max-[620px]:px-2">Aula inaugural: {date(slot.inauguralDate)}<span className="mx-2">·</span>Abertura: {date(slot.openingDate)}</td></tr>}
                  </Fragment>)}
                </tbody>;
              })}
            </table></div>}
        </div>
      </section>
    </main>
    {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} onLogin={async () => { setLoginOpen(false); setNotice(""); await refreshSession(); }} />}
    {editor && role === "grade" && <SlotModal slot={editor.slot} track={track} revision={editor.revision} saveError={error} onClose={() => setEditor(null)} onSave={mutate} />}
    {notesEditor && canEditNotes && <NotesModal {...notesEditor} saveError={error} onSave={mutate} onClose={() => setNotesEditor(null)} />}
  </>;
}
