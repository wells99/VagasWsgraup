import { strict as assert } from "node:assert";
import { test } from "node:test";
import { AppError, applyMutation, decodeBoard, initialBoard, mutationSchema, trackOf, type Board, type Mutation, type Role } from "../src/lib/domain";

function fixture(available: number | null = 9): Board {
  const board = initialBoard();
  board.slots = [{ id: "slot", day: 0, start: "08:00", end: "10:00", capacity: 10, available, active: true }];
  return board;
}
function availability(board: Board, role: Role, value: number) {
  return applyMutation(board, role, mutationSchema.parse({ action: "availability", id: "slot", revision: board.revision, available: value }), "novo");
}
function rejected(fn: () => unknown, status: number) { assert.throws(fn, (error) => error instanceof AppError && error.status === status); }

test("grade sincronizada: 29 horários, 322 de capacidade, todas as vagas livres", () => {
  const board = initialBoard();
  const slots = board.slots.filter((slot) => trackOf(slot) === "interativo");
  assert.equal(slots.length, 29);
  assert.equal(slots.reduce((total, slot) => total + slot.capacity, 0), 322);
  assert.ok(slots.every((slot) => slot.available === slot.capacity));
  assert.equal(slots.filter((slot) => slot.day === 5 && slot.capacity === 26).length, 2);
});
test("Adm adiciona e remove alunos dentro da capacidade nas duas grades", () => {
  for (const track of ["interativo", "presencial"] as const) {
    const board = fixture();
    board.slots[0] = { ...board.slots[0], track, ...(track === "presencial" ? { code: "TURMA-I", shift: "Integral" as const } : {}) };
    const added = availability(board, "adm", 8);
    assert.equal(added.slots[0].available, 8);
    assert.equal(availability(added, "adm", 10).slots[0].available, 10);
    rejected(() => availability(board, "adm", 11), 400);
    assert.equal(added.slots[0].capacity, 10);
  }
});
test("Vendedor adiciona alunos e consome vagas; não remove alunos", () => {
  assert.equal(availability(fixture(), "vendedor", 8).slots[0].available, 8);
  rejected(() => availability(fixture(), "vendedor", 10), 403);
  rejected(() => availability(fixture(), "vendedor", 11), 400);
});
test("Adm altera o total de alunos de uma vez e a revisão protege contra sobrescrever outra venda", () => {
  const full = fixture(0);
  const reduced = availability(full, "adm", 3); // De 10 para 7 alunos.
  assert.equal(reduced.slots[0].capacity - reduced.slots[0].available!, 7);
  assert.equal(availability(reduced, "adm", 0).slots[0].available, 0); // Volta a 10 alunos.
  assert.equal(availability(reduced, "adm", 10).slots[0].available, 10); // Zera os alunos.
  rejected(() => applyMutation(reduced, "adm", { action: "availability", id: "slot", revision: full.revision, available: 5 }, "unused"), 409);
});
test("Adm preenche null uma única vez; vendedor aguarda preenchimento", () => {
  const initialized = availability(fixture(null), "adm", 6);
  assert.equal(initialized.slots[0].available, 6);
  assert.equal(availability(initialized, "adm", 5).slots[0].available, 5);
  rejected(() => availability(fixture(null), "vendedor", 1), 403);
});
test("somente Grade cria, altera estrutura e exclui horários", () => {
  const board = fixture();
  const create: Mutation = { action: "save", revision: 0, slot: { day: 4, start: "14:00", end: "16:00", capacity: 20, available: null, active: true } };
  for (const role of ["adm", "vendedor"] as const) {
    rejected(() => applyMutation(board, role, create, "novo"), 403);
    rejected(() => applyMutation(board, role, { action: "delete", revision: 0, id: "slot" }, "novo"), 403);
  }
  const created = applyMutation(board, "grade", create, "novo");
  assert.equal(created.slots.length, 2);
  const edited = applyMutation(created, "grade", { ...create, revision: 1, id: "novo", slot: { ...create.slot, capacity: 30, active: false } }, "unused");
  assert.equal(edited.slots[1].capacity, 30);
  assert.equal(edited.slots[1].active, false);
  assert.equal(applyMutation(edited, "grade", { action: "delete", revision: 2, id: "novo" }, "unused").slots.length, 1);
});
test("rejeita versão antiga, duplicação de horário e edição de inativo por Adm", () => {
  const board = fixture();
  board.revision = 1;
  rejected(() => applyMutation(board, "grade", { action: "delete", revision: 0, id: "slot" }, "novo"), 409);
  const { id: _id, ...slot } = board.slots[0];
  rejected(() => applyMutation(board, "grade", { action: "save", revision: 1, slot }, "novo"), 400);
  board.slots[0].active = false;
  rejected(() => availability(board, "adm", 8), 404);
});
test("validação rejeita negativos, frações, campos extras, horários inválidos e excesso de vagas", () => {
  for (const available of [-1, 1.5, "3", 10001, null]) assert.equal(mutationSchema.safeParse({ action: "availability", id: "slot", revision: 0, available }).success, false);
  assert.equal(mutationSchema.safeParse({ action: "availability", id: "slot", revision: 0, available: 2, capacity: 999 }).success, false);
  const create = { action: "save", revision: 0, slot: { day: 0, start: "10:00", end: "08:00", capacity: 10, available: 0, active: true } };
  assert.equal(mutationSchema.safeParse(create).success, false);
  assert.equal(mutationSchema.safeParse({ ...create, slot: { ...create.slot, start: "08:00", end: "10:00", available: 11 } }).success, false);
});

