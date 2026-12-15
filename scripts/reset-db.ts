/** Wipes the database pointed to by DATABASE_URL (dev / tests only). */
import "dotenv/config";
import postgres from "postgres";

const url = process.env.DATABASE_URL!;
if (process.env.NODE_ENV === "production") throw new Error("Refusing to reset a production database");
const sql = postgres(url, { max: 1 });
await sql.unsafe("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS drizzle CASCADE;");
await sql.end();
console.log("Database reset");
