import { Router } from "express";
import { db, currentSession, nextNumber } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { validate, intParam } from "../lib/validate.js";
import { hashPassword, notify } from "../lib/auth.js";

const r = Router();
const admissionRole = requireAuth("admin", "admission_staff");
const staffRole = requireAuth("admin", "admission_staff", "teacher");

/* ---------- admission sessions ---------- */
r.get(
  "/sessions",
  staffRole,
  wrap(async (req, res) => {
    const rows = db.prepare("SELECT * FROM admission_sessions ORDER BY id DESC").all();
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/sessions",
  admissionRole,
  wrap(async (req, res) => {
    const d = validate({ name: "string", start_date: "date?", end_date: "date?", classes: "string?", requirements: "string?", status: "string?" }, req.body);
    const info = db
      .prepare("INSERT INTO admission_sessions(name, start_date, end_date, classes, requirements, status) VALUES (?,?,?,?,?,?)")
      .run(d.name, d.start_date || null, d.end_date || null, d.classes || null, d.requirements || null, d.status || "open");
    audit(req, "CREATE", "admission_sessions", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM admission_sessions WHERE id=?").get(info.lastInsertRowid));
  })
);

r.put(
  "/sessions/:id",
  admissionRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ name: "string?", start_date: "date?", end_date: "date?", classes: "string?", requirements: "string?", status: "string?" }, req.body);
    const cols = Object.keys(d).filter((k) => d[k] !== undefined);
    if (cols.length) db.prepare(`UPDATE admission_sessions SET ${cols.map((c) => `${c}=?`).join(",")} WHERE id=?`).run(...cols.map((c) => d[c]), id);
    audit(req, "UPDATE", "admission_sessions", id, d);
    res.json(db.prepare("SELECT * FROM admission_sessions WHERE id=?").get(id));
  })
);

r.delete(
  "/sessions/:id",
  admissionRole,
  wrap(async (req, res) => {
    db.prepare("DELETE FROM admission_sessions WHERE id=?").run(intParam(req.params.id));
    audit(req, "DELETE", "admission_sessions", req.params.id);
    res.json({ ok: true });
  })
);

/* ---------- applications list (filter/search) ---------- */
r.get(
  "/applications",
  staffRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.q) {
      where.push("(a.app_no LIKE ? OR a.student_name LIKE ? OR a.father_name LIKE ? OR a.guardian_phone LIKE ? OR a.phone LIKE ?)");
      const q = `%${req.query.q}%`;
      params.push(q, q, q, q, q);
    }
    if (req.query.status) { where.push("a.status = ?"); params.push(req.query.status); }
    if (req.query.session_id) { where.push("a.session_id = ?"); params.push(intParam(req.query.session_id)); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
    const total = db.prepare(`SELECT COUNT(*) AS t FROM admission_applications a ${whereSql}`).get(...params).t;
    const rows = db
      .prepare(
        `SELECT a.id, a.app_no, a.student_name, a.gender, a.dob, a.father_name, a.guardian_phone, a.phone,
                a.status, a.created_at, a.reviewed_at, a.student_id, c.name AS class_name, s.name AS session_name,
                (SELECT COUNT(*) FROM application_documents d WHERE d.application_id = a.id) AS doc_count,
                (SELECT COUNT(*) FROM application_documents d WHERE d.application_id = a.id AND d.status='verified') AS doc_verified
         FROM admission_applications a
         LEFT JOIN classes c ON c.id = a.class_applied
         LEFT JOIN admission_sessions s ON s.id = a.session_id
         ${whereSql}
         ORDER BY a.id DESC LIMIT ? OFFSET ?`
      )
      .all(...params, limit, (page - 1) * limit);
    res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

/* status counts for dashboard */
r.get(
  "/applications/stats",
  admissionRole,
  wrap(async (req, res) => {
    const byStatus = db.prepare("SELECT status, COUNT(*) AS c FROM admission_applications GROUP BY status").all();
    const docsPending = db.prepare("SELECT COUNT(*) AS c FROM application_documents WHERE status='pending'").get().c;
    const openSessions = db.prepare("SELECT COUNT(*) AS c FROM admission_sessions WHERE status='open'").get().c;
    res.json({ byStatus, docsPending, openSessions });
  })
);

/* ---------- application detail ---------- */
r.get(
  "/applications/:id",
  staffRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const application = db
      .prepare(
        `SELECT a.*, c.name AS class_name, s.name AS session_name, u.display_name AS reviewed_by_name
         FROM admission_applications a
         LEFT JOIN classes c ON c.id = a.class_applied
         LEFT JOIN admission_sessions s ON s.id = a.session_id
         LEFT JOIN users u ON u.id = a.reviewed_by
         WHERE a.id = ?`
      )
      .get(id);
    if (!application) return res.status(404).json({ error: "Application not found" });
    const documents = db.prepare("SELECT * FROM application_documents WHERE application_id = ?").all(id);
    const history = db.prepare("SELECT h.*, u.display_name AS changed_by_name FROM application_status_history h LEFT JOIN users u ON u.id = h.changed_by WHERE h.application_id = ? ORDER BY h.id DESC").all(id);
    res.json({ application, documents, history });
  })
);

