import { strict as assert } from "node:assert";
import { test } from "node:test";
import { databaseBoard, scheduleRecord } from "../src/lib/database-board";
import { decodeBoard, initialBoard } from "../src/lib/domain";

function legacyBoard() {
  const board = initialBoard();
  // Simula arquivo já usado, com matrícula alterada e uma turma excluída.
  const slots = board.slots.filter((slot) => slot.code !== "CEC03-M").map((slot) => slot.track === "presencial" ? { ...slot, track: "tecnico", id: slot.id.replace("presencial-", "tecnico-") } : { ...slot });
  const saved = slots.find((slot) => slot.code === "BCV03-I")!;
  saved.available = 17;
  saved.active = false;
  return { schemaVersion: 2, revision: 31, updatedAt: "2026-12-01T18:00:00.000Z", notes: { interativo: "Aviso semanal", tecnico: "Observação salva pelo Adm" }, slots };
}

test("renomeia dados antigos preservando IDs, matrículas, observações, exclusões e revisão", () => {
  const old = legacyBoard();
  const original = structuredClone(old);
  const board = decodeBoard(old);
  assert.equal(board.schemaVersion, 3);
  assert.equal(board.revision, old.revision);
  assert.equal(board.updatedAt, old.updatedAt);
  assert.deepEqual(board.notes, { interativo: old.notes.interativo, presencial: old.notes.tecnico });
  assert.deepEqual(board.slots, old.slots.map((slot) => ({ ...slot, track: slot.track === "tecnico" ? "presencial" : slot.track })));
  assert.deepEqual(old, original);
  assert.deepEqual(decodeBoard(board), board);
  assert.equal(board.slots.some((slot) => slot.code === "CEC03-M"), false);
});

test("renomear não restaura a grade presencial quando todas as turmas foram excluídas", () => {
  const old = legacyBoard();
  old.slots = old.slots.filter((slot) => slot.track === "interativo");
  assert.equal(decodeBoard(old).slots.length, 29);
});

test("carga sem versão reconhece a turma antiga por código e não a duplica", () => {
  const { schemaVersion: _version, ...old } = legacyBoard();
  const board = decodeBoard(old);
  assert.equal(board.slots.filter((slot) => slot.code === "BCV03-I").length, 1);
  assert.equal(board.slots.filter((slot) => slot.track === "presencial").length, 8);
  assert.equal(board.slots.find((slot) => slot.code === "BCV03-I")!.available, 17);
});

test("banco com categoria antiga é lido no formato presencial sem mudar IDs", () => {
  const old = legacyBoard();
  const board = decodeBoard(old);
  const rows = board.slots.map((slot) => ({ ...scheduleRecord(slot), track: slot.track === "presencial" ? "tecnico" : "interativo", updatedAt: new Date() }));
  assert.deepEqual(databaseBoard({ schemaVersion: 2, revision: old.revision, updatedAt: new Date(old.updatedAt) }, rows, Object.entries(old.notes).map(([track, content]) => ({ track, content }))), board);
});

test("rejeita versões desconhecidas e observações conflitantes sem descartar dados", () => {
  const old = legacyBoard();
  assert.throws(() => decodeBoard({ ...old, schemaVersion: 4 }));
  assert.throws(() => decodeBoard({ ...old, notes: { ...old.notes, presencial: "Outro texto" } }), /duas observações/);
});
