import { useState } from "react";
import {
  UserPlus, Eye, FileDown, Upload, GraduationCap, IdCard, ArrowUpRight, Pencil, Trash2,
} from "lucide-react";
import {
  Badge, Button, Card, DataTable, Modal, Field, TextInput, TextArea, Select, toast, StatCard,
} from "@/components/sms/ui";
import { SectionTitle } from "@/components/sms/Shell";
import { useList, useItem, fmtDate, errMsg } from "@/lib/hooks";
import { api, apiDelete, apiPost, apiPut, apiForm, downloadFile, openPdf } from "@/lib/api";

interface StudentRow {
  id: number;
  admission_no: string;
  roll_no?: string;
  first_name: string;
  middle_name?: string;
  last_name?: string;
  gender?: string;
  dob?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  photo?: string;
  status: string;
  class_id?: number;
  section_id?: number;
  class_name?: string;
  section_name?: string;
  session_name?: string;
  admission_date?: string;
  previous_school?: string;
  notes?: string;
}

const emptyStudent: Record<string, string> = {
  first_name: "", middle_name: "", last_name: "", gender: "Female", dob: "", phone: "", email: "",
  address: "", city: "", state: "Uttar Pradesh", pincode: "", class_id: "", section_id: "",
  roll_no: "", admission_date: "", previous_school: "", notes: "", guardian_name: "",
  guardian_relation: "Father", guardian_phone: "", guardian_occupation: "", create_login: "0", password: "",
  status: "active",
};

