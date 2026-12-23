import { Router } from "express";
import { db, nextNumber } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { validate, intParam } from "../lib/validate.js";
import { studentIdCardPdf, staffIdCardPdf, certificatePdf } from "../lib/pdf.js";
import { notify } from "../lib/auth.js";

const r = Router();
const adminRole = requireAuth("admin");
const staffRole = requireAuth("admin", "teacher");

const STUDENT_SQL = `
  SELECT s.*, c.name AS class_name, sec.name AS section_name, sess.name AS session_name
  FROM students s LEFT JOIN classes c ON c.id=s.class_id LEFT JOIN sections sec ON sec.id=s.section_id
  LEFT JOIN academic_sessions sess ON sess.id=s.session_id`;

/* ================= ID CARD TEMPLATES ================= */
r.get(
  "/id-templates",
  staffRole,
  wrap(async (req, res) => {
    const rows = db.prepare("SELECT * FROM id_card_templates ORDER BY card_type, is_default DESC").all();
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/id-templates",
  adminRole,
  wrap(async (req, res) => {
    const d = validate({ card_type: "string", name: "string", header_color: "string?", accent_color: "string?", show_photo: "int?", is_default: "int?" }, req.body);
    if (!["student", "staff"].includes(d.card_type)) return res.status(400).json({ error: "card_type must be student or staff" });
    const tx = db.transaction(() => {
      if (d.is_default) db.prepare("UPDATE id_card_templates SET is_default=0 WHERE card_type=?").run(d.card_type);
      const info = db
        .prepare("INSERT INTO id_card_templates(card_type, name, header_color, accent_color, show_photo, is_default) VALUES (?,?,?,?,?,?)")
        .run(d.card_type, d.name, d.header_color || "#1f5f3f", d.accent_color || "#c9a227", d.show_photo ?? 1, d.is_default ?? 0);
      return info.lastInsertRowid;
    });
    const id = tx();
    audit(req, "CREATE", "id_card_templates", id, d);
    res.status(201).json(db.prepare("SELECT * FROM id_card_templates WHERE id=?").get(id));
  })
);

r.put(
  "/id-templates/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ name: "string?", header_color: "string?", accent_color: "string?", show_photo: "int?", is_default: "int?" }, req.body);
    if (d.is_default) {
      const row = db.prepare("SELECT * FROM id_card_templates WHERE id=?").get(id);
      db.prepare("UPDATE id_card_templates SET is_default=0 WHERE card_type=?").run(row.card_type);
    }
    const cols = Object.keys(d).filter((k) => d[k] !== undefined);
    if (cols.length) db.prepare(`UPDATE id_card_templates SET ${cols.map((c) => `${c}=?`).join(",")} WHERE id=?`).run(...cols.map((c) => d[c]), id);
    audit(req, "UPDATE", "id_card_templates", id, d);
    res.json(db.prepare("SELECT * FROM id_card_templates WHERE id=?").get(id));
  })
);

r.delete(
  "/id-templates/:id",
  adminRole,
  wrap(async (req, res) => {
    db.prepare("DELETE FROM id_card_templates WHERE id=?").run(intParam(req.params.id));
    res.json({ ok: true });
  })
);

/* ================= STUDENT ID CARDS ================= */
r.get(
  "/student/:id/idcard.pdf",
  requireAuth("admin", "teacher", "student", "parent"),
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
    const student = db.prepare(`${STUDENT_SQL} WHERE s.id = ?`).get(id);
    if (!student) return res.status(404).json({ error: "Student not found" });
    audit(req, "ID_CARD", "students", id);
    studentIdCardPdf(res, student);
  })
);

