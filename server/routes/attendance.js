import { Router } from "express";
import { db } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { validate, intParam } from "../lib/validate.js";

const r = Router();
const markRole = requireAuth("admin", "teacher");
const viewRole = requireAuth("admin", "teacher", "student", "parent", "accountant", "staff");

/* ---------- mark student attendance (bulk for a section/date) ---------- */
r.post(
  "/students",
  markRole,
  wrap(async (req, res) => {
    const d = validate({ date: "date", entries: "string" }, req.body);
    let entries;
    try { entries = JSON.parse(d.entries); } catch { return res.status(400).json({ error: "entries must be JSON" }); }
    if (!Array.isArray(entries) || !entries.length) return res.status(400).json({ error: "No entries provided" });
    const valid = ["present", "absent", "late", "half_day", "holiday"];
    let saved = 0;
    const tx = db.transaction(() => {
      const stmt = db.prepare(
        `INSERT INTO student_attendance(student_id, date, status, remarks, marked_by)
         VALUES (?,?,?,?,?)
         ON CONFLICT(student_id, date) DO UPDATE SET status=excluded.status, remarks=excluded.remarks, marked_by=excluded.marked_by`
      );
      for (const e of entries) {
        if (!e.student_id || !valid.includes(e.status)) continue;
        stmt.run(e.student_id, d.date, e.status, e.remarks || null, req.user.id);
        saved++;
      }
    });
    tx();
    audit(req, "MARK_ATTENDANCE", "student_attendance", null, { date: d.date, saved });
    res.json({ ok: true, saved });
  })
);

/* ---------- student attendance register ---------- */
r.get(
  "/students",
  viewRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.date) { where.push("a.date = ?"); params.push(req.query.date); }
    if (req.query.from) { where.push("a.date >= ?"); params.push(req.query.from); }
    if (req.query.to) { where.push("a.date <= ?"); params.push(req.query.to); }
    if (req.query.class_id) { where.push("s.class_id = ?"); params.push(intParam(req.query.class_id)); }
    if (req.query.section_id) { where.push("s.section_id = ?"); params.push(intParam(req.query.section_id)); }
    if (req.query.student_id) { where.push("a.student_id = ?"); params.push(intParam(req.query.student_id)); }
    if (req.query.month) {
      // YYYY-MM
      where.push("strftime('%Y-%m', a.date) = ?");
      params.push(req.query.month);
    }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(200, parseInt(req.query.limit, 10) || 50);
    const total = db.prepare(`SELECT COUNT(*) AS t FROM student_attendance a JOIN students s ON s.id=a.student_id ${whereSql}`).get(...params).t;
    const rows = db
      .prepare(
        `SELECT a.*, s.first_name, s.last_name, s.admission_no, s.class_id, s.section_id, c.name AS class_name, sec.name AS section_name
         FROM student_attendance a JOIN students s ON s.id = a.student_id
         LEFT JOIN classes c ON c.id = s.class_id LEFT JOIN sections sec ON sec.id = s.section_id
         ${whereSql} ORDER BY a.date DESC, s.first_name LIMIT ? OFFSET ?`
      )
      .all(...params, limit, (page - 1) * limit);
    res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

/* ---------- roster for marking (students of section + existing marks for date) ---------- */
r.get(
  "/roster",
  markRole,
  wrap(async (req, res) => {
    const date = req.query.date || new Date().toISOString().slice(0, 10);
    const params = [];
    const where = ["s.status = 'active'"];
    if (req.query.class_id) { where.push("s.class_id = ?"); params.push(intParam(req.query.class_id)); }
    if (req.query.section_id) { where.push("s.section_id = ?"); params.push(intParam(req.query.section_id)); }
    const rows = db
      .prepare(
        `SELECT s.id, s.first_name, s.last_name, s.admission_no, s.roll_no, s.class_id, s.section_id,
                c.name AS class_name, sec.name AS section_name, a.status, a.date
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id LEFT JOIN sections sec ON sec.id = s.section_id
         LEFT JOIN student_attendance a ON a.student_id = s.id AND a.date = ?
         WHERE ${where.join(" AND ")}
         ORDER BY c.position, sec.name, COALESCE(s.roll_no, s.admission_no)`
      )
      .all(date, ...params);
    res.json({ rows, total: rows.length, page: 1, pages: 1, date });
  })
);

/* ---------- monthly summary for a student (dashboard) ---------- */
r.get(
  "/student/:id/summary",
  viewRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    if (req.user.role === "student" && (req.user.ref_type !== "student" || req.user.ref_id !== id))
      return res.status(403).json({ error: "Access denied" });
    if (req.user.role === "parent") {
      const gid = req.user.ref_type === "guardian" ? req.user.ref_id : null;
      const kid = db.prepare("SELECT id FROM guardians WHERE (user_id=? OR id=?) AND student_id=?").get(req.user.id, gid, id);
      const kid2 = db.prepare("SELECT id FROM students WHERE id=? AND user_id=?").get(id, req.user.id);
      if (!kid && !kid2) return res.status(403).json({ error: "Access denied" });
    }
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const rows = db.prepare("SELECT date, status, remarks FROM student_attendance WHERE student_id=? AND strftime('%Y-%m', date)=? ORDER BY date").all(id, month);
    const counts = db
      .prepare(
        `SELECT status, COUNT(*) AS c FROM student_attendance WHERE student_id=? AND strftime('%Y-%m', date)=? GROUP BY status`
      )
      .all(id, month);
    const overall = db
      .prepare(
        `SELECT status, COUNT(*) AS c FROM student_attendance WHERE student_id=? AND date >= date('now','-1 year') GROUP BY status`
      )
      .all(id);
    res.json({ month, rows, counts, overall });
  })
);

/* ---------- staff attendance ---------- */
r.post(
  "/staff",
  markRole,
  wrap(async (req, res) => {
    const d = validate({ date: "date", entries: "string" }, req.body);
    let entries;
    try { entries = JSON.parse(d.entries); } catch { return res.status(400).json({ error: "entries must be JSON" }); }
    const valid = ["present", "absent", "late", "half_day", "leave", "holiday"];
    let saved = 0;
    const tx = db.transaction(() => {
      const stmt = db.prepare(
        `INSERT INTO staff_attendance(staff_id, date, status, remarks, marked_by)
         VALUES (?,?,?,?,?)
         ON CONFLICT(staff_id, date) DO UPDATE SET status=excluded.status, remarks=excluded.remarks, marked_by=excluded.marked_by`
      );
      for (const e of entries) {
        if (!e.staff_id || !valid.includes(e.status)) continue;
        stmt.run(e.staff_id, d.date, e.status, e.remarks || null, req.user.id);
        saved++;
      }
    });
    tx();
    audit(req, "MARK_ATTENDANCE", "staff_attendance", null, { date: d.date, saved });
    res.json({ ok: true, saved });
  })
);

r.get(
  "/staff",
  viewRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.date) { where.push("a.date = ?"); params.push(req.query.date); }
    if (req.query.from) { where.push("a.date >= ?"); params.push(req.query.from); }
    if (req.query.staff_id) { where.push("a.staff_id = ?"); params.push(intParam(req.query.staff_id)); }
    if (req.query.month) { where.push("strftime('%Y-%m', a.date) = ?"); params.push(req.query.month); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const rows = db
      .prepare(
        `SELECT a.*, st.name, st.employee_id, st.designation FROM staff_attendance a
         JOIN staff st ON st.id = a.staff_id ${whereSql}
         ORDER BY a.date DESC, st.name LIMIT 300`
      )
      .all(...params);
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

export default r;
