import "dotenv/config";
import { readFile } from "node:fs/promises";
import { decodeBoard, trackOf } from "../src/lib/domain";
import { dataPath } from "../src/lib/store";

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--apply" && arg !== "--dry-run") || (args.includes("--apply") && args.includes("--dry-run"))) {
    throw new Error("Use --dry-run (padrão, sem conexão) ou --apply (grava no banco configurado).");
  }
  // Exige o arquivo atual: sua ausência nunca importa uma grade inicial por engano.
  const board = decodeBoard(JSON.parse(await readFile(dataPath(), "utf8")));
  console.log(JSON.stringify({ revision: board.revision, turmas: board.slots.length, profissionalizante: board.slots.filter((s) => trackOf(s) === "interativo").length, presencial: board.slots.filter((s) => trackOf(s) === "presencial").length, observacoes: Object.keys(board.notes) }, null, 2));
  if (!args.includes("--apply")) {
    console.log("Simulação concluída. Nenhuma conexão ou gravação no banco.");
    return;
  }
  const { database } = await import("../src/lib/prisma");
  try {
    const { importDatabaseBoard } = await import("../src/lib/prisma-store");
    await importDatabaseBoard(board);
    console.log("Dados importados em uma única transação. O JSON original foi preservado.");
  } finally { await database().$disconnect(); }
}
main().catch(() => { console.error("Importação não concluída. Confira o arquivo de dados, a configuração e se as tabelas estão criadas e vazias."); process.exitCode = 1; });
