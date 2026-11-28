import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

declare global {
  var __kollaboratePool: Pool | undefined;
  var __kollaborateDb: NodePgDatabase<typeof schema> | undefined;
  var __kollaborateV2TablesReady: boolean | undefined;
}

function getCleanDatabaseUrl(): string | null {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return null;
  const unquoted = raw.replace(/^["']|["']$/g, "").trim();
  return unquoted.length > 0 ? unquoted : null;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(getCleanDatabaseUrl());
}

function shouldUseSsl(connectionString: string): boolean | { rejectUnauthorized: false } {
  if (process.env.DATABASE_SSL === "false") return false;
  if (/sslmode=disable/i.test(connectionString)) return false;
  if (/sslmode=require/i.test(connectionString)) return { rejectUnauthorized: false };
  // Use SSL automatically for remote non-localhost Postgres hosts (e.g., Hetzner)
  try {
    const u = new URL(connectionString);
    if (
      u.hostname === "localhost" ||
      u.hostname === "127.0.0.1" ||
      u.hostname === "postgres" ||
      u.hostname === "host.docker.internal"
    ) {
      return false;
    }
    return { rejectUnauthorized: false };
  } catch {
    return false;
  }
}

export function getPgPool(): Pool | null {
  const connectionString = getCleanDatabaseUrl();
  if (!connectionString) {
    return null;
  }

  if (!globalThis.__kollaboratePool) {
    // Strip sslmode from URL so explicit pg Pool ssl option controls verification cleanly
    const cleanUrl = connectionString.replace(/([?&])sslmode=[^&]+(&?)/i, (_m, p1, p2) =>
      p1 === "?" && p2 ? "?" : p2 ? p1 : ""
    );
    globalThis.__kollaboratePool = new Pool({
      connectionString: cleanUrl,
      ssl: shouldUseSsl(connectionString),
      max: 10,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 6000,
      keepAlive: true,
    });
    globalThis.__kollaboratePool.on("error", (err) => {
      console.error("[PG_POOL_IDLE_ERROR]", err.message);
    });
  }

  return globalThis.__kollaboratePool;
}

export function getDb(): NodePgDatabase<typeof schema> | null {
  const pool = getPgPool();
  if (!pool) return null;

  if (!globalThis.__kollaborateDb) {
    globalThis.__kollaborateDb = drizzle(pool, { schema });
  }

  return globalThis.__kollaborateDb;
}

/**
 * Checks once whether the v2 operational tables (campaigns, voices, deals)
 * have been pushed to PostgreSQL. This lets the app read live company_master
 * data from an existing read-only Postgres connection without breaking /ops
 * before `npm run db:push` has been run by the DB owner.
 */
export async function hasV2Tables(): Promise<boolean> {
  if (globalThis.__kollaborateV2TablesReady !== undefined) {
    return globalThis.__kollaborateV2TablesReady;
  }
  const pool = getPgPool();
  if (!pool) {
    globalThis.__kollaborateV2TablesReady = false;
    return false;
  }
  try {
    const res = await pool.query(
      `SELECT to_regclass('public.campaigns') AS campaigns_tbl`
    );
    const ready = Boolean(res.rows[0]?.campaigns_tbl);
    globalThis.__kollaborateV2TablesReady = ready;
    return ready;
  } catch {
    globalThis.__kollaborateV2TablesReady = false;
    return false;
  }
}
