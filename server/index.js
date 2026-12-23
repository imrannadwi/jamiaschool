import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { initSchema, UPLOAD_DIR, db } from "./db.js";
import { pruneSessions } from "./lib/auth.js";
import { HttpError } from "./lib/middleware.js";

import authRoutes from "./routes/auth.js";
import publicRoutes from "./routes/public.js";
import cmsRoutes from "./routes/cms.js";
import academicsRoutes from "./routes/academics.js";
import studentsRoutes from "./routes/students.js";
import staffRoutes from "./routes/staff.js";
import admissionsRoutes from "./routes/admissions.js";
import feesRoutes from "./routes/fees.js";
import examsRoutes from "./routes/exams.js";
import attendanceRoutes from "./routes/attendance.js";
import documentsRoutes from "./routes/documents.js";
import modulesRoutes from "./routes/modules.js";
import dashboardsRoutes from "./routes/dashboards.js";
import commsRoutes from "./routes/comms.js";
import adminRoutes from "./routes/admin.js";

const app = express();
// Internal API port. The PUBLIC port (Hostinger's PORT) is bound by start.js,
// which routes /api and /uploads here — never bind both to the same port.
const PORT = parseInt(process.env.API_PORT || "4100", 10);

initSchema();
pruneSessions();
setInterval(pruneSessions, 30 * 60 * 1000).unref();

app.set("trust proxy", true);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

/* security headers */
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("X-XSS-Protection", "0");
  next();
});

/* uploads: photos & seed are public; docs require login */
app.use(
  "/uploads",
  (req, res, next) => {
    const p = req.path || "";
    if (p.startsWith("/docs/")) {
      const sid = (req.headers.cookie || "").match(/(?:^|;\s*)sid=([^;]+)/)?.[1];
      if (!sid) return res.status(401).json({ error: "Login required" });
      // validated in auth lib; lightweight check here
      import("./lib/auth.js").then(({ getSessionUser }) => {
        if (!getSessionUser(decodeURIComponent(sid))) return res.status(401).json({ error: "Login required or session expired" });
        next();
      }).catch(next);
      return;
    }
    next();
  },
  express.static(UPLOAD_DIR, { maxAge: "7d", index: false, dotfiles: "deny" })
);

/* API */
app.use("/api/auth", authRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/cms", cmsRoutes);
app.use("/api/academics", academicsRoutes);
app.use("/api/students", studentsRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/admissions", admissionsRoutes);
app.use("/api/fees", feesRoutes);
app.use("/api/exams", examsRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/documents", documentsRoutes);
app.use("/api/modules", modulesRoutes);
app.use("/api/dashboard", dashboardsRoutes);
app.use("/api/comms", commsRoutes);
app.use("/api/admin", adminRoutes);

app.get("/api/health", (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

/* 404 for unknown API routes */
app.use("/api", (req, res) => res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` }));

/* sitemap — dynamic, DB-driven (published notices + active CMS pages) */
const STATIC_SITEMAP_PATHS = [
  "/", "/about", "/departments", "/admissions", "/notices", "/gallery",
  "/videos", "/library", "/faculty", "/contact", "/apply", "/login",
];
app.get("/sitemap.xml", (req, res) => {
  const paths = new Set(STATIC_SITEMAP_PATHS);
  try {
    for (const r of db
      .prepare("SELECT id FROM notices WHERE status='active' ORDER BY published_on DESC LIMIT 50")
      .all()) {
      paths.add(`/notices/${r.id}`);
    }
    for (const r of db
      .prepare(
        "SELECT slug FROM pages WHERE status='active' AND slug NOT IN ('about','admissions','contact','gallery','library','videos','faculty','departments','notices')"
      )
      .all()) {
      paths.add(`/${r.slug}`);
    }
  } catch {
    /* keep static-only sitemap */
  }
  const urls = [...paths]
    .map((p) => `  <url><loc>${p}</loc><changefreq>weekly</changefreq></url>`)
    .join("\n");
  res
    .type("application/xml")
    .set("Cache-Control", "public, max-age=3600")
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`
    );
});

/* built frontend — Express serves dist/client itself (no separate web process) */
const CLIENT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist", "client");
if (fs.existsSync(CLIENT_DIR)) {
  app.use(express.static(CLIENT_DIR, { index: "index.html", dotfiles: "deny" }));
} else {
  console.warn(`[API] WARNING: ${CLIENT_DIR} not found — run \`npm run build\` first`);
}

/* SPA fallback: unknown page routes return index.html (client router takes over).
   Skips /api, /uploads and anything with a file extension so real 404s stay 404s. */
app.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) return next();
  if (path.extname(req.path)) return next();
  if (!req.accepts("html")) return next();
  const indexFile = path.join(CLIENT_DIR, "index.html");
  if (fs.existsSync(indexFile)) {
    res.setHeader("Cache-Control", "no-cache");
    return res.sendFile(indexFile);
  }
  next();
});

/* error handler */
app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON in request body" });
  console.error("[API ERROR]", err);
  res.status(500).json({ error: "Internal server error" });
});

// Direct run (`node server/index.js`, local dev) → listen as always.
// Imported by start.js (Hostinger entry) → SKIP_API_LISTEN=1: the entry's
// single HTTP server must be the ONLY listener in the process, because
// LiteSpeed's lsnode binds the FIRST listen() to its own socket and a second
// one breaks routing ("Cannot GET /").
if (process.env.SKIP_API_LISTEN !== "1") {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[API] Jamia School Management API listening on http://0.0.0.0:${PORT}`);
  });
}

// Used by start.js: route /api + /uploads to this app directly from the
// entry's public HTTP server (no TCP hop).
export default app;
