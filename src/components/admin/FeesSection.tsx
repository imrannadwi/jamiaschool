import { useState } from "react";
import { Plus, Receipt, Search, AlertTriangle, IndianRupee } from "lucide-react";
import { Badge, Button, Card, DataTable, Modal, Field, TextInput, TextArea, Select, toast, StatCard } from "@/components/sms/ui";
import { SectionTitle } from "@/components/sms/Shell";
import { useList, useItem, fmtDate, fmtMoney, errMsg } from "@/lib/hooks";
import { apiPost, apiPut, openPdf, downloadFile } from "@/lib/api";

type Tab = "overview" | "structures" | "collect" | "payments" | "defaulters";

const HEADS = ["Admission Fee", "Tuition Fee", "Monthly Fee", "Examination Fee", "Transport Fee", "Hostel Fee", "Library Fee", "Monthly Development", "Other"];
const FREQS = [
  { value: "one_time", label: "One time" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "yearly", label: "Yearly" },
];

export function FeesSection() {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <div>
      <SectionTitle title="Fee Management" subtitle="Structures, assignments, collection, receipts & defaulters" />
      <div className="flex flex-wrap gap-2 mb-5">
        {(
          [
            ["overview", "Overview"],
            ["structures", "Fee Structures"],
            ["collect", "Collect Payment"],
            ["payments", "Payment History"],
            ["defaulters", "Defaulters"],
          ] as [Tab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-full text-sm font-semibold border transition-smooth ${
              tab === k ? "bg-primary text-primary-foreground border-primary" : "border-border hover:border-primary/50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "overview" && <FeeOverview />}
      {tab === "structures" && <FeeStructures />}
      {tab === "collect" && <CollectFees onDone={() => setTab("payments")} />}
      {tab === "payments" && <PaymentHistory />}
      {tab === "defaulters" && <Defaulters />}
    </div>
  );
}

function FeeOverview() {
  const sum = useList<{
    collectedMonth: number; collectedTotal: number; outstanding: number;
    studentsWithFees: number; todayCollection: number;
    recent: { receipt_no: string; amount: number; paid_on: string; first_name: string; last_name: string; collected_by_name?: string }[];
  }>("/api/fees/summary");
  const d = sum.rows[0];
  if (sum.loading && !d) return <p className="text-muted-foreground text-sm">Loading…</p>;
  if (!d) return <p className="text-destructive text-sm">Failed to load summary</p>;
  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Today's Collection" value={fmtMoney(d.todayCollection)} accent="green" />
        <StatCard label="This Month" value={fmtMoney(d.collectedMonth)} accent="green" />
        <StatCard label="Total Outstanding" value={fmtMoney(d.outstanding)} accent="red" sub={`${d.studentsWithFees} students with active fees`} />
        <StatCard label="Lifetime Collected" value={fmtMoney(d.collectedTotal)} />
      </div>
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-border"><h3 className="font-bold">Recent Payments</h3></div>
        <div className="divide-y divide-border">
          {d.recent.map((p, i) => (
            <div key={i} className="px-5 py-3 flex justify-between text-sm">
              <span>{p.first_name} {p.last_name} <span className="text-muted-foreground">· {p.receipt_no} · {p.collected_by_name || ""}</span></span>
              <span className="font-semibold">{fmtMoney(p.amount)} <span className="text-muted-foreground font-normal">{fmtDate(p.paid_on)}</span></span>
            </div>
          ))}
          {!d.recent.length && <div className="px-5 py-6 text-sm text-muted-foreground">No payments yet</div>}
        </div>
      </Card>
    </div>
  );
}

function FeeStructures() {
  const list = useList<{ id: number; name: string; class_name?: string; session_name?: string; total_amount: number; item_count: number; status: string }>(
    "/api/fees/structures"
  );
  const classes = useList<{ id: number; name: string }>("/api/academics/classes", { limit: 100 });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [classId, setClassId] = useState("");
  const [name, setName] = useState("");
  const [items, setItems] = useState<{ head: string; amount: string; frequency: string; due_day: string }[]>([
    { head: "Admission Fee", amount: "1000", frequency: "one_time", due_day: "10" },
    { head: "Examination Fee", amount: "120", frequency: "quarterly", due_day: "5" },
  ]);
  const [saving, setSaving] = useState(false);
  const [assignFor, setAssignFor] = useState<number | null>(null);
  const [assignStudent, setAssignStudent] = useState("");
  const [discount, setDiscount] = useState("0");
  const students = useList<{ id: number; first_name: string; last_name?: string; admission_no: string }>(
    assignFor ? "/api/students" : null as never,
    { limit: 100 }
  );

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        class_id: Number(classId),
        name: name || `Class fees`,
        items: JSON.stringify(items.filter((i) => i.head && i.amount !== "").map((i) => ({ ...i, amount: Number(i.amount) }))),
      };
      if (editing) await apiPut(`/api/fees/structures/${editing}`, body);
      else await apiPost("/api/fees/structures", body);
      toast("Structure saved");
      setOpen(false);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const assign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiPost<{ instalments: number }>("/api/fees/assign", {
        student_id: Number(assignStudent),
        structure_id: assignFor,
        discount_amount: Number(discount || 0),
      });
      toast(`Assigned — ${res.instalments} instalments generated`);
      setAssignFor(null);
      setAssignStudent("");
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  return (
    <div>
      <SectionTitle
        title="Fee Structures"
        subtitle="Configure heads (admission, tuition, exam, transport, hostel) per class"
        right={
          <Button size="sm" onClick={() => { setEditing(null); setClassId(""); setName(""); setOpen(true); }}>
            <Plus className="h-3.5 w-3.5" /> New Structure
          </Button>
        }
      />
      <DataTable
        columns={[
          { key: "name", label: "Name" },
          { key: "class_name", label: "Class" },
          { key: "session_name", label: "Session" },
          { key: "item_count", label: "Heads" },
          { key: "total_amount", label: "Total", render: (r) => fmtMoney(Number(r.total_amount)) },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
          {
            key: "_a", label: "", className: "text-right",
            render: (r) => (
              <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                <Button size="sm" variant="ghost" onClick={() => setAssignFor(r.id as number)}>Assign to Student</Button>
              </div>
            ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Fee Structure" wide>
        <form onSubmit={save} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Class" required>
              <Select value={classId} onChange={(e) => setClassId(e.target.value)} required>
                <option value="">Select…</option>
                {classes.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="Structure name"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Standard Fees" /></Field>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold">Fee Heads</span>
              <Button type="button" size="sm" variant="ghost" onClick={() => setItems([...items, { head: "", amount: "", frequency: "monthly", due_day: "10" }])}>
                + Add Head
              </Button>
            </div>
            <div className="space-y-2">
              {items.map((it, i) => (
                <div key={i} className="grid grid-cols-[1.4fr_1fr_1fr_0.7fr_auto] gap-2 items-center">
                  <Select value={it.head} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, head: e.target.value } : x)))}>
                    <option value="">Head…</option>
                    {HEADS.map((h) => <option key={h}>{h}</option>)}
                  </Select>
                  <TextInput type="number" placeholder="Amount" value={it.amount} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} />
                  <Select value={it.frequency} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, frequency: e.target.value } : x)))}>
                    {FREQS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                  </Select>
                  <TextInput type="number" title="Due day" value={it.due_day} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, due_day: e.target.value } : x)))} />
                  <button type="button" className="text-destructive text-sm font-bold px-2" onClick={() => setItems(items.filter((_, j) => j !== i))}>✕</button>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Structure</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!assignFor} onClose={() => setAssignFor(null)} title="Assign Fee Structure to Student">
        <form onSubmit={assign} className="space-y-4">
          <p className="text-sm text-muted-foreground">Instalments will be auto-generated for the current session.</p>
          <Field label="Student" required>
            <Select value={assignStudent} onChange={(e) => setAssignStudent(e.target.value)} required>
              <option value="">Search & select…</option>
              {students.rows.map((s) => <option key={s.id} value={s.id}>{s.admission_no} — {s.first_name} {s.last_name || ""}</option>)}
            </Select>
          </Field>
          <Field label="Discount / Concession (₹)"><TextInput type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAssignFor(null)}>Cancel</Button>
            <Button type="submit" variant="gold">Assign & Generate Instalments</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function CollectFees({ onDone }: { onDone: () => void }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<{ id: number; label: string } | null>(null);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("cash");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const search = useList<{ id: number; admission_no: string; first_name: string; last_name?: string; class_name?: string }>(
    q.length >= 2 ? "/api/students" : null as never,
    { q, limit: 8 }
  );
  const ledger = useList<{
    instalments: { id: number; head: string; due_date: string; amount: number; paid_amount: number; status: string }[];
    payments: { id: number; receipt_no: string; amount: number; paid_on: string; mode: string }[];
    summary: { assigned: number; paid: number; discount: number; balance: number };
    student: { id: number; admission_no: string; first_name: string; last_name?: string };
  }>(picked ? `/api/fees/student/${picked.id}` : null as never);

  const collect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!picked) return;
    setSaving(true);
    try {
      const res = await apiPost<{ receipt_no: string }>("/api/fees/payments", {
        student_id: picked.id,
        amount: Number(amount),
        mode,
        notes: notes || undefined,
      });
      toast(`Payment recorded — receipt ${res.receipt_no}`);
      setAmount("");
      setNotes("");
      ledger.reload();
      onDone();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const led = ledger.rows[0];

  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <Card className="p-5">
        <h3 className="font-bold mb-3 flex items-center gap-2"><Search className="h-4 w-4" /> Find Student</h3>
        <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type name or admission no…" />
        <div className="mt-3 space-y-1.5 max-h-48 overflow-y-auto">
          {search.rows.map((s) => (
            <button
              key={s.id}
              onClick={() => { setPicked({ id: s.id, label: `${s.admission_no} — ${s.first_name} ${s.last_name || ""}` }); setQ(""); }}
              className="w-full text-left px-4 py-2.5 rounded-xl border border-border hover:border-primary hover:bg-accent text-sm"
            >
              <b>{s.admission_no}</b> · {s.first_name} {s.last_name || ""} <span className="text-muted-foreground">({s.class_name || "—"})</span>
            </button>
          ))}
          {q.length >= 2 && !search.rows.length && !search.loading && (
            <p className="text-sm text-muted-foreground px-1">No students found</p>
          )}
        </div>

        {picked && (
          <form onSubmit={collect} className="mt-5 pt-5 border-t border-border space-y-4">
            <div className="bg-secondary/60 rounded-xl px-4 py-3 text-sm">
              <b>{picked.label}</b>
              {led && (
                <div className="text-muted-foreground mt-1">
                  Assigned: {fmtMoney(led.summary.assigned)} · Paid: {fmtMoney(led.summary.paid)} ·{" "}
                  <b className="text-destructive">Balance: {fmtMoney(led.summary.balance)}</b>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Amount (₹)" required>
                <TextInput type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
              </Field>
              <Field label="Mode">
                <Select value={mode} onChange={(e) => setMode(e.target.value)}>
                  {["cash", "upi", "bank", "cheque", "online"].map((m) => <option key={m}>{m.toUpperCase()}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Notes"><TextInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" /></Field>
            <Button type="submit" loading={saving} variant="gold" className="w-full">
              <IndianRupee className="h-4 w-4" /> Collect & Generate Receipt
            </Button>
          </form>
        )}
      </Card>

      <Card className="p-5">
        <h3 className="font-bold mb-3">Student Fee Ledger</h3>
        {!picked && <p className="text-sm text-muted-foreground">Select a student to view their ledger.</p>}
        {ledger.loading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {led && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-secondary rounded-xl p-3"><div className="text-xs text-muted-foreground">Assigned</div><div className="font-bold">{fmtMoney(led.summary.assigned)}</div></div>
              <div className="bg-secondary rounded-xl p-3"><div className="text-xs text-muted-foreground">Paid</div><div className="font-bold text-emerald-700">{fmtMoney(led.summary.paid)}</div></div>
              <div className="bg-secondary rounded-xl p-3"><div className="text-xs text-muted-foreground">Balance</div><div className="font-bold text-destructive">{fmtMoney(led.summary.balance)}</div></div>
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1">
              {led.instalments.map((i) => (
                <div key={i.id} className="flex justify-between text-xs border-b border-border py-1.5">
                  <span>{i.head} <span className="text-muted-foreground">· due {fmtDate(i.due_date)}</span></span>
                  <span className="flex gap-2 items-center">
                    <Badge value={i.status} />
                    <b>{fmtMoney(i.paid_amount)}/{fmtMoney(i.amount)}</b>
                  </span>
                </div>
              ))}
            </div>
            <div>
              <h4 className="text-sm font-bold mb-2">Receipts</h4>
              {led.payments.map((p) => (
                <div key={p.id} className="flex justify-between text-xs border-b border-border py-1.5">
                  <span>{p.receipt_no} · {fmtDate(p.paid_on)} · {p.mode.toUpperCase()}</span>
                  <span className="flex items-center gap-2">
                    <b>{fmtMoney(p.amount)}</b>
                    <button className="text-primary font-semibold" onClick={() => openPdf(`/api/fees/payments/${p.id}/receipt.pdf`)}>Receipt ↗</button>
                  </span>
                </div>
              ))}
              {!led.payments.length && <p className="text-xs text-muted-foreground">No payments</p>}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function PaymentHistory() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const list = useList<{
    id: number; receipt_no: string; amount: number; mode: string; paid_on: string;
    first_name: string; last_name?: string; admission_no: string; collected_by_name?: string;
  }>("/api/fees/payments", { q, page, limit: 15, from, to }, [q, page, from, to]);

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        <TextInput type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="w-auto" />
        <TextInput type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="w-auto" />
      </div>
      <DataTable
        columns={[
          { key: "receipt_no", label: "Receipt", render: (r) => <span className="font-mono text-xs font-semibold">{r.receipt_no}</span> },
          { key: "name", label: "Student", render: (r) => `${r.admission_no} — ${r.first_name} ${r.last_name || ""}` },
          { key: "amount", label: "Amount", render: (r) => <b>{fmtMoney(Number(r.amount))}</b> },
          { key: "mode", label: "Mode", render: (r) => Badge({ value: String(r.mode) }) },
          { key: "paid_on", label: "Date", render: (r) => fmtDate(String(r.paid_on)) },
          { key: "collected_by_name", label: "Collected by" },
          {
            key: "_a", label: "", className: "text-right",
            render: (r) => (
              <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                <Button size="sm" variant="ghost" onClick={() => openPdf(`/api/fees/payments/${r.id}/receipt.pdf`)}>
                  <Receipt className="h-3.5 w-3.5" /> PDF
                </Button>
              </div>
            ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        page={list.page}
        pages={list.pages}
        total={list.total}
        onPage={setPage}
        search={q}
        onSearch={(v) => { setQ(v); setPage(1); }}
        searchPlaceholder="Search receipt / student…"
      />
    </div>
  );
}

function Defaulters() {
  const list = useList<{
    id: number; admission_no: string; first_name: string; last_name?: string;
    class_name?: string; section_name?: string; outstanding: number; oldest_due?: string; total: number; paid: number;
  }>("/api/fees/defaulters");
  const totalOutstanding = list.rows.reduce((s, r) => s + Number(r.outstanding || 0), 0);
  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
        <StatCard label="Defaulters" value={list.total} accent="red" />
        <StatCard label="Total Outstanding" value={fmtMoney(totalOutstanding)} accent="red" />
      </div>
      <DataTable
        columns={[
          { key: "admission_no", label: "Admission No", render: (r) => <span className="font-mono text-xs">{r.admission_no}</span> },
          { key: "name", label: "Student", render: (r) => `${r.first_name} ${r.last_name || ""}` },
          { key: "class_name", label: "Class", render: (r) => `${r.class_name || "—"} ${r.section_name || ""}` },
          { key: "total", label: "Total", render: (r) => fmtMoney(Number(r.total)) },
          { key: "paid", label: "Paid", render: (r) => fmtMoney(Number(r.paid)) },
          { key: "outstanding", label: "Outstanding", render: (r) => <b className="text-destructive">{fmtMoney(Number(r.outstanding))}</b> },
          { key: "oldest_due", label: "Oldest Due", render: (r) => fmtDate(String(r.oldest_due || "")) },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
        emptyText="No defaulters — all fees cleared 🎉"
      />
    </div>
  );
}
