import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { database } from "./prisma";
import { databaseBoard, scheduleRecord } from "./database-board";
import { AppError, applyMutation, BOARD_SCHEMA_VERSION, TRACKS, type Board, type Mutation, type Role } from "./domain";
import { storedTrackKeys } from "./legacy-track";

type Cache = { board: Board | null; checked: number; pending: Promise<Board> | null };
const state = globalThis as typeof globalThis & { schoolDatabaseCacheV3?: Cache };
const cache = state.schoolDatabaseCacheV3 ??= { board: null, checked: 0, pending: null };
const uninitialized = () => new AppError(503, "Banco ainda não inicializado. Crie as tabelas e importe os dados antes de ativá-lo.");

async function snapshot(tx: Prisma.TransactionClient): Promise<Board> {
  const version = await tx.boardVersion.findUnique({ where: { id: 1 } });
  if (!version) throw uninitialized();
  const [slots, notes] = await Promise.all([
    tx.schedule.findMany({ orderBy: [{ day: "asc" }, { start: "asc" }, { id: "asc" }] }),
    tx.boardNotes.findMany()
  ]);
  return databaseBoard(version, slots, notes);
}
function remember(board: Board) {
  if (!cache.board || board.revision >= cache.board.revision) {
    cache.board = structuredClone(board);
    cache.checked = Date.now();
  }
  return board;
}

export async function readDatabaseBoard(fresh = false): Promise<Board> {
  if (!fresh && cache.board && Date.now() - cache.checked < 1000) return structuredClone(cache.board);
  if (cache.pending) return structuredClone(await cache.pending);
  const pending = (async () => {
    const db = database();
    // Consulta pequena; carrega as turmas/avisos apenas quando a revisão muda.
    const version = await db.boardVersion.findUnique({ where: { id: 1 } });
    if (!version) throw uninitialized();
    if (cache.board?.revision === version.revision && cache.board.updatedAt === (version.updatedAt?.toISOString() ?? null)) {
      cache.checked = Date.now();
      return cache.board;
    }
    return remember(await db.$transaction(snapshot, { isolationLevel: "RepeatableRead", timeout: 10000 }));
  })();
  cache.pending = pending;
  try { return structuredClone(await pending); }
  catch (error) { cache.checked = 0; throw error; }
  finally { if (cache.pending === pending) cache.pending = null; }
}

export async function mutateDatabaseBoard(role: Role, mutation: Mutation): Promise<Board> {
  const next = await database().$transaction(async (tx) => {
    // Uma única trava InnoDB para as duas grades e todos os perfis/processos.
    // Só consulta o estado e aplica as regras depois de obter a trava.
    const locked = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM BoardVersion WHERE id = 1 FOR UPDATE`;
    if (!locked.length) throw uninitialized();
    const board = await snapshot(tx);
    const next = applyMutation(board, role, mutation, randomUUID());
    if (mutation.action === "notes") {
      await tx.boardNotes.upsert({ where: { track: mutation.track }, create: { track: mutation.track, content: next.notes[mutation.track] }, update: { content: next.notes[mutation.track] } });
      await tx.boardNotes.deleteMany({ where: { track: { in: storedTrackKeys(mutation.track).filter((key) => key !== mutation.track) } } });
    } else if (mutation.action === "delete") {
      await tx.schedule.delete({ where: { id: mutation.id } });
    } else {
      const slot = mutation.action === "save" && !mutation.id
        ? next.slots.find((slot) => !board.slots.some((old) => old.id === slot.id))!
        : next.slots.find((slot) => slot.id === mutation.id)!;
      const record = scheduleRecord(slot);
      await tx.schedule.upsert({ where: { id: slot.id }, create: record, update: record });
    }
    await tx.boardVersion.update({ where: { id: 1 }, data: { schemaVersion: BOARD_SCHEMA_VERSION, revision: next.revision, updatedAt: new Date(next.updatedAt!) } });
    return next;
  }, { isolationLevel: "ReadCommitted", maxWait: 10000, timeout: 10000 });
  return remember(next); // Só publica/cacheia depois do COMMIT.
}

// Operação explícita para o dia da ativação. Nunca substitui uma grade existente.
export async function importDatabaseBoard(board: Board) {
  await database().$transaction(async (tx) => {
    if (await tx.boardVersion.count() || await tx.schedule.count() || await tx.boardNotes.count()) {
      throw new Error("Importação cancelada: as tabelas do painel já contêm dados.");
    }
    await tx.boardVersion.create({ data: { id: 1, schemaVersion: BOARD_SCHEMA_VERSION, revision: board.revision, updatedAt: board.updatedAt ? new Date(board.updatedAt) : null } });
    if (board.slots.length) await tx.schedule.createMany({ data: board.slots.map(scheduleRecord) });
    await tx.boardNotes.createMany({ data: TRACKS.map((track) => ({ track, content: board.notes[track] })) });
  }, { isolationLevel: "Serializable", timeout: 20000 });
  remember(board);
}
