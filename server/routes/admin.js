import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import { db, DATA_DIR, getSettings } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { validate, intParam } from "../lib/validate.js";
import { hashPassword, notify } from "../lib/auth.js";

const r = Router();
const adminRole = requireAuth("admin");

/* ================= USERS & ROLES ================= */
r.get(
  "/users",
  adminRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.q) {
      where.push("(username LIKE ? OR display_name LIKE ? OR email LIKE ?)");
      const q = `%${req.query.q}%`;
      params.push(q, q, q);
    }
    if (req.query.role) { where.push("role = ?"); params.push(req.query.role); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
    const total = db.prepare(`SELECT COUNT(*) AS t FROM users ${whereSql}`).get(...params).t;
    const rows = db
      .prepare(
        `SELECT id, role, username, display_name, email, phone, status, must_change, last_login, created_at
         FROM users ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`
      )
      .all(...params, limit, (page - 1) * limit);
    res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

r.post(
  "/users",
  adminRole,
  wrap(async (req, res) => {
    const d = validate(
      { role: "string", username: "string", password: "string", display_name: "string", email: "email?", phone: "string?", ref_type: "string?", ref_id: "int?", status: "string?" },
      req.body
    );
    const roles = ["admin", "teacher", "student", "parent", "accountant", "admission_staff", "staff"];
    if (!roles.includes(d.role)) return res.status(400).json({ error: "Invalid role" });
    if (d.password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });
    if (!/^[a-z0-9_.-]+$/i.test(d.username)) return res.status(400).json({ error: "Username may only contain letters, numbers, dot, dash, underscore" });
    try {
      const info = db
        .prepare("INSERT INTO users(role, username, password_hash, display_name, email, phone, ref_type, ref_id, status) VALUES (?,?,?,?,?,?,?,?,?)")
        .run(d.role, d.username, hashPassword(d.password), d.display_name, d.email || null, d.phone || null, d.ref_type || null, d.ref_id || null, d.status || "active");
      audit(req, "CREATE", "users", info.lastInsertRowid, { username: d.username, role: d.role });
      res.status(201).json({ ok: true, id: info.lastInsertRowid });
    } catch (e) {
      if (String(e.message).includes("UNIQUE")) return res.status(400).json({ error: "Username already taken" });
      throw e;
    }
  })
);

r.put(
  "/users/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const existing = db.prepare("SELECT * FROM users WHERE id=?").get(id);
    if (!existing) return res.status(404).json({ error: "User not found" });
    const d = validate({ display_name: "string?", email: "email?", phone: "string?", status: "string?", role: "string?" }, req.body);
    const cols = Object.keys(d).filter((k) => d[k] !== undefined && d[k] !== null);
    if (cols.length) db.prepare(`UPDATE users SET ${cols.map((c) => `${c}=?`).join(",")} WHERE id=?`).run(...cols.map((c) => d[c]), id);
    if (d.status === "disabled") db.prepare("DELETE FROM sessions WHERE user_id=?").run(id);
    audit(req, "UPDATE", "users", id, d);
    res.json({ ok: true });
  })
);

r.post(
  "/users/:id/reset-password",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ password: "string" }, req.body);
    if (d.password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });
    db.prepare("UPDATE users SET password_hash=?, must_change=1 WHERE id=?").run(hashPassword(d.password), id);
    db.prepare("DELETE FROM sessions WHERE user_id=?").run(id);
    audit(req, "RESET_PASSWORD", "users", id);
    res.json({ ok: true });
  })
);

r.delete(
  "/users/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    if (id === req.user.id) return res.status(400).json({ error: "You cannot delete your own account" });
    const adminCount = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role='admin' AND status='active'").get().c;
    const target = db.prepare("SELECT * FROM users WHERE id=?").get(id);
    if (!target) return res.status(404).json({ error: "User not found" });
    if (target.role === "admin" && adminCount <= 1) return res.status(400).json({ error: "Cannot delete the last admin" });
    db.prepare("DELETE FROM users WHERE id=?").run(id);
    audit(req, "DELETE", "users", id, { username: target.username });
    res.json({ ok: true });
  })
);