/* ---------- update status (approve / reject / corrections) ---------- */
r.put(
  "/applications/:id/status",
  admissionRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ status: "string", review_notes: "string?" }, req.body);
    const allowed = ["submitted", "under_review", "need_correction", "approved", "rejected"];
    if (!allowed.includes(d.status)) return res.status(400).json({ error: "Invalid status" });
    const app = db.prepare("SELECT * FROM admission_applications WHERE id=?").get(id);
    if (!app) return res.status(404).json({ error: "Application not found" });
    if (app.status === "enrolled") return res.status(400).json({ error: "Application already enrolled as a student" });
    db.prepare("UPDATE admission_applications SET status=?, review_notes=?, reviewed_by=?, reviewed_at=datetime('now') WHERE id=?").run(
      d.status, d.review_notes || null, req.user.id, id
    );
    db.prepare("INSERT INTO application_status_history(application_id, status, remarks, changed_by) VALUES (?,?,?,?)").run(id, d.status, d.review_notes || null, req.user.id);
    notify({ role: "admin", title: `Application ${app.app_no} → ${d.status.replace("_", " ")}`, body: d.review_notes || "", channel: "in_app", refType: "application", refId: id });
    audit(req, "STATUS_CHANGE", "admission_applications", id, { status: d.status });
    res.json({ ok: true, status: d.status });
  })
);

/* ---------- verify/reject documents ---------- */
r.put(
  "/applications/:id/documents/:docId",
  admissionRole,
  wrap(async (req, res) => {
    const docId = intParam(req.params.docId);
    const d = validate({ status: "string", remarks: "string?" }, req.body);
    if (!["verified", "rejected", "pending"].includes(d.status)) return res.status(400).json({ error: "Invalid status" });
    db.prepare("UPDATE application_documents SET status=?, remarks=? WHERE id=?").run(d.status, d.remarks || null, docId);
    audit(req, "DOC_REVIEW", "application_documents", docId, d);
    res.json({ ok: true });
  })
);

