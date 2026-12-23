import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, "..");
export const DATA_DIR = path.join(__dirname, "data");
export const UPLOAD_DIR = path.join(ROOT, "server", "uploads");

for (const d of [DATA_DIR, UPLOAD_DIR, path.join(UPLOAD_DIR, "photos"), path.join(UPLOAD_DIR, "docs"), path.join(UPLOAD_DIR, "library"), path.join(UPLOAD_DIR, "seed")]) {
  fs.mkdirSync(d, { recursive: true });
}

export const db = new Database(path.join(DATA_DIR, "school.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export function initSchema() {
  const sql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  db.exec(sql);
}

export function getSetting(key, fallback = "") {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key);
  return row ? row.value : fallback;
}

export function setSetting(key, value) {
  db.prepare(
    "INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, String(value));
}

export function getSettings(prefix = "") {
  const rows = prefix
    ? db.prepare("SELECT key, value FROM settings WHERE key LIKE ?").all(prefix + "%")
    : db.prepare("SELECT key, value FROM settings").all();
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export function currentSession() {
  return db.prepare("SELECT * FROM academic_sessions WHERE is_current = 1 AND status = 'active' LIMIT 1").get();
}

export function nextNumber(table, column, prefix, pad = 4) {
  const row = db.prepare(`SELECT ${column} AS v FROM ${table} WHERE ${column} LIKE ? ORDER BY id DESC LIMIT 1`).get(prefix + "%");
  if (!row) return prefix + String(1).padStart(pad, "0");
  const n = parseInt(String(row.v).replace(/\D/g, ""), 10);
  const next = (isNaN(n) ? 0 : n) + 1;
  return prefix + String(next).padStart(pad, "0");
}

export function paginate(query, countQuery, params = [], page = 1, limit = 20) {
  page = Math.max(1, parseInt(page, 10) || 1);
  limit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const total = db.prepare(countQuery).get(...params)?.total ?? 0;
  const rows = db.prepare(query + " LIMIT ? OFFSET ?").all(...params, limit, (page - 1) * limit);
  return { rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}
