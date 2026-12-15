/** Vide entièrement la base pointée par DATABASE_URL (dev / tests uniquement). */
import "dotenv/config";
import postgres from "postgres";

const url = process.env.DATABASE_URL!;
if (process.env.NODE_ENV === "production") throw new Error("Refus de réinitialiser une base de production");
const sql = postgres(url, { max: 1 });
await sql.unsafe("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS drizzle CASCADE;");
await sql.end();
console.log("Base réinitialisée");
