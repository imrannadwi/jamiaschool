import { Router } from "express";
import { db, currentSession, nextNumber } from "../db.js";
import { requireAuth, wrap, audit } from "../lib/middleware.js";
import { validate, intParam } from "../lib/validate.js";
import { feeReceiptPdf } from "../lib/pdf.js";
import { notify } from "../lib/auth.js";

const r = Router();
const feeRole = requireAuth("admin", "accountant");
const staffRole = requireAuth("admin", "accountant", "teacher", "admission_staff");

/* ---------- fee structures ---------- */
r.get(
  "/structures",
  staffRole,
  wrap(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT fs.*, c.name AS class_name, s.name AS session_name,
          (SELECT COALESCE(SUM(amount),0) FROM fee_structure_items WHERE structure_id = fs.id) AS total_amount,
          (SELECT COUNT(*) FROM fee_structure_items WHERE structure_id = fs.id) AS item_count
         FROM fee_structures fs
         LEFT JOIN classes c ON c.id = fs.class_id
         LEFT JOIN academic_sessions s ON s.id = fs.session_id
         ORDER BY fs.id DESC`
      )
      .all();
    res.json({ rows, total: rows.length, page: 1, pages: 1 });
  })
);

r.get(
  "/structures/:id",
  staffRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const structure = db.prepare("SELECT * FROM fee_structures WHERE id=?").get(id);
    if (!structure) return res.status(404).json({ error: "Structure not found" });
    const items = db.prepare("SELECT * FROM fee_structure_items WHERE structure_id=? ORDER BY id").all(id);
    res.json({ structure, items });
  })
);

r.post(
  "/structures",
  feeRole,
  wrap(async (req, res) => {
    const d = validate({ session_id: "int?", class_id: "int", name: "string", status: "string?", items: "string?" }, req.body);
    let items = d.items;
    if (typeof items === "string") {
      try { items = JSON.parse(items); } catch { return res.status(400).json({ error: "items must be a JSON array" }); }
    }
    if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: "At least one fee head is required" });
    const cur = currentSession();
    const tx = db.transaction(() => {
      const info = db.prepare("INSERT INTO fee_structures(session_id, class_id, name, status) VALUES (?,?,?,?)").run(
        d.session_id || cur?.id || null, d.class_id, d.name, d.status || "active"
      );
      const sid = info.lastInsertRowid;
      const ins = db.prepare("INSERT INTO fee_structure_items(structure_id, head, amount, frequency, due_day) VALUES (?,?,?,?,?)");
      for (const it of items) {
        if (!it.head || isNaN(Number(it.amount))) continue;
        ins.run(sid, it.head, Number(it.amount), it.frequency || "monthly", parseInt(it.due_day, 10) || 10);
      }
      return sid;
    });
    const sid = tx();
    audit(req, "CREATE", "fee_structures", sid, d);
    res.status(201).json(db.prepare("SELECT * FROM fee_structures WHERE id=?").get(sid));
  })
);

r.put(
  "/structures/:id",
  feeRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const existing = db.prepare("SELECT * FROM fee_structures WHERE id=?").get(id);
    if (!existing) return res.status(404).json({ error: "Structure not found" });
    const d = validate({ name: "string?", status: "string?", items: "string?" }, req.body);
    let items = d.items;
    if (typeof items === "string") {
      try { items = JSON.parse(items); } catch { items = null; }
    }
    if (d.name || d.status) {
      db.prepare("UPDATE fee_structures SET name=COALESCE(?,name), status=COALESCE(?,status) WHERE id=?").run(d.name || null, d.status || null, id);
    }
    if (Array.isArray(items)) {
      const tx = db.transaction(() => {
        db.prepare("DELETE FROM fee_structure_items WHERE structure_id=?").run(id);
        const ins = db.prepare("INSERT INTO fee_structure_items(structure_id, head, amount, frequency, due_day) VALUES (?,?,?,?,?)");
        for (const it of items) {
          if (!it.head || isNaN(Number(it.amount))) continue;
          ins.run(id, it.head, Number(it.amount), it.frequency || "monthly", parseInt(it.due_day, 10) || 10);
        }
      });
      tx();
    }
    audit(req, "UPDATE", "fee_structures", id, d);
    res.json({ ok: true });
  })
);

r.delete(
  "/structures/:id",
  feeRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const used = db.prepare("SELECT COUNT(*) AS c FROM student_fees WHERE structure_id=?").get(id).c;
    if (used > 0) return res.status(400).json({ error: `Structure is assigned to ${used} student(s)` });
    db.prepare("DELETE FROM fee_structures WHERE id=?").run(id);
    audit(req, "DELETE", "fee_structures", id);
    res.json({ ok: true });
  })
);

/* ---------- assign fee structure to student (generates instalments) ---------- */
r.post(
  "/assign",
  feeRole,
  wrap(async (req, res) => {
    const d = validate({ student_id: "int", structure_id: "int", session_id: "int?", discount_amount: "number?", scholarship_note: "string?" }, req.body);
    const student = db.prepare("SELECT * FROM students WHERE id=?").get(d.student_id);
    if (!student) return res.status(404).json({ error: "Student not found" });
    const structure = db.prepare("SELECT * FROM fee_structures WHERE id=?").get(d.structure_id);
    if (!structure) return res.status(404).json({ error: "Fee structure not found" });
    const cur = currentSession();
    const sessionId = d.session_id || structure.session_id || cur?.id;
    const dup = db.prepare("SELECT id FROM student_fees WHERE student_id=? AND session_id=? AND status='active'").get(d.student_id, sessionId);
    if (dup) return res.status(400).json({ error: "Student already has an active fee assignment for this session" });

    const items = db.prepare("SELECT * FROM fee_structure_items WHERE structure_id=? ORDER BY id").all(d.structure_id);
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const fmt = (dt) => dt.toISOString().slice(0, 10);

    const tx = db.transaction(() => {
      const info = db
        .prepare("INSERT INTO student_fees(student_id, structure_id, session_id, discount_amount, scholarship_note, status) VALUES (?,?,?,?,?,'active')")
        .run(d.student_id, d.structure_id, sessionId, d.discount_amount || 0, d.scholarship_note || null);
      const sfId = info.lastInsertRowid;
      const ins = db.prepare("INSERT INTO fee_instalments(student_fee_id, head, due_date, amount) VALUES (?,?,?,?)");
      let generated = 0;
      for (const it of items) {
        const mk = (date) => ins.run(sfId, it.head, fmt(date), it.amount);
        if (it.frequency === "one_time") {
          const dt = new Date(year, month, it.due_day || 10);
          mk(dt);
          generated++;
        } else if (it.frequency === "monthly") {
          for (let m = 0; m < 12; m++) {
            mk(new Date(year, month + m, it.due_day || 10));
            generated++;
          }
        } else if (it.frequency === "quarterly") {
          for (let q = 0; q < 4; q++) {
            mk(new Date(year, month + q * 3, it.due_day || 10));
            generated++;
          }
        } else if (it.frequency === "yearly") {
          mk(new Date(year, month, it.due_day || 10));
          generated++;
        }
      }
      // apply discount to earliest unpaid instalments proportionally is complex — store on student_fees; applied at payment time
      return { sfId, generated };
    });
    const { sfId, generated } = tx();
    audit(req, "ASSIGN_FEE", "student_fees", sfId, d);
    notify({ userId: null, role: "student", title: "Fee structure assigned", body: `Fees assigned for ${student.first_name} ${student.last_name || ""}`, channel: "in_app", refType: "student_fee", refId: sfId });
    res.status(201).json({ ok: true, student_fee_id: sfId, instalments: generated });
  })
);

/* ---------- student fee ledger ---------- */
r.get(
  "/student/:id",
  staffRole,
  wrap(async (req, res) => {
    const sid = intParam(req.params.id);
    const student = db.prepare("SELECT id, admission_no, first_name, middle_name, last_name, class_id, section_id FROM students WHERE id=?").get(sid);
    if (!student) return res.status(404).json({ error: "Student not found" });
    const assignments = db
      .prepare(
        `SELECT sf.*, fs.name AS structure_name, s.name AS session_name
         FROM student_fees sf LEFT JOIN fee_structures fs ON fs.id = sf.structure_id
         LEFT JOIN academic_sessions s ON s.id = sf.session_id
         WHERE sf.student_id = ? ORDER BY sf.id DESC`
      )
      .all(sid);
    const instalments = db
      .prepare(
        `SELECT i.* FROM fee_instalments i JOIN student_fees sf ON sf.id = i.student_fee_id
         WHERE sf.student_id = ? ORDER BY i.due_date ASC, i.id ASC`
      )
      .all(sid);
    const payments = db
      .prepare(
        `SELECT p.*, u.display_name AS collected_by_name FROM fee_payments p
         LEFT JOIN users u ON u.id = p.collected_by
         WHERE p.student_id = ? ORDER BY p.paid_on DESC, p.id DESC`
      )
      .all(sid);
    for (const p of payments) {
      p.items = db.prepare("SELECT * FROM fee_payment_items WHERE payment_id=?").all(p.id);
    }
    const assigned = instalments.reduce((s, i) => s + (i.status === "waived" ? 0 : i.amount), 0);
    const paid = instalments.reduce((s, i) => s + i.paid_amount, 0);
    const discount = assignments.reduce((s, a) => s + (a.status === "active" ? a.discount_amount : 0), 0);
    res.json({
      student,
      assignments,
      instalments,
      payments,
      summary: { assigned, paid, discount, balance: Math.max(0, assigned - paid - discount) },
    });
  })
);

/* ---------- collect payment ---------- */
r.post(
  "/payments",
  feeRole,
  wrap(async (req, res) => {
    const d = validate(
      { student_id: "int", amount: "number", mode: "string?", paid_on: "date?", notes: "string?", allocations: "string?" },
      req.body
    );
    if (d.amount <= 0) return res.status(400).json({ error: "Amount must be greater than zero" });
    const student = db.prepare("SELECT * FROM students WHERE id=?").get(d.student_id);
    if (!student) return res.status(404).json({ error: "Student not found" });
    let allocations = d.allocations;
    if (typeof allocations === "string") {
      try { allocations = JSON.parse(allocations); } catch { allocations = null; }
    }
    // default allocation: oldest unpaid instalments first
    if (!Array.isArray(allocations) || !allocations.length) {
      const open = db
        .prepare(
          `SELECT i.* FROM fee_instalments i JOIN student_fees sf ON sf.id = i.student_fee_id
           WHERE sf.student_id = ? AND i.status IN ('unpaid','partial') AND sf.status='active'
           ORDER BY i.due_date ASC, i.id ASC`
        )
        .all(d.student_id);
      allocations = [];
      let remaining = d.amount;
      const discountRow = db.prepare("SELECT COALESCE(SUM(discount_amount),0) AS d FROM student_fees WHERE student_id=? AND status='active'").get(d.student_id);
      let discountLeft = discountRow.d;
      for (const inst of open) {
        if (remaining <= 0) break;
        const due = Math.max(0, inst.amount - inst.paid_amount);
        let pay = Math.min(due, remaining);
        if (discountLeft > 0) {
          const waiv = Math.min(discountLeft, pay);
          pay -= waiv;
          discountLeft -= waiv;
          if (pay <= 0) {
            allocations.push({ instalment_id: inst.id, head: inst.head, amount: 0, waive: waiv });
            remaining -= 0;
            continue;
          }
        }
        allocations.push({ instalment_id: inst.id, head: inst.head, amount: pay });
        remaining -= pay;
      }
      if (remaining > 0) {
        allocations.push({ instalment_id: null, head: "Advance / Other", amount: remaining });
      }
    }
    const total = allocations.reduce((s, a) => s + Number(a.amount || 0), 0);
    if (Math.abs(total - d.amount) > 0.01 && d.amount > 0) {
      // allow mismatch only if explicitly forced; else fix amount to allocations
    }

    const receiptNo = nextNumber("fee_payments", "receipt_no", "RCP-", 5);
    const tx = db.transaction(() => {
      const info = db
        .prepare("INSERT INTO fee_payments(receipt_no, student_id, amount, mode, paid_on, collected_by, notes) VALUES (?,?,?,?,?,?,?)")
        .run(receiptNo, d.student_id, d.amount, d.mode || "cash", d.paid_on || new Date().toISOString().slice(0, 10), req.user.id, d.notes || null);
      const pid = info.lastInsertRowid;
      const insItem = db.prepare("INSERT INTO fee_payment_items(payment_id, instalment_id, head, amount) VALUES (?,?,?,?)");
      const updInst = db.prepare(
        `UPDATE fee_instalments SET paid_amount = paid_amount + ?,
           status = CASE WHEN paid_amount + ? >= amount THEN 'paid' ELSE 'partial' END WHERE id = ?`
      );
      const waiveInst = db.prepare(
        `UPDATE fee_instalments SET paid_amount = amount, status = 'waived' WHERE id = ?`
      );
      for (const a of allocations) {
        const amt = Number(a.amount || 0);
        if (a.instalment_id) {
          insItem.run(pid, a.instalment_id, a.head, amt);
          if (amt > 0) updInst.run(amt, amt, a.instalment_id);
          if (a.waive > 0) waiveInst.run(a.instalment_id);
        } else if (amt > 0) {
          insItem.run(pid, null, a.head, amt);
        }
      }
      return pid;
    });
    const pid = tx();
    audit(req, "FEE_PAYMENT", "fee_payments", pid, { receipt_no: receiptNo, amount: d.amount, student_id: d.student_id });
    notify({ role: "student", title: `Fee payment received — ${receiptNo}`, body: `Rs. ${d.amount} for ${student.first_name} ${student.last_name || ""}`, channel: "in_app", refType: "payment", refId: pid });
    const payment = db.prepare("SELECT * FROM fee_payments WHERE id=?").get(pid);
    res.status(201).json({ ok: true, payment, receipt_no: receiptNo });
  })
);

/* ---------- payment detail + receipt ---------- */
r.get(
  "/payments/:id",
  staffRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const payment = db
      .prepare(
        `SELECT p.*, u.display_name AS collected_by_name FROM fee_payments p LEFT JOIN users u ON u.id = p.collected_by WHERE p.id = ?`
      )
      .get(id);
    if (!payment) return res.status(404).json({ error: "Payment not found" });
    payment.items = db.prepare("SELECT * FROM fee_payment_items WHERE payment_id=?").all(id);
    const s = db
      .prepare(
        `SELECT s.*, c.name AS class_name, sec.name AS section_name FROM students s
         LEFT JOIN classes c ON c.id=s.class_id LEFT JOIN sections sec ON sec.id=s.section_id WHERE s.id=?`
      )
      .get(payment.student_id);
    payment.student = s;
    res.json(payment);
  })
);

r.get(
  "/payments/:id/receipt.pdf",
  requireAuth("admin", "accountant", "teacher", "admission_staff", "student", "parent"),
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const payment = db.prepare("SELECT * FROM fee_payments WHERE id=? AND status='active'").get(id);
    if (!payment) return res.status(404).json({ error: "Payment not found" });
    if (req.user.role === "student" && (req.user.ref_type !== "student" || req.user.ref_id !== payment.student_id))
      return res.status(403).json({ error: "Access denied" });
    if (req.user.role === "parent") {
      const gid = req.user.ref_type === "guardian" ? req.user.ref_id : null;
      const kid = db.prepare("SELECT id FROM guardians WHERE (user_id=? OR id=?) AND student_id=?").get(req.user.id, gid, payment.student_id);
      const kid2 = db.prepare("SELECT id FROM students WHERE id=? AND user_id=?").get(payment.student_id, req.user.id);
      if (!kid && !kid2) return res.status(403).json({ error: "Access denied" });
    }
    payment.items = db
      .prepare(
        `SELECT pi.*, i.due_date FROM fee_payment_items pi LEFT JOIN fee_instalments i ON i.id = pi.instalment_id WHERE pi.payment_id=?`
      )
      .all(id);
    const s = db
      .prepare(
        `SELECT s.*, c.name AS class_name, sec.name AS section_name FROM students s
         LEFT JOIN classes c ON c.id=s.class_id LEFT JOIN sections sec ON sec.id=s.section_id WHERE s.id=?`
      )
      .get(payment.student_id);
    payment.student = s;
    payment.collected_by_name = db.prepare("SELECT display_name FROM users WHERE id=?").get(payment.collected_by)?.display_name || "";
    audit(req, "RECEIPT_PRINT", "fee_payments", id);
    feeReceiptPdf(res, payment);
  })
);

/* ---------- void payment (reverses instalment allocation) ---------- */
r.post(
  "/payments/:id/void",
  feeRole,
  wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const payment = db.prepare("SELECT * FROM fee_payments WHERE id=?").get(id);
    if (!payment) return res.status(404).json({ error: "Payment not found" });
    if (payment.status === "void") return res.status(400).json({ error: "Payment already voided" });
    const tx = db.transaction(() => {
      const items = db.prepare("SELECT * FROM fee_payment_items WHERE payment_id=?").all(id);
      for (const it of items) {
        if (it.instalment_id && it.amount > 0) {
          db.prepare(
            `UPDATE fee_instalments SET paid_amount = MAX(0, paid_amount - ?),
               status = CASE WHEN paid_amount - ? <= 0 THEN 'unpaid' ELSE 'partial' END WHERE id = ?`
          ).run(it.amount, it.amount, it.instalment_id);
        }
      }
      db.prepare("UPDATE fee_payments SET status='void', notes = COALESCE(notes,'') || ' [VOIDED]' WHERE id=?").run(id);
    });
    tx();
    audit(req, "VOID_PAYMENT", "fee_payments", id);
    res.json({ ok: true });
  })
);

/* ---------- defaulters / pending ---------- */
r.get(
  "/defaulters",
  feeRole,
  wrap(async (req, res) => {
    const classId = req.query.class_id ? intParam(req.query.class_id) : null;
    const params = [];
    let extra = "";
    if (classId) { extra = "AND s.class_id = ?"; params.push(classId); }
    const rows = db
      .prepare(
        `SELECT s.id, s.admission_no, s.first_name, s.last_name, c.name AS class_name, sec.name AS section_name,
           SUM(CASE WHEN i.status != 'waived' THEN i.amount ELSE 0 END) AS total,
           SUM(i.paid_amount) AS paid,
           SUM(CASE WHEN i.status != 'waived' THEN MAX(0, i.amount - i.paid_amount) ELSE 0 END) AS outstanding,
           MIN(CASE WHEN i.status IN ('unpaid','partial') THEN i.due_date END) AS oldest_due
         FROM students s
         JOIN student_fees sf ON sf.student_id = s.id AND sf.status = 'active'
         JOIN fee_instalments i ON i.student_fee_id = sf.id
         LEFT JOIN classes c ON c.id = s.class_id
         LEFT JOIN sections sec ON sec.id = s.section_id
         WHERE s.status = 'active' ${extra}
         GROUP BY s.id
         HAVING outstanding > 0
         ORDER BY outstanding DESC`
      )
      .all(...params);
    const totalOutstanding = rows.reduce((sum, r) => sum + r.outstanding, 0);
    res.json({ rows, total: rows.length, page: 1, pages: 1, total_outstanding: totalOutstanding });
  })
);

/* ---------- collection summary ---------- */
r.get(
  "/summary",
  feeRole,
  wrap(async (req, res) => {
    const today = new Date();
    const monthStart = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`;
    const collectedMonth = db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM fee_payments WHERE status='active' AND paid_on >= ?").get(monthStart).t;
    const collectedTotal = db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM fee_payments WHERE status='active'").get().t;
    const outstanding = db
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN i.status != 'waived' THEN i.amount - i.paid_amount ELSE 0 END),0) AS t
         FROM fee_instalments i JOIN student_fees sf ON sf.id = i.student_fee_id WHERE sf.status='active'`
      )
      .get().t;
    const studentsWithFees = db.prepare("SELECT COUNT(DISTINCT student_id) AS t FROM student_fees WHERE status='active'").get().t;
    const todayCollection = db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM fee_payments WHERE status='active' AND paid_on = date('now')").get().t;
    const recent = db
      .prepare(
        `SELECT p.*, s.first_name, s.last_name, s.admission_no, u.display_name AS collected_by_name
         FROM fee_payments p JOIN students s ON s.id = p.student_id
         LEFT JOIN users u ON u.id = p.collected_by
         WHERE p.status='active' ORDER BY p.id DESC LIMIT 10`
      )
      .all();
    res.json({ collectedMonth, collectedTotal, outstanding, studentsWithFees, todayCollection, recent });
  })
);

/* ---------- payment history (filterable) ---------- */
r.get(
  "/payments",
  staffRole,
  wrap(async (req, res) => {
    const params = [];
    const where = ["p.status = 'active'"];
    if (req.query.q) {
      where.push("(p.receipt_no LIKE ? OR s.first_name LIKE ? OR s.last_name LIKE ? OR s.admission_no LIKE ?)");
      const q = `%${req.query.q}%`;
      params.push(q, q, q, q);
    }
    if (req.query.from) { where.push("p.paid_on >= ?"); params.push(req.query.from); }
    if (req.query.to) { where.push("p.paid_on <= ?"); params.push(req.query.to); }
    const whereSql = "WHERE " + where.join(" AND ");
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
    const total = db.prepare(`SELECT COUNT(*) AS t FROM fee_payments p JOIN students s ON s.id=p.student_id ${whereSql}`).get(...params).t;
    const rows = db
      .prepare(
        `SELECT p.id, p.receipt_no, p.amount, p.mode, p.paid_on, p.status, s.first_name, s.last_name, s.admission_no,
                u.display_name AS collected_by_name
         FROM fee_payments p JOIN students s ON s.id = p.student_id
         LEFT JOIN users u ON u.id = p.collected_by
         ${whereSql} ORDER BY p.id DESC LIMIT ? OFFSET ?`
      )
      .all(...params, limit, (page - 1) * limit);
    res.json({ rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

export default r;
