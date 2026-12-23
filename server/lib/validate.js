import { HttpError } from "./middleware.js";

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/**
 * Validate req.body against a schema spec.
 * spec: { field: "string" | "string?" | "number" | "number?" | "email" | "email?" | "date?" | "int" | "int?" | "phone?" }
 * "?" suffix = optional. Throws400 HttpError listing problems.
 */
export function validate(spec, body) {
  const out = {};
  const errors = [];
  for (const [field, type] of Object.entries(spec)) {
    const optional = type.endsWith("?");
    const base = optional ? type.slice(0, -1) : type;
    let value = body?.[field];
    if (value === undefined || value === null || value === "") {
      if (optional) {
        out[field] = value === undefined ? null : value === "" ? null : value;
        continue;
      }
      errors.push(`${field} is required`);
      continue;
    }
    switch (base) {
      case "string":
        if (typeof value !== "string") errors.push(`${field} must be text`);
        else {
          value = value.trim();
          if (!value && !optional) errors.push(`${field} is required`);
          out[field] = value.slice(0, 5000);
        }
        break;
      case "text":
        out[field] = String(value).slice(0, 20000);
        break;
      case "number": {
        const n = Number(value);
        if (isNaN(n)) errors.push(`${field} must be a number`);
        else out[field] = n;
        break;
      }
      case "int": {
        const n = parseInt(value, 10);
        if (isNaN(n)) errors.push(`${field} must be a whole number`);
        else out[field] = n;
        break;
      }
      case "email":
        if (!isEmail(String(value))) errors.push(`${field} must be a valid email`);
        else out[field] = String(value).toLowerCase().trim();
        break;
      case "date":
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) errors.push(`${field} must be YYYY-MM-DD`);
        else out[field] = value;
        break;
      case "phone":
        if (!/^[+\d][\d\s-]{7,15}$/.test(String(value))) errors.push(`${field} must be a valid phone number`);
        else out[field] = String(value).trim();
        break;
      case "enum": {
        const allowed = (body.__allowed && body.__allowed[field]) || spec[`__${field}`];
        break;
      }
      default:
        out[field] = value;
    }
  }
  if (errors.length) throw new HttpError(400, errors.join("; "));
  return out;
}

export function enumVal(value, allowed, field) {
  if (!allowed.includes(value)) throw new HttpError(400, `${field} must be one of: ${allowed.join(", ")}`);
  return value;
}

export function assertExists(table, id, label = "Record") {
  const row = dbGet(table, id);
  if (!row) throw new HttpError(404, `${label} not found`);
  return row;
}

import { db } from "../db.js";
function dbGet(table, id) {
  const safe = table.replace(/[^a-z_]/gi, "");
  return db.prepare(`SELECT * FROM ${safe} WHERE id = ?`).get(id);
}

export function intParam(v) {
  const n = parseInt(v, 10);
  if (isNaN(n) || n <= 0) throw new HttpError(400, "Invalid id");
  return n;
}
