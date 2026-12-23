import PDFDocument from "pdfkit";
import { db, getSetting } from "../db.js";

const GREEN = "#1f5f3f";
const GOLD = "#c9a227";
const DARK = "#222222";
const GREY = "#666666";

function schoolHeader(doc, subtitle) {
  const w = doc.page.width;
  doc.rect(0, 0, w, 86).fill(GREEN);
  doc.rect(0, 86, w, 5).fill(GOLD);
  const logo = getSetting("logo_path", "");
  try {
    if (logo && logo.startsWith("/uploads/")) {
      const fsP = logo.replace("/uploads/", "server/uploads/");
      // logo optional — ignore failures
    }
  } catch {}
  doc.fill("#ffffff").font("Helvetica-Bold").fontSize(17)
    .text(getSetting("school_name", "Jamia Miftahul Qura'an Husainniya"), 20, 18, { width: w - 40, align: "center" });
  doc.font("Helvetica").fontSize(9)
    .text(getSetting("school_address", "Hussainpur Kalan, Uttar Pradesh 251309, India"), 20, 42, { width: w - 40, align: "center" });
  doc.text(`Phone: ${getSetting("school_phone", "9458625149")}  ·  ${subtitle || ""}`, 20, 56, { width: w - 40, align: "center" });
  doc.fill(DARK);
  doc.y = 104;
}

function footer(doc) {
  const w = doc.page.width;
  const h = doc.page.height;
  doc.rect(0, h - 34, w, 34).fill("#f4f6f4");
  doc.fill(GREY).font("Helvetica").fontSize(8)
    .text(getSetting("footer_tagline", "Jamia Miftahul Qura'an Husainniya · Official Document"), 20, h - 26, { width: w - 40, align: "center" });
  doc.fill(DARK);
}

export function streamPdf(res, filename, build) {
  const doc = new PDFDocument({ autoFirstPage: false, margin: { top: 40, bottom: 0, left: 40, right: 40 }, size: "A4", info: { Title: filename, Producer: "Jamia SMS" } });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${filename.replace(/[^\w.-]/g, "_")}"`);
  doc.pipe(res);
  try {
    build(doc);
  } catch (e) {
    doc.text("Error generating document: " + e.message);
  }
  doc.end();
}

const money = (n) => "Rs. " + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

/* ---------------- STUDENT ID CARD ---------------- */
export function studentIdCardPdf(res, student) {
  streamPdf(res, `ID_${student.admission_no}.pdf`, (doc) => {
    const t = db.prepare("SELECT * FROM id_card_templates WHERE card_type='student' ORDER BY is_default DESC LIMIT 1").get();
    const accent = t?.accent_color || GOLD;
    const header = t?.header_color || GREEN;
    const W = 302, H = 190; // credit-card-ish, landscape
    doc.addPage({ size: [W, H], margin: 0 });
    doc.rect(0, 0, W, 42).fill(header);
    doc.rect(0, 42, W, 4).fill(accent);
    doc.fill("#fff").font("Helvetica-Bold").fontSize(11)
      .text(getSetting("school_name", "Jamia Miftahul Qura'an Husainniya"), 10, 10, { width: W - 20, align: "center" });
    doc.font("Helvetica").fontSize(7).text("STUDENT IDENTITY CARD", 10, 26, { width: W - 20, align: "center" });
    doc.fill(DARK);
    // photo box
    doc.rect(12, 56, 64, 78).fill("#eef2ee");
    doc.fill(GREY).font("Helvetica").fontSize(7).text("PHOTO", 12, 88, { width: 64, align: "center" });
    doc.fill(DARK);
    const x = 88, w = W - x - 12;
    let y = 58;
    const line = (label, value) => {
      doc.font("Helvetica-Bold").fontSize(7).fill(GREY).text(label, x, y, { width: 70 });
      doc.font("Helvetica").fontSize(8.5).fill(DARK).text(String(value ?? "-"), x + 72, y - 1, { width: w - 72 });
      y += 16;
    };
    doc.font("Helvetica-Bold").fontSize(11).fill(header).text(`${student.first_name} ${student.middle_name || ""} ${student.last_name || ""}`.trim(), x, y, { width: w });
    y += 20;
    line("Admission No", student.admission_no);
    line("Class / Section", `${student.class_name || ""} ${student.section_name || ""}`.trim());
    line("Roll No", student.roll_no || "-");
    line("Date of Birth", student.dob || "-");
    line("Session", student.session_name || "-");
    line("Phone", student.phone || getSetting("school_phone", "9458625149"));
    doc.rect(0, H - 26, W, 26).fill(header);
    doc.fill("#fff").font("Helvetica").fontSize(6.5)
      .text(`${getSetting("school_address", "Hussainpur Kalan, UP 251309")} · ${getSetting("school_phone", "9458625149")}`, 8, H - 20, { width: W - 16, align: "center" });
    doc.fill(GOLD).rect(W - 46, H - 22, 38, 14).fill(accent);
    doc.fill("#fff").font("Helvetica-Bold").fontSize(6).text("VALID 2026-27", W - 46, H - 18, { width: 38, align: "center" });
  });
}

