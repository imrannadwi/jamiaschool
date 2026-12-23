import { Router } from "express";
import { db, currentSession, nextNumber, paginate } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { validate, intParam, enumVal } from "../lib/validate.js";
import { upload, uploadedPath } from "../lib/uploads.js";
import { hashPassword, notify } from "../lib/auth.js";
import { makeCrud } from "../lib/crud.js";

const r = Router();
const staffRole = requireAuth("admin", "teacher", "admission_staff", "accountant");
const adminRole = requireAuth("admin");

const STUDENT_SELECT = `
  s.*, c.name AS class_name, sec.name AS section_name, sess.name AS session_name,
  (SELECT COUNT(*) FROM guardians g WHERE g.student_id = s.id) AS guardian_count`;

const STUDENT_JOINS = `
  LEFT JOIN classes c ON c.id = s.class_id
  LEFT JOIN sections sec ON sec.id = s.section_id
  LEFT JOIN academic_sessions sess ON sess.id = s.session_id`;

/* ---------- LIST with filters/search/pagination ---------- */
r.get(
  "/",
  staffRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.q) {
      where.push("(s.first_name LIKE ? OR s.last_name LIKE ? OR s.middle_name LIKE ? OR s.admission_no LIKE ? OR s.roll_no LIKE ? OR s.phone LIKE ?)");
      const q = `%${req.query.q}%`;
      params.push(q, q, q, q, q, q);
    }
    if (req.query.class_id) { where.push("s.class_id = ?"); params.push(intParam(req.query.class_id)); }
    if (req.query.section_id) { where.push("s.section_id = ?"); params.push(intParam(req.query.section_id)); }
    if (req.query.status) { where.push("s.status = ?"); params.push(req.query.status); }
    if (req.query.session_id) { where.push("s.session_id = ?"); params.push(intParam(req.query.session_id)); }
    else {
      const cur = currentSession();
      if (cur && req.query.all_sessions !== "1") { where.push("(s.session_id = ? OR s.session_id IS NULL)"); params.push(cur.id); }
    }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
    const total = db.prepare(`SELECT COUNT(*) AS t FROM students s ${whereSql}`).get(...params).t;
    const rows = db
      .prepare(`SELECT ${STUDENT_SELECT} FROM students s ${STUDENT_JOINS} ${whereSql} ORDER BY s.first_name COLLATE NOCASE ASC LIMIT ? OFFSET ?`)
      .all(...params, limit, (page - 1) * limit);
    res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

/* ---------- PROFILE (full academic history) ---------- */
r.get(
  "/:id",
  staffRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const student = db.prepare(`SELECT ${STUDENT_SELECT} FROM students s ${STUDENT_JOINS} WHERE s.id = ?`).get(id);
    if (!student) return res.status(404).json({ error: "Student not found" });
    const guardians = db.prepare("SELECT * FROM guardians WHERE student_id = ? ORDER BY is_primary DESC").all(id);
    const documents = db.prepare("SELECT * FROM student_documents WHERE student_id = ? ORDER BY id DESC").all(id);
    const statusHistory = db.prepare("SELECT h.*, u.display_name AS changed_by_name FROM student_status_history h LEFT JOIN users u ON u.id = h.changed_by WHERE h.student_id = ? ORDER BY h.id DESC").all(id);
    const promotions = db.prepare(`SELECT p.*, fc.name AS from_class, tc.name AS to_class FROM promotions p
      LEFT JOIN classes fc ON fc.id = p.from_class LEFT JOIN classes tc ON tc.id = p.to_class
      WHERE p.student_id = ? ORDER BY p.promoted_on DESC`).all(id);
    const attendance = db
      .prepare(
        `SELECT status, COUNT(*) AS cnt FROM student_attendance WHERE student_id = ? AND date >= date('now','-90 day') GROUP BY status`
      )
      .all(id);
    res.json({ student, guardians, documents, statusHistory, promotions, attendance90: attendance });
  })
);

