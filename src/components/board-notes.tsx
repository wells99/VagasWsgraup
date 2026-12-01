"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { TRACK_LABELS, type Track } from "@/lib/domain";

export function BoardNotes({ track, text, loading, canEdit, disabled, onEdit }: {
  track: Track; text: string; loading: boolean; canEdit: boolean; disabled: boolean; onEdit: () => void;
}) {
  const content = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [expanded, setExpanded] = useState(false);
  useLayoutEffect(() => {
    const element = content.current;
    if (!element) return;
    const measure = () => setHeight(element.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const collapsible = height > 240;
  // Reserva 40px para o botão; o cartão recolhido fica perto de 30% do original.
  // O mínimo mantém o título, a edição e o início do primeiro aviso legíveis.
  const previewHeight = Math.max(104, Math.ceil(height * 0.3) - 40);
  const collapsed = collapsible && !expanded;
  const id = `avisos-${track}`;
  return <section aria-labelledby="titulo-observacoes" className="mt-5 mb-[25px] overflow-hidden rounded-[13px] border border-line bg-white">
    <div id={id} className="relative overflow-hidden" style={{ maxHeight: collapsed ? previewHeight : undefined }}>
      <div ref={content} className="p-5 max-[620px]:p-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-observacoes" className="text-sm font-semibold text-green">Observações · {TRACK_LABELS[track]}</h2>
          {canEdit && <button type="button" disabled={disabled} onClick={onEdit} className="button py-1.5 text-sm">Editar observações</button>}
        </div>
        {loading ? <p className="text-sm text-muted">Carregando observações…</p> : text ? <div className="grid gap-4 min-[800px]:grid-cols-2">
          {text.split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => <p key={index} className="whitespace-pre-line break-words text-sm leading-relaxed text-ink">{paragraph}</p>)}
        </div> : <p className="text-sm text-muted">Nenhuma observação para esta grade.</p>}
      </div>
      {collapsed && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-linear-to-t from-white to-transparent" />}
    </div>
    {collapsible && <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded((value) => !value)} className="flex min-h-10 w-full items-center justify-center border-t border-line bg-[#edf5e7] px-4 text-sm font-bold text-green underline decoration-2 underline-offset-4 hover:bg-[#e0efcf]">{expanded ? "Ver menos" : "Ver mais"}</button>}
  </section>;
}
