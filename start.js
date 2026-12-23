#!/usr/bin/env node
// Hostinger entry point: seed DB (best-effort) -> Express API -> Vite preview.
// Everything logs with a [start] prefix so Runtime Logs are easy to read.
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));

console.log(`[start] node ${process.version} | cwd=${process.cwd()} | root=${root}`);

// 1) Database seed — best effort. NEVER block startup: the DB may already
// exist (it ships with the repo) and the app can run without re-seeding.
const seed = spawnSync("node", [path.join(root, "server", "seed.js")], {
  stdio: "inherit",
  cwd: root,
});
if (seed.error) {
  console.error(`[start] WARN: could not run seed: ${seed.error.message}`);
} else if (seed.status !== 0) {
  console.error(
    `[start] WARN: seed exited with code ${seed.status} — continuing anyway (DB might already exist)`
  );
} else {
  console.log("[start] database ready");
}

// 2) Express API (serves /api and /uploads), inherits stdio so its errors
// appear in the Runtime Logs.
const api = spawn("node", [path.join(root, "server", "index.js")], {
  stdio: "inherit",
  cwd: root,
  env: { ...process.env, API_PORT: process.env.API_PORT || "4100" },
});
api.on("error", (err) => console.error(`[start] API spawn error: ${err.message}`));
api.on("exit", (code) => {
  console.error(`[start] API process exited with code ${code}`);
  process.exit(code ?? 1);
});

// 3) Vite preview (serves the built site) on Hostinger's PORT.
const PORT = Number(process.env.PORT || 4173);
const web = spawn("npx", ["vite", "preview", "--host", "0.0.0.0", "--port", String(PORT)], {
  stdio: "inherit",
  cwd: root,
});
web.on("error", (err) => console.error(`[start] web spawn error: ${err.message}`));
web.on("exit", (code) => {
  console.error(`[start] web process exited with code ${code}`);
  process.exit(code ?? 1);
});
console.log(`[start] web (vite preview) starting on port ${PORT}`);

function shutdown() {
  api.kill("SIGTERM");
  web.kill("SIGTERM");
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
