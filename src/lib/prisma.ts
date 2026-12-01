import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { databaseOptions } from "./database-config";

const state = globalThis as typeof globalThis & { schoolPrisma?: PrismaClient };
// Preguiçoso: importar o módulo ou executar o build não acessa o banco.
export function database() {
  return state.schoolPrisma ??= new PrismaClient({ adapter: new PrismaMariaDb(databaseOptions()) });
}
