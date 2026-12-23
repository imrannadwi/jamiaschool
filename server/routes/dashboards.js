import { Router } from "express";
import { db, currentSession } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { validate, intParam } from "../lib/validate.js";
import { notify } from "../lib/auth.js";

const r = Router();

const count = (sql, ...p) => db.prepare(sql).get(...p)?.c ?? 0;

function monthlyCollections(months = 6) {
  const rows = db
    .prepare(
      `SELECT strftime('%Y-%m', paid_on) AS ym, SUM(amount) AS total
       FROM fee_payments WHERE status='active' AND paid_on >= date('now', '-' || ? || ' months')
       GROUP BY ym ORDER BY ym`
    )
    .all(months);
  return rows;
}

function attendanceRate(days = 30) {
  const row = db
    .prepare(
      `SELECT
         SUM(CASE WHEN status IN ('present','late') THEN 1 ELSE 0 END) AS present,
         SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) AS absent,
         COUNT(*) AS total
       FROM student_attendance WHERE date >= date('now', '-' || ? || ' days')`
    )
    .get(days);
  return { ...row, rate: row.total > 0 ? Math.round((row.present / row.total) * 1000) / 10 : 0 };
}

/* ---------------- ADMIN DASHBOARD ---------------- */
r.get(
  "/admin",
  requireAuth("admin"),
  wrap(async (req, res) => {
    const stats = {
      students: count("SELECT COUNT(*) AS c FROM students WHERE status='active'"),
      studentsTotal: count("SELECT COUNT(*) AS c FROM students"),
      staff: count("SELECT COUNT(*) AS c FROM staff WHERE status='active'"),
      teachers: count("SELECT COUNT(*) AS c FROM staff WHERE status='active' AND (designation LIKE '%Teacher%' OR department LIKE '%Hifz%' OR department LIKE '%Academic%')"),
      applicationsPending: count("SELECT COUNT(*) AS c FROM admission_applications WHERE status IN ('submitted','under_review','need_correction')"),
      applicationsTotal: count("SELECT COUNT(*) AS c FROM admission_applications"),
      notices: count("SELECT COUNT(*) AS c FROM notices WHERE status='active'"),
      contactNew: count("SELECT COUNT(*) AS c FROM contact_messages WHERE status='new'"),
      complaintsOpen: count("SELECT COUNT(*) AS c FROM complaints WHERE status IN ('open','in_progress')"),
      leavesPending: count("SELECT COUNT(*) AS c FROM leaves WHERE status='pending'"),
      classes: count("SELECT COUNT(*) AS c FROM classes WHERE status='active'"),
      books: count("SELECT COUNT(*) AS c FROM books"),
      inventoryLow: count("SELECT COUNT(*) AS c FROM inventory_items WHERE quantity <= min_level AND status='active'"),
      users: count("SELECT COUNT(*) AS c FROM users WHERE status='active'"),
    };
    const collections = monthlyCollections(6);
    const att = attendanceRate(30);
    const recentApps = db
      .prepare(
        `SELECT id, app_no, student_name, status, created_at FROM admission_applications ORDER BY id DESC LIMIT 6`
      )
      .all();
    const recentPayments = db
      .prepare(
        `SELECT p.receipt_no, p.amount, p.paid_on, s.first_name, s.last_name FROM fee_payments p
         JOIN students s ON s.id=p.student_id WHERE p.status='active' ORDER BY p.id DESC LIMIT 6`
      )
      .all();
    const activity = db
      .prepare("SELECT * FROM activity_logs ORDER BY id DESC LIMIT 12")
      .all();
    const notices = db.prepare("SELECT id, title, tag, published_on FROM notices WHERE status='active' ORDER BY published_on DESC LIMIT 5").all();
    res.json({ stats, collections, attendance: att, recentApps, recentPayments, activity, notices });
  })
);

