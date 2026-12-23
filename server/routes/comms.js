import { Router } from "express";
import { db } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { validate, intParam } from "../lib/validate.js";
import { notify } from "../lib/auth.js";

const r = Router();

/* ---------- internal messages ---------- */
r.get(
  "/messages",
  requireAuth(),
  wrap(async (req, res) => {
    const box = req.query.box === "sent" ? "sent" : "inbox";
    const rows =
      box === "sent"
        ? db
            .prepare(
              `SELECT m.*, u.display_name AS receiver_name FROM messages_internal m
               JOIN users u ON u.id = m.receiver_id WHERE m.sender_id = ? ORDER BY m.id DESC LIMIT 100`
            )
            .all(req.user.id)
        : db
            .prepare(
              `SELECT m.*, u.display_name AS sender_name FROM messages_internal m
               JOIN users u ON u.id = m.sender_id WHERE m.receiver_id = ? ORDER BY m.id DESC LIMIT 100`
            )
            .all(req.user.id);
    const unread = db.prepare("SELECT COUNT(*) AS c FROM messages_internal WHERE receiver_id=? AND read_at IS NULL").get(req.user.id).c;
    res.json({ rows, total: rows.length, page: 1, pages: 1, unread });
  })
);

r.post(
  "/messages",
  requireAuth(),
  wrap(async (req, res) => {
    const d = validate({ receiver_id: "int", subject: "string?", body: "string" }, req.body);
    if (d.receiver_id === req.user.id) return res.status(400).json({ error: "You cannot message yourself" });
    const receiver = db.prepare("SELECT id, role FROM users WHERE id=? AND status='active'").get(d.receiver_id);
    if (!receiver) return res.status(404).json({ error: "Recipient not found" });
    const info = db.prepare("INSERT INTO messages_internal(sender_id, receiver_id, subject, body) VALUES (?,?,?,?)").run(req.user.id, d.receiver_id, d.subject || null, d.body);
    notify({ userId: d.receiver_id, title: `New message from ${req.user.display_name}`, body: d.subject || d.body.slice(0, 80), channel: "in_app", refType: "message", refId: info.lastInsertRowid });
    audit(req, "SEND_MESSAGE", "messages_internal", info.lastInsertRowid, { to: d.receiver_id });
    res.status(201).json({ ok: true });
  })
);

r.post(
  "/messages/:id/read",
  requireAuth(),
  wrap(async (req, res) => {
    db.prepare("UPDATE messages_internal SET read_at=datetime('now') WHERE id=? AND receiver_id=?").run(intParam(req.params.id), req.user.id);
    res.json({ ok: true });
  })
);

/* recipients list for composing */
r.get(
  "/messages/recipients",
  requireAuth(),
  wrap(async (req, res) => {
    const rows = db.prepare("SELECT id, display_name, role FROM users WHERE status='active' AND id != ? ORDER BY display_name").all(req.user.id);
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

/* ---------- complaints / feedback ---------- */
r.get(
  "/complaints",
  requireAuth(),
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.user.role !== "admin") {
      where.push("(user_id = ? OR applicant IS NULL)");
      params.push(req.user.id);
    }
    if (req.query.status) { where.push("c.status = ?"); params.push(req.query.status); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const rows = db
      .prepare(
        `SELECT c.*, u.display_name AS user_name FROM complaints c LEFT JOIN users u ON u.id=c.user_id
         ${whereSql} ORDER BY c.id DESC LIMIT 200`
      )
      .all(...params);
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/complaints",
  requireAuth(),
  wrap(async (req, res) => {
    const d = validate({ subject: "string", body: "string", category: "string?", applicant: "string?" }, req.body);
    const info = db
      .prepare("INSERT INTO complaints(user_id, applicant, category, subject, body) VALUES (?,?,?,?,?)")
      .run(req.user.id, d.applicant || req.user.display_name, d.category || "General", d.subject, d.body);
    notify({ role: "admin", title: `New complaint: ${d.subject}`, body: d.body.slice(0, 120), channel: "in_app", refType: "complaint", refId: info.lastInsertRowid });
    audit(req, "CREATE", "complaints", info.lastInsertRowid, d);
    res.status(201).json({ ok: true, id: info.lastInsertRowid });
  })
);

r.put(
  "/complaints/:id",
  requireAuth("admin"),
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ status: "string?", response: "string?", assigned_to: "int?" }, req.body);
    const allowed = ["open", "in_progress", "resolved", "rejected"];
    if (d.status && !allowed.includes(d.status)) return res.status(400).json({ error: "Invalid status" });
    db.prepare(
      `UPDATE complaints SET status=COALESCE(?,status), response=COALESCE(?,response), assigned_to=COALESCE(?,assigned_to), updated_at=datetime('now') WHERE id=?`
    ).run(d.status || null, d.response || null, d.assigned_to || null, id);
    const c = db.prepare("SELECT * FROM complaints WHERE id=?").get(id);
    if (c?.user_id && d.status) notify({ userId: c.user_id, title: `Complaint ${d.status}`, body: d.response || c.subject, channel: "in_app", refType: "complaint", refId: id });
    audit(req, "UPDATE", "complaints", id, d);
    res.json(c);
  })
);

