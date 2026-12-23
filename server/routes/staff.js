import { Router } from "express";
import { db, nextNumber } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { validate, intParam } from "../lib/validate.js";
import { upload, uploadedPath } from "../lib/uploads.js";
import { hashPassword, notify } from "../lib/auth.js";

const r = Router();
const adminRole = requireAuth("admin");
const staffRole = requireAuth("admin", "teacher", "staff");

const STAFF_SELECT = "s.*";
const STAFF_JOINS = "";

/* ---------- staff list ---------- */
r.get(
  "/",
  requireAuth("admin", "teacher", "admission_staff", "accountant"),
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.q) {
      where.push("(s.name LIKE ? OR s.employee_id LIKE ? OR s.designation LIKE ? OR s.department LIKE ? OR s.phone LIKE ?)");
      const q = `%${req.query.q}%`;
      params.push(q, q, q, q, q);
    }
    if (req.query.status) { where.push("s.status = ?"); params.push(req.query.status); }
    if (req.query.department) { where.push("s.department = ?"); params.push(req.query.department); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
    const total = db.prepare(`SELECT COUNT(*) AS t FROM staff s ${whereSql}`).get(...params).t;
    const rows = db
      .prepare(`SELECT ${STAFF_SELECT} FROM staff s ${STAFF_JOINS} ${whereSql} ORDER BY s.name COLLATE NOCASE LIMIT ? OFFSET ?`)
      .all(...params, limit, (page - 1) * limit);
    res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

/* ---------- staff detail ---------- */
r.get(
  "/:id",
  staffRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const staff = db.prepare("SELECT * FROM staff WHERE id=?").get(id);
    if (!staff) return res.status(404).json({ error: "Staff not found" });
    const documents = db.prepare("SELECT * FROM staff_documents WHERE staff_id=? ORDER BY id DESC").all(id);
    const allocations = db
      .prepare(
        `SELECT cs.id, c.name AS class_name, sec.name AS section_name, sub.name AS subject_name
         FROM class_subjects cs
         LEFT JOIN classes c ON c.id = cs.class_id
         LEFT JOIN sections sec ON sec.id = cs.class_id
         LEFT JOIN subjects sub ON sub.id = cs.subject_id
         WHERE cs.teacher_id = ?`
      )
      .all(id);
    const timetable = db
      .prepare(
        `SELECT t.*, sub.name AS subject_name, sec.name AS section_name, c.name AS class_name
         FROM timetable t LEFT JOIN subjects sub ON sub.id=t.subject_id
         JOIN sections sec ON sec.id=t.section_id JOIN classes c ON c.id=sec.class_id
         WHERE t.teacher_id = ? ORDER BY CASE t.day WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3 WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 ELSE 7 END, t.period_no`
      )
      .all(id);
    const leaves = db.prepare("SELECT * FROM leaves WHERE applicant_type='staff' AND applicant_id=? ORDER BY id DESC LIMIT 20").all(id);
    const attendance = db.prepare("SELECT status, COUNT(*) AS c FROM staff_attendance WHERE staff_id=? AND date >= date('now','-90 day') GROUP BY status").all(id);
    const salaries = db
      .prepare(
        `SELECT sp.*, pm.month, pm.year FROM salary_payments sp
         JOIN payroll_periods pm ON pm.id = sp.period_id
         WHERE sp.staff_id = ? ORDER BY pm.year DESC, pm.month DESC LIMIT 12`
      )
      .all(id);
    res.json({ staff, documents, allocations, timetable, leaves, attendance90: attendance, salaries });
  })
);