/* ---------------- TEACHER DASHBOARD ---------------- */
r.get(
  "/teacher",
  requireAuth("teacher"),
  wrap(async (req, res) => {
    const staffId = req.user.ref_id;
    const staff = db.prepare("SELECT * FROM staff WHERE id=?").get(staffId);
    const today = new Date().toISOString().slice(0, 10);
    const dayName = new Date().toLocaleDateString("en-US", { weekday: "long" });
    const timetableToday = db
      .prepare(
        `SELECT t.*, sub.name AS subject_name, sec.name AS section_name, c.name AS class_name
         FROM timetable t LEFT JOIN subjects sub ON sub.id=t.subject_id
         JOIN sections sec ON sec.id=t.section_id JOIN classes c ON c.id=sec.class_id
         WHERE t.teacher_id = ? AND t.day = ? ORDER BY t.period_no`
      )
      .all(staffId, dayName);
    const classes = db
      .prepare(
        `SELECT DISTINCT c.id, c.name AS class_name, sec.name AS section_name, sec.id AS section_id
         FROM class_subjects cs JOIN classes c ON c.id=cs.class_id
         LEFT JOIN sections sec ON sec.class_id = c.id
         WHERE cs.teacher_id = ?`
      )
      .all(staffId);
    const myHomework = count("SELECT COUNT(*) AS c FROM homework WHERE teacher_id = ? AND created_at >= date('now','-14 day')", staffId);
    const myLeaves = db.prepare("SELECT * FROM leaves WHERE applicant_type='staff' AND applicant_id=? ORDER BY id DESC LIMIT 5").all(staffId);
    const pendingLeave = myLeaves.filter((l) => l.status === "pending").length;
    // classes I teach today
    const studentsToday = count(
      `SELECT COUNT(*) AS c FROM students s WHERE s.status='active' AND s.section_id IN (
         SELECT DISTINCT section_id FROM timetable WHERE teacher_id = ? AND day = ?)`,
      staffId, dayName
    );
    const recentHomework = db
      .prepare(
        `SELECT h.*, c.name AS class_name, sub.name AS subject_name FROM homework h
         LEFT JOIN classes c ON c.id=h.class_id LEFT JOIN subjects sub ON sub.id=h.subject_id
         WHERE h.teacher_id = ? ORDER BY h.id DESC LIMIT 5`
      )
      .all(staffId);
    const attendanceRateTeacher = db
      .prepare(
        `SELECT COUNT(*) AS c FROM student_attendance a WHERE a.marked_by IN (SELECT id FROM users WHERE ref_id = ? AND role='teacher') AND a.date = ?`
      )
      .get(staffId, today).c;
    res.json({ staff, timetableToday, classes, myHomework, recentHomework, leaves: myLeaves, pendingLeave, studentsToday, attendanceMarkedToday: attendanceRateTeacher });
  })
);

