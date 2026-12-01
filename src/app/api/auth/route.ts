import type { NextRequest } from "next/server";
import { z } from "zod";
import { COOKIE, sessionSeconds, sessionExpiresAt, checkPassword, enforceLoginLimit, recordLogin } from "@/lib/auth";
import { currentRole, endSession, startSession } from "@/lib/sessions";
import { AppError, ROLES } from "@/lib/domain";
import { assertOrigin, errorResponse, json, readJson } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const loginSchema = z.object({ role: z.enum(ROLES), password: z.string().min(1).max(256) }).strict();
const cookieOptions = () => ({ httpOnly: true, sameSite: "strict" as const, secure: process.env.AUTH_COOKIE_SECURE === "true", path: "/" });

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(COOKIE)?.value;
    const role = await currentRole(token);
    return json({ role, expiresAt: role ? sessionExpiresAt(token) : null });
  }
  catch (error) { return errorResponse(error); }
}
export async function POST(request: NextRequest) {
  try {
    assertOrigin(request);
    const { role, password } = loginSchema.parse(await readJson(request));
    enforceLoginLimit(role);
    const valid = checkPassword(role, password);
    recordLogin(role, valid);
    if (!valid) throw new AppError(401, "Perfil ou senha inválidos.");
    const token = await startSession(role);
    const response = json({ role, expiresAt: sessionExpiresAt(token) });
    response.cookies.set(COOKIE, token, { ...cookieOptions(), maxAge: sessionSeconds(role) });
    return response;
  } catch (error) { return errorResponse(error); }
}
export async function DELETE(request: NextRequest) {
  try {
    assertOrigin(request);
    await endSession(request.cookies.get(COOKIE)?.value);
    const response = json({ role: null });
    response.cookies.set(COOKIE, "", { ...cookieOptions(), maxAge: 0 });
    return response;
  } catch (error) { return errorResponse(error); }
}
