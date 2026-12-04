import mysql from "mysql2/promise"

const globalForDb = globalThis as unknown as { helplinePool?: mysql.Pool }

export function getPool() {
  if (!globalForDb.helplinePool) {
    globalForDb.helplinePool = mysql.createPool({
      host: process.env.MYSQL_HOST || "127.0.0.1",
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER || "root",
      password: process.env.MYSQL_PASSWORD || "",
      database: process.env.MYSQL_DATABASE || "bit_helpline",
      waitForConnections: true,
      connectionLimit: 10,
    })
  }
  return globalForDb.helplinePool
}

export function databaseError(error: unknown) {
  const message = error instanceof Error ? error.message : ""
  if (
    message.includes("ECONNREFUSED") ||
    message.includes("ENOTFOUND") ||
    message.includes("ER_BAD_DB_ERROR") ||
    message.includes("ER_NO_SUCH_TABLE") ||
    message.includes("Access denied")
  ) {
    return "MySQL is not ready. Start XAMPP, then run sql/bit_helpline.sql."
  }
  return "The accounts database could not be reached."
}
