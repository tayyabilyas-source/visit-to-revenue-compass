# Netlify + shared Supabase demo

The frontend is static. A Netlify Function connects to Supabase PostgreSQL using a server-only `DATABASE_URL`. Lovable and a Supabase browser key are not required.

## Local development

The supplied connection is configured in ignored `.env.local`. Restart an already running Vite server after configuration:

```powershell
npm.cmd install
npm.cmd run dev -- --host 0.0.0.0 --port 8080
```

Vite serves `/api/demo` locally. `VITE_SHARED_DEMO=true` enables shared persistence. `.env.example` contains placeholders for another checkout. The password inside a connection URL must be URL encoded; the saved local URL already handles this.

## Deploy

1. Import this repository in Netlify. Keep base directory at the repository root.
2. Set build command to `npm run build:static`, publish directory to `dist/client`, and functions directory to `netlify/functions`. These settings are already in `netlify.toml`.
3. In Netlify's environment variables, add `DATABASE_URL` using the value from local `.env.local`. Mark it secret and include the **Functions** scope (or all scopes). Do not put it in `netlify.toml`, Git, or any `VITE_` variable. [Netlify environment-variable documentation](https://docs.netlify.com/build/functions/environment-variables/).
4. Deploy the repository with its functions. A drag-and-drop upload of only `dist/client` cannot run the shared API. Netlify builds TypeScript functions from their source files during a Git deploy. [Netlify Functions deployment](https://docs.netlify.com/build/functions/get-started/).
5. Open the deployed app. Wait for **Shared demo · Saved**, add a test lead/visit, then open the same site in another browser/device. Its data refreshes every eight seconds and on window focus. Reloading retains confirmed saves.

`VITE_SHARED_DEMO=true` is set in `netlify.toml` for the static build. The supplied public Supabase CA is bundled with the function, with certificate verification enabled. Database credentials stay on the server.

## Storage and behavior

- `strike_demo.workspaces` stores the shared workspace, including leads, visits, customers, users, revenue, targets and settings. Seed data is inserted only once and is never overwritten on deploy.
- `strike_demo.files` stores uploaded evidence files (up to 2 MB per file). File references are restored to downloadable files on other devices.
- Independent concurrent changes merge inside a database transaction. Conflicting edits show an error and remain unsaved locally until retried or explicitly discarded with **Reload shared data**. Separate ID ranges prevent records created on different devices from colliding.
- A failed initial connection blocks editing rather than accepting changes into a temporary sample workspace. Later save failures remain visible; leaving the page with unsaved edits prompts the browser's unsaved-changes warning.
- As requested, login and database-enforced role permissions are not part of this demo. The existing role picker and frontend visibility rules remain. Anyone with the demo URL can operate its shared data.
- Existing prototype simulations for imports/folder scans remain simulations. Confirmed changes produced by the repository are saved; this integration does not add new import behavior.

To verify the configured database without displaying credentials:

```powershell
node --env-file=.env.local scripts/check-db.mjs
node --env-file=.env.local scripts/check-shared-db.mjs
```

The second check uses an isolated temporary workspace for read/write, concurrent edits, conflicts, IDs and evidence, then removes that workspace. It also checks the main workspace's API without modifying its records.
