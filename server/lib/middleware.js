import { db } from "../db.js";
import { getSessionUser, parseCookies, logActivity } from "./auth.js";

export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    role: u.role,
    username: u.username,
    display_name: u.display_name,
    email: u.email,
    phone: u.phone,
    ref_type: u.ref_type,
    ref_id: u.ref_id,
    csrf_token: u.csrf_token,
    last_login: u.last_login,
  };
}

export function loadUser(req) {
  const token = parseCookies(req).sid;
  const u = getSessionUser(token);
  return u ? { ...u, token } : null;
}

export function requireAuth(...roles) {
  return (req, res, next) => {
    const user = loadUser(req);
    if (!user) return res.status(401).json({ error: "Authentication required" });
    if (roles.length && !roles.includes(user.role)) {
      return res.status(403).json({ error: "You don't have permission for this action" });
    }
    req.user = user;
    const method = req.method.toUpperCase();
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      const sent = req.headers["x-csrf-token"];
      if (!sent || sent !== user.csrf_token) {
        return res.status(403).json({ error: "Invalid or missing CSRF token. Please refresh and try again." });
      }
    }
    next();
  };
}

export function audit(req, action, entity, entityId, details) {
  const u = req.user;
  logActivity(u?.id, u?.display_name, u?.role, action, entity, entityId, details, req.ip);
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function wrap(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
