import { createServer } from "vite";
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
  cacheDir: ".verification/db-vite",
});
const { database } = await vite.ssrLoadModule("/server/database.ts");
const { DemoStore } = await vite.ssrLoadModule("/server/demo-store.ts");
const sql = database();
const workspace = "verification-" + Date.now();
let stage = "connect";
try {
  const a = new DemoStore(sql, workspace),
    b = new DemoStore(sql, workspace);
  const first = await a.connect(),
    second = await b.connect();
  stage = "edit snapshots";
  if (first.idEnd > second.idStart) throw new Error("Identifier ranges overlap");
  const localA = structuredClone(first.database),
    localB = structuredClone(second.database);
  localA.leads[0].name = "Shared verification";
  localB.cfg.tolerance = 123;
  await Promise.all([a.save(first.database, localA), b.save(second.database, localB)]);
  stage = "verify merged snapshots";
  const persisted = await new DemoStore(sql, workspace).read();
  if (
    persisted.database.leads[0].name !== "Shared verification" ||
    persisted.database.cfg.tolerance !== 123
  )
    throw new Error("Concurrent changes were lost");
  const conflicting = structuredClone(persisted.database);
  stage = "conflict checks";
  conflicting.leads[0].name = "First writer";
  await a.save(persisted.database, conflicting);
  conflicting.leads[0].name = "Second writer";
  let refused = false;
  try {
    await b.save(persisted.database, conflicting);
  } catch (error) {
    refused = error.constructor.name === "SharedConflict";
  }
  if (!refused) throw new Error("Conflicting edits were not refused");
  const file = await a.upload(
    "verification.txt",
    "text/plain",
    Date.now(),
    new TextEncoder().encode("file round trip"),
  );
  stage = "verify evidence";
  const saved = await b.file(file.__strikeFile);
  if (Buffer.from(saved.content).toString("utf8") !== "file round trip")
    throw new Error("Evidence was not preserved");
  const main = new DemoStore(sql);
  stage = "initialize main workspace";
  await main.initialize();
  const { default: handler } = await vite.ssrLoadModule("/netlify/functions/demo-data.ts");
  stage = "main API read";
  const response = await handler(new Request("http://localhost/api/demo"));
  const snapshot = await response.json();
  if (response.status !== 200 || !Array.isArray(snapshot.database?.leads))
    throw new Error("Main API did not return the shared workspace");
  const unchanged = await handler(
    new Request("http://localhost/api/demo", {
      headers: { "If-None-Match": response.headers.get("etag") },
    }),
  );
  if (unchanged.status !== 304) throw new Error("Unchanged polling returned an invalid status");
  console.log(
    JSON.stringify({
      connected: true,
      sharedReadWrite: true,
      independentEditsPreserved: true,
      conflictingEditsRefused: true,
      uniqueIds: true,
      evidenceRoundTrip: true,
      mainWorkspaceReady: true,
      apiReadAndPolling: true,
    }),
  );
} catch (error) {
  console.error(
    JSON.stringify({
      verified: false,
      stage,
      code: error.code || error.constructor.name,
      source: String(error.stack)
        .split("\n")
        .filter((line) => /check-shared-db|server\/demo-store/.test(line))
        .slice(0, 3),
    }),
  );
  process.exitCode = 1;
} finally {
  if (workspace.startsWith("verification-"))
    await sql`delete from strike_demo.workspaces where workspace=${workspace}`;
  await sql.end({ timeout: 1 });
  await vite.close();
}
