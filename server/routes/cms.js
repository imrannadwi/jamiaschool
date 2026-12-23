import { Router } from "express";
import { db, setSetting, getSettings, getSetting } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { makeCrud } from "../lib/crud.js";
import { validate, intParam } from "../lib/validate.js";
import { uploadedPath, upload } from "../lib/uploads.js";

const adminOnly = requireAuth("admin");
const r = Router();

/* ------- Sliders / banners ------- */
r.use(
  "/sliders",
  adminOnly,
  makeCrud({
    table: "sliders",
    fields: { title: "string", subtitle: "string?", badge: "string?", image: "string?", btn_label: "string?", btn_url: "string?", position: "int?", status: "string?" },
    searchFields: ["title", "subtitle"],
    orderBy: "position ASC, id ASC",
  })
);

/* ------- Notices / announcements ------- */
r.use(
  "/notices",
  adminOnly,
  makeCrud({
    table: "notices",
    fields: { title: "string", tag: "string?", content: "string?", attachment: "string?", published_on: "date?", status: "string?" },
    searchFields: ["title", "content", "tag"],
    orderBy: "published_on DESC, id DESC",
  })
);

/* ------- Events / academic calendar ------- */
r.use(
  "/events",
  adminOnly,
  makeCrud({
    table: "events",
    fields: { title: "string", description: "string?", starts_on: "date", ends_on: "date?", location: "string?", status: "string?" },
    searchFields: ["title", "description", "location"],
    orderBy: "starts_on ASC",
  })
);

/* ------- Gallery images ------- */
r.use(
  "/gallery",
  adminOnly,
  makeCrud({
    table: "gallery_images",
    fields: { album: "string?", title: "string?", path: "string", position: "int?", status: "string?" },
    searchFields: ["title", "album"],
    orderBy: "position ASC, id ASC",
  })
);

/* ------- Gallery videos ------- */
r.use(
  "/videos",
  adminOnly,
  makeCrud({
    table: "gallery_videos",
    fields: { title: "string", description: "string?", url: "string", thumb: "string?", position: "int?", status: "string?" },
    searchFields: ["title", "description", "url"],
    orderBy: "position ASC, id ASC",
  })
);

/* ------- Testimonials ------- */
r.use(
  "/testimonials",
  adminOnly,
  makeCrud({
    table: "testimonials",
    fields: { name: "string", role: "string?", content: "string", rating: "int?", position: "int?", status: "string?" },
    searchFields: ["name", "content"],
    orderBy: "position ASC, id ASC",
  })
);

/* ------- Stats / highlights ------- */
r.use(
  "/stats",
  adminOnly,
  makeCrud({
    table: "site_stats",
    fields: { label: "string", value: "string", icon: "string?", position: "int?", status: "string?" },
    searchFields: ["label", "value"],
    orderBy: "position ASC, id ASC",
  })
);

/* ------- Why choose us features ------- */
r.use(
  "/features",
  adminOnly,
  makeCrud({
    table: "features",
    fields: { title: "string", description: "string?", icon: "string?", position: "int?", status: "string?" },
    searchFields: ["title", "description"],
    orderBy: "position ASC, id ASC",
  })
);

/* ------- Courses / departments ------- */
r.use(
  "/courses",
  adminOnly,
  makeCrud({
    table: "courses",
    fields: { name: "string", short_desc: "string?", long_desc: "string?", icon: "string?", image: "string?", position: "int?", status: "string?" },
    searchFields: ["name", "short_desc", "long_desc"],
    orderBy: "position ASC, id ASC",
  })
);

/* ------- Director / Principal messages ------- */
r.use(
  "/messages",
  adminOnly,
  makeCrud({
    table: "messages",
    fields: { type: "string?", name: "string", designation: "string?", content: "string", image: "string?", position: "int?", status: "string?" },
    searchFields: ["name", "content"],
    orderBy: "position ASC, id ASC",
  })
);

/* ------- Facilities ------- */
r.use(
  "/facilities",
  adminOnly,
  makeCrud({
    table: "facilities",
    fields: { title: "string", description: "string?", icon: "string?", position: "int?", status: "string?" },
    searchFields: ["title", "description"],
    orderBy: "position ASC, id ASC",
  })
);

/* ------- Digital library publications ------- */
r.use(
  "/library",
  adminOnly,
  makeCrud({
    table: "digital_library",
    fields: { title: "string", description: "string?", category: "string?", file_path: "string?", file_size: "string?", status: "string?" },
    searchFields: ["title", "description", "category"],
    orderBy: "id DESC",
  })
);

/* ------- Important links ------- */
r.use(
  "/links",
  adminOnly,
  makeCrud({
    table: "important_links",
    fields: { label: "string", url: "string", position: "int?", status: "string?" },
    searchFields: ["label", "url"],
    orderBy: "position ASC, id ASC",
  })
);

/* ------- Contact inbox ------- */
r.use(
  "/contact-messages",
  adminOnly,
  makeCrud({
    table: "contact_messages",
    fields: { name: "string", phone: "string?", email: "string?", subject: "string?", message: "string", status: "string?" },
    searchFields: ["name", "phone", "email", "subject", "message"],
    orderBy: "created_at DESC",
  })
);

