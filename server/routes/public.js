import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import { db, getSettings, getSetting, currentSession, nextNumber, UPLOAD_DIR } from "../db.js";
import { wrap } from "../lib/middleware.js";
import { validate } from "../lib/validate.js";
import { uploadedPath, upload } from "../lib/uploads.js";
import { notify } from "../lib/auth.js";
import { simplePdf } from "../lib/pdf.js";

const r = Router();

const active = (table, order = "position ASC, id ASC") =>
  db.prepare(`SELECT * FROM ${table} WHERE status = 'active' ORDER BY ${order}`).all();

/* -------- aggregated site identity (settings + menus) -------- */
r.get(
  "/site",
  wrap(async (req, res) => {
    const settings = getSettings();
    const header = db.prepare("SELECT * FROM menus WHERE area='header' AND status='active' ORDER BY position, id").all();
    const footer = db.prepare("SELECT * FROM menus WHERE area='footer' AND status='active' ORDER BY position, id").all();
    const links = active("important_links");
    res.json({
      settings: {
        school_name: settings.school_name || "Jamia Miftahul Qura'an Husainniya",
        school_tagline: settings.school_tagline || "HUSAINNIYA · EST. 2022",
        school_address: settings.school_address || "Hussainpur Kalan, Uttar Pradesh 251309, India",
        school_phone: settings.school_phone || "9458625149",
        school_whatsapp: settings.school_whatsapp || "919458625149",
        school_email: settings.school_email || "info@jamiamiftahul.edu",
        school_facebook: settings.school_facebook || "https://www.facebook.com/profile.php?id=61582547049578",
        school_instagram: settings.school_instagram || "",
        school_youtube: settings.school_youtube || "",
        school_twitter: settings.school_twitter || "",
        logo_path: settings.logo_path || "",
        favicon_path: settings.favicon_path || "",
        map_embed: settings.map_embed || "https://www.google.com/maps?q=Hussainpur+Kalan+Uttar+Pradesh+251309&output=embed",
        footer_tagline: settings.footer_tagline || "A premier Islamic educational institution for girls, established 2022. Nurturing knowledge, faith, and excellence.",
        footer_quote: settings.footer_quote || '"And say: My Lord, increase me in knowledge." — Qur\'an 20:114',
        apply_now_url: settings.apply_now_url || "/apply",
        admission_phone: settings.admission_phone || settings.school_phone || "9458625149",
        meta_title: settings.meta_title || "Jamia Miftahul Qura'an Husainniya — Premier Islamic Girls Institution",
        meta_description: settings.meta_description || "A premier Islamic educational institution for girls in Hussainpur Kalan, UP. Hifz, Alimiyyah, modern education, and Islamic values since 2022.",
      },
      header,
      footer,
      links,
    });
  })
);

/* -------- home page bundle -------- */
r.get(
  "/home",
  wrap(async (req, res) => {
    res.json({
      sliders: active("sliders", "position ASC"),
      stats: active("site_stats", "position ASC"),
      features: active("features", "position ASC"),
      courses: active("courses", "position ASC"),
      messages: active("messages", "position ASC"),
      facilities: active("facilities", "position ASC"),
      testimonials: active("testimonials", "position ASC"),
      notices: db.prepare("SELECT id, title, tag, content, published_on FROM notices WHERE status='active' ORDER BY published_on DESC, id DESC LIMIT 4").all(),
      events: db.prepare("SELECT * FROM events WHERE status='active' AND starts_on >= date('now') ORDER BY starts_on ASC LIMIT 4").all(),
      gallery: db.prepare("SELECT * FROM gallery_images WHERE status='active' ORDER BY position, id LIMIT 8").all(),
      videos: active("gallery_videos", "position ASC"),
      library: db.prepare("SELECT id, title, description, category, file_size, file_path, downloads FROM digital_library WHERE status='active' ORDER BY id DESC LIMIT 4").all(),
      pages: Object.fromEntries(db.prepare("SELECT slug, title, subtitle, content FROM pages WHERE status='active'").all().map((p) => [p.slug, p])),
    });
  })
);