/* bulk: ?class_id=&section_id= — generates a multi-page PDF of ID cards */
r.get(
  "/students/idcards.pdf",
  staffRole,
  wrap(async (req, res) => {
    const params = [];
    const where = ["s.status = 'active'"];
    if (req.query.class_id) { where.push("s.class_id = ?"); params.push(intParam(req.query.class_id)); }
    if (req.query.section_id) { where.push("s.section_id = ?"); params.push(intParam(req.query.section_id)); }
    if (req.query.ids) {
      const ids = String(req.query.ids).split(",").map((x) => parseInt(x, 10)).filter(Boolean);
      if (ids.length) { where.push(`s.id IN (${ids.map(() => "?").join(",")})`); params.push(...ids); }
    }
    const students = db.prepare(`${STUDENT_SQL} WHERE ${where.join(" AND ")} ORDER BY s.first_name`).all(...params);
    if (!students.length) return res.status(404).json({ error: "No students found" });
    audit(req, "ID_CARD_BULK", "students", null, { count: students.length });
    // stream multi-page: build each card on its own A4 page
    const PDFDocument = (await import("pdfkit")).default;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="ID_Cards.pdf"`);
    const doc = new PDFDocument({ size: "A4", margin: 0, info: { Title: "Student ID Cards" } });
    doc.pipe(res);
    // build each card on its own page using same layout as studentIdCardPdf
    for (let i = 0; i < students.length; i++) {
      if (i > 0) doc.addPage({ size: "A4", margin: 0 });
      // white background page with a single centered card
      const cardW = 302, cardH = 190;
      const x = (595 - cardW) / 2, y = 200;
      drawStudentCard(doc, students[i], x, y, cardW, cardH);
    }
    doc.end();
  })
);

function drawStudentCard(doc, student, X, Y, W, H) {
  const GREEN = "#1f5f3f", GOLD = "#c9a227", DARK = "#222222", GREY = "#666666";
  const { getSetting } = dbGetHelpers();
  doc.rect(X, Y, W, H).fillAndStroke("#ffffff", "#dddddd");
  doc.rect(X, Y, W, 42).fill(GREEN);
  doc.rect(X, Y + 42, W, 4).fill(GOLD);
  doc.fill("#ffffff").font("Helvetica-Bold").fontSize(11)
    .text(getSetting("school_name", "Jamia Miftahul Qura'an Husainniya"), X + 10, Y + 10, { width: W - 20, align: "center" });
  doc.font("Helvetica").fontSize(7).text("STUDENT IDENTITY CARD", X + 10, Y + 26, { width: W - 20, align: "center" });
  doc.fill(DARK);
  doc.rect(X + 12, Y + 56, 64, 78).fill("#eef2ee");
  doc.fill(GREY).font("Helvetica").fontSize(7).text("PHOTO", X + 12, Y + 88, { width: 64, align: "center" });
  doc.fill(DARK);
  const x = X + 88, w = W - 100;
  let y = Y + 58;
  const line = (label, value) => {
    doc.font("Helvetica-Bold").fontSize(7).fill(GREY).text(label, x, y, { width: 70 });
    doc.font("Helvetica").fontSize(8.5).fill(DARK).text(String(value ?? "-"), x + 72, y - 1, { width: w - 72 });
    y += 16;
  };
  doc.font("Helvetica-Bold").fontSize(11).fill(GREEN)
    .text(`${student.first_name} ${student.middle_name || ""} ${student.last_name || ""}`.trim(), x, y, { width: w });
  y += 20;
  line("Admission No", student.admission_no);
  line("Class / Section", `${student.class_name || ""} ${student.section_name || ""}`.trim());
  line("Roll No", student.roll_no || "-");
  line("Date of Birth", student.dob || "-");
  line("Session", student.session_name || "-");
  line("Phone", student.phone || getSetting("school_phone", "9458625149"));
  doc.rect(X, Y + H - 26, W, 26).fill(GREEN);
  doc.fill("#ffffff").font("Helvetica").fontSize(6.5)
    .text(`${getSetting("school_address", "Hussainpur Kalan, UP 251309")} · ${getSetting("school_phone", "9458625149")}`, X + 8, Y + H - 20, { width: W - 16, align: "center" });
}

function dbGetHelpers() {
  // eslint-disable-next-line no-undef
  return { getSetting: (k, f) => { const row = db.prepare("SELECT value FROM settings WHERE key=?").get(k); return row ? row.value : f; } };
}

/* ================= STAFF ID CARDS ================= */
r.get(
  "/staff/:id/idcard.pdf",
  staffRole,
  wrap(async (req, res) => {
    const staff = db.prepare("SELECT * FROM staff WHERE id=?").get(intParam(req.params.id));
    if (!staff) return res.status(404).json({ error: "Staff not found" });
    audit(req, "ID_CARD", "staff", staff.id);
    staffIdCardPdf(res, staff);
  })
);

r.get(
  "/staff/idcards.pdf",
  staffRole,
  wrap(async (req, res) => {
    const where = req.query.status ? "WHERE status = ?" : "";
    const params = req.query.status ? [req.query.status] : [];
    const staffList = db.prepare(`SELECT * FROM staff ${where} ORDER BY name`).all(...params);
    if (!staffList.length) return res.status(404).json({ error: "No staff found" });
    const PDFDocument = (await import("pdfkit")).default;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="Staff_ID_Cards.pdf"`);
    const doc = new PDFDocument({ size: "A4", margin: 0 });
    doc.pipe(res);
    for (let i = 0; i < staffList.length; i++) {
      if (i > 0) doc.addPage({ size: "A4", margin: 0 });
      drawStaffCard(doc, staffList[i], (595 - 302) / 2, 200, 302, 190);
    }
    doc.end();
  })
);