test("Presencial em 01/12: oito turmas, 323 de capacidade, 91 matrículas e 232 livres", () => {
  const slots = initialBoard().slots.filter((slot) => trackOf(slot) === "presencial");
  assert.equal(slots.length, 8);
  assert.equal(slots.reduce((total, slot) => total + slot.capacity, 0), 323);
  assert.equal(slots.reduce((total, slot) => total + slot.available!, 0), 232);
  assert.equal(slots.reduce((total, slot) => total + slot.capacity - slot.available!, 0), 91);
  assert.equal(slots.find((slot) => slot.code === "CEC03-M")!.available, 2);
  assert.equal(slots.find((slot) => slot.code === "CEC05-N")!.day, 2);
});
test("migração preserva contagens, exclusões e revisão da grade antiga e adiciona Presencial uma vez", () => {
  const legacy = { revision: 8, updatedAt: "2026-12-01T12:00:00.000Z", slots: [{ ...fixture(3).slots[0] }] };
  const migrated = decodeBoard(legacy);
  assert.equal(migrated.revision, 8);
  assert.equal(migrated.slots.length, 9);
  assert.equal(migrated.slots[0].available, 3);
  assert.equal(migrated.notes.interativo, "");
  assert.match(migrated.notes.presencial, /13\/02\/2027/);
  migrated.slots = migrated.slots.filter((slot) => slot.code !== "CEC03-M");
  assert.equal(decodeBoard(migrated).slots.length, 8);
});
test("Adm e Grade editam observações por categoria; vendedor não altera observações", () => {
  const board = fixture();
  const mutation: Mutation = { action: "notes", revision: 0, track: "presencial", text: "Aviso de aula" };
  rejected(() => applyMutation(board, "vendedor", mutation, "unused"), 403);
  for (const role of ["adm", "grade"] as const) {
    const next = applyMutation(board, role, mutation, "unused");
    assert.equal(next.notes.presencial, "Aviso de aula");
    assert.equal(next.notes.interativo, "");
    assert.deepEqual(next.slots, board.slots);
  }
});
test("turmas presenciais distintas podem compartilhar dia e horário; código duplicado é rejeitado", () => {
  const board = initialBoard();
  const slot = { track: "presencial" as const, code: "NOVA-I", shift: "Integral" as const, day: 5, start: "08:00", end: "14:00", capacity: 55, available: 55, active: true };
  const created = applyMutation(board, "grade", { action: "save", revision: 0, slot }, "nova");
  assert.equal(created.slots.length, 38);
  rejected(() => applyMutation(created, "grade", { action: "save", revision: 1, slot }, "outra"), 400);
  assert.equal(mutationSchema.safeParse({ action: "save", revision: 0, slot: { ...slot, code: undefined } }).success, false);
});
