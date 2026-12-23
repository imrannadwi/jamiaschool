import { Router } from "express";
import { db } from "../db.js";
import { wrap, audit } from "../lib/middleware.js";
import { validate, intParam } from "../lib/validate.js";

/**
 * Generic resource CRUD with pagination, search, sorting, validation and audit logs.
 * Every admin module that is a plain master-data table gets wired through this —
 * real SQL reads/writes, no frontend-only simulation.
 */
export function makeCrud({
  table,
  prefix = "",
  fields, // validate() spec for POST/PUT
  updateFields, // optional stricter/looser spec for PUT (defaults to fields)
  searchFields = [], // columns for ?q=
  orderBy = "id DESC",
  roles = ["admin"],
  searchable = true,
  beforeInsert,
  beforeUpdate,
  afterInsert,
  afterUpdate,
  afterDelete,
  select = "*",
  listSelect,
  listJoins = "",
  listWhere = "",
  maxLimit = 100,
}) {
  const r = Router();

  r.get(
    "/",
    wrap(async (req, res) => {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(maxLimit, Math.max(1, parseInt(req.query.limit, 10) || 20));
      const params = [];
      let where = [];
      if (listWhere) where.push(`(${listWhere})`);
      if (searchable && req.query.q && searchFields.length) {
        where.push(`(${searchFields.map((f) => `${f} LIKE ?`).join(" OR ")})`);
        for (let i = 0; i < searchFields.length; i++) params.push(`%${req.query.q}%`);
      }
      // extra exact filters: ?status=active&tag=Exam etc.
      for (const [k, v] of Object.entries(req.query)) {
        if (k.startsWith("f_")) {
          const col = k.slice(2).replace(/[^a-z_]/gi, "");
          if (col) {
            where.push(`${col} = ?`);
            params.push(v);
          }
        }
      }
      const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
      const total = db.prepare(`SELECT COUNT(*) AS total FROM ${table} ${listJoins} ${whereSql}`).get(...params).total;
      const base = listSelect || `${table}.*`;
      const rows = db
        .prepare(`SELECT ${base} FROM ${table} ${listJoins} ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
        .all(...params, limit, (page - 1) * limit);
      res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
    })
  );

  r.get(
    "/:id",
    wrap(async (req, res) => {
      const row = db.prepare(`SELECT ${select} FROM ${table} WHERE id = ?`).get(intParam(req.params.id));
      if (!row) return res.status(404).json({ error: "Record not found" });
      res.json(row);
    })
  );

  r.post(
    "/",
    wrap(async (req, res) => {
      const data = validate(fields, req.body);
      if (beforeInsert) await beforeInsert(data, req);
      const cols = Object.keys(data);
      const info = db
        .prepare(`INSERT INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`)
        .run(...cols.map((c) => (data[c] === undefined ? null : data[c])));
      const id = info.lastInsertRowid;
      if (afterInsert) await afterInsert(id, data, req);
      audit(req, "CREATE", table, id, data);
      res.status(201).json(db.prepare(`SELECT ${select} FROM ${table} WHERE id = ?`).get(id));
    })
  );

  r.put(
    "/:id",
    wrap(async (req, res) => {
      const id = intParam(req.params.id);
      const existing = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
      if (!existing) return res.status(404).json({ error: "Record not found" });
      const data = validate(updateFields || fields, { ...existing, ...req.body });
      if (beforeUpdate) await beforeUpdate(data, existing, req);
      const cols = Object.keys(data);
      db.prepare(`UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`).run(
        ...cols.map((c) => (data[c] === undefined ? null : data[c])),
        id
      );
      if (afterUpdate) await afterUpdate(id, data, existing, req);
      audit(req, "UPDATE", table, id, data);
      res.json(db.prepare(`SELECT ${select} FROM ${table} WHERE id = ?`).get(id));
    })
  );

  r.delete(
    "/:id",
    wrap(async (req, res) => {
      const id = intParam(req.params.id);
      const existing = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
      if (!existing) return res.status(404).json({ error: "Record not found" });
      db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
      if (afterDelete) await afterDelete(existing, req);
      audit(req, "DELETE", table, id, existing);
      res.json({ ok: true });
    })
  );

  return r;
}

/** Attach a crud router under a path with role protection */
export function mount(app, path, router, ...mw) {
  app.use(path, ...mw, router);
}
