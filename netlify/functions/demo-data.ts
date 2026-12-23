import { database } from "../../server/database";
import { DemoStore } from "../../server/demo-store";
import { SharedConflict } from "../../src/data/shared-wire";

let store: DemoStore | undefined;
const json = (value: unknown, status = 200, headers = {}) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store", ...headers } });
export default async function handler(request: Request): Promise<Response> {
  try {
    store ??= new DemoStore(database());
    const url = new URL(request.url),
      file = url.searchParams.get("file");
    if (request.method === "GET" && file) {
      if (!/^[0-9a-f-]{36}$/i.test(file)) return json({ error: "Invalid file" }, 400);
      const row = await store.file(file);
      return row
        ? new Response(new Uint8Array(row["content"]).buffer, {
            headers: {
              "Content-Type": String(row["mime"]),
              "Content-Disposition":
                "attachment; filename*=UTF-8''" + encodeURIComponent(String(row["name"])),
              "Content-Security-Policy": "sandbox",
              "Cache-Control": "no-store",
            },
          })
        : json({ error: "File not found" }, 404);
    }
    if (request.method === "GET") {
      const result = await store.read(),
        etag = `"${result.version}"`;
      if (request.headers.get("if-none-match") === etag)
        return new Response(null, {
          status: 304,
          headers: { ETag: etag, "Cache-Control": "no-store" },
        });
      return json(result, 200, { ETag: etag });
    }
    if (request.method === "POST" && url.searchParams.get("action") === "upload") {
      if (Number(request.headers.get("content-length")) > 2097152)
        return json({ error: "Each file must be at most 2 MB" }, 413);
      const data = new Uint8Array(await request.arrayBuffer());
      const result = await store.upload(
        url.searchParams.get("name") || "",
        request.headers.get("content-type") || "",
        Number(url.searchParams.get("modified")) || Date.now(),
        data,
      );
      return json(result);
    }
    if (!["POST", "PUT"].includes(request.method))
      return json({ error: "Method not allowed" }, 405);
    const text = await request.text();
    if (text.length > 4500000)
      return json({ error: "Demo workspace is too large for a single save" }, 413);
    const payload = JSON.parse(text);
    if (request.method === "POST" && payload.action === "connect")
      return json(await store.connect());
    if (request.method === "PUT") return json(await store.save(payload.base, payload.next));
    return json({ error: "Invalid request" }, 400);
  } catch (error) {
    if (error instanceof SharedConflict) return json({ error: error.message }, 409);
    if (
      error instanceof SyntaxError ||
      (error instanceof Error && error.message.startsWith("Invalid"))
    )
      return json({ error: "Invalid demo data" }, 400);
    console.error("Shared demo database request failed", {
      code: (error as { code?: string }).code || "DATABASE_ERROR",
    });
    return json(
      { error: "Shared database is unavailable. Check the server DATABASE_URL and retry." },
      503,
    );
  }
}
