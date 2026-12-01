import { EventEmitter } from "node:events";
import { watchFile, unwatchFile } from "node:fs";
import { dataPath, readBoard } from "./store";
import type { Board } from "./domain";
import { usesDatabase } from "./database-config";

type Hub = { emitter: EventEmitter; subscribers: number; stop: (() => void) | null; latest: Board | null };
const globalHub = globalThis as typeof globalThis & { schedulesHubV3?: Hub };
const hub = globalHub.schedulesHubV3 ??= { emitter: new EventEmitter().setMaxListeners(0), subscribers: 0, stop: null, latest: null };
export function notifyBoardChanged(board: Board) {
  if (hub.latest?.revision === board.revision && hub.latest.updatedAt === board.updatedAt) return;
  if (hub.latest && hub.latest.revision > board.revision) return;
  hub.latest = board;
  hub.emitter.emit("change", board);
}
export function latestRevision() { return hub.latest?.revision ?? null; }
export function latestBoard() { return hub.latest; }
export function subscribeBoard(onChange: (board: Board) => void, onError: () => void) {
  if (hub.subscribers++ === 0) {
    let pending = false;
    let stopped = false;
    const check = async () => {
      if (pending) return;
      pending = true;
      try { const board = await readBoard(); if (!stopped) notifyBoardChanged(board); }
      catch { if (!stopped) { hub.latest = null; hub.emitter.emit("unavailable"); } }
      finally { pending = false; }
    };
    if (usesDatabase()) {
      // Um observador por processo, independente do número de navegadores.
      // Apenas a revisão é consultada se não houver alteração.
      const timer = setInterval(() => void check(), 1000);
      timer.unref();
      hub.stop = () => { stopped = true; clearInterval(timer); };
    } else {
      const path = dataPath();
      watchFile(path, { interval: 500, persistent: false }, (current, previous) => {
        if (current.mtimeMs !== previous.mtimeMs) void check();
      });
      hub.stop = () => { stopped = true; unwatchFile(path); };
    }
  }
  hub.emitter.on("change", onChange);
  hub.emitter.on("unavailable", onError);
  return () => {
    hub.emitter.off("change", onChange);
    hub.emitter.off("unavailable", onError);
    if (--hub.subscribers === 0) { hub.stop?.(); hub.stop = null; hub.latest = null; }
  };
}
