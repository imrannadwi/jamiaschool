import { Router } from "express";
import { db, currentSession } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { validate, intParam } from "../lib/validate.js";
import { reportCardPdf, admitCardPdf } from "../lib/pdf.js";
import { notify } from "../lib/auth.js";

const r = Router();
const examRole = requireAuth("admin", "teacher");
const staffRole = requireAuth("admin", "teacher", "accountant");

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function computeGrade(pct) {
  const scale = db.prepare("SELECT * FROM grade_scale ORDER BY min_pct DESC").all();
  for (const g of scale) if (pct >= g.min_pct && pct <= g.max_pct) return g.grade;
  return pct >= 33 ? "F" : "F";
}

function studentResult(examId, studentId) {
  const exam = db.prepare("SELECT * FROM exams WHERE id=?").get(examId);
  const rows = db
    .prepare(
      `SELECT es.id AS exam_subject_id, es.max_marks, es.pass_marks, es.exam_date, es.start_time,
              sub.name AS subject, m.marks_obtained, m.status
       FROM exam_subjects es
       JOIN subjects sub ON sub.id = es.subject_id
       LEFT JOIN marks m ON m.exam_subject_id = es.id AND m.student_id = ?
       WHERE es.exam_id = ?
         AND es.class_id = COALESCE((SELECT class_id FROM students WHERE id = ?), es.class_id)
       ORDER BY sub.position, sub.id`
    )
    .all(studentId, examId, studentId);
  let total = 0, maxTotal = 0, passTotal = 0, allEntered = rows.length > 0, allPass = true;
  const enriched = rows.map((row) => {
    const entered = row.status === "absent" || (row.marks_obtained !== null && row.marks_obtained !== undefined);
    if (!entered) allEntered = false;
    const marks = row.status === "absent" ? null : row.marks_obtained;
    const pass = row.status === "absent" ? false : entered && Number(marks) >= Number(row.pass_marks);
    if (!pass) allPass = false;
    const pct = row.max_marks > 0 && entered ? (Number(marks || 0) / Number(row.max_marks)) * 100 : 0;
    total += Number(marks || 0);
    maxTotal += Number(row.max_marks || 0);
    passTotal += Number(row.pass_marks || 0);
    return {
      subject: row.subject,
      max_marks: row.max_marks,
      pass_marks: row.pass_marks,
      marks_obtained: marks,
      status: row.status === "absent" ? "absent" : entered ? "appeared" : "pending",
      exam_date: row.exam_date,
      start_time: row.start_time,
      pass,
      grade: entered ? computeGrade(pct) : "-",
    };
  });
  const percentage = maxTotal > 0 ? (total / maxTotal) * 100 : 0;
  const grade = allEntered ? computeGrade(percentage) : "-";
  return {
    exam,
    rows: enriched,
    total,
    maxTotal,
    passTotal,
    percentage,
    grade,
    passed: allEntered && allPass,
    allEntered,
  };
}

/* ---------- exams CRUD ---------- */
r.get(
  "/",
  staffRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.session_id) { where.push("e.session_id = ?"); params.push(intParam(req.query.session_id)); }
    if (req.query.status) { where.push("e.status = ?"); params.push(req.query.status); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const rows = db
      .prepare(
        `SELECT e.*, s.name AS session_name,
           (SELECT COUNT(*) FROM exam_subjects WHERE exam_id = e.id) AS subject_count
         FROM exams e LEFT JOIN academic_sessions s ON s.id = e.session_id
         ${whereSql} ORDER BY e.id DESC`
      )
      .all(...params);
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/",
  examRole,
  wrap(async (req, res) => {
    const d = validate({ name: "string", type: "string?", session_id: "int?", start_date: "date?", end_date: "date?", status: "string?" }, req.body);
    const cur = currentSession();
    const info = db
      .prepare("INSERT INTO exams(session_id, name, type, start_date, end_date, status) VALUES (?,?,?,?,?,?)")
      .run(d.session_id || cur?.id || null, d.name, d.type || "quarterly", d.start_date || null, d.end_date || null, d.status || "draft");
    audit(req, "CREATE", "exams", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM exams WHERE id=?").get(info.lastInsertRowid));
  })
);

r.put(
  "/:id",
  examRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ name: "string?", type: "string?", start_date: "date?", end_date: "date?", status: "string?" }, req.body);
    const cols = Object.keys(d).filter((k) => d[k] !== undefined);
    if (d.status === "published") {
      db.prepare("UPDATE exams SET status='published', published_on=date('now') WHERE id=?").run(id);
      audit(req, "PUBLISH_RESULT", "exams", id);
      notify({ role: "student", title: `Result published: ${db.prepare("SELECT name FROM exams WHERE id=?").get(id)?.name || ""}`, body: "Check your dashboard for the report card.", channel: "in_app", refType: "exam", refId: id });
      notify({ role: "parent", title: `Result published: ${db.prepare("SELECT name FROM exams WHERE id=?").get(id)?.name || ""}`, body: "Check your child's report card in the dashboard.", channel: "in_app", refType: "exam", refId: id });
      return res.json(db.prepare("SELECT * FROM exams WHERE id=?").get(id));
    }
    if (cols.length) db.prepare(`UPDATE exams SET ${cols.map((c) => `${c}=?`).join(",")} WHERE id=?`).run(...cols.map((c) => d[c]), id);
    audit(req, "UPDATE", "exams", id, d);
    res.json(db.prepare("SELECT * FROM exams WHERE id=?").get(id));
  })
);

