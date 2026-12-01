import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createHmac } from "node:crypto";
import { checkPassword, createSession, sessionRole, sessionSeconds } from "../src/lib/auth";

test("senha, assinatura da sessão, expiração e troca de credenciais", () => {
  process.env.AUTH_SESSION_SECRET = "segredo-aleatorio-para-testes-com-mais-de-32-caracteres";
  process.env.AUTH_ADM_PASSWORD = "senha-teste-adm";
  process.env.AUTH_GRADE_PASSWORD = "senha-teste-grade";
  assert.equal(checkPassword("adm", "senha-teste-adm"), true);
  assert.equal(checkPassword("adm", "incorreta"), false);
  const token = createSession("adm");
  assert.equal(sessionSeconds("adm"), 36000);
  assert.equal(sessionSeconds("vendedor"), 36000);
  assert.equal(sessionSeconds("grade"), 3600);
  const before = Date.now();
  const gradePayload = JSON.parse(Buffer.from(createSession("grade").split(".")[0], "base64url").toString());
  assert.ok(gradePayload.expires >= before + 3600000 && gradePayload.expires <= Date.now() + 3600000);
  assert.equal(sessionRole(token), "adm");
  const [payload, signature] = token.split(".");
  const session = JSON.parse(Buffer.from(payload, "base64url").toString());
  session.role = "grade";
  assert.equal(sessionRole(`${Buffer.from(JSON.stringify(session)).toString("base64url")}.${signature}`), null);
  const expired = Buffer.from(JSON.stringify({ ...session, expires: 0 })).toString("base64url");
  assert.equal(sessionRole(`${expired}.${createHmac("sha256", process.env.AUTH_SESSION_SECRET).update(expired).digest("base64url")}`), null);
  assert.equal(sessionRole("invalido"), null);
  process.env.AUTH_ADM_PASSWORD = "senha-alterada";
  assert.equal(sessionRole(token), null);
});