function drawStaffCard(doc, staff, X, Y, W, H) {
  const GREEN = "#1f5f3f", GOLD = "#c9a227", DARK = "#222222", GREY = "#666666";
  doc.rect(X, Y, W, H).fillAndStroke("#ffffff", "#dddddd");
  doc.rect(X, Y, W, 42).fill(GREEN);
  doc.rect(X, Y + 42, W, 4).fill(GOLD);
  doc.fill("#ffffff").font("Helvetica-Bold").fontSize(11)
    .text("Jamia Miftahul Qura'an Husainniya", X + 10, Y + 10, { width: W - 20, align: "center" });
  doc.font("Helvetica").fontSize(7).text("STAFF IDENTITY CARD", X + 10, Y + 26, { width: W - 20, align: "center" });
  doc.fill(DARK);
  doc.rect(X + 12, Y + 56, 64, 78).fill("#eef2ee");
  doc.fill(GREY).font("Helvetica").fontSize(7).text("PHOTO", X + 12, Y + 88, { width: 64, align: "center" });
  doc.fill(DARK);
  const x = X + 88, w = W - 100;
  let y = Y + 58;
  const line = (label, value) => {
    doc.font("Helvetica-Bold").fontSize(7).fill(GREY).text(label, x, y, { width: 70 });
    doc.font("Helvetica").fontSize(8.5).fill(DARK).text(String(value ?? "-"), x + 72, y - 1, { width: w - 72 });
    y += 16;
  };
  doc.font("Helvetica-Bold").fontSize(11).fill(GREEN).text(staff.name, x, y, { width: w });
  y += 20;
  line("Employee ID", staff.employee_id);
  line("Designation", staff.designation || "-");
  line("Department", staff.department || "-");
  line("Date of Joining", staff.join_date || "-");
  line("Phone", staff.phone || "-");
  doc.rect(X, Y + H - 26, W, 26).fill(GREEN);
  doc.fill("#ffffff").font("Helvetica").fontSize(6.5)
    .text("Hussainpur Kalan, UP 251309 · 9458625149", X + 8, Y + H - 20, { width: W - 16, align: "center" });
}

