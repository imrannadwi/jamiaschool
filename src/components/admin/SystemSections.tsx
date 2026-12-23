import { useState } from "react";
import { Plus, KeyRound, Download, RefreshCw, Trash2, Save, Globe } from "lucide-react";
import { Badge, Button, Card, DataTable, Modal, Field, TextInput, TextArea, Select, toast, StatCard, PageLoading } from "@/components/sms/ui";
import { SectionTitle } from "@/components/sms/Shell";
import { useList, useItem, fmtDate, errMsg } from "@/lib/hooks";
import { apiPost, apiPut, apiDelete, downloadFile, api } from "@/lib/api";
import { ResourceSection, websiteConfigs, statusOpts } from "./generic";

/* ================= USERS ================= */
export function UsersSection() {
  const list = useList<{
    id: number; username: string; role: string; display_name?: string; email?: string;
    status: string; last_login?: string; created_at: string;
  }>("/api/admin/users");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ username: "", display_name: "", role: "teacher", password: "" });
  const [resetFor, setResetFor] = useState<{ id: number; username: string } | null>(null);
  const [newPass, setNewPass] = useState("");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost("/api/admin/users", form);
      toast("User created");
      setOpen(false);
      setForm({ username: "", display_name: "", role: "teacher", password: "" });
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetFor) return;
    try {
      await apiPost(`/api/admin/users/${resetFor.id}/reset-password`, { password: newPass });
      toast("Password reset — all sessions cleared");
      setResetFor(null);
      setNewPass("");
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  const toggle = async (id: number, status: string) => {
    try {
      await apiPut(`/api/admin/users/${id}`, { status });
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  return (
    <div>
      <SectionTitle
        title="User Accounts"
        subtitle="Login accounts for all roles — teachers, students, parents, accountant, admission & staff"
        right={<Button size="sm" onClick={() => { setForm({ username: "", display_name: "", role: "teacher", password: "" }); setOpen(true); }}>
          <Plus className="h-3.5 w-3.5" /> New User
        </Button>}
      />
      <DataTable
        columns={[
          { key: "username", label: "Username", render: (r) => <span className="font-mono text-sm font-semibold">{r.username}</span> },
          { key: "display_name", label: "Display Name" },
          { key: "role", label: "Role", render: (r) => <Badge value={String(r.role)} /> },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
          { key: "last_login", label: "Last Login", render: (r) => (r.last_login ? String(r.last_login).slice(0, 16) : "never") },
          {
            key: "_a", label: "", className: "text-right whitespace-nowrap",
            render: (r) => (
              <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                <Button size="sm" variant="ghost" onClick={() => { setResetFor({ id: r.id as number, username: r.username }); setNewPass(""); }}>
                  <KeyRound className="h-3.5 w-3.5" /> Reset
                </Button>
                <Button size="sm" variant="ghost" onClick={() => toggle(r.id as number, r.status === "disabled" ? "active" : "disabled")}>
                  {r.status === "disabled" ? "Enable" : "Disable"}
                </Button>
              </div>
            ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
      />

      <Modal open={open} onClose={() => setOpen(false)} title="New User">
        <form onSubmit={save} className="space-y-4">
          <Field label="Username" required hint="letters, numbers, dot, dash, underscore"><TextInput value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required /></Field>
          <Field label="Display name" required><TextInput value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} required /></Field>
          <Field label="Role">
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {["teacher", "student", "parent", "accountant", "admission_staff", "staff", "admin"].map((r) => <option key={r}>{r}</option>)}
            </Select>
          </Field>
          <Field label="Password" required hint="Min 6 characters"><TextInput type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!resetFor} onClose={() => setResetFor(null)} title={`Reset password — ${resetFor?.username || ""}`}>
        <form onSubmit={reset} className="space-y-4">
          <Field label="New password" required><TextInput type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} required /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setResetFor(null)}>Cancel</Button>
            <Button type="submit">Reset</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ================= ACTIVITY LOGS ================= */
export function LogsSection() {
  const [page, setPage] = useState(1);
  const [actionF, setActionF] = useState("");
  const list = useList<{
    id: number; action: string; entity: string; entity_id?: number; user_name?: string;
    ip?: string; details?: string; created_at: string;
  }>("/api/admin/logs", { page, limit: 20, action: actionF }, [page, actionF]);

  return (
    <div>
      <SectionTitle title="Activity Logs" subtitle="Every action in the system — who did what, when" />
      <div className="flex gap-2 mb-4">
        {["", "CREATE", "UPDATE", "DELETE", "LOGIN", "PAYMENT", "PUBLISH"].map((a) => (
          <button
            key={a}
            onClick={() => { setActionF(a); setPage(1); }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border ${actionF === a ? "bg-primary text-primary-foreground border-primary" : "border-border"}`}
          >
            {a || "All"}
          </button>
        ))}
      </div>
      <DataTable
        columns={[
          { key: "created_at", label: "When", render: (r) => <span className="text-xs whitespace-nowrap">{String(r.created_at).slice(0, 19)}</span> },
          { key: "user_name", label: "User" },
          { key: "action", label: "Action", render: (r) => <Badge value={String(r.action)} /> },
          { key: "entity", label: "Entity" },
          { key: "entity_id", label: "ID" },
          { key: "details", label: "Details", render: (r) => <span className="text-xs text-muted-foreground line-clamp-2">{r.details ? String(r.details).slice(0, 120) : ""}</span> },
          { key: "ip", label: "IP", render: (r) => <span className="text-xs font-mono">{r.ip || ""}</span> },
        ]}
        rows={list.rows}
        loading={list.loading}
        page={list.page}
        pages={list.pages}
        total={list.total}
        onPage={setPage}
        search={false}
      />
    </div>
  );
}

/* ================= REPORTS ================= */
export function ReportsSection() {
  const data = useItem<{
    studentsByClass: { name: string; c: number }[];
    feeByClass: { name: string; total: number; collected: number }[];
    attendance30: { date: string; rate: number }[];
    resultStats: { exam: string; class_name: string; appeared: number; passed: number; pct: number }[];
  }>("/api/admin/reports/overview");
  const [busy, setBusy] = useState(false);

  const exportCsv = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/students/export/csv", { credentials: "include" });
      if (!res.ok) throw new Error(`Export failed: ${res.status}`);
      const text = await res.text();
      const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "students.csv";
      a.click();
      URL.revokeObjectURL(url);
      toast("CSV downloaded");
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setBusy(false);
    }
  };

  if (data.loading) return <PageLoading />;
  const d = data.data;

  return (
    <div>
      <SectionTitle
        title="Reports & Analytics"
        subtitle="Real data from the database"
        right={
          <Button size="sm" variant="gold" loading={busy} onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" /> Export Students CSV
          </Button>
        }
      />
      {!d && <p className="text-destructive text-sm">Failed to load reports</p>}
      {d && (
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="font-bold mb-3">Students by Class</h3>
            <div className="space-y-2">
              {d.studentsByClass?.map((row) => {
                const max = Math.max(...(d.studentsByClass || []).map((x) => x.c), 1);
                return (
                  <div key={row.name} className="flex items-center gap-3 text-sm">
                    <span className="w-36 shrink-0">{row.name}</span>
                    <div className="flex-1 bg-secondary rounded-full h-5 overflow-hidden">
                      <div className="bg-primary h-full rounded-full" style={{ width: `${(row.c / max) * 100}%` }} />
                    </div>
                    <b className="w-10 text-right">{row.c}</b>
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid lg:grid-cols-2 gap-5">
            <Card className="p-5">
              <h3 className="font-bold mb-3">Fees by Class</h3>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-muted-foreground">
                    <th className="py-2">Class</th><th>Assigned</th><th>Collected</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {d.feeByClass?.map((row) => (
                    <tr key={row.name} className="border-t border-border">
                      <td className="py-2">{row.name}</td>
                      <td>{Math.round(row.total)}</td>
                      <td className="font-semibold text-emerald-700">{Math.round(row.collected)}</td>
                      <td className="text-right">
                        <div className="inline-block bg-secondary rounded-full h-3 w-24 overflow-hidden align-middle">
                          <div className="bg-emerald-600 h-full" style={{ width: `${row.total ? Math.min(100, (row.collected / row.total) * 100) : 0}%` }} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Card className="p-5">
              <h3 className="font-bold mb-3">Exam Results</h3>
              <div className="space-y-2">
                {d.resultStats?.map((row, i) => (
                  <div key={i} className="flex justify-between text-sm border-b border-border py-2">
                    <span>{row.exam} · {row.class_name}</span>
                    <span>
                      <b>{row.passed}/{row.appeared}</b> passed{" "}
                      <Badge value={row.pct >= 50 ? "passed" : "failed"} /> <b>{Math.round(row.pct)}%</b>
                    </span>
                  </div>
                ))}
                {!d.resultStats?.length && <p className="text-sm text-muted-foreground">No published results yet</p>}
              </div>
            </Card>
          </div>

          <Card className="p-5">
            <h3 className="font-bold mb-3">Attendance — last 30 days</h3>
            <div className="flex items-end gap-1 h-28">
              {d.attendance30?.map((row) => (
                <div
                  key={row.date}
                  title={`${row.date}: ${Math.round(row.rate)}%`}
                  className="flex-1 bg-primary/70 rounded-t hover:bg-primary min-w-[6px]"
                  style={{ height: `${Math.max(4, row.rate)}%` }}
                />
              ))}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground mt-2">
              <span>{d.attendance30?.[0]?.date ? fmtDate(d.attendance30[0].date) : ""}</span>
              <span>Today</span>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

/* ================= BACKUP ================= */
export function BackupSection() {
  const [busy, setBusy] = useState(false);
  const system = useItem<{
    database: { file: string; size: number };
    tables: number;
    users: number;
    sessions: number;
    settings: number;
    uptime: number;
    node: string;
  }>("/api/admin/system");

  const fmtSize = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(2)} MB` : `${(b / 1024).toFixed(1)} KB`);

  const download = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/backup", { credentials: "include" });
      if (!res.ok) throw new Error(`Backup failed: ${res.status}`);
      const text = await res.text();
      const url = URL.createObjectURL(new Blob([text], { type: "application/sql" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `school-backup-${new Date().toISOString().slice(0, 10)}.sql`;
      a.click();
      URL.revokeObjectURL(url);
      toast("Backup downloaded");
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SectionTitle title="Backup & System" subtitle="Full database backup as SQL + system info" />
      <div className="grid lg:grid-cols-2 gap-5">
        <Card className="p-6">
          <h3 className="font-bold mb-2">Database Backup</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Downloads a complete SQL dump of all data — students, fees, exams, CMS, everything. Restore by importing into SQLite.
          </p>
          <Button variant="gold" loading={busy} onClick={download}>
            <Download className="h-4 w-4" /> Download Backup (.sql)
          </Button>
        </Card>
        <Card className="p-6">
          <h3 className="font-bold mb-3">System Info</h3>
          {system.loading && <PageLoading />}
          {system.data && (
            <>
              <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
                <div className="bg-secondary rounded-xl p-3"><div className="text-xs text-muted-foreground">DB Size</div><b>{fmtSize(system.data.database?.size || 0)}</b></div>
                <div className="bg-secondary rounded-xl p-3"><div className="text-xs text-muted-foreground">Tables</div><b>{system.data.tables}</b></div>
                <div className="bg-secondary rounded-xl p-3"><div className="text-xs text-muted-foreground">Users</div><b>{system.data.users}</b></div>
                <div className="bg-secondary rounded-xl p-3"><div className="text-xs text-muted-foreground">Active Sessions</div><b>{system.data.sessions}</b></div>
                <div className="bg-secondary rounded-xl p-3"><div className="text-xs text-muted-foreground">Setting Keys</div><b>{system.data.settings}</b></div>
                <div className="bg-secondary rounded-xl p-3"><div className="text-xs text-muted-foreground">Node</div><b>{system.data.node}</b></div>
              </div>
              <p className="text-xs text-muted-foreground">File: {system.data.database?.file} · Uptime {Math.round((system.data.uptime || 0) / 60)} min</p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ================= SETTINGS ================= */
export function SettingsSection() {
  const settings = useItem<Record<string, string>>("/api/cms/settings");
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [saving, setSaving] = useState(false);

  // build form when loaded (merge _extra keys like admission_open, established_year…)
  if (!form && settings.data) {
    const { _extra, ...flat } = settings.data as Record<string, unknown>;
    setForm({ ...(flat as Record<string, string>), ...((_extra as Record<string, string>) || {}) });
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      await apiPut("/api/cms/settings", form);
      toast("Settings saved — site updated!");
      settings.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => (f ? { ...f, [k]: e.target.value } : f));

  const KEYS: { group: string; keys: { k: string; label: string; area?: boolean }[] }[] = [
    {
      group: "School Identity",
      keys: [
        { k: "school_name", label: "School Name" },
        { k: "school_tagline", label: "Tagline" },
        { k: "school_address", label: "Address", area: true },
        { k: "school_phone", label: "Phone" },
        { k: "school_email", label: "Email" },
        { k: "school_whatsapp", label: "WhatsApp" },
        { k: "school_facebook", label: "Facebook ID" },
        { k: "established_year", label: "Established Year" },
      ],
    },
    {
      group: "Admissions",
      keys: [
        { k: "admission_open", label: "Admissions Open?" },
        { k: "admission_phone", label: "Admission Contact" },
        { k: "total_seats", label: "Total Seats" },
        { k: "fee_structure_note", label: "Fee Note", area: true },
      ],
    },
    {
      group: "Social / SEO",
      keys: [
        { k: "meta_title", label: "Meta Title" },
        { k: "meta_description", label: "Meta Description", area: true },
        { k: "analytics_id", label: "Analytics ID" },
        { k: "footer_text", label: "Footer Text", area: true },
      ],
    },
  ];

  if (settings.loading) return <PageLoading />;

  return (
    <div>
      <SectionTitle title="Site Settings" subtitle="Global settings used across the public website & dashboards" />
      <form onSubmit={save} className="space-y-6 max-w-3xl">
        {KEYS.map(({ group, keys }) => (
          <Card key={group} className="p-5 space-y-4">
            <h3 className="font-bold flex items-center gap-2"><Globe className="h-4 w-4 text-primary" /> {group}</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {keys.map(({ k, label, area }) => (
                <div key={k} className={area ? "sm:col-span-2" : ""}>
                  <Field label={label}>
                    {area ? (
                      <TextArea rows={2} value={form?.[k] || ""} onChange={set(k)} />
                    ) : (
                      <TextInput value={form?.[k] || ""} onChange={set(k)} />
                    )}
                  </Field>
                </div>
              ))}
            </div>
          </Card>
        ))}
        <Button type="submit" variant="gold" loading={saving}>
          <Save className="h-4 w-4" /> Save All Settings
        </Button>
      </form>
    </div>
  );
}

/* ================= WEBSITE CMS (generic configs) ================= */
export function CmsSection({ module }: { module: string }) {
  const config = websiteConfigs()[module];
  if (!config) return <p className="text-destructive">Unknown CMS module: {module}</p>;
  return <ResourceSection config={config} />;
}