/* ---------- CREATE ---------- */
r.post(
  "/",
  adminRole,
  (req, res, next) => upload.fields([{ name: "photo", maxCount: 1 }, { name: "documents", maxCount: 5 }])(req, res, (e) => (e ? res.status(400).json({ error: e.message }) : next())),
  wrap(async (req, res) => {
    const b = req.body || {};
    const d = validate(
      {
        first_name: "string", middle_name: "string?", last_name: "string?", gender: "string?", dob: "date?",
        phone: "phone?", email: "email?", address: "string?", city: "string?", state: "string?", pincode: "string?",
        class_id: "int", section_id: "int?", admission_date: "date?", category: "string?", religion: "string?",
        blood_group: "string?", previous_school: "string?", notes: "string?", roll_no: "string?", status: "string?",
        guardian_name: "string?", guardian_relation: "string?", guardian_phone: "phone?", guardian_occupation: "string?",
        create_login: "string?", password: "string?",
      },
      b
    );
    const cur = currentSession();
    const photo = req.files?.photo?.[0] ? uploadedPath(req.files.photo[0]) : null;
    const admissionNo = b.admission_no ? String(b.admission_no).trim() : nextNumber("students", "admission_no", "JMH/", 4);
    if (db.prepare("SELECT id FROM students WHERE admission_no = ?").get(admissionNo))
      return res.status(400).json({ error: `Admission number ${admissionNo} already exists` });

    let userId = null;
    const tx = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO students (admission_no, roll_no, first_name, middle_name, last_name, gender, dob, category, religion,
             blood_group, phone, email, address, city, state, pincode, photo, previous_school, session_id, class_id, section_id,
             admission_date, status, notes)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
        )
        .run(
          admissionNo, b.roll_no || null, d.first_name, d.middle_name || null, d.last_name || null, d.gender || "Female",
          d.dob || null, d.category || null, d.religion || null, d.blood_group || null, d.phone || null, d.email || null,
          d.address || null, d.city || null, d.state || "Uttar Pradesh", d.pincode || null, photo, d.previous_school || null,
          cur?.id || null, d.class_id, d.section_id || null, d.admission_date || new Date().toISOString().slice(0, 10),
          d.status || "active", d.notes || null
        );
      const sid = info.lastInsertRowid;
      if (d.guardian_name) {
        db.prepare(
          "INSERT INTO guardians(student_id, relation, name, phone, occupation, is_primary) VALUES (?,?,?,?,?,1)"
        ).run(sid, d.guardian_relation || "Father", d.guardian_name, d.guardian_phone || null, d.guardian_occupation || null);
      }
      for (const f of req.files?.documents || []) {
        db.prepare("INSERT INTO student_documents(student_id, doc_type, file_path) VALUES (?,?,?)").run(sid, b.doc_type || "Document", uploadedPath(f));
      }
      db.prepare("INSERT INTO student_status_history(student_id, status, remarks, changed_by) VALUES (?,?,?,?)").run(sid, "active", "Student registered", req.user.id);
      return sid;
    });
    const sid = tx();

    if (String(b.create_login) === "1" || String(b.create_login) === "true") {
      const pwd = b.password || admissionNo.replace(/[^\w]/g, "") + "@123";
      const uname = "st_" + admissionNo.replace(/[^\w]/g, "").toLowerCase();
      try {
        const uinfo = db
          .prepare("INSERT INTO users(role, username, password_hash, display_name, email, phone, ref_type, ref_id, must_change) VALUES ('student',?,?,?,?,?,?,?,1)")
          .run(uname, hashPassword(pwd), `${d.first_name} ${d.last_name || ""}`.trim(), d.email || null, d.phone || null, "student", sid);
        db.prepare("UPDATE students SET user_id = ? WHERE id = ?").run(uinfo.lastInsertRowid, sid);
        userId = uinfo.lastInsertRowid;
      } catch (e) {
        /* username collision — ignore, admin can create later */
      }
    }
    audit(req, "CREATE", "students", sid, { admission_no: admissionNo });
    const student = db.prepare(`SELECT ${STUDENT_SELECT} FROM students s ${STUDENT_JOINS} WHERE s.id = ?`).get(sid);
    res.status(201).json({ student, login: userId ? { username: "st_" + admissionNo.replace(/[^\w]/g, "").toLowerCase() } : null });
  })
);

/* ---------- UPDATE ---------- */
r.put(
  "/:id",
  adminRole,
  (req, res, next) => upload.fields([{ name: "photo", maxCount: 1 }])(req, res, (e) => (e ? res.status(400).json({ error: e.message }) : next())),
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const existing = db.prepare("SELECT * FROM students WHERE id = ?").get(id);
    if (!existing) return res.status(404).json({ error: "Student not found" });
    const b = { ...req.body };
    const d = validate(
      {
        first_name: "string?", middle_name: "string?", last_name: "string?", gender: "string?", dob: "date?",
        phone: "phone?", email: "email?", address: "string?", city: "string?", state: "string?", pincode: "string?",
        class_id: "int?", section_id: "int?", roll_no: "string?", status: "string?", category: "string?",
        religion: "string?", blood_group: "string?", previous_school: "string?", notes: "string?", admission_date: "date?",
      },
      b
    );
    const photo = req.files?.photo?.[0] ? uploadedPath(req.files.photo[0]) : existing.photo;
    const fields = { ...d, photo };
    const cols = Object.keys(fields).filter((c) => fields[c] !== undefined);
    db.prepare(`UPDATE students SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`).run(...cols.map((c) => fields[c]), id);
    if (d.status && d.status !== existing.status) {
      db.prepare("INSERT INTO student_status_history(student_id, status, remarks, changed_by) VALUES (?,?,?,?)").run(id, d.status, b.status_remarks || "Status updated", req.user.id);
    }
    audit(req, "UPDATE", "students", id, d);
    res.json(db.prepare(`SELECT ${STUDENT_SELECT} FROM students s ${STUDENT_JOINS} WHERE s.id = ?`).get(id));
  })
);