/* ================= ACTIVITY LOG ================= */
r.get(
  "/logs",
  adminRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.q) {
      where.push("(user_name LIKE ? OR action LIKE ? OR entity LIKE ? OR details LIKE ?)");
      const q = `%${req.query.q}%`;
      params.push(q, q, q, q);
    }
    if (req.query.action) { where.push("action = ?"); params.push(req.query.action); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 50);
    const total = db.prepare(`SELECT COUNT(*) AS t FROM activity_logs ${whereSql}`).get(...params).t;
    const rows = db.prepare(`SELECT * FROM activity_logs ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...params, limit, (page - 1) * limit);
    res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

/* ================= BACKUP ================= */
r.get(
  "/backup",
  adminRole,
  wrap(async (req, res) => {
    // generate SQL dump from current DB
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
    let sql = "-- Jamia School Management System backup\n-- Generated: " + new Date().toISOString() + "\nPRAGMA foreign_keys=OFF;\n\n";
    for (const t of tables) {
      const create = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name=?").get(t.name)?.sql;
      sql += create + ";\n";
      const rows = db.prepare(`SELECT * FROM "${t.name}"`).all();
      for (const row of rows) {
        const cols = Object.keys(row);
        const vals = cols.map((c) => {
          const v = row[c];
          if (v === null || v === undefined) return "NULL";
          if (typeof v === "number") return String(v);
          return "'" + String(v).replace(/'/g, "''") + "'";
        });
        sql += `INSERT INTO "${t.name}" (${cols.map((c) => `"${c}"`).join(",")}) VALUES (${vals.join(",")});\n`;
      }
      sql += "\n";
    }
    audit(req, "BACKUP", "database", null, { tables: tables.length });
    res.setHeader("Content-Type", "application/sql");
    res.setHeader("Content-Disposition", `attachment; filename="jamia_backup_${new Date().toISOString().slice(0, 10)}.sql"`);
    res.send(sql);
  })
);

/* ================= REPORTS ================= */
r.get(
  "/reports/overview",
  adminRole,
  wrap(async (req, res) => {
    const studentsByClass = db
      .prepare(
        `SELECT c.name AS class_name, COUNT(s.id) AS count FROM classes c
         LEFT JOIN students s ON s.class_id = c.id AND s.status='active'
         GROUP BY c.id ORDER BY c.position`
      )
      .all();
    const feeByClass = db
      .prepare(
        `SELECT c.name AS class_name,
           COALESCE(SUM(CASE WHEN i.status!='waived' THEN i.amount ELSE 0 END),0) AS assigned,
           COALESCE(SUM(i.paid_amount),0) AS paid
         FROM classes c
         LEFT JOIN students s ON s.class_id = c.id
         LEFT JOIN student_fees sf ON sf.student_id = s.id AND sf.status='active'
         LEFT JOIN fee_instalments i ON i.student_fee_id = sf.id
         GROUP BY c.id ORDER BY c.position`
      )
      .all();
    const attendance30 = db
      .prepare(
        `SELECT date, SUM(CASE WHEN status IN ('present','late') THEN 1 ELSE 0 END) AS present,
                SUM(CASE WHEN status='absent' THEN 1 ELSE 0 END) AS absent
         FROM student_attendance WHERE date >= date('now','-30 day') GROUP BY date ORDER BY date`
      )
      .all();
    const resultStats = db
      .prepare(
        `SELECT e.name, e.status, COUNT(DISTINCT m.student_id) AS students_marked
         FROM exams e LEFT JOIN exam_subjects es ON es.exam_id = e.id
         LEFT JOIN marks m ON m.exam_subject_id = es.id
         GROUP BY e.id ORDER BY e.id DESC`
      )
      .all();
    res.json({ studentsByClass, feeByClass, attendance30, resultStats });
  })
);

/* ================= SEED / SYSTEM ================= */
r.get(
  "/system",
  adminRole,
  wrap(async (req, res) => {
    const dbFile = path.join(DATA_DIR, "school.db");
    const size = fs.existsSync(dbFile) ? fs.statSync(dbFile).size : 0;
    res.json({
      database: { file: "server/data/school.db", size },
      tables: db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().c,
      users: db.prepare("SELECT COUNT(*) AS c FROM users").get().c,
      sessions: db.prepare("SELECT COUNT(*) AS c FROM sessions").get().c,
      settings: Object.keys(getSettings()).length,
      uptime: process.uptime(),
      node: process.version,
    });
  })
);

export default r;
