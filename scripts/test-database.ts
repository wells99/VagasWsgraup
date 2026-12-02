// Integração exclusivamente local, com servidor MariaDB descartável.
// Não carrega .env, não usa bancos/serviços existentes e não acessa a Hostinger.
import { strict as assert } from "node:assert";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname, basename } from "node:path";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { AppError, initialBoard, type Mutation } from "../src/lib/domain";

async function run(executable: string, args: string[]) {
  return new Promise<string>((resolveRun, reject) => {
    const child = spawn(executable, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.stderr.on("data", (chunk) => { output += chunk; });
    child.on("error", reject);
    child.on("exit", (code) => code === 0 ? resolveRun(output) : reject(new Error(output || `Processo local encerrou com código ${code}.`)));
  });
}

async function worker() {
  const { mutateDatabaseBoard } = await import("../src/lib/prisma-store");
  const { database } = await import("../src/lib/prisma");
  try {
    const board = await mutateDatabaseBoard("vendedor", JSON.parse(process.argv[3]));
    console.log(JSON.stringify({ status: 200, revision: board.revision }));
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    console.log(JSON.stringify({ status: error.status }));
  } finally { await database().$disconnect(); }
}

async function main() {
  const binaryDir = process.env.MARIADB_TEST_BIN ?? "C:/Program Files/MariaDB 12.3/bin";
  const directory = await mkdtemp(join(tmpdir(), "vagas-db-test-"));
  const data = join(directory, "data");
  const password = randomUUID().replaceAll("-", "");
  const port = await new Promise<number>((done) => {
    const listener = createServer();
    listener.listen(0, "127.0.0.1", () => {
      const address = listener.address();
      assert.ok(address && typeof address === "object");
      listener.close(() => done(address.port));
    });
  });
  let server: ChildProcess | undefined;
  let logs = "";
  const mariadb = await import("mariadb");
  let admin: Awaited<ReturnType<typeof mariadb.createConnection>> | undefined;
  try {
    await run(join(binaryDir, "mariadb-install-db.exe"), [`--datadir=${data}`, `--password=${password}`, `--port=${port}`, "--silent"]);
    server = spawn(join(binaryDir, "mariadbd.exe"), ["--no-defaults", `--basedir=${dirname(binaryDir)}`, `--datadir=${data}`, `--port=${port}`, "--bind-address=127.0.0.1", "--innodb-buffer-pool-size=32M", "--console"], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    server.stdout?.on("data", (chunk) => { logs += chunk; });
    server.stderr?.on("data", (chunk) => { logs += chunk; });
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null) throw new Error(logs);
      try { admin = await mariadb.createConnection({ host: "127.0.0.1", port, user: "root", password, connectTimeout: 500 }); break; }
      catch { await delay(100); }
    }
    assert.ok(admin, "Servidor temporário não iniciou.");
    await admin.query("CREATE DATABASE vagas_test CHARACTER SET utf8mb4");
    await admin.query("USE vagas_test");
    const sql = await readFile("prisma/migrations/20261201000000_initial/migration.sql", "utf8");
    for (const statement of sql.split(";").filter((value) => value.trim())) await admin.query(statement);
    process.env.DATABASE_URL = `mysql://root:${password}@127.0.0.1:${port}/vagas_test`;
    process.env.DATABASE_SSL = "false";
    process.env.DATA_STORE = "prisma";
    const { database } = await import("../src/lib/prisma");
    const { readBoard, mutateBoard } = await import("../src/lib/store");
    const { importDatabaseBoard } = await import("../src/lib/prisma-store");
    try {
      await assert.rejects(readBoard, (error: unknown) => error instanceof AppError && error.status === 503);
      const board = initialBoard();
      board.revision = 14;
      board.notes.interativo = "Avisos atuais preservados 📝";
      board.slots[0].available = null;
      board.slots[1].active = false;
      await importDatabaseBoard(board);
      // Simula o banco existente da versão anterior, usando só o servidor temporário.
      await admin.query("UPDATE Schedule SET track='tecnico', identityKey=REPLACE(identityKey, 'presencial:', 'tecnico:') WHERE track='presencial'");
      await admin.query("UPDATE BoardNotes SET track='tecnico' WHERE track='presencial'");
      await admin.query("UPDATE BoardVersion SET schemaVersion=2, updatedAt=CURRENT_TIMESTAMP(3) WHERE id=1");
      const loaded = await readBoard(true);
      assert.equal(loaded.slots.length, 37);
      assert.equal(loaded.revision, 14);
      assert.deepEqual(loaded.notes, board.notes);
      for (const slot of board.slots) assert.deepEqual(loaded.slots.find((row) => row.id === slot.id), { ...slot, track: slot.track ?? "interativo" });
      await assert.rejects(() => importDatabaseBoard(board), /já contêm dados/);
      assert.equal(loaded.schemaVersion, 3);
      const editedNote = await mutateBoard("adm", { action: "notes", track: "presencial", revision: loaded.revision, text: loaded.notes.presencial });
      assert.equal(Number((await admin.query("SELECT COUNT(*) AS total FROM BoardNotes WHERE track='tecnico'"))[0].total), 0);
      const renameSql = await readFile("prisma/migrations/20261201010000_presencial/migration.sql", "utf8");
      for (const statement of renameSql.split(";").filter((value) => value.trim())) await admin.query(statement);
      const migrated = await readBoard(true);
      assert.equal(migrated.revision, editedNote.revision + 1);
      assert.deepEqual(migrated.slots, loaded.slots);
      assert.deepEqual(migrated.notes, loaded.notes);
      assert.equal(Number((await admin.query("SELECT COUNT(*) AS total FROM Schedule WHERE track='tecnico'"))[0].total), 0);
      const created = await mutateBoard("grade", { action: "save", revision: migrated.revision, slot: { track: "interativo", day: 6, start: "22:00", end: "23:00", capacity: 1, available: 1, active: true } });
      const last = created.slots.find((slot) => slot.day === 6)!;
      const mutation: Mutation = { action: "availability", id: last.id, revision: created.revision, available: 0 };
      const { subscribeBoard, notifyBoardChanged } = await import("../src/lib/realtime");
      const { promise: liveChange, resolve: changedLive, reject: liveFailed } = Promise.withResolvers<void>();
      const liveTimeout = setTimeout(() => liveFailed(new Error("Atualização entre processos não chegou pelo observador.")), 5000);
      const unsubscribe = subscribeBoard((value) => { if (value.revision === created.revision + 1) changedLive(); }, () => liveFailed(new Error("Observador do banco ficou indisponível.")));
      notifyBoardChanged(created);
      // Processos distintos: cada um tem cliente, pool e cache próprios.
      let contenders: string[];
      try {
        contenders = await Promise.all([1, 2].map(() => run(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/test-database.ts", "--worker", JSON.stringify(mutation)])));
        await liveChange;
      } finally { clearTimeout(liveTimeout); unsubscribe(); }
      assert.deepEqual(contenders.map((value) => JSON.parse(value).status).sort(), [200, 409]);
      const sold = await readBoard(true);
      assert.equal(sold.slots.find((slot) => slot.id === last.id)!.available, 0);
      assert.equal(sold.revision, created.revision + 1);
      const freed = await mutateBoard("adm", { action: "availability", id: last.id, revision: sold.revision, available: 1 });
      const added = await mutateBoard("adm", { action: "availability", id: last.id, revision: freed.revision, available: 0 });
      assert.equal(added.slots.find((slot) => slot.id === last.id)!.available, 0);
      await assert.rejects(() => mutateBoard("adm", { action: "availability", id: last.id, revision: added.revision, available: 2 }), (error: unknown) => error instanceof AppError && error.status === 400);
      assert.equal((await readBoard(true)).revision, added.revision);
      // Texto de 12 mil caracteres multibyte, limite permitido no editor.
      const notes = await mutateBoard("adm", { action: "notes", track: "presencial", revision: added.revision, text: "📝".repeat(6000) });
      assert.equal((await readBoard(true)).notes.presencial, notes.notes.presencial);
      const { id: slotId, ...slotFields } = last;
      const changed = await mutateBoard("grade", { action: "save", id: slotId, revision: notes.revision, slot: { ...slotFields, active: false } });
      assert.equal(changed.slots.find((slot) => slot.id === last.id)!.active, false);
      const removed = await mutateBoard("grade", { action: "delete", id: last.id, revision: changed.revision });
      assert.equal((await readBoard(true)).slots.length, 37);
      assert.equal(removed.slots.some((slot) => slot.id === last.id), false);
      await database().$disconnect();
      assert.equal((await readBoard(true)).revision, removed.revision);
      console.log("MariaDB local: migração, importação, preservação, CRUD, observações, rollback, reconexão e disputa da última vaga entre processos aprovados.");
    } finally { await database().$disconnect(); }
  } finally {
    await admin?.end();
    if (server && server.exitCode === null) {
      const exited = new Promise<void>((done) => server!.once("exit", () => done()));
      server.kill();
      await exited;
    }
    // Confere o destino absoluto antes de qualquer exclusão recursiva no Windows.
    const target = resolve(directory);
    assert.equal(dirname(target), resolve(tmpdir()));
    assert.ok(basename(target).startsWith("vagas-db-test-"));
    await rm(target, { recursive: true, force: true });
  }
}

(process.argv[2] === "--worker" ? worker() : main()).catch((error) => { console.error(error instanceof Error ? error.message : "Falha na integração local."); process.exitCode = 1; });