/* ---------- DELETE ---------- */
r.delete(
  "/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const existing = db.prepare("SELECT * FROM students WHERE id = ?").get(id);
    if (!existing) return res.status(404).json({ error: "Student not found" });
    const payments = db.prepare("SELECT COUNT(*) AS c FROM fee_payments WHERE student_id = ? AND status='active'").get(id).c;
    if (payments > 0) return res.status(400).json({ error: "Student has fee payment history — set status to 'inactive' or 'transferred' instead of deleting." });
    db.prepare("DELETE FROM students WHERE id = ?").run(id);
    audit(req, "DELETE", "students", id, existing);
    res.json({ ok: true });
  })
);

/* ---------- GUARDIANS ---------- */
r.post(
  "/:id/guardians",
  adminRole,
  wrap(async (req, res) => {
    const sid = intParam(req.params.id);
    const d = validate({ relation: "string?", name: "string", phone: "phone?", email: "email?", occupation: "string?", address: "string?", is_primary: "int?" }, req.body);
    const info = db
      .prepare("INSERT INTO guardians(student_id, relation, name, phone, email, occupation, address, is_primary) VALUES (?,?,?,?,?,?,?,?)")
      .run(sid, d.relation || "Father", d.name, d.phone || null, d.email || null, d.occupation || null, d.address || null, d.is_primary ? 1 : 0);
    audit(req, "CREATE", "guardians", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM guardians WHERE id=?").get(info.lastInsertRowid));
  })
);

r.put(
  "/guardians/:gid",
  adminRole,
  wrap(async (req, res) => {
    const gid = intParam(req.params.gid);
    const d = validate({ relation: "string?", name: "string?", phone: "phone?", email: "email?", occupation: "string?", address: "string?", is_primary: "int?" }, req.body);
    const cols = Object.keys(d).filter((k) => d[k] !== undefined);
    if (cols.length) db.prepare(`UPDATE guardians SET ${cols.map((c) => `${c}=?`).join(",")} WHERE id=?`).run(...cols.map((c) => d[c]), gid);
    audit(req, "UPDATE", "guardians", gid, d);
    res.json(db.prepare("SELECT * FROM guardians WHERE id=?").get(gid));
  })
);

r.delete(
  "/guardians/:gid",
  adminRole,
  wrap(async (req, res) => {
    const gid = intParam(req.params.gid);
    db.prepare("DELETE FROM guardians WHERE id=?").run(gid);
    audit(req, "DELETE", "guardians", gid);
    res.json({ ok: true });
  })
);

/* ---------- STUDENT DOCUMENTS ---------- */
r.post(
  "/:id/documents",
  adminRole,
  (req, res, next) => upload.single("file")(req, res, (e) => (e ? res.status(400).json({ error: e.message }) : next())),
  wrap(async (req, res) => {
    const sid = intParam(req.params.id);
    if (!req.file) return res.status(400).json({ error: "File is required" });
    const info = db
      .prepare("INSERT INTO student_documents(student_id, doc_type, file_path) VALUES (?,?,?)")
      .run(sid, req.body.doc_type || "Document", uploadedPath(req.file));
    audit(req, "CREATE", "student_documents", info.lastInsertRowid, { student_id: sid });
    res.status(201).json(db.prepare("SELECT * FROM student_documents WHERE id=?").get(info.lastInsertRowid));
  })
);

r.put(
  "/documents/:did/verify",
  adminRole,
  wrap(async (req, res) => {
    const did = intParam(req.params.did);
    db.prepare("UPDATE student_documents SET verified = 1 WHERE id=?").run(did);
    audit(req, "VERIFY", "student_documents", did);
    res.json({ ok: true });
  })
);

r.delete(
  "/documents/:did",
  adminRole,
  wrap(async (req, res) => {
    db.prepare("DELETE FROM student_documents WHERE id=?").run(intParam(req.params.did));
    res.json({ ok: true });
  })
);

/* ---------- PROMOTION ---------- */
r.post(
  "/promote",
  adminRole,
  wrap(async (req, res) => {
    const d = validate({ student_ids: "string", to_class: "int", to_section: "int?", session_id: "int?", remarks: "string?" }, req.body);
    const ids = String(d.student_ids).split(",").map((s) => parseInt(s.trim(), 10)).filter(Boolean);
    if (!ids.length) return res.status(400).json({ error: "No students selected" });
    const cur = currentSession();
    let count = 0;
    const tx = db.transaction(() => {
      for (const id of ids) {
        const st = db.prepare("SELECT * FROM students WHERE id=?").get(id);
        if (!st) continue;
        db.prepare(
          "INSERT INTO promotions(student_id, session_id, from_class, from_section, to_class, to_section, remarks) VALUES (?,?,?,?,?,?,?)"
        ).run(id, d.session_id || cur?.id || null, st.class_id, st.section_id, d.to_class, d.to_section || null, d.remarks || null);
        db.prepare("UPDATE students SET class_id=?, section_id=? WHERE id=?").run(d.to_class, d.to_section || null, id);
        count++;
      }
    });
    tx();
    audit(req, "PROMOTE", "students", null, { count, to_class: d.to_class });
    res.json({ ok: true, promoted: count });
  })
);

/* ---------- BULK IMPORT (CSV) ---------- */
r.post(
  "/import",
  adminRole,
  (req, res, next) => upload.single("file")(req, res, (e) => (e ? res.status(400).json({ error: e.message }) : next())),
  wrap(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "CSV file is required" });
    const fs = await import("node:fs");
    const text = fs.readFileSync(req.file.path, "utf8");
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return res.status(400).json({ error: "CSV must contain a header row and at least one data row" });
    const header = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
    const required = ["first_name"];
    if (!required.every((h) => header.includes(h))) return res.status(400).json({ error: `CSV header must include: ${required.join(", ")}. Optional: last_name, gender, dob, phone, email, address, class_name, section_name, roll_no, guardian_name, guardian_phone` });
    const cur = currentSession();
    const classes = db.prepare("SELECT id, name FROM classes").all();
    const sections = db.prepare("SELECT id, name, class_id FROM sections").all();
    const created = [];
    const errors = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      const row = {};
      header.forEach((h, idx) => (row[h] = cols[idx] ?? ""));
      try {
        if (!row.first_name) throw new Error("first_name missing");
        const cls = classes.find((c) => c.name.toLowerCase() === (row.class_name || "").toLowerCase());
        const sec = cls ? sections.find((s) => s.class_id === cls.id && s.name.toLowerCase() === (row.section_name || "").toLowerCase()) : null;
        const admissionNo = row.admission_no || nextNumber("students", "admission_no", "JMH/", 4);
        const info = db
          .prepare(
            `INSERT INTO students (admission_no, roll_no, first_name, last_name, gender, dob, phone, email, address,
              session_id, class_id, section_id, admission_date, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'active')`
          )
          .run(
            admissionNo, row.roll_no || null, row.first_name, row.last_name || null, row.gender || "Female",
            /^\d{4}-\d{2}-\d{2}$/.test(row.dob) ? row.dob : null, row.phone || null, row.email || null, row.address || null,
            cur?.id || null, cls ? cls.id : null, sec ? sec.id : null, new Date().toISOString().slice(0, 10)
          );
        if (row.guardian_name)
          db.prepare("INSERT INTO guardians(student_id, relation, name, phone, is_primary) VALUES (?,?,?,?,1)").run(
            info.lastInsertRowid, "Father", row.guardian_name, row.guardian_phone || null
          );
        created.push(admissionNo);
      } catch (e) {
        errors.push(`Row ${i + 1}: ${e.message}`);
      }
    }
    audit(req, "IMPORT", "students", null, { created: created.length, errors: errors.length });
    res.json({ ok: true, created: created.length, errors });
  })
);

/* ---------- EXPORT CSV ---------- */
r.get(
  "/export/csv",
  staffRole,
  wrap(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT s.admission_no, s.first_name, s.middle_name, s.last_name, s.gender, s.dob, s.phone, s.email,
                s.address, s.roll_no, s.status, c.name AS class_name, sec.name AS section_name,
                sess.name AS session_name, s.admission_date
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id LEFT JOIN sections sec ON sec.id = s.section_id
         LEFT JOIN academic_sessions sess ON sess.id = s.session_id
         ORDER BY s.id`
      )
      .all();
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["admission_no", "first_name", "middle_name", "last_name", "gender", "dob", "phone", "email", "address", "roll_no", "status", "class_name", "section_name", "session_name", "admission_date"];
    const csv = [header.join(","), ...rows.map((r) => header.map((h) => esc(r[h])).join(","))].join("\n");
    audit(req, "EXPORT", "students", null, { count: rows.length });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=students_export.csv");
    res.send(csv);
  })
);

/* ---------- attendance summary for one student ---------- */
r.get(
  "/:id/attendance",
  staffRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const rows = db.prepare("SELECT date, status, remarks FROM student_attendance WHERE student_id = ? ORDER BY date DESC LIMIT 60").all(id);
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

export default r;
