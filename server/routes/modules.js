import { Router } from "express";
import { db } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { validate, intParam } from "../lib/validate.js";
import { notify } from "../lib/auth.js";

const r = Router();
const adminRole = requireAuth("admin");
const staffRole = requireAuth("admin", "teacher", "staff");

/* ================= LIBRARY ================= */
r.get(
  "/books",
  staffRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.q) { where.push("(title LIKE ? OR author LIKE ? OR isbn LIKE ?)"); const q = `%${req.query.q}%`; params.push(q, q, q); }
    if (req.query.category) { where.push("category = ?"); params.push(req.query.category); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
    const total = db.prepare(`SELECT COUNT(*) AS t FROM books ${whereSql}`).get(...params).t;
    const rows = db.prepare(`SELECT * FROM books ${whereSql} ORDER BY title COLLATE NOCASE LIMIT ? OFFSET ?`).all(...params, limit, (page - 1) * limit);
    res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

r.post(
  "/books",
  adminRole,
  wrap(async (req, res) => {
    const d = validate({ title: "string", author: "string?", isbn: "string?", category: "string?", copies_total: "int?", rack: "string?" }, req.body);
    const copies = d.copies_total || 1;
    const info = db
      .prepare("INSERT INTO books(title, author, isbn, category, copies_total, copies_available, rack) VALUES (?,?,?,?,?,?,?)")
      .run(d.title, d.author || null, d.isbn || null, d.category || "General", copies, copies, d.rack || null);
    audit(req, "CREATE", "books", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM books WHERE id=?").get(info.lastInsertRowid));
  })
);

r.put(
  "/books/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ title: "string?", author: "string?", isbn: "string?", category: "string?", rack: "string?", status: "string?", copies_total: "int?" }, req.body);
    const cols = Object.keys(d).filter((k) => d[k] !== undefined);
    if (cols.length) db.prepare(`UPDATE books SET ${cols.map((c) => `${c}=?`).join(",")} WHERE id=?`).run(...cols.map((c) => d[c]), id);
    audit(req, "UPDATE", "books", id, d);
    res.json(db.prepare("SELECT * FROM books WHERE id=?").get(id));
  })
);

r.delete(
  "/books/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const issued = db.prepare("SELECT COUNT(*) AS c FROM book_issues WHERE book_id=? AND status='issued'").get(id).c;
    if (issued > 0) return res.status(400).json({ error: "Book has active issues" });
    db.prepare("DELETE FROM books WHERE id=?").run(id);
    audit(req, "DELETE", "books", id);
    res.json({ ok: true });
  })
);

