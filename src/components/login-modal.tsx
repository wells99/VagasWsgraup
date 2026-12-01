"use client";

import { useState, type FormEvent } from "react";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/domain";
import { Modal } from "./modal";

export function LoginModal({ onClose, onLogin }: { onClose: () => void; onLogin: (role: Role) => Promise<void> }) {
  const [role, setRole] = useState<Role>("vendedor");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setPassword("");
      await onLogin(data.role);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível entrar. Tente novamente."); }
    finally { setBusy(false); }
  }
  return <Modal title="Login" onClose={onClose}>
    <p className="mb-5 text-sm text-muted">Entre com seu perfil para editar a grade de vagas.</p>
    <p className="mb-5 text-sm text-muted">Você pode fechar esta janela para consultar a grade sem login.</p>
    <form onSubmit={submit} className="grid gap-4">
      <label className="label">Perfil<select autoFocus value={role} onChange={(e) => setRole(e.target.value as Role)} className="field" name="username" autoComplete="username">
        {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
      </select></label>
      <label className="label">Senha<input type="password" required maxLength={256} autoComplete="current-password" name="password" value={password} onChange={(e) => setPassword(e.target.value)} className="field" /></label>
      {error && <p role="alert" className="text-sm text-[#9b3328]">{error}</p>}
      <button disabled={busy} className="button primary mt-1" type="submit">{busy ? "Entrando…" : "Entrar"}</button>
    </form>
  </Modal>;
}