r.delete(
  "/:id",
  examRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    db.prepare("DELETE FROM exams WHERE id=?").run(id);
    audit(req, "DELETE", "exams", id);
    res.json({ ok: true });
  })
);

/* ---------- exam schedule (subjects) ---------- */
r.get(
  "/:id/schedule",
  staffRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const rows = db
      .prepare(
        `SELECT es.*, sub.name AS subject_name, c.name AS class_name
         FROM exam_subjects es
         JOIN subjects sub ON sub.id = es.subject_id
         JOIN classes c ON c.id = es.class_id
         WHERE es.exam_id = ? ORDER BY c.position, sub.position`
      )
      .all(id);
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/:id/schedule",
  examRole,
  wrap(async (req, res) => {
    const examId = intParam(req.params.id);
    const d = validate(
      { class_id: "int", subject_id: "int", exam_date: "date?", start_time: "string?", duration_min: "int?", max_marks: "number?", pass_marks: "number?" },
      req.body
    );
    const dup = db.prepare("SELECT id FROM exam_subjects WHERE exam_id=? AND class_id=? AND subject_id=?").get(examId, d.class_id, d.subject_id);
    if (dup) return res.status(400).json({ error: "Subject already scheduled for this class in this exam" });
    const info = db
      .prepare(
        "INSERT INTO exam_subjects(exam_id, class_id, subject_id, exam_date, start_time, duration_min, max_marks, pass_marks) VALUES (?,?,?,?,?,?,?,?)"
      )
      .run(examId, d.class_id, d.subject_id, d.exam_date || null, d.start_time || null, d.duration_min || 120, d.max_marks ?? 100, d.pass_marks ?? 35);
    audit(req, "CREATE", "exam_subjects", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM exam_subjects WHERE id=?").get(info.lastInsertRowid));
  })
);

r.delete(
  "/schedule/:sid",
  examRole,
  wrap(async (req, res) => {
    db.prepare("DELETE FROM exam_subjects WHERE id=?").run(intParam(req.params.sid));
    audit(req, "DELETE", "exam_subjects", req.params.sid);
    res.json({ ok: true });
  })
);

/* ---------- roll numbers: auto-generate for class ---------- */
r.post(
  "/:id/rollnumbers",
  examRole,
  wrap(async (req, res) => {
    const examId = intParam(req.params.id);
    const d = validate({ class_id: "int" }, req.body);
    const students = db
      .prepare("SELECT id, roll_no FROM students WHERE class_id=? AND status='active' ORDER BY COALESCE(roll_no, admission_no)")
      .all(d.class_id);
    if (!students.length) return res.status(400).json({ error: "No active students in this class" });
    let count = 0;
    const tx = db.transaction(() => {
      students.forEach((s, idx) => {
        const roll = String(idx + 1).padStart(3, "0");
        try {
          db.prepare("INSERT INTO exam_rollnos(exam_id, student_id, roll_no) VALUES (?,?,?)").run(examId, s.id, roll);
          count++;
        } catch {}
      });
    });
    tx();
    audit(req, "GENERATE_ROLLNOS", "exams", examId, { class_id: d.class_id, count });
    res.json({ ok: true, generated: count });
  })
);

r.get(
  "/:id/rollnumbers",
  staffRole,
  wrap(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT er.*, s.first_name, s.last_name, s.admission_no FROM exam_rollnos er
         JOIN students s ON s.id = er.student_id WHERE er.exam_id = ? ORDER BY er.roll_no`
      )
      .all(intParam(req.params.id));
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

/* ---------- marks entry (bulk) ---------- */
r.get(
  "/:id/marks",
  examRole,
  wrap(async (req, res) => {
    const examId = intParam(req.params.id);
    const classId = req.query.class_id ? intParam(req.query.class_id) : null;
    const subjectId = req.query.subject_id ? intParam(req.query.subject_id) : null;
    if (!classId || !subjectId) return res.status(400).json({ error: "class_id and subject_id are required" });
    const es = db.prepare("SELECT * FROM exam_subjects WHERE exam_id=? AND class_id=? AND subject_id=?").get(examId, classId, subjectId);
    if (!es) return res.status(404).json({ error: "This subject is not scheduled for the exam/class" });
    const rows = db
      .prepare(
        `SELECT s.id AS student_id, s.first_name, s.last_name, s.admission_no, COALESCE(er.roll_no, s.roll_no) AS roll_no,
                m.id AS mark_id, m.marks_obtained, m.status, m.verified
         FROM students s
         LEFT JOIN exam_rollnos er ON er.student_id = s.id AND er.exam_id = ?
         LEFT JOIN marks m ON m.student_id = s.id AND m.exam_subject_id = ?
         WHERE s.class_id = ? AND s.status = 'active'
         ORDER BY COALESCE(er.roll_no, s.roll_no), s.id`
      )
      .all(examId, es.id, classId);
    res.json({ exam_subject: es, rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/:id/marks",
  examRole,
  wrap(async (req, res) => {
    const examId = intParam(req.params.id);
    const d = validate({ class_id: "int", subject_id: "int", marks: "string" }, req.body);
    let entries;
    try { entries = JSON.parse(d.marks); } catch { return res.status(400).json({ error: "marks must be JSON array" }); }
    if (!Array.isArray(entries)) return res.status(400).json({ error: "marks must be an array" });
    const es = db.prepare("SELECT * FROM exam_subjects WHERE exam_id=? AND class_id=? AND subject_id=?").get(examId, d.class_id, d.subject_id);
    if (!es) return res.status(404).json({ error: "Schedule entry not found" });
    if (db.prepare("SELECT status FROM exams WHERE id=?").get(examId)?.status === "published")
      return res.status(400).json({ error: "Results are published — marks are locked" });
    let saved = 0;
    const errors = [];
    const tx = db.transaction(() => {
      for (const e of entries) {
        const marks = e.status === "absent" ? null : e.marks_obtained === "" || e.marks_obtained === null || e.marks_obtained === undefined ? null : Number(e.marks_obtained);
        if (marks !== null && (isNaN(marks) || marks < 0 || marks > es.max_marks)) {
          errors.push(`Student ${e.student_id}: marks must be 0–${es.max_marks}`);
          continue;
        }
        try {
          db.prepare(
            `INSERT INTO marks(exam_subject_id, student_id, marks_obtained, status, entered_by, updated_at)
             VALUES (?,?,?,?,?,datetime('now'))
             ON CONFLICT(exam_subject_id, student_id) DO UPDATE SET
               marks_obtained = excluded.marks_obtained, status = excluded.status,
               entered_by = excluded.entered_by, updated_at = datetime('now')`
          ).run(es.id, e.student_id, marks, e.status === "absent" ? "absent" : marks === null ? "appeared" : "appeared", req.user.id);
          saved++;
        } catch (err) {
          errors.push(`Student ${e.student_id}: ${err.message}`);
        }
      }
    });
    tx();
    audit(req, "MARKS_ENTRY", "marks", null, { exam_id: examId, subject_id: d.subject_id, saved });
    res.json({ ok: true, saved, errors });
  })
);

r.put(
  "/marks/:markId/verify",
  examRole,
  wrap(async (req, res) => {
    db.prepare("UPDATE marks SET verified = 1 WHERE id=?").run(intParam(req.params.markId));
    res.json({ ok: true });
  })
);

/* ---------- class result sheet ---------- */
r.get(
  "/:id/result/:classId",
  staffRole,
  wrap(async (req, res) => {
    const examId = intParam(req.params.id);
    const classId = intParam(req.params.classId);
    const exam = db.prepare("SELECT * FROM exams WHERE id=?").get(examId);
    if (!exam) return res.status(404).json({ error: "Exam not found" });
    const students = db
      .prepare(
        `SELECT s.id, s.first_name, s.last_name, s.admission_no, COALESCE(er.roll_no, s.roll_no) AS roll_no, sec.name AS section_name
         FROM students s
         LEFT JOIN exam_rollnos er ON er.student_id = s.id AND er.exam_id = ?
         LEFT JOIN sections sec ON sec.id = s.section_id
         WHERE s.class_id = ? AND s.status='active'
         ORDER BY COALESCE(er.roll_no, s.roll_no), s.id`
      )
      .all(examId, classId);
    const results = students.map((s) => ({ ...s, ...studentResult(examId, s.id) }));
    res.json({ exam, results, total: results.length, page: 1, pages: 1 });
  })
);

/* ---------- single student result (dashboard) ---------- */
r.get(
  "/:id/result/student/:studentId",
  requireAuth("admin", "teacher", "student", "parent", "accountant", "staff"),
  wrap(async (req, res) => {
    const examId = intParam(req.params.id);
    const studentId = intParam(req.params.studentId);
    // access control: student can only see own; parent only own children
    if (req.user.role === "student") {
      if (req.user.ref_type !== "student" || req.user.ref_id !== studentId)
        return res.status(403).json({ error: "You can only view your own results" });
    }
    if (req.user.role === "parent") {
      const kid = db.prepare("SELECT id FROM guardians g JOIN students s ON s.id = g.student_id WHERE g.user_id = ? AND s.id = ?").get(req.user.id, studentId);
      const kid2 = db.prepare("SELECT id FROM students WHERE id = ? AND user_id = ?").get(studentId, req.user.id);
      if (!kid && !kid2) return res.status(403).json({ error: "You can only view your own children's results" });
    }
    const exam = db.prepare("SELECT * FROM exams WHERE id=?").get(examId);
    if (!exam) return res.status(404).json({ error: "Exam not found" });
    if (exam.status !== "published" && !["admin", "teacher"].includes(req.user.role))
      return res.status(403).json({ error: "Result is not published yet" });
    const student = db
      .prepare(
        `SELECT s.*, c.name AS class_name, sec.name AS section_name, sess.name AS session_name
         FROM students s LEFT JOIN classes c ON c.id=s.class_id LEFT JOIN sections sec ON sec.id=s.section_id
         LEFT JOIN academic_sessions sess ON sess.id=s.session_id WHERE s.id=?`
      )
      .get(studentId);
    const result = studentResult(examId, studentId);
    const roll = db.prepare("SELECT roll_no FROM exam_rollnos WHERE exam_id=? AND student_id=?").get(examId, studentId)?.roll_no;
    res.json({ exam, student, result, roll_no: roll || student.roll_no });
  })
);

/* ---------- report card PDF ---------- */
r.get(
  "/:id/reportcard/:studentId.pdf",
  requireAuth("admin", "teacher", "student", "parent"),
  wrap(async (req, res) => {
    const examId = intParam(req.params.id);
    const studentId = intParam(req.params.studentId);
    if (req.user.role === "student" && (req.user.ref_type !== "student" || req.user.ref_id !== studentId))
      return res.status(403).json({ error: "Access denied" });
    if (req.user.role === "parent") {
      const gid = req.user.ref_type === "guardian" ? req.user.ref_id : null;
      const kid = db.prepare("SELECT id FROM guardians WHERE (user_id=? OR id=?) AND student_id=?").get(req.user.id, gid, studentId);
      const kid2 = db.prepare("SELECT id FROM students WHERE id=? AND user_id=?").get(studentId, req.user.id);
      if (!kid && !kid2) return res.status(403).json({ error: "Access denied" });
    }
    const exam = db.prepare("SELECT * FROM exams WHERE id=?").get(examId);
    const student = db
      .prepare(
        `SELECT s.*, c.name AS class_name, sec.name AS section_name, sess.name AS session_name
         FROM students s LEFT JOIN classes c ON c.id=s.class_id LEFT JOIN sections sec ON sec.id=s.section_id
         LEFT JOIN academic_sessions sess ON sess.id=s.session_id WHERE s.id=?`
      )
      .get(studentId);
    if (!exam || !student) return res.status(404).json({ error: "Not found" });
    if (exam.status !== "published" && !["admin", "teacher"].includes(req.user.role))
      return res.status(403).json({ error: "Result is not published yet" });
    const result = studentResult(examId, studentId);
    const roll = db.prepare("SELECT roll_no FROM exam_rollnos WHERE exam_id=? AND student_id=?").get(examId, studentId)?.roll_no;
    audit(req, "REPORT_CARD", "exams", examId, { student_id: studentId });
    reportCardPdf(res, { exam, student, ...result, remarks: exam.status === "published" ? "Result published" : "Draft", roll_no: roll });
  })
);

/* ---------- admit card PDF ---------- */
r.get(
  "/:id/admitcard/:studentId.pdf",
  requireAuth("admin", "teacher", "student", "parent"),
  wrap(async (req, res) => {
    const examId = intParam(req.params.id);
    const studentId = intParam(req.params.studentId);
    if (req.user.role === "student" && (req.user.ref_type !== "student" || req.user.ref_id !== studentId))
      return res.status(403).json({ error: "Access denied" });
    if (req.user.role === "parent") {
      const gid = req.user.ref_type === "guardian" ? req.user.ref_id : null;
      const kid = db.prepare("SELECT id FROM guardians WHERE (user_id=? OR id=?) AND student_id=?").get(req.user.id, gid, studentId);
      const kid2 = db.prepare("SELECT id FROM students WHERE id=? AND user_id=?").get(studentId, req.user.id);
      if (!kid && !kid2) return res.status(403).json({ error: "Access denied" });
    }
    const exam = db.prepare("SELECT * FROM exams WHERE id=?").get(examId);
    const student = db
      .prepare(
        `SELECT s.*, c.name AS class_name, sec.name AS section_name, sess.name AS session_name
         FROM students s LEFT JOIN classes c ON c.id=s.class_id LEFT JOIN sections sec ON sec.id=s.section_id
         LEFT JOIN academic_sessions sess ON sess.id=s.session_id WHERE s.id=?`
      )
      .get(studentId);
    if (!exam || !student) return res.status(404).json({ error: "Not found" });
    const schedule = db
      .prepare(
        `SELECT es.*, sub.name AS subject FROM exam_subjects es JOIN subjects sub ON sub.id = es.subject_id
         WHERE es.exam_id = ? AND es.class_id = ? ORDER BY es.exam_date, sub.position`
      )
      .all(examId, student.class_id);
    const roll = db.prepare("SELECT roll_no FROM exam_rollnos WHERE exam_id=? AND student_id=?").get(examId, studentId)?.roll_no;
    audit(req, "ADMIT_CARD", "exams", examId, { student_id: studentId });
    admitCardPdf(res, { exam, student, schedule, roll_no: roll || student.roll_no || "-" });
  })
);

/* ---------- grade scale ---------- */
r.get(
  "/grade-scale",
  staffRole,
  wrap(async (req, res) => {
    const rows = db.prepare("SELECT * FROM grade_scale ORDER BY min_pct DESC").all();
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/grade-scale",
  examRole,
  wrap(async (req, res) => {
    const d = validate({ min_pct: "number", max_pct: "number", grade: "string", point: "number?" }, req.body);
    const info = db.prepare("INSERT INTO grade_scale(min_pct, max_pct, grade, point) VALUES (?,?,?,?)").run(d.min_pct, d.max_pct, d.grade, d.point || 0);
    audit(req, "CREATE", "grade_scale", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM grade_scale WHERE id=?").get(info.lastInsertRowid));
  })
);

r.delete(
  "/grade-scale/:id",
  examRole,
  wrap(async (req, res) => {
    db.prepare("DELETE FROM grade_scale WHERE id=?").run(intParam(req.params.id));
    res.json({ ok: true });
  })
);

export { studentResult, computeGrade };
export default r;
