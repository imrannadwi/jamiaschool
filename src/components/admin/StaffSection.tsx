import { useState } from "react";
import { UserPlus, Eye, Pencil, Trash2, IdCard, Wallet } from "lucide-react";
import { Badge, Button, Card, DataTable, Modal, Field, TextInput, TextArea, Select, toast, StatCard } from "@/components/sms/ui";
import { SectionTitle } from "@/components/sms/Shell";
import { useList, useItem, fmtDate, fmtMoney, errMsg } from "@/lib/hooks";
import { apiDelete, apiForm, downloadFile, openPdf, api } from "@/lib/api";

interface StaffRow {
  id: number;
  employee_id: string;
  name: string;
  gender?: string;
  phone?: string;
  email?: string;
  department?: string;
  designation?: string;
  qualification?: string;
  join_date?: string;
  base_salary: number;
  status: string;
  notes?: string;
}

const empty = {
  name: "", gender: "Female", phone: "", email: "", department: "", designation: "",
  qualification: "", join_date: "", address: "", emergency_phone: "", base_salary: "0",
  notes: "", create_login: "0", password: "",
};

export function StaffSection() {
  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState("");
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<StaffRow | null>(null);
  const [form, setForm] = useState({ ...empty });
  const [photo, setPhoto] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [confirmDel, setConfirmDel] = useState<StaffRow | null>(null);

  const list = useList<StaffRow>("/api/staff", { q, status: statusF, page, limit: 15 }, [q, statusF, page]);
  const detail = useItem<{
    staff: StaffRow;
    documents: { id: number; doc_type: string; file_path: string }[];
    timetable: { day: string; period_no: number; subject_name?: string; class_name?: string; section_name?: string; start_time?: string }[];
    leaves: { id: number; from_date: string; to_date: string; reason: string; status: string }[];
    attendance90: { status: string; c: number }[];
    salaries: { net: number; month: number; year: number; receipt_no?: string }[];
  }>(detailId ? `/api/staff/${detailId}` : null);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const fd = new FormData();
        for (const k of Object.keys(empty)) {
          const v = (form as Record<string, string>)[k];
          if (v !== "" && k !== "create_login" && k !== "password") fd.append(k, v);
        }
        if (photo) fd.append("photo", photo);
        await api(`/api/staff/${editing.id}`, { method: "PUT", formData: fd });
        toast("Staff updated");
      } else {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => { if (v !== "") fd.append(k, v); });
        if (photo) fd.append("photo", photo);
        const res = await apiForm<{ login?: { username: string; password: string } }>("/api/staff", fd);
        if (res.login) alert(`Login created!\nUsername: ${res.login.username}\nPassword: ${res.login.password}`);
        toast("Staff created");
      }
      setShowForm(false);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirmDel) return;
    try {
      await apiDelete(`/api/staff/${confirmDel.id}`);
      toast("Deleted");
      setConfirmDel(null);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
      setConfirmDel(null);
    }
  };

  const st = detail.data?.staff;

  return (
    <div>
      <SectionTitle
        title="Teacher & Staff Management"
        subtitle="Profiles, allocations, attendance, leave and payroll"
        right={
          <Button size="sm" onClick={() => { setForm({ ...empty }); setEditing(null); setPhoto(null); setShowForm(true); }}>
            <UserPlus className="h-3.5 w-3.5" /> New Staff
          </Button>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total Staff" value={list.total} />
        <StatCard label="Active" value={list.rows.filter((r) => r.status === "active").length} accent="green" />
        <StatCard label="Departments" value={[...new Set(list.rows.map((r) => r.department).filter(Boolean))].length} />
        <StatCard label="Page" value={`${list.page}/${list.pages}`} />
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <Select value={statusF} onChange={(e) => { setStatusF(e.target.value); setPage(1); }} className="w-auto">
          <option value="">All statuses</option>
          {["active", "inactive", "resigned"].map((s) => <option key={s}>{s}</option>)}
        </Select>
      </div>

      <DataTable
        columns={[
          { key: "employee_id", label: "Emp ID", render: (r) => <span className="font-mono text-xs font-semibold">{r.employee_id}</span> },
          { key: "name", label: "Name" },
          { key: "designation", label: "Designation" },
          { key: "department", label: "Department" },
          { key: "phone", label: "Phone" },
          { key: "base_salary", label: "Base Salary", render: (r) => fmtMoney(Number(r.base_salary)) },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
          {
            key: "_a",
            label: "",
            className: "text-right whitespace-nowrap",
            render: (r) => (
              <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                <button className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-primary" onClick={() => setDetailId(r.id)}><Eye className="h-4 w-4" /></button>
                <button className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-primary" onClick={() => {
                  const base: Record<string, string> = { ...empty };
                  for (const k of Object.keys(empty)) base[k] = String((r as unknown as Record<string, unknown>)[k] ?? "");
                  setForm(base as typeof empty); setEditing(r); setPhoto(null); setShowForm(true);
                }}><Pencil className="h-4 w-4" /></button>
                <button className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-destructive" onClick={() => setConfirmDel(r)}><Trash2 className="h-4 w-4" /></button>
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
        searchPlaceholder="Search name / emp id / phone…"
        onRowClick={(r) => setDetailId(r.id)}
      />

      {/* FORM */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title={editing ? `Edit ${editing.name}` : "New Staff Member"} wide>
        <form onSubmit={save} className="grid sm:grid-cols-2 gap-4">
          <Field label="Full Name" required><TextInput value={form.name} onChange={set("name")} required /></Field>
          <Field label="Gender"><Select value={form.gender} onChange={set("gender")}><option>Female</option><option>Male</option></Select></Field>
          <Field label="Designation"><TextInput value={form.designation} onChange={set("designation")} placeholder="e.g. Teacher — Hifz" /></Field>
          <Field label="Department"><TextInput value={form.department} onChange={set("department")} placeholder="e.g. Hifz / Academic" /></Field>
          <Field label="Phone"><TextInput value={form.phone} onChange={set("phone")} /></Field>
          <Field label="Email"><TextInput type="email" value={form.email} onChange={set("email")} /></Field>
          <Field label="Qualification"><TextInput value={form.qualification} onChange={set("qualification")} /></Field>
          <Field label="Join Date"><TextInput type="date" value={form.join_date} onChange={set("join_date")} /></Field>
          <Field label="Base Salary (₹)"><TextInput type="number" value={form.base_salary} onChange={set("base_salary")} /></Field>
          <Field label="Emergency Phone"><TextInput value={form.emergency_phone} onChange={set("emergency_phone")} /></Field>
          <div className="sm:col-span-2"><Field label="Address"><TextArea rows={2} value={form.address} onChange={set("address")} /></Field></div>
          <div className="sm:col-span-2"><Field label="Notes"><TextArea rows={2} value={form.notes} onChange={set("notes")} /></Field></div>
          <Field label="Photo"><input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:px-4 file:py-2 file:rounded-full file:border-0 file:bg-primary file:text-primary-foreground file:text-xs file:font-semibold" /></Field>
          {!editing && (
            <>
              <Field label="Create teacher login?">
                <Select value={form.create_login} onChange={set("create_login")}><option value="0">No</option><option value="1">Yes</option></Select>
              </Field>
              <Field label="Password" hint="Default: emp id + @123"><TextInput value={form.password} onChange={set("password")} /></Field>
            </>
          )}
          <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? "Save" : "Create Staff"}</Button>
          </div>
        </form>
      </Modal>

      {/* DETAIL */}
      <Modal open={!!detailId} onClose={() => setDetailId(null)} title={st ? `${st.name} — ${st.employee_id}` : "Staff Profile"} wide>
        {detail.loading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {st && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-1.5 text-sm">
              {[
                ["Designation", st.designation || "—"], ["Department", st.department || "—"],
                ["Phone", st.phone || "—"], ["Email", st.email || "—"],
                ["Qualification", st.qualification || "—"], ["Joined", fmtDate(st.join_date)],
                ["Salary", fmtMoney(st.base_salary)], ["Status", st.status],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-border py-1 gap-2">
                  <span className="text-muted-foreground shrink-0">{k}</span>
                  <span className="font-medium text-right truncate">{v}</span>
                </div>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Card className="p-4">
                <h4 className="font-bold text-sm mb-3">Today's Timetable (by day)</h4>
                {detail.data?.timetable?.slice(0, 8).map((t, i) => (
                  <div key={i} className="text-xs flex justify-between border-b border-border py-1.5">
                    <span>{t.day} P{t.period_no} — {t.subject_name}</span>
                    <span className="text-muted-foreground">{t.class_name} {t.section_name}</span>
                  </div>
                ))}
                {!detail.data?.timetable?.length && <p className="text-xs text-muted-foreground">No timetable assigned</p>}
              </Card>
              <Card className="p-4">
                <h4 className="font-bold text-sm mb-3">Attendance (90 days)</h4>
                <div className="flex flex-wrap gap-2 mb-3">
                  {detail.data?.attendance90?.map((a) => <span key={a.status} className="text-xs"><Badge value={a.status} /> <b>{a.c}</b></span>)}
                </div>
                <h4 className="font-bold text-sm mb-2">Recent Leave</h4>
                {detail.data?.leaves?.slice(0, 3).map((l) => (
                  <div key={l.id} className="text-xs mb-1">
                    <Badge value={l.status} /> {fmtDate(l.from_date)} → {fmtDate(l.to_date)}
                  </div>
                ))}
                {!detail.data?.leaves?.length && <p className="text-xs text-muted-foreground">No leave requests</p>}
              </Card>
            </div>

            <Card className="p-4">
              <h4 className="font-bold text-sm mb-3">Salary History</h4>
              <div className="flex flex-wrap gap-2">
                {detail.data?.salaries?.map((s2, i) => (
                  <span key={i} className="text-xs px-3 py-1.5 rounded-full bg-secondary border border-border">
                    {new Date(s2.year, s2.month - 1).toLocaleString("en", { month: "short", year: "numeric" })}: {fmtMoney(s2.net)}
                  </span>
                ))}
                {!detail.data?.salaries?.length && <p className="text-xs text-muted-foreground">No payments yet — use Payroll section</p>}
              </div>
            </Card>

            <div className="flex flex-wrap gap-2 pt-3 border-t border-border">
              <Button size="sm" variant="outline" onClick={() => openPdf(`/api/documents/staff/${st.id}/idcard.pdf`)}>
                <IdCard className="h-3.5 w-3.5" /> Staff ID Card
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDetailId(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title="Delete Staff">
        <p className="text-sm text-muted-foreground mb-4">Delete <b>{confirmDel?.name}</b>? Staff with salary history cannot be deleted.</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDel(null)}>Cancel</Button>
          <Button variant="danger" onClick={remove}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}
