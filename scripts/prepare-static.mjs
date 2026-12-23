import { access, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Include API and SPA routing rules; shared demos also require the Netlify Function.
const shell = fileURLToPath(new URL("../dist/client/index.html", import.meta.url));
const redirects = fileURLToPath(new URL("../dist/client/_redirects", import.meta.url));
await access(shell);
await writeFile(
  redirects,
  "/api/demo /.netlify/functions/demo-data 200\n/* /index.html 200\n",
  "utf8",
);
console.log("Static deploy ready: dist/client (including SPA redirects).");
