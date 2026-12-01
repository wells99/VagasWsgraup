import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { AppError } from "./domain";

const state = globalThis as typeof globalThis & { fileQueues?: Map<string, Promise<void>> };
const queues = state.fileQueues ??= new Map();

// FIFO no processo; a trava em disco protege também outras instâncias.
export async function withFileLock<T>(path: string, operation: () => Promise<T>): Promise<T> {
  const previous = queues.get(path) ?? Promise.resolve();
  let release!: () => void;
  const turn = new Promise<void>((done) => { release = done; });
  queues.set(path, turn);
  await previous;
  try { return await withDiskLock(path, operation); }
  finally { release(); if (queues.get(path) === turn) queues.delete(path); }
}
async function withDiskLock<T>(path: string, operation: () => Promise<T>): Promise<T> {
  await mkdir(dirname(path), { recursive: true });
  let acquired = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try { await mkdir(`${path}.lock`); acquired = true; break; }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      await new Promise((done) => setTimeout(done, 50));
    }
  }
  if (!acquired) throw new AppError(503, "Há uma operação em andamento. Tente novamente em alguns segundos.");
  try { return await operation(); }
  finally { await rm(`${path}.lock`, { recursive: true, force: true }); }
}
export async function writeJson(path: string, value: unknown) {
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temp, JSON.stringify(value, null, 2), { encoding: "utf8", mode: 0o600 });
    await rename(temp, path);
  } finally { await rm(temp, { force: true }); }
}
