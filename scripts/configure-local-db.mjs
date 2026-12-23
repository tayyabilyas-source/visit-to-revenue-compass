import { readFile, writeFile } from "node:fs/promises";

// Read the password from stdin so it is never a command-line argument.
process.stdin.setEncoding("utf8");
if (process.stdin.isTTY) process.stdin.setRawMode(true);
let input = "";
for await (const chunk of process.stdin) {
  input += chunk;
  if (/[\r\n]/.test(input)) {
    if (process.stdin.isTTY) process.stdin.setRawMode(false);
    break;
  }
}
const password = input.trim();
if (!password) throw new Error("A database password is required.");
const url = new URL("postgresql://aws-0-eu-west-1.pooler.supabase.com:5432/postgres");
url.username = "postgres.zlfvwgvolkrqnvivqfua";
url.password = password;
url.searchParams.set("sslmode", "verify-full");
let existing = "";
try {
  existing = await readFile(".env.local", "utf8");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const lines = existing
  .split(/\r?\n/)
  .filter((line) => !/^(DATABASE_URL|VITE_SHARED_DEMO)=/.test(line));
await writeFile(
  ".env.local",
  [...lines.filter(Boolean), "DATABASE_URL=" + url.toString(), "VITE_SHARED_DEMO=true", ""].join(
    "\n",
  ),
  { mode: 0o600 },
);
console.log("Saved server-only DATABASE_URL in ignored .env.local.");
