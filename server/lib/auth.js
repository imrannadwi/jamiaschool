import crypto from "node:crypto";
import { db, getSetting } from "../db.js";

const SESSION_HOURS = 12;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const calc = crypto.scryptSync(password, salt, 64);
  const expect = Buffer.from(hash, "hex");
  return calc.length === expect.length && crypto.timingSafeEqual(calc, expect);
}

export function createSession(userId, ip, userAgent) {
  const token = crypto.randomBytes(32).toString("hex");
  const csrf = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const expires = new Date(Date.now() + SESSION_HOURS * 3600 * 1000).toISOString();
  db.prepare(
    "INSERT INTO sessions(token_hash, user_id, csrf_token, ip, user_agent, expires_at) VALUES (?,?,?,?,?,?)"
  ).run(tokenHash, userId, csrf, ip || "", (userAgent || "").slice(0, 300), expires);
  return { token, csrf };
}

export function getSessionUser(token) {
  if (!token) return null;
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const row = db
    .prepare(
      `SELECT s.token_hash, s.csrf_token, s.expires_at, u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now') AND u.status = 'active'`
    )
    .get(tokenHash);
  return row || null;
}

export function destroySession(token) {
  if (!token) return;
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
}

export function pruneSessions() {
  db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run();
}

export function parseCookies(req) {
  const out = {};
  const header = req.headers.cookie;
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx > -1) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function setCookie(res, name, value, opts = {}) {
  const bits = [`${name}=${encodeURIComponent(value)}`, "Path=/", "SameSite=Lax", "HttpOnly"];
  if (opts.maxAge) bits.push(`Max-Age=${opts.maxAge}`);
  if (opts.secure) bits.push("Secure");
  const prev = res.getHeader("Set-Cookie");
  const cur = Array.isArray(prev) ? prev : prev ? [prev] : [];
  cur.push(bits.join("; "));
  res.setHeader("Set-Cookie", cur);
}

export function logActivity(userId, userName, role, action, entity, entityId, details, ip) {
  db.prepare(
    `INSERT INTO activity_logs(user_id, user_name, role, action, entity, entity_id, details, ip)
     VALUES (?,?,?,?,?,?,?,?)`
  ).run(userId ?? null, userName || "", role || "", action, entity || "", entityId ?? null, details ? JSON.stringify(details).slice(0, 2000) : null, ip || "");
}

export function notify({ userId = null, role = null, title, body = "", channel = "in_app", refType = null, refId = null }) {
  db.prepare(
    `INSERT INTO notifications(user_id, role, title, body, channel, ref_type, ref_id, status, sent_at)
     VALUES (?,?,?,?,?,?,?,?, CASE WHEN ? = 'in_app' THEN datetime('now') ELSE NULL END)`
  ).run(userId, role, title, body, channel, refType, refId, channel === "in_app" ? "sent" : "queued", channel);
}

const ROLE_HOME = {
  admin: "/admin",
  teacher: "/dashboard",
  student: "/dashboard",
  parent: "/dashboard",
  accountant: "/dashboard",
  admission_staff: "/dashboard",
  staff: "/dashboard",
};

export function roleHome(role) {
  return ROLE_HOME[role] || "/dashboard";
}

export { SESSION_HOURS };