r.post(
  "/issues",
  staffRole,
  wrap(async (req, res) => {
    const d = validate({ book_id: "int", member_type: "string?", member_id: "int", due_on: "date" }, req.body);
    const book = db.prepare("SELECT * FROM books WHERE id=?").get(d.book_id);
    if (!book) return res.status(404).json({ error: "Book not found" });
    if (book.copies_available <= 0) return res.status(400).json({ error: "No copies available" });
    const memberType = d.member_type || "student";
    const member = db.prepare(memberType === "student" ? "SELECT id, first_name FROM students WHERE id=?" : "SELECT id, name FROM staff WHERE id=?").get(d.member_id);
    if (!member) return res.status(404).json({ error: "Member not found" });
    const info = db.prepare("INSERT INTO book_issues(book_id, member_type, member_id, due_on) VALUES (?,?,?,?)").run(d.book_id, memberType, d.member_id, d.due_on);
    db.prepare("UPDATE books SET copies_available = copies_available - 1 WHERE id=?").run(d.book_id);
    audit(req, "ISSUE_BOOK", "book_issues", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM book_issues WHERE id=?").get(info.lastInsertRowid));
  })
);

r.get(
  "/issues",
  staffRole,
  wrap(async (req, res) => {
    const where = req.query.status ? "WHERE i.status = ?" : "";
    const params = req.query.status ? [req.query.status] : [];
    const rows = db
      .prepare(
        `SELECT i.*, b.title AS book_title,
           CASE WHEN i.member_type='student' THEN (SELECT first_name || ' ' || COALESCE(last_name,'') FROM students WHERE id=i.member_id)
                ELSE (SELECT name FROM staff WHERE id=i.member_id) END AS member_name
         FROM book_issues i JOIN books b ON b.id = i.book_id
         ${where} ORDER BY i.id DESC LIMIT 300`
      )
      .all(...params);
    // auto-mark overdue
    db.prepare("UPDATE book_issues SET status='overdue' WHERE status='issued' AND due_on < date('now') AND returned_on IS NULL").run();
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/issues/:id/return",
  staffRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const issue = db.prepare("SELECT * FROM book_issues WHERE id=?").get(id);
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    if (issue.status === "returned") return res.status(400).json({ error: "Already returned" });
    const fine = Math.max(0, Math.floor((Date.now() - new Date(issue.due_on).getTime()) / 86400000)) * 2;
    db.prepare("UPDATE book_issues SET returned_on=date('now'), status='returned', fine=? WHERE id=?").run(fine, id);
    db.prepare("UPDATE books SET copies_available = copies_available + 1 WHERE id=?").run(issue.book_id);
    audit(req, "RETURN_BOOK", "book_issues", id, { fine });
    res.json({ ok: true, fine });
  })
);

/* ================= TRANSPORT ================= */
r.get(
  "/routes",
  staffRole,
  wrap(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT rt.*, (SELECT COUNT(*) FROM route_students WHERE route_id = rt.id AND status='active') AS student_count
         FROM routes rt ORDER BY rt.name`
      )
      .all();
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/routes",
  adminRole,
  wrap(async (req, res) => {
    const d = validate({ name: "string", vehicle_no: "string?", driver_name: "string?", driver_phone: "phone?", stops: "string?", fare_monthly: "number?", status: "string?" }, req.body);
    const info = db
      .prepare("INSERT INTO routes(name, vehicle_no, driver_name, driver_phone, stops, fare_monthly, status) VALUES (?,?,?,?,?,?,?)")
      .run(d.name, d.vehicle_no || null, d.driver_name || null, d.driver_phone || null, d.stops || null, d.fare_monthly || 0, d.status || "active");
    audit(req, "CREATE", "routes", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM routes WHERE id=?").get(info.lastInsertRowid));
  })
);

r.put(
  "/routes/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ name: "string?", vehicle_no: "string?", driver_name: "string?", driver_phone: "phone?", stops: "string?", fare_monthly: "number?", status: "string?" }, req.body);
    const cols = Object.keys(d).filter((k) => d[k] !== undefined);
    if (cols.length) db.prepare(`UPDATE routes SET ${cols.map((c) => `${c}=?`).join(",")} WHERE id=?`).run(...cols.map((c) => d[c]), id);
    audit(req, "UPDATE", "routes", id, d);
    res.json(db.prepare("SELECT * FROM routes WHERE id=?").get(id));
  })
);

r.delete(
  "/routes/:id",
  adminRole,
  wrap(async (req, res) => {
    db.prepare("DELETE FROM routes WHERE id=?").run(intParam(req.params.id));
    audit(req, "DELETE", "routes", req.params.id);
    res.json({ ok: true });
  })
);

r.post(
  "/routes/:id/students",
  adminRole,
  wrap(async (req, res) => {
    const routeId = intParam(req.params.id);
    const d = validate({ student_id: "int", pickup_point: "string?" }, req.body);
    try {
      const info = db.prepare("INSERT INTO route_students(route_id, student_id, pickup_point) VALUES (?,?,?)").run(routeId, d.student_id, d.pickup_point || null);
      audit(req, "ASSIGN_ROUTE", "route_students", info.lastInsertRowid, d);
      res.status(201).json({ ok: true });
    } catch (e) {
      res.status(400).json({ error: "Student already on this route" });
    }
  })
);

r.get(
  "/routes/:id/students",
  staffRole,
  wrap(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT rs.*, s.first_name, s.last_name, s.admission_no, c.name AS class_name
         FROM route_students rs JOIN students s ON s.id = rs.student_id
         LEFT JOIN classes c ON c.id = s.class_id
         WHERE rs.route_id = ? ORDER BY s.first_name`
      )
      .all(intParam(req.params.id));
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.delete(
  "/route-students/:id",
  adminRole,
  wrap(async (req, res) => {
    db.prepare("UPDATE route_students SET status='inactive' WHERE id=?").run(intParam(req.params.id));
    res.json({ ok: true });
  })
);

/* ================= HOSTEL ================= */
r.get(
  "/rooms",
  staffRole,
  wrap(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT rm.*, (SELECT COUNT(*) FROM hostel_allotments WHERE room_id = rm.id AND status='active') AS occupancy
         FROM hostel_rooms rm ORDER BY rm.block, rm.name`
      )
      .all();
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/rooms",
  adminRole,
  wrap(async (req, res) => {
    const d = validate({ name: "string", block: "string?", capacity: "int?", status: "string?" }, req.body);
    const info = db.prepare("INSERT INTO hostel_rooms(name, block, capacity, status) VALUES (?,?,?,?)").run(d.name, d.block || null, d.capacity || 4, d.status || "active");
    audit(req, "CREATE", "hostel_rooms", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM hostel_rooms WHERE id=?").get(info.lastInsertRowid));
  })
);

r.delete(
  "/rooms/:id",
  adminRole,
  wrap(async (req, res) => {
    db.prepare("DELETE FROM hostel_rooms WHERE id=?").run(intParam(req.params.id));
    res.json({ ok: true });
  })
);

r.post(
  "/allotments",
  adminRole,
  wrap(async (req, res) => {
    const d = validate({ room_id: "int", student_id: "int", from_date: "date?" }, req.body);
    const room = db.prepare("SELECT * FROM hostel_rooms WHERE id=?").get(d.room_id);
    if (!room) return res.status(404).json({ error: "Room not found" });
    const occ = db.prepare("SELECT COUNT(*) AS c FROM hostel_allotments WHERE room_id=? AND status='active'").get(d.room_id).c;
    if (occ >= room.capacity) return res.status(400).json({ error: "Room is full" });
    try {
      const info = db.prepare("INSERT INTO hostel_allotments(room_id, student_id, from_date) VALUES (?,?,?)").run(d.room_id, d.student_id, d.from_date || new Date().toISOString().slice(0, 10));
      audit(req, "CREATE", "hostel_allotments", info.lastInsertRowid, d);
      res.status(201).json({ ok: true });
    } catch {
      res.status(400).json({ error: "Student already allotted (active)" });
    }
  })
);

r.get(
  "/allotments",
  staffRole,
  wrap(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT ha.*, rm.name AS room_name, rm.block, s.first_name, s.last_name, s.admission_no
         FROM hostel_allotments ha JOIN hostel_rooms rm ON rm.id = ha.room_id
         JOIN students s ON s.id = ha.student_id
         ORDER BY ha.status, rm.name`
      )
      .all();
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.post(
  "/allotments/:id/leave",
  adminRole,
  wrap(async (req, res) => {
    db.prepare("UPDATE hostel_allotments SET status='left', to_date=date('now') WHERE id=?").run(intParam(req.params.id));
    audit(req, "UPDATE", "hostel_allotments", req.params.id, { status: "left" });
    res.json({ ok: true });
  })
);

/* ================= INVENTORY ================= */
r.get(
  "/inventory",
  staffRole,
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.q) { where.push("(name LIKE ? OR category LIKE ?)"); const q = `%${req.query.q}%`; params.push(q, q); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
    const total = db.prepare(`SELECT COUNT(*) AS t FROM inventory_items ${whereSql}`).get(...params).t;
    const rows = db.prepare(`SELECT * FROM inventory_items ${whereSql} ORDER BY name COLLATE NOCASE LIMIT ? OFFSET ?`).all(...params, limit, (page - 1) * limit);
    res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

r.post(
  "/inventory",
  adminRole,
  wrap(async (req, res) => {
    const d = validate({ name: "string", category: "string?", quantity: "int?", unit: "string?", unit_price: "number?", min_level: "int?", location: "string?" }, req.body);
    const info = db
      .prepare("INSERT INTO inventory_items(name, category, quantity, unit, unit_price, min_level, location) VALUES (?,?,?,?,?,?,?)")
      .run(d.name, d.category || "General", d.quantity || 0, d.unit || "pcs", d.unit_price || 0, d.min_level ?? 5, d.location || null);
    audit(req, "CREATE", "inventory_items", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM inventory_items WHERE id=?").get(info.lastInsertRowid));
  })
);

r.put(
  "/inventory/:id",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ name: "string?", category: "string?", unit: "string?", unit_price: "number?", min_level: "int?", location: "string?", status: "string?" }, req.body);
    const cols = Object.keys(d).filter((k) => d[k] !== undefined);
    if (cols.length) db.prepare(`UPDATE inventory_items SET ${cols.map((c) => `${c}=?`).join(",")} WHERE id=?`).run(...cols.map((c) => d[c]), id);
    audit(req, "UPDATE", "inventory_items", id, d);
    res.json(db.prepare("SELECT * FROM inventory_items WHERE id=?").get(id));
  })
);

r.delete(
  "/inventory/:id",
  adminRole,
  wrap(async (req, res) => {
    db.prepare("DELETE FROM inventory_items WHERE id=?").run(intParam(req.params.id));
    res.json({ ok: true });
  })
);

r.post(
  "/inventory/:id/transaction",
  adminRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = validate({ type: "string", qty: "int", reference: "string?", notes: "string?" }, req.body);
    if (!["in", "out"].includes(d.type)) return res.status(400).json({ error: "type must be in or out" });
    const item = db.prepare("SELECT * FROM inventory_items WHERE id=?").get(id);
    if (!item) return res.status(404).json({ error: "Item not found" });
    if (d.type === "out" && item.quantity < d.qty) return res.status(400).json({ error: "Insufficient quantity" });
    const tx = db.transaction(() => {
      db.prepare("INSERT INTO inventory_transactions(item_id, type, qty, reference, notes, handled_by) VALUES (?,?,?,?,?,?)").run(id, d.type, d.qty, d.reference || null, d.notes || null, req.user.id);
      db.prepare("UPDATE inventory_items SET quantity = quantity + ? WHERE id=?").run(d.type === "in" ? d.qty : -d.qty, id);
    });
    tx();
    audit(req, "INVENTORY_TX", "inventory_items", id, d);
    const updated = db.prepare("SELECT * FROM inventory_items WHERE id=?").get(id);
    res.status(201).json(updated);
  })
);