/* ================= CERTIFICATES (TC / Bonafide / Character) ================= */
r.get(
  "/certificates",
  staffRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.student_id) { where.push("c.student_id = ?"); params.push(intParam(req.query.student_id)); }
    if (req.query.type) { where.push("c.type = ?"); params.push(req.query.type); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const rows = db
      .prepare(
        `SELECT c.*, s.first_name, s.last_name, s.admission_no FROM certificates c
         JOIN students s ON s.id = c.student_id ${whereSql} ORDER BY c.id DESC LIMIT 200`
      )
      .all(...params);
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/certificates",
  adminRole,
  wrap(async (req, res) => {
    const d = validate({ student_id: "int", type: "string", title: "string?", content: "string?" }, req.body);
    if (!["TC", "Character", "Bonafide", "Other"].includes(d.type)) return res.status(400).json({ error: "Type must be TC, Character, Bonafide or Other" });
    const student = db.prepare("SELECT * FROM students WHERE id=?").get(d.student_id);
    if (!student) return res.status(404).json({ error: "Student not found" });
    const certNo = nextNumber("certificates", "cert_no", "CERT-", 5);
    const content = d.content || JSON.stringify({
      title: d.type === "TC" ? "Transfer Certificate" : d.type === "Character" ? "Character Certificate" : d.type === "Bonafide" ? "Bonafide Certificate" : "Certificate",
      body: defaultCertBody(d.type, student),
    });
    const info = db
      .prepare("INSERT INTO certificates(cert_no, student_id, type, content, issued_by) VALUES (?,?,?,?,?)")
      .run(certNo, d.student_id, d.type, content, req.user.id);
    audit(req, "CREATE", "certificates", info.lastInsertRowid, { certNo, type: d.type });
    notify({ role: "admin", title: `${d.type} issued: ${certNo}`, body: `${student.first_name} ${student.last_name || ""}`, channel: "in_app", refType: "certificate", refId: info.lastInsertRowid });
    res.status(201).json(db.prepare("SELECT * FROM certificates WHERE id=?").get(info.lastInsertRowid));
  })
);

function defaultCertBody(type, s) {
  const name = `${s.first_name} ${s.middle_name || ""} ${s.last_name || ""}`.trim();
  if (type === "TC")
    return [
      `This is to certify that ${name} (Admission No. ${s.admission_no}) was a student of this institution.`,
      `Date of Admission: ${s.admission_date || "-"}. Date of Birth: ${s.dob || "-"}.`,
      `The student has borne a good moral character during the period of study and is released from this institution in good standing.`,
      "All dues, if any, have been cleared. We wish the student success in all future endeavors.",
    ].join("\n");
  if (type === "Character")
    return [
      `This is to certify that ${name} (Admission No. ${s.admission_no}) is a bonafide student of this institution.`,
      "During the period of study, the student has maintained an exemplary character and good conduct.",
      "This certificate is issued for official purposes.",
    ].join("\n");
  if (type === "Bonafide")
    return [
      `This is to certify that ${name} (Admission No. ${s.admission_no}) is a bonafide student of this institution.`,
      `Class/Section as on date: ${s.class_id ? "as per school records" : "-"}. Date of Birth: ${s.dob || "-"}.`,
      "This certificate is issued upon request for official purposes.",
    ].join("\n");
  return `This certificate is issued to ${name} (Admission No. ${s.admission_no}) on request.`;
}

r.get(
  "/certificates/:id.pdf",
  staffRole,
  wrap(async (req, res) => {
    const cert = db.prepare("SELECT * FROM certificates WHERE id=?").get(intParam(req.params.id));
    if (!cert) return res.status(404).json({ error: "Certificate not found" });
    const student = db.prepare(`${STUDENT_SQL} WHERE s.id = ?`).get(cert.student_id);
    let parsed = { title: `${cert.type} Certificate`, body: "" };
    try { parsed = { ...parsed, ...JSON.parse(cert.content) }; } catch {}
    audit(req, "CERTIFICATE_PRINT", "certificates", cert.id);
    certificatePdf(res, {
      type: cert.type,
      cert_no: cert.cert_no,
      issued_on: cert.issued_on,
      title: parsed.title,
      body: parsed.body + `\n\nStudent: ${student.first_name} ${student.last_name || ""} · Class: ${student.class_name || "-"} ${student.section_name || ""}`,
    });
  })
);

