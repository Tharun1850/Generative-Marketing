import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import * as schema from "./schema";

export type DbSchema = typeof schema;
export type AppDatabase = NodePgDatabase<DbSchema>;

export async function createDatabase(connectionString: string) {
  const client = new Client({ connectionString });
  await client.connect();

  return {
    client,
    db: drizzle(client, { schema })
  };
}

export async function closeDatabase(client: Client) {
  await client.end();
}
