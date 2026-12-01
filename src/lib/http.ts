import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./domain";

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
export function assertOrigin(request: NextRequest) {
  // Requisições de escrita só são aceitas da própria aplicação.
  const origin = request.headers.get("origin");
  // Next pode usar 0.0.0.0 como URL interna ao escutar na rede local.
  // Host representa o endereço que o navegador realmente acessou.
  const url = new URL(request.url);
  const expected = process.env.APP_ORIGIN || `${url.protocol}//${request.headers.get("host") || url.host}`;
  if (!origin || origin !== expected) throw new AppError(403, "Origem da requisição não permitida.");
}
export async function readJson(request: NextRequest) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new AppError(415, "Envie dados em JSON.");
  const body = await request.text();
  if (body.length > 16000) throw new AppError(413, "Requisição muito grande.");
  try { return JSON.parse(body); } catch { throw new AppError(400, "JSON inválido."); }
}
export function errorResponse(error: unknown) {
  if (error instanceof AppError) return json({ error: error.message }, error.status);
  if (error instanceof ZodError) return json({ error: error.issues[0]?.message || "Dados inválidos." }, 400);
  console.error("Falha no painel:", error instanceof Error ? error.message : "Erro desconhecido");
  return json({ error: "Não foi possível salvar ou consultar a grade. Tente novamente." }, 500);
}