/* ---------- notifications ---------- */
r.get(
  "/notifications",
  requireAuth(),
  wrap(async (req, res) => {
    const mine = db
      .prepare(
        `SELECT * FROM notifications
         WHERE (user_id = ?) OR (user_id IS NULL AND role = ?)
         ORDER BY id DESC LIMIT 50`
      )
      .all(req.user.id, req.user.role);
    const unread = db
      .prepare(
        `SELECT COUNT(*) AS c FROM notifications
         WHERE ((user_id = ? AND read_at IS NULL) OR (user_id IS NULL AND role = ? AND read_at IS NULL))`
      )
      .get(req.user.id, req.user.role).c;
    res.json({ rows: mine, total: mine.length, page: 1, pages: 1, unread });
  })
);

r.post(
  "/notifications/read",
  requireAuth(),
  wrap(async (req, res) => {
    db.prepare(
      `UPDATE notifications SET read_at = datetime('now')
       WHERE read_at IS NULL AND ((user_id = ?) OR (user_id IS NULL AND role = ?))`
    ).run(req.user.id, req.user.role);
    res.json({ ok: true });
  })
);

/* admin: broadcast notification (in_app + queued SMS/email/whatsapp log) */
r.post(
  "/notifications/broadcast",
  requireAuth("admin"),
  wrap(async (req, res) => {
    const d = validate({ title: "string", body: "string?", role: "string?", channel: "string?" }, req.body);
    const channel = d.channel || "in_app";
    if (!["in_app", "sms", "email", "whatsapp"].includes(channel)) return res.status(400).json({ error: "Invalid channel" });
    const info = db
      .prepare("INSERT INTO notifications(user_id, role, title, body, channel, status) VALUES (NULL,?,?,?,?,?)")
      .run(d.role || null, d.title, d.body || null, channel, channel === "in_app" ? "sent" : "queued");
    if (channel !== "in_app") {
      // integration point: provider API keys live in settings (sms_api_key etc.)
      db.prepare("UPDATE notifications SET status='sent', sent_at=datetime('now') WHERE id=?").run(info.lastInsertRowid);
    }
    audit(req, "BROADCAST", "notifications", info.lastInsertRowid, d);
    res.status(201).json({ ok: true, queued: channel !== "in_app" });
  })
);

/* contact inbox status is under cms; here: quick stats */
r.get(
  "/stats",
  requireAuth(),
  wrap(async (req, res) => {
    res.json({
      unreadMessages: db.prepare("SELECT COUNT(*) AS c FROM messages_internal WHERE receiver_id=? AND read_at IS NULL").get(req.user.id).c,
      notifications: db.prepare("SELECT COUNT(*) AS c FROM notifications WHERE (user_id=? OR (user_id IS NULL AND role=?))").get(req.user.id, req.user.role).c,
      openComplaints: db.prepare("SELECT COUNT(*) AS c FROM complaints WHERE status IN ('open','in_progress')").get().c,
    });
  })
);

export default r;
