import { strict as assert } from "node:assert";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withFileLock } from "../src/lib/files";

test("alterações entram na mesma fila FIFO, inclusive após falha", async () => {
  const directory = await mkdtemp(join(tmpdir(), "vagas-queue-"));
  const path = join(directory, "queue");
  const order: number[] = [];
  let running = 0;
  try {
    const results = await Promise.allSettled([0, 1, 2, 3].map((i) => withFileLock(path, async () => {
      assert.equal(running++, 0);
      order.push(i);
      await new Promise((resolve) => setTimeout(resolve, 10));
      running--;
      if (i === 1) throw new Error("falha simulada");
    })));
    assert.deepEqual(order, [0, 1, 2, 3]);
    assert.equal(results.filter((r) => r.status === "rejected").length, 1);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
