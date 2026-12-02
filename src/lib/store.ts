import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { applyMutation, decodeBoard, initialBoard, type Board, type Mutation, type Role } from "./domain";
import { withFileLock, writeJson } from "./files";
import { usesDatabase } from "./database-config";

// Arquivo de execução, administrado fora dos artefatos de build.
export function dataPath() { return resolve(/* turbopackIgnore: true */ process.env.SCHEDULES_FILE || "./data/schedules.json"); }
type Cached = { signature: string; board: Board };
const state = globalThis as typeof globalThis & { schedulesCacheV3?: Map<string, Cached>; schedulesReadsV3?: Map<string, Promise<Board>> };
const cache = state.schedulesCacheV3 ??= new Map();
const reads = state.schedulesReadsV3 ??= new Map();
const signature = (s: Awaited<ReturnType<typeof stat>>) => `${s.mtimeMs}:${s.ctimeMs}:${s.size}:${s.ino}`;
export async function readBoard(fresh = false): Promise<Board> {
  if (usesDatabase()) return (await import("./prisma-store")).readDatabaseBoard(fresh);
  const path = dataPath();
  try {
    const stamp = signature(await stat(/* turbopackIgnore: true */ path));
    const cached = cache.get(path);
    if (!fresh && cached?.signature === stamp) return structuredClone(cached.board);
    const key = `${path}:${stamp}`;
    const existing = reads.get(key);
    if (!fresh && existing) return structuredClone(await existing);
    const pending = (async () => {
      const board = decodeBoard(JSON.parse(await readFile(/* turbopackIgnore: true */ path, "utf8")));
      // Não associa uma leitura antiga ao carimbo de uma gravação concorrente.
      if (signature(await stat(/* turbopackIgnore: true */ path)) === stamp) cache.set(path, { signature: stamp, board });
      return board;
    })();
    if (!fresh) reads.set(key, pending);
    try { return structuredClone(await pending); }
    finally { if (reads.get(key) === pending) reads.delete(key); }
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return initialBoard();
    throw error; // Arquivo inválido nunca é sobrescrito silenciosamente.
  }
}

export async function mutateBoard(role: Role, mutation: Mutation) {
  if (usesDatabase()) return (await import("./prisma-store")).mutateDatabaseBoard(role, mutation);
  return withFileLock(dataPath(), async () => {
    const next = applyMutation(await readBoard(true), role, mutation, randomUUID());
    await writeJson(dataPath(), next);
    cache.delete(dataPath());
    return next;
  });
}
