"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { publicBoard, type Board, type Mutation, type Role } from "@/lib/domain";
import { schedulePageDeadline } from "@/lib/page-deadline";

export function useBoard() {
  const [board, setBoard] = useState<Board | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [live, setLive] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const boardRef = useRef<Board | null>(null);
  const roleRef = useRef<Role | null>(null);
  const liveRef = useRef(false);
  const saving = useRef(false);
  const etag = useRef("");
  const sessionRequest = useRef(0);
  const reloading = useRef(false);
  const reloadPage = useCallback(() => {
    if (reloading.current) return;
    reloading.current = true;
    window.location.reload();
  }, []);

  const accept = useCallback((next: Board) => {
    if (boardRef.current && next.revision < boardRef.current.revision) return;
    boardRef.current = next;
    setBoard(next);
  }, []);
  const fetchBoard = useCallback(async () => {
    const view = roleRef.current;
    const response = await fetch("/api/schedules", { cache: "no-cache", headers: etag.current ? { "If-None-Match": etag.current } : {} });
    if (view !== roleRef.current) return;
    if (response.status === 304) return;
    const next = await response.json();
    if (!response.ok) throw new Error(next.error);
    etag.current = response.headers.get("etag") ?? "";
    accept(next);
  }, [accept]);
  const refreshSession = useCallback(async () => {
    const requestId = ++sessionRequest.current;
    const response = await fetch("/api/auth", { cache: "no-store" });
    const session = await response.json();
    if (!response.ok) throw new Error(session.error);
    // Uma verificação antiga não deve desfazer um login mais recente.
    if (requestId !== sessionRequest.current) return roleRef.current;
    const lostSession = roleRef.current !== null && session.role === null;
    const changed = roleRef.current !== session.role;
    roleRef.current = session.role;
    setRole(session.role);
    setExpiresAt(session.expiresAt);
    setSessionReady(true);
    if (changed) etag.current = "";
    if (lostSession) {
      if (boardRef.current) accept(publicBoard(boardRef.current));
      reloadPage();
      return null;
    }
    if (session.role === "grade") await fetchBoard();
    else if (boardRef.current) accept(publicBoard(boardRef.current));
    return session.role as Role | null;
  }, [accept, fetchBoard, reloadPage]);

  useEffect(() => {
    void refreshSession().catch((e) => setError(e instanceof Error ? e.message : "Não foi possível conferir o login."));
    const source = new EventSource("/api/schedules/events");
    let lastEvent = Date.now();
    let hasSnapshot = false;
    let unavailable = false;
    let active = true;
    const offline = () => { liveRef.current = false; if (active) setLive(false); };
    const online = () => {
      const connected = active && source.readyState === EventSource.OPEN;
      liveRef.current = connected; if (active) setLive(connected);
    };
    const snapshot = async (event: Event) => {
      lastEvent = Date.now();
      try {
        const next = JSON.parse((event as MessageEvent).data) as Board;
        if (!next || !Array.isArray(next.slots) || !next.notes) throw new Error("Atualização inválida.");
        if (roleRef.current === "grade") await fetchBoard(); else accept(next);
        if (!active) return;
        hasSnapshot = true; unavailable = false; online();
      } catch { offline(); }
    };
    source.addEventListener("ready", (event) => void snapshot(event));
    source.addEventListener("update", (event) => void snapshot(event));
    source.addEventListener("unavailable", () => { unavailable = true; offline(); });
    source.addEventListener("heartbeat", (event) => {
      lastEvent = Date.now();
      const { revision } = JSON.parse((event as MessageEvent).data);
      if (typeof revision !== "number") { offline(); return; }
      if (!boardRef.current || revision > boardRef.current.revision) {
        void fetchBoard().then(() => { hasSnapshot = true; unavailable = false; online(); }).catch(offline);
      } else if (hasSnapshot && !unavailable) online();
    });
    source.onerror = offline;
    const watchdog = setInterval(() => { if (Date.now() - lastEvent > 12000) offline(); }, 2000);
    const onVisible = () => {
      if (document.hidden) return;
      if (Date.now() - lastEvent > 12000) offline();
      void refreshSession().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; source.close(); clearInterval(watchdog); document.removeEventListener("visibilitychange", onVisible); };
  }, [accept, fetchBoard, refreshSession]);

  useEffect(() => {
    if (!expiresAt) return;
    const expire = () => {
      roleRef.current = null; setRole(null); setExpiresAt(null); etag.current = "";
      if (boardRef.current) accept(publicBoard(boardRef.current));
      reloadPage();
    };
    return schedulePageDeadline(expiresAt, expire);
  }, [accept, expiresAt, reloadPage]);

  async function mutate(mutation: Mutation): Promise<boolean> {
    if (!liveRef.current) { setError("Conexão interrompida. Aguarde a atualização automática antes de editar."); return false; }
    if (saving.current) { setError("Aguarde a alteração atual terminar."); return false; }
    saving.current = true; setError(""); setNotice("");
    try {
      const response = await fetch("/api/schedules", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(mutation) });
      const data = await response.json();
      if (response.status === 401) { roleRef.current = null; setRole(null); setExpiresAt(null); reloadPage(); }
      if (response.status === 409) {
        await fetchBoard();
        setNotice("Outra pessoa alterou a grade. Confira os valores atualizados antes de tentar novamente.");
      }
      if (!response.ok) throw new Error(data.error);
      accept(data); etag.current = ""; setNotice("Alterações salvas.");
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar. Tente novamente."); return false; }
    finally { saving.current = false; }
  }
  async function logout() {
    try {
      const response = await fetch("/api/auth", { method: "DELETE" });
      if (!response.ok) throw new Error("Não foi possível sair. Tente novamente.");
      sessionRequest.current++;
      roleRef.current = null; setRole(null); setExpiresAt(null); etag.current = ""; setNotice("");
      if (boardRef.current) accept(publicBoard(boardRef.current));
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível sair."); }
  }
  return { board, role, sessionReady, live, error, notice, setError, setNotice, refreshSession, reloadPage, mutate, logout };
}
