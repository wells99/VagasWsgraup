export const GUEST_RELOAD_MS = 5 * 60 * 1000;

type Visibility = {
  readonly hidden: boolean;
  addEventListener(type: "visibilitychange", listener: () => void): void;
  removeEventListener(type: "visibilitychange", listener: () => void): void;
};

// O prazo é absoluto: fechar modais ou receber eventos da grade não o reinicia.
// Ao voltar de uma aba suspensa, verifica o vencimento imediatamente.
export function schedulePageDeadline(deadline: number, onDue: () => void, visibility?: Visibility) {
  const target = visibility ?? (typeof document === "undefined" ? undefined : document);
  let finished = false;
  function cleanup() { clearTimeout(timer); target?.removeEventListener("visibilitychange", onVisible); }
  function check() {
    if (finished || Date.now() < deadline) return;
    finished = true; cleanup(); onDue();
  }
  function onVisible() { if (!target?.hidden) check(); }
  const timer = setTimeout(check, Math.max(0, deadline - Date.now()));
  target?.addEventListener("visibilitychange", onVisible);
  return () => { finished = true; cleanup(); };
}
