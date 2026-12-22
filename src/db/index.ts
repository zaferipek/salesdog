import fs from "node:fs";
import path from "node:path";
import { Pool, QueryResultRow } from "pg";
import { PGlite } from "@electric-sql/pglite";

declare global {
  // eslint-disable-next-line no-var
  var __salesdogPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __salesdogPglite: PGlite | undefined;
  // eslint-disable-next-line no-var
  var __salesdogSchemaReady: Promise<void> | undefined;
}

/**
 * Şema dosyası yalnızca IF NOT EXISTS ifadeleri içerdiğinden her süreç başında
 * bir kez çalıştırılır; yeni tablolar için ayrıca db:init gerekmez.
 */
function ensureSchema(): Promise<void> {
  if (!global.__salesdogSchemaReady) {
    const schemaPath = path.join(process.cwd(), "src", "db", "schema.sql");
    const sql = fs.readFileSync(schemaPath, "utf8");
    global.__salesdogSchemaReady = rawExec(sql).catch((err) => {
      global.__salesdogSchemaReady = undefined;
      throw err;
    });
  }
  return global.__salesdogSchemaReady;
}

export function isLocalPglite(): boolean {
  const url = (process.env.DATABASE_URL || "").trim();
  if (!url) return process.env.NODE_ENV !== "production";
  return url === "local" || url.startsWith("pglite:");
}

function getLocalDbDir(): string {
  const url = (process.env.DATABASE_URL || "").trim();
  if (url.startsWith("pglite:")) {
    const custom = url.slice("pglite:".length).trim();
    if (custom) return path.resolve(process.cwd(), custom);
  }
  return path.join(process.cwd(), ".local-db");
}

async function getPglite(): Promise<PGlite> {
  if (!global.__salesdogPglite) {
    const dir = getLocalDbDir();
    global.__salesdogPglite = new PGlite(dir);
  }
  await global.__salesdogPglite.waitReady;
  return global.__salesdogPglite;
}

export function getPool(): Pool {
  if (!global.__salesdogPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        "DATABASE_URL ortam değişkeni tanımlı değil. .env dosyasını kontrol edin."
      );
    }

    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");

    global.__salesdogPool = new Pool({
      connectionString,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 10,
    });
  }
  return global.__salesdogPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<{ rows: T[] }> {
  await ensureSchema();
  if (isLocalPglite()) {
    const db = await getPglite();
    const res = await db.query<T>(text, params);
    return { rows: res.rows };
  }
  const pool = getPool();
  const res = await pool.query<T>(text, params);
  return { rows: res.rows };
}

export async function execSql(sql: string): Promise<void> {
  await rawExec(sql);
}

async function rawExec(sql: string): Promise<void> {
  if (isLocalPglite()) {
    const db = await getPglite();
    await db.exec(sql);
    return;
  }
  const pool = getPool();
  await pool.query(sql);
}
