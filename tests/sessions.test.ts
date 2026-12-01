import { strict as assert } from "node:assert";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { currentRole, endSession, startSession } from "../src/lib/sessions";
import { AppError } from "../src/lib/domain";

test("Adm e Vendedor aceitam múltiplas sessões; Grade é exclusivo e logout libera acesso", async () => {
  const directory = await mkdtemp(join(tmpdir(), "vagas-session-"));
  process.env.SCHEDULES_FILE = join(directory, "schedules.json");
  process.env.AUTH_SESSION_SECRET = "segredo-das-sessoes-para-testes-com-32-caracteres";
  process.env.AUTH_ADM_PASSWORD = "adm-teste";
  process.env.AUTH_VENDEDOR_PASSWORD = "vendedor-teste";
  process.env.AUTH_GRADE_PASSWORD = "grade-teste";
  try {
    for (const role of ["adm", "vendedor"] as const) {
      const tokens = await Promise.all([startSession(role), startSession(role)]);
      assert.notEqual(tokens[0], tokens[1]);
      assert.deepEqual(await Promise.all(tokens.map(currentRole)), [role, role]);
    }
    const results = await Promise.allSettled([startSession("grade"), startSession("grade")]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    assert.ok(failed.reason instanceof AppError && failed.reason.status === 409);
    const token = (results.find((r) => r.status === "fulfilled") as PromiseFulfilledResult<string>).value;
    assert.equal(await currentRole(token), "grade");
    await endSession(token);
    assert.equal(await currentRole(token), null);
    const fresh = await startSession("grade");
    assert.equal(await currentRole(fresh), "grade");
    process.env.AUTH_GRADE_PASSWORD = "nova-senha-grade";
    assert.equal(await currentRole(fresh), null);
    assert.equal(await currentRole(await startSession("grade")), "grade");
  } finally { await rm(directory, { recursive: true, force: true }); }
});
