import { createHash } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { createSession, fingerprint, sessionSeconds, sessionRole } from "./auth";
import { AppError, type Role } from "./domain";
import { dataPath } from "./store";
import { withFileLock, writeJson } from "./files";

type GradeSession = { hash: string; expires: number; version: string };
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const sessionPath = () => `${dataPath()}.grade-session.json`;
async function activeGrade(): Promise<GradeSession | null> {
  try { return JSON.parse(await readFile(/* turbopackIgnore: true */ sessionPath(), "utf8")); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
}
export async function currentRole(token: string | undefined): Promise<Role | null> {
  const role = sessionRole(token);
  if (role !== "grade") return role;
  const active = await activeGrade();
  return active && active.expires > Date.now() && active.hash === hash(token!) && active.version === fingerprint("grade") ? "grade" : null;
}
export async function startSession(role: Role): Promise<string> {
  if (role !== "grade") return createSession(role);
  return withFileLock(sessionPath(), async () => {
    const active = await activeGrade();
    if (active && active.expires > Date.now() && active.version === fingerprint("grade")) {
      throw new AppError(409, "O Grade já está conectado em outra sessão. Saia naquele acesso antes de entrar novamente.");
    }
    const token = createSession("grade");
    await writeJson(sessionPath(), { hash: hash(token), expires: Date.now() + sessionSeconds("grade") * 1000, version: fingerprint("grade") });
    return token;
  });
}
export async function endSession(token: string | undefined) {
  if (sessionRole(token) !== "grade") return;
  await withFileLock(sessionPath(), async () => {
    const active = await activeGrade();
    if (active?.hash === hash(token!)) await rm(sessionPath(), { force: true });
  });
}
