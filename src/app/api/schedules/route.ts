import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { COOKIE } from "@/lib/auth";
import { currentRole } from "@/lib/sessions";
import { notifyBoardChanged } from "@/lib/realtime";
import { AppError, mutationSchema, publicBoard } from "@/lib/domain";
import { assertOrigin, errorResponse, json, readJson } from "@/lib/http";
import { mutateBoard, readBoard } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function visible<T extends Awaited<ReturnType<typeof readBoard>>>(board: T, grade: boolean) {
  return grade ? board : publicBoard(board);
}
export async function GET(request: NextRequest) {
  try {
    const board = visible(await readBoard(), await currentRole(request.cookies.get(COOKIE)?.value) === "grade");
    const body = JSON.stringify(board);
    const etag = `"${createHash("sha256").update(body).digest("hex")}"`;
    const headers = { "ETag": etag, "Cache-Control": "private, no-cache", "Vary": "Cookie", "Content-Type": "application/json; charset=utf-8" };
    if (request.headers.get("if-none-match")?.split(",").map((value) => value.trim()).some((value) => value === etag || value === `W/${etag}` || value === "*")) return new Response(null, { status: 304, headers });
    return new Response(body, { headers });
  }
  catch (error) { return errorResponse(error); }
}
export async function POST(request: NextRequest) {
  try {
    assertOrigin(request);
    const role = await currentRole(request.cookies.get(COOKIE)?.value);
    if (!role) throw new AppError(401, "Faça login para editar as vagas.");
    const mutation = mutationSchema.parse(await readJson(request));
    const board = await mutateBoard(role, mutation);
    notifyBoardChanged(board);
    return json(visible(board, role === "grade"));
  } catch (error) { return errorResponse(error); }
}
