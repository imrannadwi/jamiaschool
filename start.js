#!/usr/bin/env node
// Hostinger entry point.
// Hostinger's LiteSpeed runtime (lsnode.js) loads this file with require().
// Node's require(esm) rejects TOP-LEVEL await (ERR_REQUIRE_ASYNC_MODULE),
// so every async step lives inside main() — the module body itself is fully
// synchronous.
//
// What main() does, all in this one process:
//   1) DB seed (subprocess via process.execPath — `node` is not on PATH here)
//   2) Express API import (auto-listens on API_PORT, default 4100)
//   3) Public HTTP server on process.env.PORT (default 3000):
//        /api/*, /uploads/*  -> Express app (direct call, no TCP hop)
//        static files        -> dist/client (assets, favicon, robots)
//        everything else     -> TanStack SSR fetch handler (pages, sitemap)
import { spawnSync } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));

/* ── Static file serving from dist/client ───────────────────────────────── */
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".webmanifest": "application/manifest+json",
};

function serveStatic(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    return false;
  }
  const rel = path.normalize(pathname).replace(/^[/\\]+/, "");
  if (!rel || rel.includes("..")) return false;
  const file = path.resolve(CLIENT_DIR, rel);
  if (file !== CLIENT_DIR && !file.startsWith(CLIENT_DIR + path.sep)) return false;
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;
  const base = path.basename(file);
  const immutable = /-[A-Za-z0-9_-]{8,}\.(js|css|woff2?|ttf|otf)$/.test(base);
  res.statusCode = 200;
  res.setHeader("Content-Type", MIME[path.extname(file).toLowerCase()] || "application/octet-stream");
  res.setHeader("Content-Length", stat.size);
  res.setHeader("Cache-Control", immutable ? "public, max-age=31536000, immutable" : "public, max-age=300");
  if (req.method === "HEAD") {
    res.end();
    return true;
  }
  fs.createReadStream(file).pipe(res);
  return true;
}

/* ── Bridge: Node IncomingMessage → Web Request, Response → Node res ───── */
function toWebRequest(req) {
  const url = `http://${req.headers.host || "localhost"}${req.url}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    headers.append(key, Array.isArray(value) ? value.join(", ") : value);
  }
  const method = (req.method || "GET").toUpperCase();
  const init = { method, headers, redirect: "manual" };
  if (method !== "GET" && method !== "HEAD") {
    init.body = Readable.toWeb(req);
    init.duplex = "half";
  }
  return new Request(url, init);
}

function sendWebResponse(response, res) {
  res.statusCode = response.status;
  const setCookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  response.headers.forEach((value, key) => {
    const k = key.toLowerCase();
    if (k === "set-cookie" || k === "transfer-encoding" || k === "connection") return;
    res.setHeader(key, value);
  });
  for (const cookie of setCookies) res.appendHeader("set-cookie", cookie);
  if (response.body) {
    Readable.fromWeb(response.body).pipe(res);
  } else {
    res.end();
  }
}

const CLIENT_DIR = path.join(root, "dist", "client");

/* ── Main (async, but NOT top-level) ────────────────────────────────────── */
async function main() {
  console.log(`[start] node ${process.version} | cwd=${process.cwd()} | root=${root}`);

  // 1) Database seed — best effort, never blocks startup
  const seed = spawnSync(process.execPath, [path.join(root, "server", "seed.js")], {
    stdio: "inherit",
    cwd: root,
  });
  if (seed.error) {
    console.error(`[start] WARN: seed not run: ${seed.error.message}`);
  } else if (seed.status !== 0) {
    console.error(
      `[start] WARN: seed exited with code ${seed.status} — continuing anyway (DB may already exist)`
    );
  } else {
    console.log("[start] database ready");
  }

  // 2) Express API — imported WITHOUT its own listen(). LiteSpeed (lsnode)
  //    binds the FIRST listen() of the process to its own socket; a second
  //    listener breaks routing ("Cannot GET /"). This entry's HTTP server
  //    below must be the only listener; it routes /api + /uploads to Express.
  process.env.SKIP_API_LISTEN = "1";
  const { default: apiApp } = await import("./server/index.js");
  console.log("[start] Express API loaded");

  // 3) TanStack SSR handler (pages + sitemap; lazily loads its bundle)
  const serverEntry = path.join(root, "dist", "server", "server.js");
  if (!fs.existsSync(serverEntry)) {
    console.error(`[start] FATAL: ${serverEntry} missing — run \`npm run build\` first`);
    process.exit(1);
  }
  const { default: siteHandler } = await import("./dist/server/server.js");
  console.log("[start] SSR handler loaded");

  // 4) Public HTTP server — this is the listen() Hostinger waits for
  const PUBLIC_PORT = Number(process.env.PORT || 3000);

  const server = http.createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url || "/", "http://localhost").pathname;
      if (pathname === "/api" || pathname.startsWith("/api/") || pathname.startsWith("/uploads")) {
        apiApp(req, res); // Express handles it directly
        return;
      }
      if (serveStatic(req, res)) return;
      const response = await siteHandler.fetch(toWebRequest(req), process.env, {});
      sendWebResponse(response, res);
    } catch (err) {
      console.error("[start] request error:", err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
      }
      res.end("Internal server error");
    }
  });

  server.listen(PUBLIC_PORT, "0.0.0.0", () => {
    console.log(`[start] ✓ listening on 0.0.0.0:${PUBLIC_PORT} (site + API)`);
  });
  server.on("error", (err) => {
    console.error(`[start] FATAL: listen failed on port ${PUBLIC_PORT}:`, err.message);
    process.exit(1);
  });
}

main().catch((err) => {
  console.error("[start] FATAL:", err);
  process.exit(1);
});
