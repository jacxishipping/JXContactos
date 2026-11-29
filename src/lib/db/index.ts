import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/lib/db/schema";

const connectionString = process.env.DATABASE_URL;

let client: ReturnType<typeof postgres> | null = null;
let dbInstance: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function hasDatabase(): boolean {
  return Boolean(connectionString);
}

export function getDb() {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Configure Postgres to persist memories.",
    );
  }

  if (!dbInstance) {
    client = postgres(connectionString, { prepare: false, max: 5 });
    dbInstance = drizzle(client, { schema });
  }

  return dbInstance;
}
