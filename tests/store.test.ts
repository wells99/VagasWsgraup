import { strict as assert } from "node:assert";
import { test } from "node:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mutateBoard, readBoard } from "../src/lib/store";

test("persistência compartilhada, concorrência e proteção contra arquivo corrompido", async () => {
  const folder = await mkdtemp(join(tmpdir(), "vagas-store-"));
  process.env.DATA_STORE = "json"; // Nunca consulta banco real, mesmo com variáveis herdadas do shell.
  process.env.SCHEDULES_FILE = join(folder, "schedules.json");
  try {
    const initial = await readBoard();
    const id = initial.slots[0].id;
    const results = await Promise.allSettled([1, 2].map((available) => mutateBoard("vendedor", { action: "availability", id, revision: 0, available })));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(results.filter((r) => r.status === "rejected").length, 1);
    assert.equal((await readBoard()).revision, 1);
    const disk = JSON.parse(await readFile(process.env.SCHEDULES_FILE, "utf8"));
    assert.equal(disk.revision, 1);
    const copy = await readBoard();
    copy.slots[0].available = 999;
    assert.notEqual((await readBoard()).slots[0].available, 999);
    await writeFile(process.env.SCHEDULES_FILE, "corrompido");
    await assert.rejects(() => readBoard());
    await assert.rejects(() => mutateBoard("grade", { action: "availability", id, revision: 1, available: 3 }));
    assert.equal(await readFile(process.env.SCHEDULES_FILE, "utf8"), "corrompido");
  } finally { await rm(folder, { recursive: true, force: true }); }
});
