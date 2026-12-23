import type { Plugin } from "vite";

export function demoApiPlugin(): Plugin {
  return {
    name: "strike-shared-demo-api",
    configureServer(server) {
      server.middlewares.use("/api/demo", async (req, res) => {
        try {
          const chunks: Buffer[] = [];
          let bytes = 0;
          for await (const chunk of req) {
            const value = Buffer.from(chunk);
            bytes += value.length;
            if (bytes > 5000000) {
              res.writeHead(413);
              res.end("Request too large");
              return;
            }
            chunks.push(value);
          }
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === "string") headers.set(key, value);
            else if (Array.isArray(value)) headers.set(key, value.join(","));
          }
          const body = Buffer.concat(chunks);
          const request = new Request("http://localhost" + (req.originalUrl || req.url), {
            method: req.method || "GET",
            headers,
            ...(body.length ? { body: new Uint8Array(body).buffer } : {}),
          });
          const { default: handler } = await server.ssrLoadModule(
            "/netlify/functions/demo-data.ts",
          );
          const response: Response = await handler(request);
          res.writeHead(response.status, Object.fromEntries(response.headers));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch {
          res.writeHead(503, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              error: "Shared demo API unavailable. Check the local server configuration.",
            }),
          );
        }
      });
    },
  };
}