/* ---------- create staff ---------- */
r.post(
  "/",
  adminRole,
  (req, res, next) => upload.fields([{ name: "photo", maxCount: 1 }, { name: "documents", maxCount: 5 }])(req, res, (e) => (e ? res.status(400).json({ error: e.message }) : next())),
  wrap(async (req, res) => {
    const b = req.body || {};
    const d = validate(
      {
        name: "string", gender: "string?", dob: "date?", phone: "phone?", email: "email?", department: "string?",
        designation: "string?", qualification: "string?", join_date: "date?", address: "string?",
        emergency_phone: "phone?", base_salary: "number?", status: "string?", notes: "string?",
        create_login: "string?", password: "string?",
      },
      b
    );
    const employeeId = b.employee_id ? String(b.employee_id).trim() : nextNumber("staff", "employee_id", "EMP-", 4);
    if (db.prepare("SELECT id FROM staff WHERE employee_id=?").get(employeeId))
      return res.status(400).json({ error: `Employee ID ${employeeId} already exists` });
    const photo = req.files?.photo?.[0] ? uploadedPath(req.files.photo[0]) : null;
    const info = db
      .prepare(
        `INSERT INTO staff (employee_id, name, gender, dob, phone, email, department, designation, qualification,
           join_date, photo, address, emergency_phone, base_salary, status, notes)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
      )
      .run(
        employeeId, d.name, d.gender || null, d.dob || null, d.phone || null, d.email || null, d.department || null,
        d.designation || null, d.qualification || null, d.join_date || new Date().toISOString().slice(0, 10),
        photo, d.address || null, d.emergency_phone || null, d.base_salary || 0, d.status || "active", d.notes || null
      );
    const sid = info.lastInsertRowid;
    for (const f of req.files?.documents || []) {
      db.prepare("INSERT INTO staff_documents(staff_id, doc_type, file_path) VALUES (?,?,?)").run(sid, b.doc_type || "Document", uploadedPath(f));
    }
    let login = null;
    if (String(b.create_login) === "1") {
      const uname = "emp_" + employeeId.replace(/[^\w]/g, "").toLowerCase();
      const pwd = b.password || employeeId.replace(/[^\w]/g, "") + "@123";
      try {
        const uinfo = db
          .prepare("INSERT INTO users(role, username, password_hash, display_name, email, phone, ref_type, ref_id, must_change) VALUES ('teacher',?,?,?,?,?,?,?,1)")
          .run(uname, hashPassword(pwd), d.name, d.email || null, d.phone || null, "staff", sid);
        db.prepare("UPDATE staff SET user_id=? WHERE id=?").run(uinfo.lastInsertRowid, sid);
        login = { username: uname, password: pwd };
      } catch {}
    }
    audit(req, "CREATE", "staff", sid, { employee_id: employeeId });
    res.status(201).json({ staff: db.prepare("SELECT * FROM staff WHERE id=?").get(sid), login });
  })
);

/* ---------- update staff ---------- */
r.put(
  "/:id",
  adminRole,
  (req, res, next) => upload.fields([{ name: "photo", maxCount: 1 }])(req, res, (e) => (e ? res.status(400).json({ error: e.message }) : next())),
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const existing = db.prepare("SELECT * FROM staff WHERE id=?").get(id);
    if (!existing) return res.status(404).json({ error: "Staff not found" });
    const b = { ...req.body };
    const d = validate(
      {
        name: "string?", gender: "string?", dob: "date?", phone: "phone?", email: "email?", department: "string?",
        designation: "string?", qualification: "string?", join_date: "date?", address: "string?",
        emergency_phone: "phone?", base_salary: "number?", status: "string?", notes: "string?",
      },
      b
    );
    const photo = req.files?.photo?.[0] ? uploadedPath(req.files.photo[0]) : existing.photo;
    const fields = { ...d, photo };
    const cols = Object.keys(fields).filter((c) => fields[c] !== undefined);
    db.prepare(`UPDATE staff SET ${cols.map((c) => `${c}=?`).join(",")} WHERE id=?`).run(...cols.map((c) => fields[c]), id);
    audit(req, "UPDATE", "staff", id, d);
    res.json(db.prepare("SELECT * FROM staff WHERE id=?").get(id));
  })
);

r.delete(
  "/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const salaries = db.prepare("SELECT COUNT(*) AS c FROM salary_payments WHERE staff_id=?").get(id).c;
    if (salaries > 0) return res.status(400).json({ error: "Staff has salary history — set status to 'resigned' instead." });
    db.prepare("DELETE FROM staff WHERE id=?").run(id);
    audit(req, "DELETE", "staff", id);
    res.json({ ok: true });
  })
);

/* ---------- LEAVES ---------- */
r.get(
  "/leaves/all",
  requireAuth("admin", "teacher", "accountant", "admission_staff", "staff"),
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.status) { where.push("l.status = ?"); params.push(req.query.status); }
    if (req.query.applicant_type) { where.push("l.applicant_type = ?"); params.push(req.query.applicant_type); }
    if ((req.user.role === "teacher" || req.user.role === "staff") && req.query.mine === "1") {
      where.push("(l.applicant_type='staff' AND l.applicant_id=?)");
      params.push(req.user.ref_id);
    }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const rows = db
      .prepare(
        `SELECT l.*, CASE WHEN l.applicant_type='staff' THEN (SELECT name FROM staff WHERE id=l.applicant_id)
                 ELSE (SELECT first_name || ' ' || COALESCE(last_name,'') FROM students WHERE id=l.applicant_id) END AS applicant_name,
                u.display_name AS decided_by_name
         FROM leaves l LEFT JOIN users u ON u.id = l.decided_by
         ${whereSql} ORDER BY l.id DESC LIMIT 200`
      )
      .all(...params);
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/leaves",
  requireAuth("admin", "teacher", "student", "staff"),
  wrap(async (req, res) => {
    const d = validate({ from_date: "date", to_date: "date", reason: "string" }, req.body);
    let applicantType = req.body.applicant_type;
    let applicantId = req.body.applicant_id;
    if (req.user.role === "teacher" || req.user.role === "staff") {
      applicantType = "staff";
      applicantId = req.user.ref_id;
    } else if (req.user.role === "student") {
      applicantType = "student";
      applicantId = req.user.ref_id;
    }
    if (!applicantType || !applicantId) return res.status(400).json({ error: "Applicant not identified" });
    const info = db
      .prepare("INSERT INTO leaves(applicant_type, applicant_id, from_date, to_date, reason) VALUES (?,?,?,?,?)")
      .run(applicantType, applicantId, d.from_date, d.to_date, d.reason);
    audit(req, "CREATE", "leaves", info.lastInsertRowid, d);
    notify({ role: "admin", title: "New leave application", body: `${d.from_date} to ${d.to_date}`, channel: "in_app", refType: "leave", refId: info.lastInsertRowid });
    res.status(201).json(db.prepare("SELECT * FROM leaves WHERE id=?").get(info.lastInsertRowid));
  })
);

r.put(
  "/leaves/:id/decide",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ status: "string", remarks: "string?" }, req.body);
    if (!["approved", "rejected"].includes(d.status)) return res.status(400).json({ error: "status must be approved or rejected" });
    const leave = db.prepare("SELECT * FROM leaves WHERE id=?").get(id);
    if (!leave) return res.status(404).json({ error: "Leave not found" });
    db.prepare("UPDATE leaves SET status=?, decided_by=?, decided_at=datetime('now'), remarks=? WHERE id=?").run(d.status, req.user.id, d.remarks || null, id);
    audit(req, "LEAVE_DECISION", "leaves", id, d);
    notify({ role: leave.applicant_type === "staff" ? "teacher" : "student", title: `Leave ${d.status}`, body: d.remarks || "", channel: "in_app", refType: "leave", refId: id });
    res.json({ ok: true, status: d.status });
  })
);

/* ---------- PAYROLL ---------- */
r.get(
  "/payroll/periods",
  adminRole,
  wrap(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT pm.*, (SELECT COUNT(*) FROM salary_payments WHERE period_id = pm.id) AS paid_count,
           (SELECT COALESCE(SUM(net),0) FROM salary_payments WHERE period_id = pm.id) AS total_paid
         FROM payroll_periods pm ORDER BY pm.year DESC, pm.month DESC`
      )
      .all();
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/payroll/periods",
  adminRole,
  wrap(async (req, res) => {
    const d = validate({ month: "int", year: "int" }, req.body);
    if (d.month < 1 || d.month > 12) return res.status(400).json({ error: "Month must be 1-12" });
    try {
      const info = db.prepare("INSERT INTO payroll_periods(month, year) VALUES (?,?)").run(d.month, d.year);
      audit(req, "CREATE", "payroll_periods", info.lastInsertRowid, d);
      res.status(201).json(db.prepare("SELECT * FROM payroll_periods WHERE id=?").get(info.lastInsertRowid));
    } catch (e) {
      res.status(400).json({ error: "Period already exists" });
    }
  })
);

r.get(
  "/payroll/period/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const period = db.prepare("SELECT * FROM payroll_periods WHERE id=?").get(id);
    if (!period) return res.status(404).json({ error: "Period not found" });
    const rows = db
      .prepare(
        `SELECT sp.*, st.name, st.employee_id, st.designation, st.base_salary
         FROM salary_payments sp JOIN staff st ON st.id = sp.staff_id
         WHERE sp.period_id = ? ORDER BY st.name`
      )
      .all(id);
    const pending = db
      .prepare(
        `SELECT st.id, st.name, st.employee_id, st.designation, st.base_salary FROM staff st
         WHERE st.status='active' AND st.id NOT IN (SELECT staff_id FROM salary_payments WHERE period_id = ?)
         ORDER BY st.name`
      )
      .all(id);
    res.json({ period, rows, pending });
  })
);