/* ---------------- STAFF ID CARD ---------------- */
export function staffIdCardPdf(res, staff) {
  streamPdf(res, `ID_${staff.employee_id}.pdf`, (doc) => {
    const W = 302, H = 190;
    doc.addPage({ size: [W, H], margin: 0 });
    doc.rect(0, 0, W, 42).fill(GREEN);
    doc.rect(0, 42, W, 4).fill(GOLD);
    doc.fill("#fff").font("Helvetica-Bold").fontSize(11)
      .text(getSetting("school_name", "Jamia Miftahul Qura'an Husainniya"), 10, 10, { width: W - 20, align: "center" });
    doc.font("Helvetica").fontSize(7).text("STAFF IDENTITY CARD", 10, 26, { width: W - 20, align: "center" });
    doc.fill(DARK);
    doc.rect(12, 56, 64, 78).fill("#eef2ee");
    doc.fill(GREY).font("Helvetica").fontSize(7).text("PHOTO", 12, 88, { width: 64, align: "center" });
    doc.fill(DARK);
    const x = 88, w = W - x - 12;
    let y = 58;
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
    doc.rect(0, H - 26, W, 26).fill(GREEN);
    doc.fill("#fff").font("Helvetica").fontSize(6.5)
      .text(`${getSetting("school_address", "Hussainpur Kalan, UP 251309")} · ${getSetting("school_phone", "9458625149")}`, 8, H - 20, { width: W - 16, align: "center" });
  });
}

/* ---------------- FEE RECEIPT ---------------- */
export function feeReceiptPdf(res, payment) {
  streamPdf(res, `Receipt_${payment.receipt_no}.pdf`, (doc) => {
    doc.addPage();
    schoolHeader(doc, "FEE RECEIPT");
    doc.font("Helvetica-Bold").fontSize(13).fill(GREEN).text(`Receipt No: ${payment.receipt_no}`, { continued: false });
    doc.font("Helvetica").fontSize(10).fill(DARK)
      .text(`Date: ${payment.paid_on}`, { align: "right" });
    doc.moveDown(0.5);
    // student box
    const s = payment.student;
    doc.rect(40, doc.y, doc.page.width - 80, 58).fill("#f4f6f4");
    doc.fill(DARK);
    let y = doc.y + 8;
    doc.font("Helvetica-Bold").fontSize(11).text(`Received from: ${s.name}`, 50, y);
    doc.font("Helvetica").fontSize(9.5)
      .text(`Admission No: ${s.admission_no}    Class: ${s.class_name} ${s.section_name}`, 50, y + 18)
      .text(`Payment Mode: ${payment.mode.toUpperCase()}    Collected by: ${payment.collected_by_name || "Administration"}`, 50, y + 34);
    doc.y = y + 52;
    doc.moveDown(0.5);
    // items table
    const top = doc.y;
    doc.rect(40, top, doc.page.width - 80, 24).fill(GREEN);
    doc.fill("#fff").font("Helvetica-Bold").fontSize(10)
      .text("Particulars", 52, top + 6, { width: 260 })
      .text("Amount", 330, top + 6, { width: 180, align: "right" });
    doc.fill(DARK);
    let ry = top + 30;
    doc.font("Helvetica").fontSize(10);
    for (const it of payment.items) {
      doc.text(it.head + (it.due_date ? ` (due ${it.due_date})` : ""), 52, ry, { width: 260 });
      doc.text(money(it.amount), 330, ry, { width: 180, align: "right" });
      ry += 20;
      doc.moveTo(40, ry - 4).lineTo(doc.page.width - 40, ry - 4).strokeColor("#dddddd").lineWidth(0.5).stroke();
    }
    doc.rect(40, ry, doc.page.width - 80, 26).fill("#eef2ee");
    doc.font("Helvetica-Bold").fontSize(11).fill(GREEN)
      .text("TOTAL PAID", 52, ry + 6, { width: 260 })
      .text(money(payment.amount), 330, ry + 6, { width: 180, align: "right" });
    doc.fill(DARK);
    doc.y = ry + 50;
    doc.font("Helvetica").fontSize(9).fill(GREY)
      .text("This is a computer-generated receipt and is valid without signature.", 40, doc.y, { align: "center", width: doc.page.width - 80 });
    doc.fill(DARK);
    footer(doc);
  });
}

