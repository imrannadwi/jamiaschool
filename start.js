import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Hostinger / production entry file.
 * 1) Ensures the SQLite database exists (seed is idempotent — skips if already seeded)
 * 2) Starts the Express API (internal port 4100)
 * 3) Serves the built frontend on Hostinger's PORT (proxies /api -> API)
 */
const root = path.dirname(fileURLToPath(import.meta.url));

console.log("[start] Checking database…");
const seed = spawnSync("node", ["server/seed.js"], { cwd: root, stdio: "inherit" });
if (seed.status !== 0) {
  console.error("[start] Database seed failed");
  process.exit(1);
}

const children = [];
function run(name, cmd, args) {
  const child = spawn(cmd, args, { cwd: root, stdio: "inherit", env: process.env });
  child.on("exit", (code) => {
    console.log(`[start] ${name} exited with code ${code}`);
    process.exit(code ?? 1);
  });
  children.push(child);
  return child;
}

// Backend API (internal)
run("API", "node", ["server/index.js"]);

// Frontend — Hostinger ka PORT env use hota hai; /api automatically proxy hota hai
const PORT = process.env.PORT || "8080";
run("WEB", "npx", ["vite", "preview", "--host", "0.0.0.0", "--port", String(PORT)]);

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    for (const c of children) {
      try {
        c.kill(sig);
      } catch {}
    }
    process.exit(0);
  });
}
