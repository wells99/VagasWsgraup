import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { AppError, ROLES, type Role } from "./domain";

export const COOKIE = "painel_session";
export function sessionSeconds(role: Role) { return 60 * 60 * (role === "grade" ? 1 : 10); }
function secret() {
  const value = process.env.AUTH_SESSION_SECRET;
  if (!value || value.length < 32) throw new AppError(503, "Configure AUTH_SESSION_SECRET no .env (mínimo de 32 caracteres).");
  return value;
}
function password(role: Role) {
  const value = process.env[`AUTH_${role.toUpperCase()}_PASSWORD`];
  if (!value) throw new AppError(503, "As senhas de acesso precisam ser configuradas no .env.");
  return value;
}
function digest(value: string) { return createHash("sha256").update(value).digest(); }
export function checkPassword(role: Role, candidate: string) {
  return timingSafeEqual(digest(candidate), digest(password(role)));
}
function sign(payload: string) { return createHmac("sha256", secret()).update(payload).digest("base64url"); }
export function fingerprint(role: Role) { return createHmac("sha256", secret()).update(password(role)).digest("base64url"); }
export function createSession(role: Role) {
  const payload = Buffer.from(JSON.stringify({ role, expires: Date.now() + sessionSeconds(role) * 1000, key: fingerprint(role), nonce: randomBytes(16).toString("hex") })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}
export function sessionRole(token: string | undefined): Role | null {
  if (!token || token.length > 2000) return null;
  try {
    const [payload, signature, extra] = token.split(".");
    if (extra || !payload || !signature || !timingSafeEqual(digest(signature), digest(sign(payload)))) return null;
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!ROLES.includes(session.role) || typeof session.expires !== "number" || session.expires <= Date.now() || session.key !== fingerprint(session.role)) return null;
    return session.role;
  } catch { return null; }
}
export function sessionExpiresAt(token: string | undefined): number | null {
  if (!sessionRole(token)) return null;
  return JSON.parse(Buffer.from(token!.split(".")[0], "base64url").toString("utf8")).expires;
}

// Limite por conta, sem depender de cabeçalhos de IP fornecidos pelo cliente.
const state = globalThis as typeof globalThis & { loginAttempts?: Map<Role, { failures: number; resetAt: number }> };
const attempts = state.loginAttempts ??= new Map();
export function enforceLoginLimit(role: Role) {
  const entry = attempts.get(role);
  if (entry && entry.resetAt > Date.now() && entry.failures >= 10) throw new AppError(429, "Muitas tentativas. Aguarde 15 minutos para tentar novamente.");
}
export function recordLogin(role: Role, valid: boolean) {
  if (valid) { attempts.delete(role); return; }
  const entry = attempts.get(role);
  if (!entry || entry.resetAt <= Date.now()) attempts.set(role, { failures: 1, resetAt: Date.now() + 15 * 60 * 1000 });
  else entry.failures++;
}