r.get(
  "/inventory/:id/transactions",
  staffRole,
  wrap(async (req, res) => {
    const rows = db.prepare("SELECT * FROM inventory_transactions WHERE item_id=? ORDER BY id DESC LIMIT 100").all(intParam(req.params.id));
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

/* ================= FINANCE (income / expenses) ================= */

r.get(
  "/income",
  requireAuth("admin", "accountant"),
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.from) { where.push("date >= ?"); params.push(req.query.from); }
    if (req.query.to) { where.push("date <= ?"); params.push(req.query.to); }
    if (req.query.category) { where.push("category = ?"); params.push(req.query.category); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
    const total = db.prepare(`SELECT COUNT(*) AS t FROM income_records ${whereSql}`).get(...params).t;
    const sum = db.prepare(`SELECT COALESCE(SUM(amount),0) AS s FROM income_records ${whereSql}`).get(...params).s;
    const rows = db.prepare(`SELECT * FROM income_records ${whereSql} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`).all(...params, limit, (page - 1) * limit);
    res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)), sum });
  })
);

r.post(
  "/income",
  requireAuth("admin", "accountant"),
  wrap(async (req, res) => {
    const d = validate({ date: "date?", category: "string", source: "string?", amount: "number", mode: "string?", reference: "string?", notes: "string?" }, req.body);
    if (d.amount <= 0) return res.status(400).json({ error: "Amount must be positive" });
    const info = db
      .prepare("INSERT INTO income_records(date, category, source, amount, mode, reference, notes, entered_by) VALUES (?,?,?,?,?,?,?,?)")
      .run(d.date || new Date().toISOString().slice(0, 10), d.category, d.source || null, d.amount, d.mode || "cash", d.reference || null, d.notes || null, req.user.id);
    audit(req, "CREATE", "income_records", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM income_records WHERE id=?").get(info.lastInsertRowid));
  })
);

r.delete(
  "/income/:id",
  adminRole,
  wrap(async (req, res) => {
    db.prepare("DELETE FROM income_records WHERE id=?").run(intParam(req.params.id));
    audit(req, "DELETE", "income_records", req.params.id);
    res.json({ ok: true });
  })
);

r.get(
  "/expenses",
  requireAuth("admin", "accountant"),
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.from) { where.push("date >= ?"); params.push(req.query.from); }
    if (req.query.to) { where.push("date <= ?"); params.push(req.query.to); }
    if (req.query.category) { where.push("category = ?"); params.push(req.query.category); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
    const total = db.prepare(`SELECT COUNT(*) AS t FROM expense_records ${whereSql}`).get(...params).t;
    const sum = db.prepare(`SELECT COALESCE(SUM(amount),0) AS s FROM expense_records ${whereSql}`).get(...params).s;
    const rows = db.prepare(`SELECT * FROM expense_records ${whereSql} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`).all(...params, limit, (page - 1) * limit);
    res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)), sum });
  })
);

r.post(
  "/expenses",
  requireAuth("admin", "accountant"),
  wrap(async (req, res) => {
    const d = validate({ date: "date?", category: "string", vendor: "string?", amount: "number", mode: "string?", reference: "string?", notes: "string?" }, req.body);
    if (d.amount <= 0) return res.status(400).json({ error: "Amount must be positive" });
    const info = db
      .prepare("INSERT INTO expense_records(date, category, vendor, amount, mode, reference, notes, entered_by) VALUES (?,?,?,?,?,?,?,?)")
      .run(d.date || new Date().toISOString().slice(0, 10), d.category, d.vendor || null, d.amount, d.mode || "cash", d.reference || null, d.notes || null, req.user.id);
    audit(req, "CREATE", "expense_records", info.lastInsertRowid, d);
    res.status(201).json(db.prepare("SELECT * FROM expense_records WHERE id=?").get(info.lastInsertRowid));
  })
);

r.delete(
  "/expenses/:id",
  adminRole,
  wrap(async (req, res) => {
    db.prepare("DELETE FROM expense_records WHERE id=?").run(intParam(req.params.id));
    audit(req, "DELETE", "expense_records", req.params.id);
    res.json({ ok: true });
  })
);

export default r;
