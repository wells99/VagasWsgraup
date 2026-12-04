"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function Modal({ title, children, onClose, className = "" }: { title: string; children: ReactNode; onClose: () => void; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} aria-labelledby="modal-title" onCancel={(e) => { e.preventDefault(); onClose(); }}
    onClick={(e) => { if (e.target === e.currentTarget) { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose(); } }}
    className={`w-[calc(100%_-_32px)] max-w-[440px] rounded-[14px] border border-line bg-white p-6 text-ink shadow-2xl ${className}`}>
    <div className="mb-5 flex shrink-0 items-center justify-between gap-4">
      <h2 id="modal-title" className="text-xl font-semibold tracking-[-.035em]">{title}</h2>
      <button type="button" aria-label="Fechar" onClick={onClose} className="rounded-md px-2 py-1 text-xl text-muted hover:bg-[#f3f6f2]">×</button>
    </div>
    {children}
  </dialog>;
}