r.post(
  "/payroll/period/:id/pay",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ staff_id: "int", basic: "number?", allowances: "number?", deductions: "number?", method: "string?", notes: "string?" }, req.body);
    const period = db.prepare("SELECT * FROM payroll_periods WHERE id=?").get(id);
    if (!period) return res.status(404).json({ error: "Period not found" });
    if (period.status === "closed") return res.status(400).json({ error: "Period is closed" });
    const st = db.prepare("SELECT * FROM staff WHERE id=?").get(d.staff_id);
    if (!st) return res.status(404).json({ error: "Staff not found" });
    const dup = db.prepare("SELECT id FROM salary_payments WHERE staff_id=? AND period_id=?").get(d.staff_id, id);
    if (dup) return res.status(400).json({ error: "Already paid for this period" });
    const basic = d.basic ?? st.base_salary;
    const allowances = d.allowances ?? 0;
    const deductions = d.deductions ?? 0;
    const net = basic + allowances - deductions;
    const receiptNo = nextNumber("salary_payments", "receipt_no", "SAL-", 5);
    const info = db
      .prepare(
        `INSERT INTO salary_payments(staff_id, period_id, basic, allowances, deductions, net, paid_on, method, receipt_no, notes, paid_by)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`
      )
      .run(d.staff_id, id, basic, allowances, deductions, net, new Date().toISOString().slice(0, 10), d.method || "cash", receiptNo, d.notes || null, req.user.id);
    audit(req, "SALARY_PAY", "salary_payments", info.lastInsertRowid, { staff: d.staff_id, net, receiptNo });
    notify({ role: "teacher", title: `Salary paid: ${receiptNo}`, body: `Net Rs. ${net}`, channel: "in_app", refType: "salary", refId: info.lastInsertRowid });
    res.status(201).json(db.prepare("SELECT * FROM salary_payments WHERE id=?").get(info.lastInsertRowid));
  })
);

r.put(
  "/payroll/period/:id/close",
  adminRole,
  wrap(async (req, res) => {
    db.prepare("UPDATE payroll_periods SET status='closed' WHERE id=?").run(intParam(req.params.id));
    audit(req, "CLOSE_PAYROLL", "payroll_periods", req.params.id);
    res.json({ ok: true });
  })
);

export default r;
