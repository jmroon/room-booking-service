import { pool } from "../src/db";
import { migrate } from "../src/migrate";

await migrate(pool);
await pool.end();
console.log("migrations applied");
