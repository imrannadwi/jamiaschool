import { Router } from "express";
import { db, currentSession } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { makeCrud } from "../lib/crud.js";
import { validate, intParam } from "../lib/validate.js";
import { upload, uploadedPath } from "../lib/uploads.js";

const staffRole = requireAuth("admin", "teacher", "staff");
const adminRole = requireAuth("admin");
const r = Router();

/* academic sessions */
r.use(
  "/sessions",
  adminRole,
  makeCrud({
    table: "academic_sessions",
    fields: { name: "string", start_date: "date?", end_date: "date?", is_current: "int?", status: "string?" },
    searchFields: ["name"],
    orderBy: "id DESC",
    afterUpdate: async (id, data) => {
      if (Number(data.is_current) === 1) db.prepare("UPDATE academic_sessions SET is_current = 0 WHERE id != ?").run(id);
    },
    afterInsert: async (id, data) => {
      if (Number(data.is_current) === 1) db.prepare("UPDATE academic_sessions SET is_current = 0 WHERE id != ?").run(id);
    },
  })
);

/* classes */
r.use(
  "/classes",
  requireAuth("admin", "teacher", "admission_staff", "accountant", "staff"),
  makeCrud({
    table: "classes",
    fields: { name: "string", level: "string?", position: "int?", status: "string?" },
    searchFields: ["name", "level"],
    orderBy: "position ASC, id ASC",
  })
);

/* sections (with class join) */
r.use(
  "/sections",
  requireAuth("admin", "teacher", "admission_staff", "accountant"),
  makeCrud({
    table: "sections",
    listSelect: "sections.*, classes.name AS class_name, (SELECT name FROM staff WHERE id = sections.class_teacher_id) AS class_teacher",
    listJoins: "JOIN classes ON classes.id = sections.class_id",
    fields: { class_id: "int", name: "string", capacity: "int?", class_teacher_id: "int?", status: "string?" },
    searchFields: ["sections.name", "classes.name"],
    orderBy: "sections.id ASC",
    listWhere: "1=1",
  })
);

/* subjects */
r.use(
  "/subjects",
  requireAuth("admin", "teacher", "admission_staff"),
  makeCrud({
    table: "subjects",
    fields: { name: "string", code: "string?", type: "string?", position: "int?", status: "string?" },
    searchFields: ["name", "code"],
    orderBy: "position ASC, id ASC",
  })
);

