import { Router } from "express";
import { db, getSetting } from "../db.js";
import {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  parseCookies,
  setCookie,
  logActivity,
  SESSION_HOURS,
} from "../lib/auth.js";
import { publicUser, requireAuth, wrap, loadUser, audit } from "../lib/middleware.js";
import { validate } from "../lib/validate.js";
import { notify } from "../lib/auth.js";

const r = Router();

r.post(
  "/login",
  wrap(async (req, res) => {
    const { username, password } = validate({ username: "string", password: "string" }, req.body);
    const user = db.prepare("SELECT * FROM users WHERE (username = ? OR email = ?) AND status = 'active'").get(username, username.toLowerCase());
    if (!user || !verifyPassword(password, user.password_hash)) {
      logActivity(null, username, "", "LOGIN_FAILED", "user", null, { username }, req.ip);
      return res.status(401).json({ error: "Invalid username or password" });
    }
    const { token, csrf } = createSession(user.id, req.ip, req.headers["user-agent"]);
    setCookie(res, "sid", token, { maxAge: SESSION_HOURS * 3600 });
    db.prepare("UPDATE users SET last_login = datetime('now') WHERE id = ?").run(user.id);
    logActivity(user.id, user.display_name, user.role, "LOGIN", "user", user.id, null, req.ip);
    notify({ userId: user.id, title: "New login detected", body: `Login from ${req.ip || "unknown device"}`, channel: "in_app" });
    res.json({ user: publicUser({ ...user, csrf_token: csrf }), home: user.role === "admin" ? "/admin" : "/dashboard" });
  })
);

r.post(
  "/logout",
  wrap(async (req, res) => {
    const token = parseCookies(req).sid;
    if (token) {
      const u = loadUser(req);
      if (u) logActivity(u.id, u.display_name, u.role, "LOGOUT", "user", u.id, null, req.ip);
      destroySession(token);
    }
    setCookie(res, "sid", "", { maxAge: 0 });
    res.json({ ok: true });
  })
);

r.get(
  "/me",
  wrap(async (req, res) => {
    const u = loadUser(req);
    if (!u) return res.json({ user: null });
    // enrich profile info
    let profile = null;
    if (u.ref_type === "student" && u.ref_id) {
      profile = db
        .prepare(
          `SELECT s.*, c.name AS class_name, sec.name AS section_name FROM students s
           LEFT JOIN classes c ON c.id = s.class_id LEFT JOIN sections sec ON sec.id = s.section_id WHERE s.id = ?`
        )
        .get(u.ref_id);
    } else if (u.ref_type === "staff" && u.ref_id) {
      profile = db.prepare("SELECT * FROM staff WHERE id = ?").get(u.ref_id);
    } else if (u.ref_type === "guardian" && u.ref_id) {
      const g = db.prepare("SELECT * FROM guardians WHERE id = ?").get(u.ref_id);
      if (g) {
        const kids = db
          .prepare(
            `SELECT s.*, c.name AS class_name, sec.name AS section_name FROM students s
             LEFT JOIN classes c ON c.id = s.class_id LEFT JOIN sections sec ON sec.id = s.section_id
             WHERE s.id IN (SELECT student_id FROM guardians WHERE user_id = ?)`
          )
          .all(u.id);
        profile = { guardian: g, children: kids };
      }
    }
    res.json({ user: publicUser(u), profile });
  })
);

r.post(
  "/change-password",
  requireAuth(),
  wrap(async (req, res) => {
    const { old_password, new_password } = validate({ old_password: "string", new_password: "string" }, req.body);
    if (new_password.length < 6) return res.status(400).json({ error: "New password must be at least 6 characters" });
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    if (!verifyPassword(old_password, user.password_hash)) return res.status(400).json({ error: "Current password is incorrect" });
    db.prepare("UPDATE users SET password_hash = ?, must_change = 0 WHERE id = ?").run(hashPassword(new_password), user.id);
    audit(req, "CHANGE_PASSWORD", "user", user.id);
    res.json({ ok: true, message: "Password updated successfully" });
  })
);

export default r;
