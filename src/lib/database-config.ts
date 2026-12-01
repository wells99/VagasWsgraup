// Sem importar o cliente: validar configuração nunca abre uma conexão.
export function databaseOptions(value = process.env.DATABASE_URL) {
  if (!value) throw new Error("Preencha DATABASE_URL antes de ativar o Prisma.");
  const url = new URL(value);
  if (url.protocol !== "mysql:") throw new Error("DATABASE_URL deve usar mysql:// para MySQL/MariaDB.");
  if (url.search) throw new Error("Configure TLS com DATABASE_SSL=true; remova os parâmetros da DATABASE_URL.");
  const database = decodeURIComponent(url.pathname.slice(1));
  if (!url.hostname || !url.username || !database) throw new Error("Informe host, usuário e banco na DATABASE_URL.");
  return {
    host: url.hostname, port: Number(url.port || 3306),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), database,
    connectionLimit: 3, connectTimeout: 10000, acquireTimeout: 10000,
    // Mantém a validação do certificado quando o servidor oferece TLS.
    ...(process.env.DATABASE_SSL === "true" ? { ssl: { rejectUnauthorized: true } } : {})
  };
}

export function usesDatabase() {
  const mode = process.env.DATA_STORE ?? "json";
  if (mode !== "json" && mode !== "prisma") throw new Error("DATA_STORE deve ser json ou prisma.");
  return mode === "prisma";
}
