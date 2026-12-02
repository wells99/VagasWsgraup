import { strict as assert } from "node:assert";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { initialBoard, type Board, type Mutation, type Role } from "../src/lib/domain";

// Usa build de produção e arquivo temporário. Nunca altera os dados do painel.
async function main() {
const directory = await mkdtemp(join(tmpdir(), "vagas-api-"));
const port = await new Promise<number>((resolve, reject) => {
  const server = createServer();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => { const address = server.address(); const p = typeof address === "object" && address ? address.port : 0; server.close(() => resolve(p)); });
});
const base = `http://localhost:${port}`;
const passwords: Record<Role, string> = { adm: "teste-adm", vendedor: "teste-vendedor", grade: "teste-grade" };
let child: ChildProcess | undefined;
let logs = "";

async function start() {
  child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: process.cwd(), windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, DATA_STORE: "json", NEXT_TELEMETRY_DISABLED: "1", SCHEDULES_FILE: join(directory, "schedules.json"), AUTH_ADM_PASSWORD: passwords.adm, AUTH_VENDEDOR_PASSWORD: passwords.vendedor, AUTH_GRADE_PASSWORD: passwords.grade, AUTH_SESSION_SECRET: "segredo-exclusivo-do-teste-api-com-32-caracteres", AUTH_COOKIE_SECURE: "false" }
  });
  child.stdout?.on("data", (chunk) => { logs += chunk.toString(); });
  child.stderr?.on("data", (chunk) => { logs += chunk.toString(); });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw new Error(`Servidor encerrou: ${logs}`);
    try { const response = await fetch(`${base}/api/auth`); if (response.ok) return; } catch { /* aguardando servidor */ }
    await delay(200);
  }
  throw new Error(`Servidor não iniciou: ${logs}`);
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const processToStop = child;
  const done = new Promise<void>((resolve) => processToStop.once("exit", () => resolve()));
  processToStop.kill();
  await done;
}
async function login(role: Role) {
  const response = await fetch(`${base}/api/auth`, { method: "POST", headers: { Origin: base, "Content-Type": "application/json" }, body: JSON.stringify({ role, password: passwords[role] }) });
  assert.equal(response.status, 200, await response.clone().text());
  const cookie = response.headers.get("set-cookie")!;
  assert.match(cookie, /HttpOnly/i); assert.match(cookie, /SameSite=Strict/i);
  assert.match(cookie, new RegExp(`Max-Age=${role === "grade" ? 3600 : 36000}(?:;|$)`, "i"));
  return cookie.split(";")[0];
}
async function board(cookie?: string): Promise<Board> {
  const response = await fetch(`${base}/api/schedules`, { headers: cookie ? { Cookie: cookie } : {} });
  assert.equal(response.status, 200); assert.equal(response.headers.get("cache-control"), "private, no-cache");
  return response.json();
}
async function change(cookie: string, mutation: Mutation, expected = 200) {
  const response = await fetch(`${base}/api/schedules`, { method: "POST", headers: { Origin: base, "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify(mutation) });
  assert.equal(response.status, expected, await response.clone().text());
  return response;
}

try {
  // Exercita a aplicação nova sobre um arquivo da versão anterior, apenas no temporário.
  const seed = initialBoard();
  await writeFile(join(directory, "schedules.json"), JSON.stringify({ ...seed, schemaVersion: 2, notes: { interativo: seed.notes.interativo, tecnico: seed.notes.presencial }, slots: seed.slots.map((slot) => slot.track === "presencial" ? { ...slot, track: "tecnico", id: slot.id.replace("presencial-", "tecnico-") } : slot) }));
  await start();
  const page = await fetch(base); assert.equal(page.status, 200);
  const html = await page.text(); assert.match(html, /Horários e vagas/); assert.match(html, /Grade Presencial/); assert.doesNotMatch(html, /Grade Técnico/);
  const initial = await board(); assert.equal(initial.slots.length, 37); assert.ok(initial.slots.filter((slot) => slot.track !== "presencial").every((slot) => slot.available === slot.capacity));
  assert.equal(initial.schemaVersion, 3); assert.equal("tecnico" in initial.notes, false);
  const firstRead = await fetch(`${base}/api/schedules`);
  const tag = firstRead.headers.get("etag")!;
  const unchanged = await fetch(`${base}/api/schedules`, { headers: { "If-None-Match": tag } });
  assert.equal(unchanged.status, 304); assert.equal(await unchanged.text(), "");
  const id = initial.slots[0].id;
  const mutation: Mutation = { action: "availability", id, revision: 0, available: 9 };
  await change("", mutation, 401);
  const vendor = await login("vendedor");
  const secondVendor = await login("vendedor");
  for (const cookie of [vendor, secondVendor]) {
    const session = await fetch(`${base}/api/auth`, { headers: { Cookie: cookie } });
    assert.equal((await session.json()).role, "vendedor");
  }
  const streamAbort = new AbortController();
  const stream = await fetch(`${base}/api/schedules/events`, { signal: streamAbort.signal });
  assert.equal(stream.headers.get("content-type"), "text/event-stream");
  const reader = stream.body!.getReader();
  let buffered = "";
  async function nextEvent(event: string) {
    const timeout = setTimeout(() => streamAbort.abort(), 5000);
    try {
      while (true) {
        const start = buffered.indexOf(`event: ${event}\n`);
        const end = start < 0 ? -1 : buffered.indexOf("\n\n", start);
        if (start >= 0 && end >= 0) {
          const packet = buffered.slice(start, end);
          buffered = buffered.slice(end + 2);
          return JSON.parse(packet.split("\n").find((line) => line.startsWith("data: "))!.slice(6));
        }
        const chunk = await reader.read();
        if (chunk.done) throw new Error("Stream encerrou antes da atualização.");
        buffered += new TextDecoder().decode(chunk.value);
      }
    } finally { clearTimeout(timeout); }
  }
  try {
    const ready: Board = await nextEvent("ready");
    assert.equal(ready.slots.length, 37);
    assert.equal(ready.slots.filter((slot) => slot.track === "presencial").length, 8);
    assert.match(ready.notes.presencial, /CEC04-T/);
    const started = Date.now();
    const update = nextEvent("update");
    await change(vendor, mutation);
    const pushed: Board = await update;
    assert.equal(pushed.revision, 1);
    assert.equal(pushed.slots.find((slot) => slot.id === id)!.available, 9);
    assert.ok(pushed.slots.every((slot) => slot.active));
    assert.ok(Date.now() - started < 2000, "Atualização deve ser enviada em menos de 2 segundos no teste local.");
  } finally { streamAbort.abort(); await reader.cancel().catch(() => {}); }
  assert.equal((await board()).slots[0].available, 9);
  await change(vendor, { ...mutation, revision: 1, available: 10 }, 403);
  await change(vendor, { ...mutation, available: 8 }, 409);
  await change(vendor, { ...mutation, revision: 1, available: -1 }, 400);
  await change(vendor, { action: "delete", id, revision: 1 }, 403);
  const csrf = await fetch(`${base}/api/schedules`, { method: "POST", headers: { Origin: "https://example.com", "Content-Type": "application/json", Cookie: vendor }, body: JSON.stringify({ ...mutation, revision: 1 }) });
  assert.equal(csrf.status, 403);
  const forged = vendor.slice(0, -2) + "xx";
  await change(forged, { ...mutation, revision: 1 }, 401);
  const adm = await login("adm");
  const secondAdm = await login("adm");
  for (const cookie of [adm, secondAdm]) {
    const session = await fetch(`${base}/api/auth`, { headers: { Cookie: cookie } });
    assert.equal((await session.json()).role, "adm");
  }
  await change(adm, { ...mutation, revision: 1, available: 6 }); // Adiciona três alunos em uma gravação.
  assert.equal((await board()).slots.find((slot) => slot.id === id)!.available, 6);
  await change(adm, { ...mutation, revision: 1, available: 7 }, 409);
  await change(adm, { ...mutation, revision: 2, available: 11 }, 400);
  await change(adm, { ...mutation, revision: 2, available: 10 });
  const grade = await login("grade");
  const duplicateGrade = await fetch(`${base}/api/auth`, { method: "POST", headers: { Origin: base, "Content-Type": "application/json" }, body: JSON.stringify({ role: "grade", password: passwords.grade }) });
  assert.equal(duplicateGrade.status, 409);
  const saved = await change(grade, { action: "save", revision: 3, slot: { day: 6, start: "08:00", end: "10:00", capacity: 1, available: null, active: true } });
  const created: Board = await saved.json();
  const newSlot = created.slots.find((slot) => slot.day === 6)!;
  await change(vendor, { action: "availability", revision: 4, id: newSlot.id, available: 1 }, 403);
  await change(adm, { action: "availability", revision: 4, id: newSlot.id, available: 1 });
  // Duas sessões tentam vender exatamente a mesma última vaga.
  const concurrent = await Promise.all([adm, secondVendor].map((cookie) => fetch(`${base}/api/schedules`, { method: "POST", headers: { Origin: base, "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify({ action: "availability", revision: 5, id: newSlot.id, available: 0 }) })));
  assert.deepEqual(concurrent.map((response) => response.status).sort(), [200, 409]);
  assert.equal((await board()).slots.find((slot) => slot.id === newSlot.id)!.available, 0);
  await change(vendor, { action: "availability", revision: 6, id: newSlot.id, available: -1 }, 400);
  await stop(); await start();
  const persisted = await board(); assert.equal(persisted.revision, 6); assert.equal(persisted.slots.length, 38);
  const disable = await change(grade, { action: "save", revision: 6, id: newSlot.id, slot: { day: 6, start: "08:00", end: "10:00", capacity: 1, available: 0, active: false } });
  assert.equal((await disable.json()).slots.length, 38);
  assert.equal((await board()).slots.length, 37);
  await change(grade, { action: "delete", revision: 7, id: newSlot.id });
  await change(vendor, { action: "notes", revision: 8, track: "presencial", text: "Não autorizado" }, 403);
  await change(adm, { action: "notes", revision: 8, track: "presencial", text: "Observação atualizada pelo Adm" });
  assert.equal((await board()).notes.presencial, "Observação atualizada pelo Adm");
  assert.equal((await board()).notes.interativo, "");
  const changedTag = await fetch(`${base}/api/schedules`, { headers: { "If-None-Match": tag } });
  assert.equal(changedTag.status, 200); assert.notEqual(changedTag.headers.get("etag"), tag);
  const gradeLogout = await fetch(`${base}/api/auth`, { method: "DELETE", headers: { Origin: base, Cookie: grade } });
  assert.equal(gradeLogout.status, 200);
  const oldGrade = await fetch(`${base}/api/auth`, { headers: { Cookie: grade } });
  assert.equal((await oldGrade.json()).role, null);
  const replacementGrade = await login("grade");
  assert.notEqual(replacementGrade, grade);
  const logout = await fetch(`${base}/api/auth`, { method: "DELETE", headers: { Origin: base, Cookie: vendor } });
  assert.equal(logout.status, 200); assert.match(logout.headers.get("set-cookie")!, /Max-Age=0/i);
  for (let attempt = 0; attempt < 10; attempt++) {
    const response = await fetch(`${base}/api/auth`, { method: "POST", headers: { Origin: base, "Content-Type": "application/json" }, body: JSON.stringify({ role: "vendedor", password: "incorreta" }) });
    assert.equal(response.status, 401);
  }
  const limited = await fetch(`${base}/api/auth`, { method: "POST", headers: { Origin: base, "Content-Type": "application/json" }, body: JSON.stringify({ role: "vendedor", password: passwords.vendedor }) });
  assert.equal(limited.status, 429);
  console.log("API validada: acesso público, 3 perfis, SSE em menos de 2s, disputa pela última vaga, acessos simultâneos de Adm/Vendedor, Grade exclusivo, cookies de 10h/1h, permissões, CSRF, limites, persistência após reinício e logout.");
} finally {
  await stop();
  await rm(directory, { recursive: true, force: true });
}
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
