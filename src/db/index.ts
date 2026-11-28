import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

declare global {
  var __kollaboratePool: Pool | undefined;
  var __kollaborateDb: NodePgDatabase<typeof schema> | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function getDb(): NodePgDatabase<typeof schema> | null {
  if (!isDatabaseConfigured()) {
    return null;
  }

  if (!globalThis.__kollaboratePool) {
    globalThis.__kollaboratePool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
    });
  }

  if (!globalThis.__kollaborateDb) {
    globalThis.__kollaborateDb = drizzle(globalThis.__kollaboratePool, { schema });
  }

  return globalThis.__kollaborateDb;
}