export function StudentsSection() {
  const [q, setQ] = useState("");
  const [classId, setClassId] = useState("");
  const [statusF, setStatusF] = useState("");
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<StudentRow | null>(null);
  const [form, setForm] = useState<Record<string, string>>(emptyStudent);
  const [photo, setPhoto] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [confirmDel, setConfirmDel] = useState<StudentRow | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [promoteClass, setPromoteClass] = useState("");
  const [selected, setSelected] = useState<number[]>([]);

  const classes = useList<{ id: number; name: string }>("/api/academics/classes", { limit: 100 });
  const sections = useList<{ id: number; name: string; class_id: number }>(
    "/api/academics/sections",
    { limit: 100 },
    []
  );
  const list = useList<StudentRow>(
    "/api/students",
    { q, class_id: classId, status: statusF, page, limit: 15 },
    [q, classId, statusF, page]
  );
  const detail = useItem<{
    student: StudentRow;
    guardians: { id: number; relation: string; name: string; phone: string; occupation?: string; is_primary: number }[];
    documents: { id: number; doc_type: string; file_path: string; verified: number }[];
    statusHistory: { status: string; remarks: string; changed_at: string; changed_by_name?: string }[];
    promotions: { from_class?: string; to_class?: string; promoted_on: string }[];
    attendance90: { status: string; c: number }[];
  }>(detailId ? `/api/students/${detailId}` : null);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const openCreate = () => {
    setForm({ ...emptyStudent });
    setPhoto(null);
    setEditing(null);
    setShowForm(true);
  };
  const openEdit = (row: StudentRow) => {
    const base: Record<string, string> = {};
    for (const k of Object.keys(emptyStudent)) base[k] = String((row as unknown as Record<string, unknown>)[k] ?? "");
    base.class_id = String(row.class_id ?? "");
    base.section_id = String(row.section_id ?? "");
    setForm(base);
    setPhoto(null);
    setEditing(row);
    setShowForm(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(form)) if (v !== "" && ["first_name", "middle_name", "last_name", "gender", "dob", "phone", "email", "address", "city", "state", "pincode", "class_id", "section_id", "roll_no", "admission_date", "previous_school", "notes", "status"].includes(k)) fd.append(k, v);
        if (photo) fd.append("photo", photo);
        await api(`/api/students/${editing.id}`, { method: "PUT", formData: fd });
        toast("Student updated");
      } else {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => { if (v !== "") fd.append(k, v); });
        if (photo) fd.append("photo", photo);
        const res = await apiForm<{ login?: { username: string } }>("/api/students", fd);
        toast(res.login ? `Student created — login: ${res.login.username}` : "Student created");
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
      await apiDelete(`/api/students/${confirmDel.id}`);
      toast("Student deleted");
      setConfirmDel(null);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
      setConfirmDel(null);
    }
  };

  const doImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      const res = await apiForm<{ created: number; errors: string[] }>("/api/students/import", fd);
      toast(`Imported ${res.created} students${res.errors.length ? `, ${res.errors.length} errors` : ""}`);
      if (res.errors.length) alert(res.errors.join("\n"));
      setShowImport(false);
      setImportFile(null);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  const doPromote = async (e: React.FormEvent) => {
    e.preventDefault();
    const ids = selected.length ? selected : list.rows.map((r) => r.id);
    try {
      const res = await apiPost<{ promoted: number }>("/api/students/promote", {
        student_ids: ids.join(","),
        to_class: promoteClass,
        remarks: "Promoted via admin",
      });
      toast(`Promoted ${res.promoted} students`);
      setPromoteOpen(false);
      setSelected([]);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  const s = detail.data?.student;
  const filteredSections = sections.rows.filter((sec) => !form.class_id || sec.class_id === Number(form.class_id));

  return (
    <div>
      <SectionTitle
        title="Student Management"
        subtitle="Registration, profiles, documents, promotion & bulk import/export"
        right={
          <>
            <Button size="sm" variant="ghost" onClick={() => setShowImport(true)}>
              <Upload className="h-3.5 w-3.5" /> Import CSV
            </Button>
            <Button size="sm" variant="ghost" onClick={() => downloadFile("/api/students/export/csv", "students.csv")}>
              <FileDown className="h-3.5 w-3.5" /> Export
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPromoteOpen(true)}>
              <GraduationCap className="h-3.5 w-3.5" /> Promote
            </Button>
            <Button size="sm" onClick={openCreate}>
              <UserPlus className="h-3.5 w-3.5" /> New Student
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total Results" value={list.total} />
        <StatCard label="Showing Page" value={`${list.page}/${list.pages}`} />
        <StatCard label="Selected for promote" value={selected.length} accent="gold" />
        <StatCard label="Classes" value={classes.total} />
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <Select value={classId} onChange={(e) => { setClassId(e.target.value); setPage(1); }} className="w-auto">
          <option value="">All classes</option>
          {classes.rows.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Select value={statusF} onChange={(e) => { setStatusF(e.target.value); setPage(1); }} className="w-auto">
          <option value="">All statuses</option>
          {["active", "inactive", "transferred", "graduated"].map((s2) => (
            <option key={s2} value={s2}>{s2}</option>
          ))}
        </Select>
      </div>

      <DataTable
        columns={[
          {
            key: "select",
            label: "",
            render: (r) => (
              <input
                type="checkbox"
                checked={selected.includes(r.id as number)}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) =>
                  setSelected((prev) => (e.target.checked ? [...prev, r.id as number] : prev.filter((x) => x !== r.id)))
                }
              />
            ),
          },
          { key: "admission_no", label: "Admission No", render: (r) => <span className="font-mono text-xs font-semibold">{r.admission_no}</span> },
          {
            key: "name",
            label: "Name",
            render: (r) => `${r.first_name} ${r.middle_name || ""} ${r.last_name || ""}`.trim(),
          },
          { key: "class_name", label: "Class", render: (r) => `${r.class_name || "—"} ${r.section_name || ""}` },
          { key: "roll_no", label: "Roll" },
          { key: "phone", label: "Phone" },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
          {
            key: "_a",
            label: "",
            className: "text-right whitespace-nowrap",
            render: (r) => (
              <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                <button className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-primary" title="Profile" onClick={() => setDetailId(r.id)}>
                  <Eye className="h-4 w-4" />
                </button>
                <button className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-primary" title="Edit" onClick={() => openEdit(r)}>
                  <Pencil className="h-4 w-4" />
                </button>
                <button className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-destructive" title="Delete" onClick={() => setConfirmDel(r)}>
                  <Trash2 className="h-4 w-4" />
                </button>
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
        searchPlaceholder="Search name / admission no / phone…"
        onRowClick={(r) => setDetailId(r.id)}
      />

      {/* ADD / EDIT */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title={editing ? `Edit ${editing.first_name}` : "New Student Registration"} wide>
        <form onSubmit={save} className="grid sm:grid-cols-2 gap-4">
          <Field label="First Name" required><TextInput value={form.first_name} onChange={set("first_name")} required /></Field>
          <Field label="Middle Name"><TextInput value={form.middle_name} onChange={set("middle_name")} /></Field>
          <Field label="Last Name"><TextInput value={form.last_name} onChange={set("last_name")} /></Field>
          <Field label="Gender"><Select value={form.gender} onChange={set("gender")}><option>Female</option><option>Male</option></Select></Field>
          <Field label="Date of Birth"><TextInput type="date" value={form.dob} onChange={set("dob")} /></Field>
          <Field label="Phone"><TextInput value={form.phone} onChange={set("phone")} /></Field>
          <Field label="Email"><TextInput type="email" value={form.email} onChange={set("email")} /></Field>
          <Field label="Admission Date"><TextInput type="date" value={form.admission_date} onChange={set("admission_date")} /></Field>
          <Field label="Class" required>
            <Select value={form.class_id} onChange={set("class_id")} required>
              <option value="">Select…</option>
              {classes.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Section">
            <Select value={form.section_id} onChange={set("section_id")}>
              <option value="">Select…</option>
              {filteredSections.map((sec) => <option key={sec.id} value={sec.id}>{sec.name}</option>)}
            </Select>
          </Field>
          {!editing && <Field label="Roll No"><TextInput value={form.roll_no} onChange={set("roll_no")} /></Field>}
          <Field label="Status">
            <Select value={form.status} onChange={set("status")}>
              {["active", "inactive", "transferred", "graduated"].map((s2) => <option key={s2}>{s2}</option>)}
            </Select>
          </Field>
          <div className="sm:col-span-2"><Field label="Address"><TextArea rows={2} value={form.address} onChange={set("address")} /></Field></div>
          <Field label="City"><TextInput value={form.city} onChange={set("city")} /></Field>
          <Field label="Pincode"><TextInput value={form.pincode} onChange={set("pincode")} /></Field>
          <Field label="Previous School"><TextInput value={form.previous_school} onChange={set("previous_school")} /></Field>
          <Field label="Photo"><input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:px-4 file:py-2 file:rounded-full file:border-0 file:bg-primary file:text-primary-foreground file:text-xs file:font-semibold" /></Field>

          {!editing && (
            <>
              <div className="sm:col-span-2 pt-2 border-t border-border text-sm font-semibold">Guardian (optional)</div>
              <Field label="Guardian Name"><TextInput value={form.guardian_name} onChange={set("guardian_name")} /></Field>
              <Field label="Relation"><Select value={form.guardian_relation} onChange={set("guardian_relation")}><option>Father</option><option>Mother</option><option>Guardian</option></Select></Field>
              <Field label="Guardian Phone"><TextInput value={form.guardian_phone} onChange={set("guardian_phone")} /></Field>
              <Field label="Occupation"><TextInput value={form.guardian_occupation} onChange={set("guardian_occupation")} /></Field>
              <Field label="Create login account?">
                <Select value={form.create_login} onChange={set("create_login")}>
                  <option value="0">No</option>
                  <option value="1">Yes</option>
                </Select>
              </Field>
              <Field label="Login password" hint="Default: admission no + @123"><TextInput value={form.password} onChange={set("password")} /></Field>
            </>
          )}

          <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? "Save Changes" : "Register Student"}</Button>
          </div>
        </form>
      </Modal>

      {/* PROFILE DETAIL */}
      <Modal open={!!detailId} onClose={() => setDetailId(null)} title={s ? `${s.first_name} ${s.last_name || ""} — ${s.admission_no}` : "Student Profile"} wide>
        {detail.loading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {s && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row gap-5">
              <div className="h-28 w-28 rounded-2xl bg-secondary border border-border overflow-hidden shrink-0 flex items-center justify-center">
                {s.photo ? <img src={s.photo} alt="" className="h-full w-full object-cover" /> : <span className="text-4xl font-bold text-muted-foreground">{s.first_name[0]}</span>}
              </div>
              <div className="flex-1 grid grid-cols-2 gap-x-5 gap-y-1.5 text-sm">
                {[
                  ["Class", `${s.class_name || "—"} ${s.section_name || ""}`],
                  ["Roll No", s.roll_no || "—"],
                  ["Gender", s.gender || "—"],
                  ["DOB", fmtDate(s.dob)],
                  ["Phone", s.phone || "—"],
                  ["Admission Date", fmtDate(s.admission_date)],
                  ["Session", s.session_name || "—"],
                  ["Status", s.status],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between border-b border-border py-1">
                    <span className="text-muted-foreground">{k}</span>
                    <span className="font-medium">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <Card className="p-4">
                <h4 className="font-bold text-sm mb-3">Guardians</h4>
                {detail.data?.guardians?.map((g) => (
                  <div key={g.id} className="text-sm mb-2 pb-2 border-b border-border last:border-0">
                    <div className="font-semibold">
                      {g.name} {g.is_primary ? <Badge value="primary" /> : null}
                    </div>
                    <div className="text-muted-foreground text-xs">
                      {g.relation} · {g.phone || "no phone"} {g.occupation ? `· ${g.occupation}` : ""}
                    </div>
                  </div>
                ))}
                {!detail.data?.guardians?.length && <p className="text-xs text-muted-foreground">No guardians</p>}
              </Card>
              <Card className="p-4">
                <h4 className="font-bold text-sm mb-3">Attendance (90 days)</h4>
                <div className="flex flex-wrap gap-2">
                  {detail.data?.attendance90?.map((a) => (
                    <span key={a.status} className="text-xs">
                      <Badge value={a.status} /> <b>{a.c}</b>
                    </span>
                  ))}
                  {!detail.data?.attendance90?.length && <p className="text-xs text-muted-foreground">No attendance records</p>}
                </div>
                <h4 className="font-bold text-sm mt-4 mb-2">Status History</h4>
                {detail.data?.statusHistory?.slice(0, 4).map((h, i) => (
                  <div key={i} className="text-xs text-muted-foreground">
                    <Badge value={h.status} /> {fmtDate(h.changed_at)} — {h.remarks}
                  </div>
                ))}
              </Card>
            </div>

            <Card className="p-4">
              <h4 className="font-bold text-sm mb-3">Documents</h4>
              <div className="flex flex-wrap gap-2">
                {detail.data?.documents?.map((doc) => (
                  <a key={doc.id} href={doc.file_path} target="_blank" rel="noreferrer" className="text-xs px-3 py-1.5 rounded-full border border-border hover:border-primary">
                    {doc.doc_type} {doc.verified ? "✓" : "…"}
                  </a>
                ))}
                {!detail.data?.documents?.length && <p className="text-xs text-muted-foreground">No documents</p>}
              </div>
            </Card>

            <div className="flex flex-wrap gap-2 pt-3 border-t border-border">
              <Button size="sm" variant="outline" onClick={() => openPdf(`/api/documents/student/${s.id}/idcard.pdf`)}>
                <IdCard className="h-3.5 w-3.5" /> ID Card
              </Button>
              <Button size="sm" variant="ghost" onClick={() => openEdit(s)}>
                <Pencil className="h-3.5 w-3.5" /> Edit
              </Button>
              <div className="flex-1" />
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => { setConfirmDel(s); }}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* IMPORT */}
      <Modal open={showImport} onClose={() => setShowImport(false)} title="Bulk Import Students (CSV)">
        <form onSubmit={doImport} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            CSV header must include <code className="bg-secondary px-1 rounded">first_name</code>. Optional columns: last_name,
            gender, dob, phone, email, address, class_name, section_name, roll_no, guardian_name, guardian_phone, admission_no.
          </p>
          <input type="file" accept=".csv,.txt" required onChange={(e) => setImportFile(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:px-4 file:py-2 file:rounded-full file:border-0 file:bg-primary file:text-primary-foreground file:text-xs file:font-semibold" />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setShowImport(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Import</Button>
          </div>
        </form>
      </Modal>

      {/* PROMOTE */}
      <Modal open={promoteOpen} onClose={() => setPromoteOpen(false)} title="Promote Students">
        <form onSubmit={doPromote} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {selected.length ? `${selected.length} selected students` : `All ${list.rows.length} students on this page`} will be promoted
            to the chosen class.
          </p>
          <Field label="Promote to class" required>
            <Select value={promoteClass} onChange={(e) => setPromoteClass(e.target.value)} required>
              <option value="">Select…</option>
              {classes.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setPromoteOpen(false)}>Cancel</Button>
            <Button type="submit" variant="gold" disabled={!promoteClass}>Promote</Button>
          </div>
        </form>
      </Modal>

      {/* DELETE */}
      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title="Delete Student">
        <p className="text-sm text-muted-foreground mb-4">
          Delete <b>{confirmDel?.first_name} {confirmDel?.last_name}</b> ({confirmDel?.admission_no})? Students with fee payment
          history cannot be deleted — set status instead.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDel(null)}>Cancel</Button>
          <Button variant="danger" onClick={remove}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}