/* -------- individual resources -------- */
const listEndpoints = {
  notices: `SELECT * FROM notices WHERE status='active' ORDER BY published_on DESC, id DESC`,
  events: `SELECT * FROM events WHERE status='active' ORDER BY starts_on ASC`,
  gallery: `SELECT * FROM gallery_images WHERE status='active' ORDER BY position, id`,
  videos: `SELECT * FROM gallery_videos WHERE status='active' ORDER BY position, id`,
  testimonials: `SELECT * FROM testimonials WHERE status='active' ORDER BY position, id`,
  courses: `SELECT * FROM courses WHERE status='active' ORDER BY position, id`,
  departments: `SELECT * FROM courses WHERE status='active' ORDER BY position, id`,
  features: `SELECT * FROM features WHERE status='active' ORDER BY position, id`,
  stats: `SELECT * FROM site_stats WHERE status='active' ORDER BY position, id`,
  facilities: `SELECT * FROM facilities WHERE status='active' ORDER BY position, id`,
  messages: `SELECT * FROM messages WHERE status='active' ORDER BY position, id`,
  library: `SELECT * FROM digital_library WHERE status='active' ORDER BY id DESC`,
  links: `SELECT * FROM important_links WHERE status='active' ORDER BY position, id`,
  staff: `SELECT id, employee_id, name, gender, department, designation, qualification, join_date, photo, notes, status FROM staff WHERE status='active' ORDER BY id`,
  sliders: `SELECT * FROM sliders WHERE status='active' ORDER BY position, id`,
};

for (const [name, sql] of Object.entries(listEndpoints)) {
  r.get(
    `/${name}`,
    wrap(async (req, res) => {
      res.json(db.prepare(sql).all());
    })
  );
}

/* -------- page content (about, history, mission...) -------- */
r.get(
  "/pages/:slug",
  wrap(async (req, res) => {
    const page = db.prepare("SELECT * FROM pages WHERE slug = ? AND status='active'").get(req.params.slug);
    if (!page) return res.status(404).json({ error: "Page not found" });
    res.json(page);
  })
);

r.get(
  "/notices/:id",
  wrap(async (req, res) => {
    const n = db.prepare("SELECT * FROM notices WHERE id = ? AND status='active'").get(req.params.id);
    if (!n) return res.status(404).json({ error: "Notice not found" });
    res.json(n);
  })
);

/* -------- contact form (public) -------- */
r.post(
  "/contact",
  wrap(async (req, res) => {
    const body = validate({ name: "string", phone: "phone?", email: "email?", subject: "string?", message: "string" }, req.body);
    const info = db
      .prepare("INSERT INTO contact_messages(name, phone, email, subject, message) VALUES (?,?,?,?,?)")
      .run(body.name, body.phone || null, body.email || null, body.subject || null, body.message);
    notify({ role: "admin", title: "New contact message", body: `${body.name}: ${body.subject || "General"}`, channel: "in_app", refType: "contact", refId: info.lastInsertRowid });
    res.json({ ok: true, message: "Message sent — Jazak Allah Khair! We will respond within 24 hours." });
  })
);