r.delete(
  "/certificates/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    db.prepare("UPDATE certificates SET status='cancelled' WHERE id=?").run(id);
    audit(req, "CANCEL", "certificates", id);
    res.json({ ok: true });
  })
);

export default r;

/* ================= GLOBAL DOCUMENT LIST (admin) ================= */
/* ?type=student|staff|application  &pending=1 (verification queue) */
r.get(
  "/list",
  adminRole,
  wrap(async (req, res) => {
    const type = String(req.query.type || "");
    const pending = req.query.pending === "1" || req.query.pending === "true";
    const rows = [];

    if ((!type || type === "student") && !pending) {
      const srows = db.prepare(`
        SELECT d.id, d.doc_type, d.file_path, d.verified, s.id AS owner_id,
               s.admission_no || ' — ' || s.first_name || ' ' || IFNULL(s.last_name,'') AS owner,
               IFNULL(c.name,'') || ' ' || IFNULL(sec.name,'') AS sub
        FROM student_documents d
        JOIN students s ON s.id = d.student_id
        LEFT JOIN classes c ON c.id = s.class_id
        LEFT JOIN sections sec ON sec.id = s.section_id
        ORDER BY d.uploaded_at DESC`).all();
      for (const r2 of srows) rows.push({ ...r2, type: "student" });
    } else if ((!type || type === "student") && pending) {
      const srows = db.prepare(`
        SELECT d.id, d.doc_type, d.file_path, d.verified, s.id AS owner_id,
               s.admission_no || ' — ' || s.first_name || ' ' || IFNULL(s.last_name,'') AS owner,
               IFNULL(c.name,'') || ' ' || IFNULL(sec.name,'') AS sub
        FROM student_documents d
        JOIN students s ON s.id = d.student_id
        LEFT JOIN classes c ON c.id = s.class_id
        LEFT JOIN sections sec ON sec.id = s.section_id
        WHERE d.verified = 0
        ORDER BY d.uploaded_at DESC`).all();
      for (const r2 of srows) rows.push({ ...r2, type: "student" });
    }

    if ((!type || type === "staff") && !pending) {
      const strows = db.prepare(`
        SELECT d.id, d.doc_type, d.file_path, NULL AS verified, st.id AS owner_id,
               st.employee_id || ' — ' || st.name AS owner,
               IFNULL(st.designation,'') AS sub
        FROM staff_documents d
        JOIN staff st ON st.id = d.staff_id
        ORDER BY d.id DESC`).all();
      for (const r2 of strows) rows.push({ ...r2, type: "staff" });
    }

    if (!type || type === "application") {
      const wh = pending ? "WHERE a.status NOT IN ('approved','rejected','enrolled') AND d.status='pending'" : "";
      const arows = db.prepare(`
        SELECT d.id, d.doc_type, d.file_path,
               CASE d.status WHEN 'verified' THEN 1 ELSE 0 END AS verified,
               a.id AS owner_id,
               a.app_no || ' — ' || a.student_name AS owner,
               IFNULL(c.name,'') || ' (' || IFNULL(a.status,'') || ')' AS sub
        FROM application_documents d
        JOIN admission_applications a ON a.id = d.application_id
        LEFT JOIN classes c ON c.id = a.class_applied
        ${wh}
        ORDER BY d.id DESC`).all();
      for (const r2 of arows) rows.push({ ...r2, type: "application" });
    }

    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

/* verify/reject a student document from the global queue */
r.put(
  "/student/:sid/docs/:did",
  adminRole,
  wrap(async (req, res) => {
    const did = intParam(req.params.did);
    const { verified } = validate({ verified: "boolean" }, req.body);
    db.prepare("UPDATE student_documents SET verified = ? WHERE id = ?").run(verified ? 1 : 0, did);
    audit(req, verified ? "VERIFY" : "REJECT", "student_documents", did);
    res.json({ ok: true });
  })
);