/* ---------- CONVERT approved application -> student (no duplicates) ---------- */
r.post(
  "/applications/:id/convert",
  admissionRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const app = db.prepare("SELECT * FROM admission_applications WHERE id=?").get(id);
    if (!app) return res.status(404).json({ error: "Application not found" });
    if (app.status !== "approved") return res.status(400).json({ error: "Only APPROVED applications can be converted to students" });
    if (app.student_id) {
      const existing = db.prepare("SELECT admission_no FROM students WHERE id=?").get(app.student_id);
      return res.status(400).json({ error: `Already converted to student ${existing?.admission_no || app.student_id}` });
    }
    const d = validate({ class_id: "int?", section_id: "int?", roll_no: "string?", admission_date: "date?", create_login: "string?" }, req.body);
    const classId = d.class_id || app.class_applied;
    if (!classId) return res.status(400).json({ error: "Class is required" });
    const cls = db.prepare("SELECT * FROM classes WHERE id=?").get(classId);
    const sectionId = d.section_id || db.prepare("SELECT id FROM sections WHERE class_id=? ORDER BY id LIMIT 1").get(classId)?.id || null;
    const cur = currentSession();
    const admissionNo = nextNumber("students", "admission_no", "JMH/", 4);

    const tx = db.transaction(() => {
      const parts = app.student_name.trim().split(/\s+/);
      const first = parts[0];
      const last = parts.length > 1 ? parts.slice(1).join(" ") : null;
      const info = db
        .prepare(
          `INSERT INTO students (admission_no, roll_no, first_name, last_name, gender, dob, phone, email, address,
             photo, previous_school, session_id, class_id, section_id, admission_date, status)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'active')`
        )
        .run(
          admissionNo, d.roll_no || null, first, last, app.gender || "Female", app.dob || null,
          app.phone || app.guardian_phone, app.email || null, app.address, app.photo, app.previous_school || null,
          cur?.id || null, classId, sectionId, d.admission_date || new Date().toISOString().slice(0, 10)
        );
      const sid = info.lastInsertRowid;
      if (app.father_name || app.mother_name) {
        db.prepare("INSERT INTO guardians(student_id, relation, name, phone, is_primary) VALUES (?,?,?,?,1)").run(
          sid, "Father", app.father_name || app.mother_name, app.guardian_phone || app.phone || null
        );
        if (app.mother_name && app.father_name)
          db.prepare("INSERT INTO guardians(student_id, relation, name, phone, is_primary) VALUES (?,?,?,? ,0)").run(
            sid, "Mother", app.mother_name, app.guardian_phone || null
          );
      }
      // carry over verified documents
      for (const doc of db.prepare("SELECT * FROM application_documents WHERE application_id=? AND status='verified'").all(id)) {
        db.prepare("INSERT INTO student_documents(student_id, doc_type, file_path, verified) VALUES (?,?,?,1)").run(sid, doc.doc_type, doc.file_path);
      }
      if (app.photo) db.prepare("INSERT INTO student_documents(student_id, doc_type, file_path, verified) VALUES (?,?,?,1)").run(sid, "Photo", app.photo);
      db.prepare("UPDATE admission_applications SET status='enrolled', student_id=?, reviewed_by=?, reviewed_at=datetime('now') WHERE id=?").run(sid, req.user.id, id);
      db.prepare("INSERT INTO application_status_history(application_id, status, remarks, changed_by) VALUES (?,?,?,?)").run(id, "enrolled", `Converted to student ${admissionNo}`, req.user.id);
      db.prepare("INSERT INTO student_status_history(student_id, status, remarks, changed_by) VALUES (?,?,?,?)").run(sid, "active", `Enrolled from application ${app.app_no}`, req.user.id);
      return sid;
    });
    const sid = tx();

    let login = null;
    if (String(d.create_login) === "1") {
      const uname = "st_" + admissionNo.replace(/[^\w]/g, "").toLowerCase();
      const pwd = admissionNo.replace(/[^\w]/g, "") + "@123";
      try {
        const uinfo = db
          .prepare("INSERT INTO users(role, username, password_hash, display_name, email, phone, ref_type, ref_id, must_change) VALUES ('student',?,?,?,?,?,?,?,1)")
          .run(uname, hashPassword(pwd), app.student_name, app.email || null, app.guardian_phone || null, "student", sid);
        db.prepare("UPDATE students SET user_id=? WHERE id=?").run(uinfo.lastInsertRowid, sid);
        login = { username: uname, password: pwd };
      } catch {}
    }
    audit(req, "CONVERT_TO_STUDENT", "admission_applications", id, { student_id: sid, admission_no: admissionNo });
    notify({ role: "admin", title: "Application converted to student", body: `${app.app_no} → ${admissionNo} (${cls.name})`, channel: "in_app", refType: "student", refId: sid });
    res.json({ ok: true, student_id: sid, admission_no: admissionNo, login });
  })
);

export default r;
