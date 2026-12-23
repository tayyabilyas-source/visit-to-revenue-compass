import postgres from "postgres";
import { readFileSync } from "node:fs";
const sql = postgres(process.env.DATABASE_URL, {
  max: 1,
  prepare: false,
  ssl: {
    rejectUnauthorized: true,
    ca: readFileSync(new URL("../server/certs/supabase-ca.crt", import.meta.url), "utf8"),
  },
  connect_timeout: 15,
  idle_timeout: 5,
});
try {
  const result = await sql`select current_database() as database, current_user as username`;
  const tables =
    await sql`select table_schema, table_name from information_schema.tables where table_schema = 'strike_demo' order by table_name`;
  console.log(
    JSON.stringify({
      connected: true,
      database: result[0].database,
      schemaTables: tables.map((t) => t.table_name),
    }),
  );
} catch (error) {
  console.error(JSON.stringify({ connected: false, code: error.code || error.name }));
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 1 });
}