/* -------- online admission application -------- */
r.post(
  "/admission/apply",
  (req, res, next) => {
    upload.fields([
      { name: "photo", maxCount: 1 },
      { name: "docs", maxCount: 5 },
    ])(req, res, (err) => (err ? res.status(400).json({ error: err.message }) : next()));
  },
  wrap(async (req, res) => {
    const f = req.body || {};
    const data = validate(
      {
        session_id: "int?",
        class_applied: "int",
        student_name: "string",
        gender: "string?",
        dob: "date?",
        father_name: "string",
        mother_name: "string?",
        guardian_phone: "phone",
        phone: "phone?",
        email: "email?",
        address: "string",
        previous_school: "string?",
      },
      f
    );
    const session = data.session_id
      ? db.prepare("SELECT * FROM admission_sessions WHERE id = ? AND status='open'").get(data.session_id)
      : db.prepare("SELECT * FROM admission_sessions WHERE status='open' ORDER BY id DESC LIMIT 1").get();
    if (!session) return res.status(400).json({ error: "Admissions are currently closed. Please contact the office." });
    const cls = db.prepare("SELECT * FROM classes WHERE id = ? AND status='active'").get(data.class_applied);
    if (!cls) return res.status(400).json({ error: "Please select a valid class" });

    const appNo = nextNumber("admission_applications", "app_no", "APP-", 5);
    const photo = req.files?.photo?.[0] ? uploadedPath(req.files.photo[0]) : null;

    const tx = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO admission_applications
           (app_no, session_id, class_applied, student_name, gender, dob, father_name, mother_name,
            guardian_phone, phone, email, address, previous_school, photo, status)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'submitted')`
        )
        .run(
          appNo,
          session.id,
          data.class_applied,
          data.student_name,
          data.gender || "Female",
          data.dob || null,
          data.father_name,
          data.mother_name || null,
          data.guardian_phone,
          data.phone || data.guardian_phone,
          data.email || null,
          data.address,
          data.previous_school || null,
          photo
        );
      const appId = info.lastInsertRowid;
      const docTypes = (f.doc_types || "").split(",").map((s) => s.trim()).filter(Boolean);
      const files = req.files?.docs || [];
      files.forEach((file, i) => {
        const type = docTypes[i] || "Document";
        db.prepare("INSERT INTO application_documents(application_id, doc_type, file_path) VALUES (?,?,?)").run(appId, type, uploadedPath(file));
      });
      db.prepare("INSERT INTO application_status_history(application_id, status, remarks) VALUES (?,?,?)").run(appId, "submitted", "Application submitted online");
      return appId;
    });
    const appId = tx();
    notify({ role: "admission_staff", title: "New admission application", body: `${appNo} — ${data.student_name}`, channel: "in_app", refType: "application", refId: appId });
    notify({ role: "admin", title: "New admission application", body: `${appNo} — ${data.student_name}`, channel: "in_app", refType: "application", refId: appId });
    res.json({
      ok: true,
      app_no: appNo,
      message: `Application submitted successfully! Your application number is ${appNo}. Save it to check your status later.`,
    });
  })
);

/* -------- application status check -------- */
r.get(
  "/admission/status/:appNo",
  wrap(async (req, res) => {
    const app = db
      .prepare(
        `SELECT a.*, c.name AS class_name, s.name AS session_name,
          (SELECT group_concat(doc_type || '=' || status, ', ') FROM application_documents WHERE application_id = a.id) AS docs
         FROM admission_applications a
         LEFT JOIN classes c ON c.id = a.class_applied
         LEFT JOIN admission_sessions s ON s.id = a.session_id
         WHERE a.app_no = ?`
      )
      .get(String(req.params.appNo || "").toUpperCase().trim());
    if (!app) return res.status(404).json({ error: "Application number not found. Please check and try again." });
    const history = db.prepare("SELECT status, remarks, created_at FROM application_status_history WHERE application_id = ? ORDER BY id").all(app.id);
    const { review_notes, ...rest } = app;
    res.json({ application: rest, history });
  })
);

/* -------- admission sessions (public) -------- */
r.get(
  "/admission/sessions",
  wrap(async (req, res) => {
    const sessions = db.prepare("SELECT id, name, start_date, end_date, status FROM admission_sessions WHERE status='open' ORDER BY id DESC").all();
    const classes = db.prepare("SELECT id, name, level FROM classes WHERE status='active' ORDER BY position, id").all();
    const requirements = getSetting("admission_requirements", "Birth certificate · Previous marksheet · Transfer certificate (if applicable) · 4 passport photos · Aadhaar card copy");
    res.json({ sessions, classes, requirements });
  })
);

/* -------- admission confirmation PDF (public with app no) -------- */
r.get(
  "/admission/confirm/:appNo",
  wrap(async (req, res) => {
    const app = db
      .prepare(
        `SELECT a.*, c.name AS class_name, s.name AS session_name FROM admission_applications a
         LEFT JOIN classes c ON c.id = a.class_applied LEFT JOIN admission_sessions s ON s.id = a.session_id
         WHERE a.app_no = ?`
      )
      .get(String(req.params.appNo || "").toUpperCase().trim());
    if (!app) return res.status(404).json({ error: "Application not found" });
    const { simplePdf } = await import("../lib/pdf.js");
    simplePdf(res, `Admission_Confirmation_${app.app_no}`, [
      "This is to confirm that an admission application has been received.",
      "",
      `Application No : ${app.app_no}`,
      `Student Name    : ${app.student_name}`,
      `Class Applied   : ${app.class_name || "-"}`,
      `Session         : ${app.session_name || "-"}`,
      `Father/Guardian : ${app.father_name || "-"}`,
      `Phone           : ${app.guardian_phone || "-"}`,
      `Submitted On    : ${app.created_at}`,
      `Status          : ${app.status.toUpperCase().replace("_", " ")}`,
      "",
      "Application Process:",
      "1. Application received and queued for review.",
      "2. Documents verified by the admission department.",
      "3. Orientation / interview scheduled.",
      "4. Admission confirmation and welcome kit issued.",
      "",
      `Contact: ${getSetting("school_phone", "9458625149")} · ${getSetting("school_address", "Hussainpur Kalan, UP 251309")}`,
    ]);
  })
);

/* -------- digital library download (counts + streams) -------- */
r.get(
  "/library/download/:id",
  wrap(async (req, res) => {
    const item = db.prepare("SELECT * FROM digital_library WHERE id = ? AND status='active'").get(req.params.id);
    if (!item || !item.file_path) return res.status(404).json({ error: "File not available" });
    const abs = path.join(UPLOAD_DIR, item.file_path.replace(/^\/uploads\//, ""));
    if (!fs.existsSync(abs)) return res.status(404).json({ error: "File missing on server" });
    db.prepare("UPDATE digital_library SET downloads = downloads + 1 WHERE id = ?").run(item.id);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${item.title.replace(/[^\w.-]/g, "_")}.pdf"`);
    fs.createReadStream(abs).pipe(res);
  })
);

/* -------- public dashboard-facing data for logged-in users -------- */
r.get(
  "/ping",
  wrap(async (req, res) => {
    res.json({ ok: true, time: new Date().toISOString() });
  })
);

export default r;
