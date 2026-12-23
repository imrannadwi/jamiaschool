import express from "express";
import path from "node:path";
import fs from "node:fs";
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

/* error handler */
app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON in request body" });
  console.error("[API ERROR]", err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[API] Jamia School Management API listening on http://0.0.0.0:${PORT}`);
});
