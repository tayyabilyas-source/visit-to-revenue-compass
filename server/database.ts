import postgres from "postgres";
import { readFileSync } from "node:fs";
import { join } from "node:path";

let client: ReturnType<typeof postgres> | undefined;
export function database() {
  if (!process.env["DATABASE_URL"]) throw new Error("DATABASE_URL is not configured");
  return (client ??= postgres(process.env["DATABASE_URL"], {
    max: 1,
    onnotice: () => {},
    prepare: false,
    connect_timeout: 15,
    idle_timeout: 20,
    ssl: {
      rejectUnauthorized: true,
      ca:
        process.env["SUPABASE_CA_CERT"] ||
        readFileSync(join(process.cwd(), "server/certs/supabase-ca.crt"), "utf8"),
    },
  }));
}