/* ---------------- REPORT CARD ---------------- */
export function reportCardPdf(res, data) {
  streamPdf(res, `ReportCard_${data.student.admission_no}.pdf`, (doc) => {
    doc.addPage();
    schoolHeader(doc, `EXAMINATION REPORT CARD — ${data.exam.name}`);
    const s = data.student;
    doc.font("Helvetica-Bold").fontSize(12).fill(GREEN).text(s.name);
    doc.font("Helvetica").fontSize(9.5).fill(DARK)
      .text(`Admission No: ${s.admission_no}    Class: ${s.class_name} ${s.section_name}    Roll No: ${s.roll_no || "-"}`)
      .text(`Session: ${s.session_name || "-"}    Exam: ${data.exam.name} (${data.exam.type})`);
    doc.moveDown(0.8);
    const top = doc.y;
    const cols = [40, 190, 270, 340, 410, 475];
    doc.rect(40, top, doc.page.width - 80, 22).fill(GREEN);
    doc.fill("#fff").font("Helvetica-Bold").fontSize(9);
    ["Subject", "Max", "Pass", "Obtained", "Status", "Grade"].forEach((h, i) => doc.text(h, cols[i] + 4, top + 6, { width: i === 0 ? 140 : 60 }));
    doc.fill(DARK);
    let y = top + 26;
    let tm = 0, tmax = 0, tpass = 0;
    doc.font("Helvetica").fontSize(9.5);
    for (const r of data.rows) {
      doc.text(r.subject, cols[0] + 4, y, { width: 145 });
      doc.text(String(r.max_marks), cols[1] + 4, y, { width: 55 });
      doc.text(String(r.pass_marks), cols[2] + 4, y, { width: 60 });
      doc.text(r.status === "absent" ? "AB" : String(r.marks_obtained ?? "-"), cols[3] + 4, y, { width: 65 });
      doc.fill(r.pass ? "#1f7a3d" : "#c0392b").text(r.pass ? "Pass" : "Fail", cols[4] + 4, y, { width: 60 }).fill(DARK);
      doc.text(r.grade || "-", cols[5] + 4, y, { width: 55 });
      y += 20;
      tm += Number(r.marks_obtained || 0); tmax += Number(r.max_marks || 0); tpass += Number(r.pass_marks || 0);
      doc.moveTo(40, y - 3).lineTo(doc.page.width - 40, y - 3).strokeColor("#e2e2e2").lineWidth(0.4).stroke();
    }
    doc.rect(40, y, doc.page.width - 80, 24).fill("#eef2ee");
    doc.font("Helvetica-Bold").fontSize(10).fill(GREEN)
      .text("TOTAL", 44, y + 6, { width: 140 })
      .text(`${tm} / ${tmax}`, cols[3] + 4, y + 6, { width: 65 })
      .text(`${data.percentage.toFixed(2)}%`, cols[4] - 10, y + 6, { width: 80 });
    doc.fill(DARK);
    y += 44;
    doc.font("Helvetica-Bold").fontSize(11).fill(GREEN).text(`Grade: ${data.grade}    Percentage: ${data.percentage.toFixed(2)}%    Result: ${data.passed ? "PASS" : "FAIL"}`, 40, y);
    doc.font("Helvetica").fontSize(10).fill(DARK);
    y += 24;
    doc.text(`Class Teacher Remarks: ${data.remarks || "—"}`, 40, y);
    y += 40;
    doc.text("_________________________", 60, y, { width: 200 }).text("_________________________", 320, y, { width: 200 });
    doc.fontSize(9).fill(GREY)
      .text("Class Teacher", 60, y + 18, { width: 200, align: "center" })
      .text("Principal / Director", 320, y + 18, { width: 200, align: "center" });
    footer(doc);
  });
}