/* ---------------- STUDENT DASHBOARD ---------------- */
r.get(
  "/student",
  requireAuth("student"),
  wrap(async (req, res) => {
    const studentId = req.user.ref_id;
    const student = db
      .prepare(
        `SELECT s.*, c.name AS class_name, sec.name AS section_name, sess.name AS session_name
         FROM students s LEFT JOIN classes c ON c.id=s.class_id LEFT JOIN sections sec ON sec.id=s.section_id
         LEFT JOIN academic_sessions sess ON sess.id=s.session_id WHERE s.id=?`
      )
      .get(studentId);
    if (!student) return res.status(404).json({ error: "Student profile not found" });
    const today = new Date().toISOString().slice(0, 10);
    const month = today.slice(0, 7);
    const attMonth = db
      .prepare(
        `SELECT status, COUNT(*) AS c FROM student_attendance WHERE student_id=? AND strftime('%Y-%m', date)=? GROUP BY status`
      )
      .all(studentId, month);
    const attToday = db.prepare("SELECT status FROM student_attendance WHERE student_id=? AND date=?").get(studentId, today);
    const feeRow = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN i.status != 'waived' THEN i.amount ELSE 0 END),0) AS assigned,
           COALESCE(SUM(i.paid_amount),0) AS paid
         FROM fee_instalments i JOIN student_fees sf ON sf.id=i.student_fee_id
         WHERE sf.student_id=? AND sf.status='active'`
      )
      .get(studentId);
    const discount = db.prepare("SELECT COALESCE(SUM(discount_amount),0) AS d FROM student_fees WHERE student_id=? AND status='active'").get(studentId).d;
    const balance = Math.max(0, feeRow.assigned - feeRow.paid - discount);
    const recentPayments = db.prepare("SELECT * FROM fee_payments WHERE student_id=? AND status='active' ORDER BY id DESC LIMIT 5").all(studentId);
    const exams = db
      .prepare(
        `SELECT e.* FROM exams e WHERE e.status='published' AND e.id IN (SELECT DISTINCT exam_id FROM exam_subjects WHERE class_id = ?)
         ORDER BY e.id DESC LIMIT 5`
      )
      .all(student.class_id);
    const latestResults = exams.map((e) => {
      const r2 = db
        .prepare(
          `SELECT COALESCE(SUM(m.marks_obtained),0) AS obtained, COALESCE(SUM(es.max_marks),0) AS max_marks
           FROM exam_subjects es JOIN marks m ON m.exam_subject_id = es.id AND m.student_id = ?
           WHERE es.exam_id = ?`
        )
        .get(studentId, e.id);
      const pct = r2.max_marks > 0 ? (r2.obtained / r2.max_marks) * 100 : 0;
      return { id: e.id, name: e.name, type: e.type, percentage: Math.round(pct * 100) / 100, obtained: r2.obtained, max_marks: r2.max_marks };
    });
    const notices = db.prepare("SELECT id, title, tag, published_on FROM notices WHERE status='active' ORDER BY published_on DESC LIMIT 5").all();
    const homework = db
      .prepare(
        `SELECT h.*, c.name AS class_name, sub.name AS subject_name, st.name AS teacher_name FROM homework h
         LEFT JOIN classes c ON c.id=h.class_id LEFT JOIN subjects sub ON sub.id=h.subject_id
         LEFT JOIN staff st ON st.id=h.teacher_id
         WHERE h.class_id = ? AND (h.section_id = ? OR h.section_id IS NULL)
         ORDER BY h.id DESC LIMIT 8`
      )
      .all(student.class_id, student.section_id);
    const leave = db.prepare("SELECT * FROM leaves WHERE applicant_type='student' AND applicant_id=? ORDER BY id DESC LIMIT 5").all(studentId);
    res.json({ student, attMonth, attToday, fees: { assigned: feeRow.assigned, paid: feeRow.paid, discount, balance }, recentPayments, results: latestResults, notices, homework, leaves: leave });
  })
);

/* ---------------- PARENT DASHBOARD ---------------- */
r.get(
  "/parent",
  requireAuth("parent"),
  wrap(async (req, res) => {
    const children = db
      .prepare(
        `SELECT s.*, c.name AS class_name, sec.name AS section_name FROM students s
         LEFT JOIN classes c ON c.id=s.class_id LEFT JOIN sections sec ON sec.id=s.section_id
         WHERE s.id IN (
             SELECT student_id FROM guardians WHERE user_id = ?
             UNION
             SELECT student_id FROM guardians
               WHERE id = (SELECT ref_id FROM users WHERE id = ? AND ref_type = 'guardian')
           )
            OR s.user_id = ?`
      )
      .all(req.user.id, req.user.id, req.user.id);
    const data = children.map((s) => {
      const today = new Date().toISOString().slice(0, 10);
      const month = today.slice(0, 7);
      const att = db
        .prepare(
          `SELECT status, COUNT(*) AS c FROM student_attendance WHERE student_id=? AND strftime('%Y-%m', date)=? GROUP BY status`
        )
        .all(s.id, month);
      const fee = db
        .prepare(
          `SELECT COALESCE(SUM(CASE WHEN i.status != 'waived' THEN i.amount ELSE 0 END),0) AS assigned,
                  COALESCE(SUM(i.paid_amount),0) AS paid
           FROM fee_instalments i JOIN student_fees sf ON sf.id=i.student_fee_id
           WHERE sf.student_id=? AND sf.status='active'`
        )
        .get(s.id);
      const discount = db.prepare("SELECT COALESCE(SUM(discount_amount),0) AS d FROM student_fees WHERE student_id=? AND status='active'").get(s.id).d;
      const latestExam = db
        .prepare(
          `SELECT e.id, e.name FROM exams e WHERE e.status='published' AND e.id IN (SELECT DISTINCT exam_id FROM exam_subjects WHERE class_id=?) ORDER BY e.id DESC LIMIT 1`
        )
        .get(s.class_id);
      let result = null;
      if (latestExam) {
        const r2 = db
          .prepare(
            `SELECT COALESCE(SUM(m.marks_obtained),0) AS obtained, COALESCE(SUM(es.max_marks),0) AS max_marks
             FROM exam_subjects es JOIN marks m ON m.exam_subject_id = es.id AND m.student_id=? WHERE es.exam_id=?`
          )
          .get(s.id, latestExam.id);
        result = { exam: latestExam, obtained: r2.obtained, max_marks: r2.max_marks, percentage: r2.max_marks > 0 ? Math.round((r2.obtained / r2.max_marks) * 10000) / 100 : 0 };
      }
      const notices = db.prepare("SELECT id, title, tag, published_on FROM notices WHERE status='active' ORDER BY published_on DESC LIMIT 4").all();
      return {
        student: s,
        attMonth: att,
        fees: { assigned: fee.assigned, paid: fee.paid, discount, balance: Math.max(0, fee.assigned - fee.paid - discount) },
        result,
        notices,
      };
    });
    const messages = db
      .prepare("SELECT m.*, u.display_name AS sender_name FROM messages_internal m JOIN users u ON u.id=m.sender_id WHERE m.receiver_id=? ORDER BY m.id DESC LIMIT 15")
      .all(req.user.id);
    res.json({ children: data, messages });
  })
);

/* ---------------- ACCOUNTANT DASHBOARD ---------------- */
r.get(
  "/accountant",
  requireAuth("accountant"),
  wrap(async (req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const monthStart = today.slice(0, 8) + "01";
    const summary = {
      todayCollection: db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM fee_payments WHERE status='active' AND paid_on=?").get(today).t,
      monthCollection: db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM fee_payments WHERE status='active' AND paid_on>=?").get(monthStart).t,
      totalCollection: db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM fee_payments WHERE status='active'").get().t,
      outstanding: db
        .prepare(
          `SELECT COALESCE(SUM(CASE WHEN i.status != 'waived' THEN i.amount - i.paid_amount ELSE 0 END),0) AS t
           FROM fee_instalments i JOIN student_fees sf ON sf.id=i.student_fee_id WHERE sf.status='active'`
        )
        .get().t,
      defaulters: 0,
    };
    const defaultersCount = db
      .prepare(
        `SELECT COUNT(*) AS c FROM (
           SELECT s.id FROM students s JOIN student_fees sf ON sf.student_id=s.id AND sf.status='active'
           JOIN fee_instalments i ON i.student_fee_id=sf.id
           WHERE s.status='active' GROUP BY s.id
           HAVING SUM(CASE WHEN i.status!='waived' THEN i.amount - i.paid_amount ELSE 0 END) > 0)`
      )
      .get().c;
    summary.defaulters = defaultersCount;
    const recent = db
      .prepare(
        `SELECT p.*, s.first_name, s.last_name, s.admission_no FROM fee_payments p JOIN students s ON s.id=p.student_id
         WHERE p.status='active' ORDER BY p.id DESC LIMIT 8`
      )
      .all();
    const collections = monthlyCollections(6);
    const expensesMonth = db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM expense_records WHERE date>=?").get(monthStart).t;
    res.json({ summary, recent, collections, expensesMonth });
  })
);

/* ---------------- ADMISSION STAFF DASHBOARD ---------------- */
r.get(
  "/admission",
  requireAuth("admission_staff"),
  wrap(async (req, res) => {
    const byStatus = db.prepare("SELECT status, COUNT(*) AS c FROM admission_applications GROUP BY status").all();
    const recent = db
      .prepare(
        `SELECT a.id, a.app_no, a.student_name, a.father_name, a.guardian_phone, a.status, a.created_at, c.name AS class_name
         FROM admission_applications a LEFT JOIN classes c ON c.id=a.class_applied
         ORDER BY a.id DESC LIMIT 10`
      )
      .all();
    const docsPending = count("SELECT COUNT(*) AS c FROM application_documents WHERE status='pending'");
    const sessions = db.prepare("SELECT * FROM admission_sessions ORDER BY id DESC LIMIT 3").all();
    const stats = {
      total: count("SELECT COUNT(*) AS c FROM admission_applications"),
      submitted: byStatus.find((s) => s.status === "submitted")?.c || 0,
      under_review: byStatus.find((s) => s.status === "under_review")?.c || 0,
      approved: byStatus.find((s) => s.status === "approved")?.c || 0,
      rejected: byStatus.find((s) => s.status === "rejected")?.c || 0,
      enrolled: byStatus.find((s) => s.status === "enrolled")?.c || 0,
      need_correction: byStatus.find((s) => s.status === "need_correction")?.c || 0,
      docsPending,
    };
    res.json({ stats, recent, sessions });
  })
);

/* ---------------- GENERIC STAFF DASHBOARD ---------------- */
r.get(
  "/staff",
  requireAuth("staff", "teacher"),
  wrap(async (req, res) => {
    const staff = db.prepare("SELECT id, employee_id, name, designation, department, photo FROM staff WHERE id=?").get(req.user.ref_id);
    const day = new Date().toLocaleDateString("en-US", { weekday: "long" });
    const timetable = db
      .prepare(
        `SELECT t.*, sub.name AS subject_name, sec.name AS section_name, c.name AS class_name
         FROM timetable t LEFT JOIN subjects sub ON sub.id=t.subject_id
         JOIN sections sec ON sec.id=t.section_id JOIN classes c ON c.id=sec.class_id
         WHERE t.teacher_id = ? AND t.day = ? ORDER BY t.period_no`
      )
      .all(req.user.ref_id, day);
    const leaves = db.prepare("SELECT * FROM leaves WHERE applicant_type='staff' AND applicant_id=? ORDER BY id DESC LIMIT 5").all(req.user.ref_id);
    const notices = db.prepare("SELECT id, title, tag, published_on FROM notices WHERE status='active' ORDER BY published_on DESC LIMIT 5").all();
    res.json({ staff, timetableToday: timetable, leaves, notices });
  })
);

export default r;
