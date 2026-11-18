import pg from "pg";
import { migrate } from "../src/migrate";

/** Rebuilds the schema from the migrations once before the test run. */
export default async function setup(): Promise<void> {
  const db = new pg.Pool({
    connectionString:
      process.env.DATABASE_URL ?? "postgres://booking:booking@localhost:5432/booking",
  });
  await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await migrate(db);
  await db.end();
}