/* ------- Pages (About / History / Mission...) ------- */
r.use(
  "/pages",
  adminOnly,
  makeCrud({
    table: "pages",
    fields: { slug: "string", title: "string", subtitle: "string?", content: "string?", meta_title: "string?", meta_desc: "string?", status: "string?" },
    searchFields: ["slug", "title"],
    orderBy: "id ASC",
    beforeUpdate: async (data, existing, req) => {
      db.prepare("UPDATE pages SET updated_at = datetime('now') WHERE id = ?").run(existing.id);
    },
  })
);

/* ------- Menus (header / footer) ------- */
r.use(
  "/menus",
  adminOnly,
  makeCrud({
    table: "menus",
    fields: { area: "string", parent_id: "int?", label: "string", url: "string", position: "int?", status: "string?", target: "string?" },
    searchFields: ["label", "url"],
    orderBy: "area ASC, position ASC, id ASC",
  })
);

/* ------- Media library ------- */
r.get(
  "/media",
  adminOnly,
  wrap(async (req, res) => {
    const rows = db.prepare("SELECT * FROM media ORDER BY id DESC LIMIT 200").all();
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/media",
  adminOnly,
  (req, res, next) => {
    upload.array("file", 6)(req, res, (err) => (err ? res.status(400).json({ error: err.message }) : next()));
  },
  wrap(async (req, res) => {
    const files = req.files || [];
    if (!files.length) return res.status(400).json({ error: "No files uploaded" });
    const saved = [];
    for (const file of files) {
      const kind = /\.(jpg|jpeg|png|webp|gif)$/i.test(file.filename) ? "image" : "file";
      const info = db
        .prepare("INSERT INTO media(kind, filename, path, alt, caption, uploaded_by) VALUES (?,?,?,?,?,?)")
        .run(kind, file.originalname, uploadedPath(file), req.body.alt || null, req.body.caption || null, req.user.id);
      saved.push(db.prepare("SELECT * FROM media WHERE id = ?").get(info.lastInsertRowid));
    }
    audit(req, "UPLOAD", "media", null, { count: saved.length });
    res.status(201).json(saved);
  })
);

r.delete(
  "/media/:id",
  adminOnly,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const row = db.prepare("SELECT * FROM media WHERE id = ?").get(id);
    if (!row) return res.status(404).json({ error: "Not found" });
    db.prepare("DELETE FROM media WHERE id = ?").run(id);
    audit(req, "DELETE", "media", id, row);
    res.json({ ok: true });
  })
);

/* ------- Site settings (KV) ------- */
const SETTING_KEYS = [
  "school_name", "school_tagline", "school_address", "school_phone", "school_whatsapp",
  "school_email", "school_facebook", "school_instagram", "school_youtube", "school_twitter",
  "logo_path", "favicon_path", "map_embed", "footer_tagline", "footer_quote",
  "meta_title", "meta_description", "admission_requirements", "admit_instructions",
  "principal_name", "director_name", "currency_symbol", "school_bank_details",
  "sms_provider", "sms_api_key", "sms_sender", "email_from", "whatsapp_api_key",
];

r.get(
  "/settings",
  adminOnly,
  wrap(async (req, res) => {
    const all = getSettings();
    const out = {};
    for (const k of SETTING_KEYS) out[k] = all[k] ?? "";
    out._extra = Object.fromEntries(Object.entries(all).filter(([k]) => !SETTING_KEYS.includes(k)));
    res.json(out);
  })
);

r.put(
  "/settings",
  adminOnly,
  wrap(async (req, res) => {
    const body = req.body || {};
    let count = 0;
    for (const [k, v] of Object.entries(body)) {
      if (k === "_extra") continue;
      if (!/^[a-z0-9_]+$/i.test(k)) continue;
      setSetting(k, v);
      count++;
    }
    audit(req, "UPDATE", "settings", null, { count });
    res.json({ ok: true, count });
  })
);

/* ------- Uploads for CMS (logo, gallery, attachments...) ------- */
r.post(
  "/upload",
  adminOnly,
  (req, res, next) => {
    req.uploadTarget = "cms"; // public content → photos/, never login-gated docs/
    upload.array("file", 6)(req, res, (err) => (err ? res.status(400).json({ error: err.message }) : next()));
  },
  wrap(async (req, res) => {
    const files = req.files || [];
    if (!files.length) return res.status(400).json({ error: "No file uploaded" });
    res.status(201).json(files.map((f) => ({ path: uploadedPath(f), name: f.originalname, size: f.size })));
  })
);

/* ------- SEO per-route meta ------- */
r.get(
  "/seo",
  adminOnly,
  wrap(async (req, res) => {
    const pages = db.prepare("SELECT slug, meta_title, meta_desc, title FROM pages").all();
    const settings = getSettings();
    res.json({ pages, meta_title: settings.meta_title || "", meta_description: settings.meta_description || "" });
  })
);

export default r;
