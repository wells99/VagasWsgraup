import { strict as assert } from "node:assert";
import { test } from "node:test";
import { databaseOptions, usesDatabase } from "../src/lib/database-config";
import { databaseBoard, scheduleRecord } from "../src/lib/database-board";
import { initialBoard } from "../src/lib/domain";

test("URL MySQL decodifica credenciais sem expor ou abrir conexões", () => {
  const options = databaseOptions("mysql://u123_usuario:senha%40teste%23%25@mysql.exemplo.invalid:3306/u123_banco");
  assert.equal(options.user, "u123_usuario");
  assert.equal(options.password, "senha@teste#%");
  assert.equal(options.database, "u123_banco");
  assert.equal(options.connectionLimit, 3);
  assert.throws(() => databaseOptions("file:./dev.db"));
  assert.throws(() => databaseOptions("mysql://user:pw@host/"));
  assert.throws(() => databaseOptions("mysql://user:pw@host/db?parametro=ignorado"));
});

test("modo inválido não faz fallback silencioso para JSON", () => {
  const previous = process.env.DATA_STORE;
  try {
    process.env.DATA_STORE = "primsma";
    assert.throws(usesDatabase);
    process.env.DATA_STORE = "prisma";
    assert.equal(usesDatabase(), true);
  } finally { if (previous === undefined) delete process.env.DATA_STORE; else process.env.DATA_STORE = previous; }
});

test("ida e volta do banco preserva todos os dados de negócio e contagens pendentes", () => {
  const board = initialBoard();
  board.slots[0].available = null;
  board.slots[1].active = false;
  board.notes.interativo = "Aviso com acentuação 📝";
  board.revision = 14;
  const rows = board.slots.map((slot) => ({ ...scheduleRecord(slot), updatedAt: new Date() }));
  const result = databaseBoard({ schemaVersion: 2, revision: 14, updatedAt: null }, rows, Object.entries(board.notes).map(([track, content]) => ({ track, content })));
  assert.deepEqual(result, { ...board, slots: board.slots.map((slot) => ({ ...slot, track: slot.track ?? "interativo" })) });
  assert.throws(() => databaseBoard({ schemaVersion: 2, revision: 14, updatedAt: null }, rows, []));
});
