"use client";

import type { Role } from "@/lib/domain";
import { ActionIcon, type ActionIconName } from "./action-icon";

export type MobileAction = "add-enrollment" | "remove-enrollment" | "notes" | "schedule";
export function MobileActions({ role, disabled, onOpen }: { role: Role; disabled: boolean; onOpen: (action: MobileAction) => void }) {
  const actions: { action: MobileAction; label: string; icon: ActionIconName; color: string }[] = [];
  if (role === "adm" || role === "grade") actions.push({ action: "notes", label: "Editar observações da grade", icon: "notes", color: "border-[#b6d3e9] bg-[#dff0fc] text-[#245d85]" });
  if (role === "grade") actions.push({ action: "schedule", label: "Editar grade ou horário", icon: "schedule", color: "border-[#b8c7dc] bg-[#e6ecf8] text-[#3a5279]" });
  else {
    if (role === "adm") actions.push({ action: "remove-enrollment", label: "Remover aluno de um horário", icon: "remove", color: "border-[#e5bdb5] bg-[#fbe9e5] text-[#963e35]" });
    actions.push({ action: "add-enrollment", label: "Adicionar aluno a um horário", icon: "add", color: "border-[#24563d] bg-green text-white" });
  }
  return <nav aria-label="Atalhos de edição no celular" className="fixed right-4 z-30 flex flex-col items-end gap-3 min-[621px]:hidden" style={{ bottom: "calc(104px + env(safe-area-inset-bottom, 0px))" }}>
    {actions.map((item) => <button key={item.action} type="button" aria-label={item.label} title={item.label} disabled={disabled} onClick={() => onOpen(item.action)} className={`flex size-14 items-center justify-center rounded-full border shadow-[0_4px_16px_rgba(25,71,53,0.2)] active:scale-95 ${item.color}`}><ActionIcon name={item.icon} /></button>)}
  </nav>;
}