/* ---------------- ADMIT CARD ---------------- */
export function admitCardPdf(res, data) {
  streamPdf(res, `AdmitCard_${data.student.admission_no}.pdf`, (doc) => {
    doc.addPage();
    schoolHeader(doc, `ADMIT CARD — ${data.exam.name}`);
    const s = data.student;
    doc.rect(40, doc.y, 76, 92).fill("#eef2ee");
    doc.fill(GREY).font("Helvetica").fontSize(7).text("PHOTO", 40, doc.y + 40, { width: 76, align: "center" });
    const x = 132;
    let y = doc.y;
    doc.fill(DARK).font("Helvetica-Bold").fontSize(13).text(s.name, x, y);
    doc.font("Helvetica").fontSize(9.5);
    y += 22;
    const line = (t, v) => { doc.fill(GREY).font("Helvetica-Bold").fontSize(8).text(t, x, y, { width: 90 }); doc.fill(DARK).font("Helvetica").fontSize(9.5).text(String(v ?? "-"), x + 95, y - 1, { width: 240 }); y += 16; };
    line("Admission No", s.admission_no);
    line("Class / Section", `${s.class_name} ${s.section_name}`);
    line("Roll No", data.roll_no || "-");
    line("Session", s.session_name || "-");
    doc.y = Math.max(y, 104) + 16;
    doc.font("Helvetica-Bold").fontSize(11).fill(GREEN).text("Examination Schedule");
    doc.moveDown(0.3);
    const top = doc.y;
    doc.rect(40, top, doc.page.width - 80, 22).fill(GREEN);
    doc.fill("#fff").font("Helvetica-Bold").fontSize(9);
    const cols = [46, 240, 320, 385, 445];
    ["Subject", "Date", "Time", "Max", "Pass"].forEach((h, i) => doc.text(h, cols[i], top + 6, { width: i === 0 ? 180 : 60 }));
    doc.fill(DARK);
    let ry = top + 26;
    doc.font("Helvetica").fontSize(9.5);
    for (const r of data.schedule) {
      doc.text(r.subject, cols[0], ry, { width: 185 });
      doc.text(r.exam_date || "-", cols[1], ry, { width: 75 });
      doc.text(r.start_time || "-", cols[2], ry, { width: 60 });
      doc.text(String(r.max_marks), cols[3], ry, { width: 55 });
      doc.text(String(r.pass_marks), cols[4], ry, { width: 50 });
      ry += 20;
      doc.moveTo(40, ry - 3).lineTo(doc.page.width - 40, ry - 3).strokeColor("#e2e2e2").lineWidth(0.4).stroke();
    }
    doc.y = ry + 14;
    doc.font("Helvetica-Bold").fontSize(10).fill(GREEN).text("Instructions to Candidate");
    doc.font("Helvetica").fontSize(9).fill(DARK);
    const instructions = (getSetting("admit_instructions", "") ||
      "1. Reach the examination hall 30 minutes before the exam starts.\n2. Carry this admit card and school ID card.\n3. Electronic devices are strictly prohibited.\n4. No candidate shall be allowed without an admit card.")
      .split("\n");
    for (const t of instructions) doc.text(t.trim(), 46, doc.y, { width: doc.page.width - 92 });
    footer(doc);
  });
}

/* ---------------- CERTIFICATE (TC / Bonafide / Character) ---------------- */
export function certificatePdf(res, data) {
  streamPdf(res, `${data.type}_${data.cert_no}.pdf`, (doc) => {
    doc.addPage();
    const w = doc.page.width, h = doc.page.height;
    doc.rect(18, 18, w - 36, h - 36).lineWidth(3).strokeColor(GREEN).stroke();
    doc.rect(24, 24, w - 48, h - 48).lineWidth(1).strokeColor(GOLD).stroke();
    doc.fill(GREEN).font("Helvetica-Bold").fontSize(20)
      .text(getSetting("school_name", "Jamia Miftahul Qura'an Husainniya"), 40, 52, { width: w - 80, align: "center" });
    doc.font("Helvetica").fontSize(10).fill(GREY)
      .text(getSetting("school_address", "Hussainpur Kalan, Uttar Pradesh 251309, India"), 40, 78, { width: w - 80, align: "center" });
    doc.fill(GOLD).rect(w / 2 - 60, 96, 120, 3).fill();
    doc.fill(DARK).font("Helvetica-Bold").fontSize(16)
      .text(data.title, 40, 124, { width: w - 80, align: "center" });
    doc.font("Helvetica").fontSize(11);
    const body = data.body
      .split("\n")
      .map((t) => t.trim())
      .filter(Boolean);
    let y = 168;
    for (const t of body) {
      doc.text(t, 60, y, { width: w - 120, align: "justify", lineGap: 4 });
      y = doc.y + 8;
    }
    doc.y = Math.max(y, h - 200);
    doc.font("Helvetica").fontSize(11)
      .text(`Certificate No: ${data.cert_no}`, 60, h - 170, { width: 240 })
      .text(`Date: ${data.issued_on}`, w - 280, h - 170, { width: 220, align: "right" });
    doc.text("_________________________", 70, h - 120, { width: 200 })
      .text("_________________________", w - 270, h - 120, { width: 200 });
    doc.fontSize(10).fill(GREY)
      .text("Class Teacher", 70, h - 102, { width: 200, align: "center" })
      .text("Principal / Director", w - 270, h - 102, { width: 200, align: "center" });
    doc.fill(DARK);
  });
}

/* ---------------- SIMPLE DOC (used for generated library PDFs etc.) ---------------- */
export function simplePdf(res, title, lines) {
  streamPdf(res, title + ".pdf", (doc) => {
    doc.addPage();
    schoolHeader(doc, title);
    doc.font("Helvetica-Bold").fontSize(14).fill(GREEN).text(title);
    doc.moveDown(0.5);
    doc.font("Helvetica").fontSize(10.5).fill(DARK);
    for (const l of lines) {
      doc.text(l, { lineGap: 3 });
      doc.moveDown(0.3);
    }
    footer(doc);
  });
}
