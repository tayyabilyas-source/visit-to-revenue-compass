// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv, type ConfigEnv } from "vite";
import { demoApiPlugin } from "./server/dev-api";

export default (env: ConfigEnv) => {
  const staticBuild = env.mode === "static";
  const local = loadEnv(env.mode, process.cwd(), "");
  if (!process.env["DATABASE_URL"] && local["DATABASE_URL"])
    process.env["DATABASE_URL"] = local["DATABASE_URL"];
  return defineConfig({
    ...(staticBuild ? { nitro: false } : {}),
    vite: { plugins: env.command === "serve" ? [demoApiPlugin()] : [] },
    tanstackStart: {
      // Keep the existing server build available for Lovable and other deployments.
      server: { entry: "server" },
      ...(staticBuild ? { spa: { enabled: true, prerender: { outputPath: "/index.html" } } } : {}),
    },
  })(env);
};
