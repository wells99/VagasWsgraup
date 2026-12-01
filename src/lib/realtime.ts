import { EventEmitter } from "node:events";
import { watchFile, unwatchFile } from "node:fs";
import { dataPath, readBoard } from "./store";
import type { Board } from "./domain";

type Hub = { emitter: EventEmitter; subscribers: number; path: string | null; latest: Board | null };
const globalHub = globalThis as typeof globalThis & { schedulesHubV2?: Hub };
const hub = globalHub.schedulesHubV2 ??= { emitter: new EventEmitter().setMaxListeners(0), subscribers: 0, path: null, latest: null };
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
    hub.path = dataPath();
    // Também detecta gravações de outro processo compartilhando o mesmo disco.
    watchFile(hub.path, { interval: 500, persistent: false }, (current, previous) => {
      if (current.mtimeMs !== previous.mtimeMs) void readBoard().then(notifyBoardChanged).catch(() => { hub.latest = null; hub.emitter.emit("unavailable"); });
    });
  }
  hub.emitter.on("change", onChange);
  hub.emitter.on("unavailable", onError);
  return () => {
    hub.emitter.off("change", onChange);
    hub.emitter.off("unavailable", onError);
    if (--hub.subscribers === 0 && hub.path) { unwatchFile(hub.path); hub.path = null; hub.latest = null; }
  };
}
