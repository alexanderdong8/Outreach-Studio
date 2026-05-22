import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";

import { requireEnv } from "@/server/env";

declare global {
  var __emailBotPgPool: Pool | undefined;
}

function createPool() {
  return new Pool({
    connectionString: requireEnv("DATABASE_URL"),
  });
}

function getPool() {
  if (!global.__emailBotPgPool) {
    global.__emailBotPgPool = createPool();
  }

  return global.__emailBotPgPool;
}

export async function withTransaction<T>(callback: (client: PoolClient) => Promise<T>) {
  const client = await getPool().connect();

  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function query<T extends QueryResultRow>(text: string, values: unknown[] = []) {
  return getPool().query<T>(text, values);
}

export function firstRow<T extends QueryResultRow>(result: QueryResult<T>) {
  return result.rows[0] ?? null;
}