/* class-subject-teacher allocation */
r.get(
  "/class-subjects",
  staffRole,
  wrap(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT cs.*, c.name AS class_name, s.name AS subject_name, st.name AS teacher_name
         FROM class_subjects cs
         JOIN classes c ON c.id = cs.class_id
         JOIN subjects s ON s.id = cs.subject_id
         LEFT JOIN staff st ON st.id = cs.teacher_id
         ORDER BY c.position, s.position`
      )
      .all();
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/class-subjects",
  adminRole,
  wrap(async (req, res) => {
    const d = validate({ class_id: "int", subject_id: "int", teacher_id: "int?" }, req.body);
    const exists = db.prepare("SELECT id FROM class_subjects WHERE class_id=? AND subject_id=?").get(d.class_id, d.subject_id);
    if (exists) return res.status(400).json({ error: "This subject is already assigned to the class" });
    const info = db.prepare("INSERT INTO class_subjects(class_id, subject_id, teacher_id) VALUES (?,?,?)").run(d.class_id, d.subject_id, d.teacher_id || null);
    audit(req, "CREATE", "class_subjects", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM class_subjects WHERE id=?").get(info.lastInsertRowid));
  })
);

r.put(
  "/class-subjects/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ class_id: "int?", subject_id: "int?", teacher_id: "int?" }, req.body);
    db.prepare("UPDATE class_subjects SET teacher_id = COALESCE(?, teacher_id) WHERE id = ?").run(d.teacher_id ?? null, id);
    audit(req, "UPDATE", "class_subjects", id, d);
    res.json(db.prepare("SELECT * FROM class_subjects WHERE id=?").get(id));
  })
);

r.delete(
  "/class-subjects/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    db.prepare("DELETE FROM class_subjects WHERE id = ?").run(id);
    audit(req, "DELETE", "class_subjects", id);
    res.json({ ok: true });
  })
);

/* timetable */
r.get(
  "/timetable",
  staffRole,
  wrap(async (req, res) => {
    const sectionId = req.query.section_id ? intParam(req.query.section_id) : null;
    const teacherId = req.query.teacher_id ? intParam(req.query.teacher_id) : null;
    const params = [];
    let where = [];
    if (sectionId) { where.push("t.section_id = ?"); params.push(sectionId); }
    if (teacherId) { where.push("t.teacher_id = ?"); params.push(teacherId); }
    const rows = db
      .prepare(
        `SELECT t.*, sub.name AS subject_name, st.name AS teacher_name, sec.name AS section_name, c.name AS class_name
         FROM timetable t
         LEFT JOIN subjects sub ON sub.id = t.subject_id
         LEFT JOIN staff st ON st.id = t.teacher_id
         JOIN sections sec ON sec.id = t.section_id
         JOIN classes c ON c.id = sec.class_id
         ${where.length ? "WHERE " + where.join(" AND ") : ""}
         ORDER BY CASE t.day WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3 WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 ELSE 7 END, t.period_no`
      )
      .all(...params);
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/timetable",
  adminRole,
  wrap(async (req, res) => {
    const d = validate(
      { section_id: "int", day: "string", period_no: "int", start_time: "string?", end_time: "string?", subject_id: "int?", teacher_id: "int?", room: "string?" },
      req.body
    );
    const clash = db.prepare("SELECT id FROM timetable WHERE section_id=? AND day=? AND period_no=?").get(d.section_id, d.day, d.period_no);
    if (clash) return res.status(400).json({ error: "A class already exists for this section/day/period" });
    const info = db
      .prepare("INSERT INTO timetable(section_id, day, period_no, start_time, end_time, subject_id, teacher_id, room) VALUES (?,?,?,?,?,?,?,?)")
      .run(d.section_id, d.day, d.period_no, d.start_time || null, d.end_time || null, d.subject_id || null, d.teacher_id || null, d.room || null);
    audit(req, "CREATE", "timetable", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM timetable WHERE id=?").get(info.lastInsertRowid));
  })
);

r.delete(
  "/timetable/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    db.prepare("DELETE FROM timetable WHERE id=?").run(id);
    audit(req, "DELETE", "timetable", id);
    res.json({ ok: true });
  })
);

/* homework */
r.get(
  "/homework",
  staffRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.class_id) { where.push("h.class_id = ?"); params.push(intParam(req.query.class_id)); }
    if (req.query.section_id) { where.push("h.section_id = ?"); params.push(intParam(req.query.section_id)); }
    if (req.query.teacher_id) { where.push("h.teacher_id = ?"); params.push(intParam(req.query.teacher_id)); }
    const rows = db
      .prepare(
        `SELECT h.*, c.name AS class_name, sec.name AS section_name, sub.name AS subject_name, st.name AS teacher_name
         FROM homework h
         LEFT JOIN classes c ON c.id = h.class_id
         LEFT JOIN sections sec ON sec.id = h.section_id
         LEFT JOIN subjects sub ON sub.id = h.subject_id
         LEFT JOIN staff st ON st.id = h.teacher_id
         ${where.length ? "WHERE " + where.join(" AND ") : ""}
         ORDER BY h.created_at DESC LIMIT 300`
      )
      .all(...params);
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/homework",
  requireAuth("admin", "teacher"),
  (req, res, next) => upload.single("attachment")(req, res, (e) => (e ? res.status(400).json({ error: e.message }) : next())),
  wrap(async (req, res) => {
    const d = validate({ class_id: "int", section_id: "int?", subject_id: "int?", title: "string", description: "string?", due_date: "date?" }, req.body);
    const attachment = req.file ? uploadedPath(req.file) : null;
    const teacherId = req.user.ref_type === "staff" ? req.user.ref_id : req.body.teacher_id || null;
    const info = db
      .prepare("INSERT INTO homework(class_id, section_id, subject_id, teacher_id, title, description, due_date, attachment) VALUES (?,?,?,?,?,?,?,?)")
      .run(d.class_id, d.section_id || null, d.subject_id || null, teacherId, d.title, d.description || null, d.due_date || null, attachment);
    audit(req, "CREATE", "homework", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM homework WHERE id=?").get(info.lastInsertRowid));
  })
);

r.delete(
  "/homework/:id",
  requireAuth("admin", "teacher"),
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const row = db.prepare("SELECT * FROM homework WHERE id=?").get(id);
    if (!row) return res.status(404).json({ error: "Not found" });
    if (req.user.role === "teacher" && row.teacher_id && row.teacher_id !== req.user.ref_id)
      return res.status(403).json({ error: "You can only delete your own homework" });
    db.prepare("DELETE FROM homework WHERE id=?").run(id);
    audit(req, "DELETE", "homework", id);
    res.json({ ok: true });
  })
);

/* study materials */
r.get(
  "/materials",
  staffRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.class_id) { where.push("m.class_id = ?"); params.push(intParam(req.query.class_id)); }
    const rows = db
      .prepare(
        `SELECT m.*, c.name AS class_name, sub.name AS subject_name, u.display_name AS uploader
         FROM study_materials m
         LEFT JOIN classes c ON c.id = m.class_id
         LEFT JOIN subjects sub ON sub.id = m.subject_id
         LEFT JOIN users u ON u.id = m.uploaded_by
         ${where.length ? "WHERE " + where.join(" AND ") : ""}
         ORDER BY m.created_at DESC LIMIT 300`
      )
      .all(...params);
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/materials",
  requireAuth("admin", "teacher"),
  (req, res, next) => upload.single("file")(req, res, (e) => (e ? res.status(400).json({ error: e.message }) : next())),
  wrap(async (req, res) => {
    const d = validate({ title: "string", description: "string?", class_id: "int?", section_id: "int?", subject_id: "int?", url: "string?" }, req.body);
    const filePath = req.file ? uploadedPath(req.file) : null;
    if (!filePath && !d.url) return res.status(400).json({ error: "Provide a file or a link" });
    const info = db
      .prepare("INSERT INTO study_materials(title, description, class_id, section_id, subject_id, file_path, url, uploaded_by) VALUES (?,?,?,?,?,?,?,?)")
      .run(d.title, d.description || null, d.class_id || null, d.section_id || null, d.subject_id || null, filePath, d.url || null, req.user.id);
    audit(req, "CREATE", "study_materials", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM study_materials WHERE id=?").get(info.lastInsertRowid));
  })
);

r.delete(
  "/materials/:id",
  requireAuth("admin", "teacher"),
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    db.prepare("DELETE FROM study_materials WHERE id=?").run(id);
    audit(req, "DELETE", "study_materials", id);
    res.json({ ok: true });
  })
);

export default r;
