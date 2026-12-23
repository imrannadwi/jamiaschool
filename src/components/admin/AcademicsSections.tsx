import { useState } from "react";
import { Plus, Trash2, CheckCircle2 } from "lucide-react";
import { Badge, Button, Card, DataTable, Modal, Field, TextInput, TextArea, Select, toast } from "@/components/sms/ui";
import { SectionTitle } from "@/components/sms/Shell";
import { useList, fmtDate, errMsg } from "@/lib/hooks";
import { apiPost, apiDelete } from "@/lib/api";
import { ResourceSection, statusOpts } from "./generic";

export type AcademicsTab =
  | "sessions" | "classes" | "sections" | "subjects" | "timetable"
  | "attendance" | "homework" | "materials" | "leaves" | "allocations";

export function AcademicsArea({ tab }: { tab: AcademicsTab }) {
  switch (tab) {
    case "sessions":
      return (
        <ResourceSection
          config={{
            title: "Academic Sessions",
            subtitle: "One session must be marked current — drives students, fees & exams",
            endpoint: "/api/academics/sessions",
            columns: [
              { key: "name", label: "Session" },
              { key: "start_date", label: "Start", render: (r) => fmtDate(String(r.start_date)) },
              { key: "end_date", label: "End", render: (r) => fmtDate(String(r.end_date)) },
              { key: "is_current", label: "Current", render: (r) => (Number(r.is_current) ? <Badge value="active" /> : "—") },
              { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
            ],
            fields: [
              { name: "name", label: "Session name", required: true, placeholder: "2027-28" },
              { name: "start_date", label: "Start date", type: "date" },
              { name: "end_date", label: "End date", type: "date" },
              { name: "is_current", label: "Current session?", type: "select", options: [{ value: "1", label: "Yes — make current" }, { value: "0", label: "No" }], default: "0" },
              { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
            ],
          }}
        />
      );
    case "classes":
      return (
        <ResourceSection
          config={{
            title: "Classes",
            endpoint: "/api/academics/classes",
            columns: [
              { key: "name", label: "Class" },
              { key: "level", label: "Level" },
              { key: "position", label: "Order" },
              { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
            ],
            fields: [
              { name: "name", label: "Class name", required: true, placeholder: "Class 6" },
              { name: "level", label: "Level", type: "select", options: [
                { value: "pre_primary", label: "Pre Primary" }, { value: "primary", label: "Primary" },
                { value: "secondary", label: "Secondary" }, { value: "deeni", label: "Deeni" },
              ], default: "primary" },
              { name: "position", label: "Order", type: "number", default: "0" },
              { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
            ],
          }}
        />
      );
    case "sections":
      return <SectionsManager />;
    case "subjects":
      return (
        <ResourceSection
          config={{
            title: "Subjects",
            endpoint: "/api/academics/subjects",
            columns: [
              { key: "name", label: "Subject" },
              { key: "code", label: "Code" },
              { key: "type", label: "Type" },
              { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
            ],
            fields: [
              { name: "name", label: "Subject name", required: true },
              { name: "code", label: "Code" },
              { name: "type", label: "Type", type: "select", options: [
                { value: "theory", label: "Theory" }, { value: "practical", label: "Practical" }, { value: "deeni", label: "Deeni" },
              ], default: "theory" },
              { name: "position", label: "Order", type: "number", default: "0" },
              { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
            ],
          }}
        />
      );
    case "allocations":
      return <Allocations />;
    case "timetable":
      return <Timetable />;
    case "attendance":
      return <AttendanceArea />;
    case "homework":
      return <HomeworkArea />;
    case "materials":
      return <MaterialsArea />;
    case "leaves":
      return <LeavesArea />;
    default:
      return null;
  }
}

function SectionsManager() {
  const classes = useList<{ id: number; name: string }>("/api/academics/classes", { limit: 100 });
  const staff = useList<{ id: number; name: string }>("/api/staff", { limit: 100 });
  return (
    <ResourceSection
      config={{
        title: "Sections",
        endpoint: "/api/academics/sections",
        columns: [
          { key: "class_name", label: "Class" },
          { key: "name", label: "Section" },
          { key: "capacity", label: "Capacity" },
          { key: "class_teacher", label: "Class Teacher" },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
        ],
        fields: [
          { name: "class_id", label: "Class", type: "select", required: true, options: classes.rows.map((c) => ({ value: c.id, label: c.name })) },
          { name: "name", label: "Section name", required: true, placeholder: "A" },
          { name: "capacity", label: "Capacity", type: "number", default: "40" },
          { name: "class_teacher_id", label: "Class teacher", type: "select", options: staff.rows.map((s) => ({ value: s.id, label: s.name })) },
          { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
        ],
      }}
    />
  );
}

function Allocations() {
  const classes = useList<{ id: number; name: string }>("/api/academics/classes", { limit: 100 });
  const subjects = useList<{ id: number; name: string }>("/api/academics/subjects", { limit: 100 });
  const staff = useList<{ id: number; name: string }>("/api/staff", { limit: 100 });
  const list = useList<{ id: number; class_name: string; subject_name: string; teacher_name?: string }>(
    "/api/academics/class-subjects"
  );
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ class_id: "", subject_id: "", teacher_id: "" });
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost("/api/academics/class-subjects", {
        class_id: Number(form.class_id),
        subject_id: Number(form.subject_id),
        teacher_id: form.teacher_id ? Number(form.teacher_id) : null,
      });
      toast("Allocated");
      setOpen(false);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };
  return (
    <div>
      <SectionTitle
        title="Class → Subject → Teacher Allocation"
        right={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" /> Allocate</Button>}
      />
      <DataTable
        columns={[
          { key: "class_name", label: "Class" },
          { key: "subject_name", label: "Subject" },
          { key: "teacher_name", label: "Teacher" },
          {
            key: "_a", label: "", className: "text-right",
            render: (r) => (
              <button className="text-destructive" onClick={async (e) => {
                e.stopPropagation();
                try { await apiDelete(`/api/academics/class-subjects/${r.id}`); list.reload(); } catch (err) { toast(errMsg(err), "error"); }
              }}><Trash2 className="h-4 w-4" /></button>
            ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Allocate Subject">
        <form onSubmit={add} className="space-y-4">
          <Field label="Class" required>
            <Select value={form.class_id} onChange={(e) => setForm({ ...form, class_id: e.target.value })} required>
              <option value="">Select…</option>
              {classes.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Subject" required>
            <Select value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })} required>
              <option value="">Select…</option>
              {subjects.rows.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Teacher">
            <Select value={form.teacher_id} onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}>
              <option value="">Select…</option>
              {staff.rows.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Allocate</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function Timetable() {
  const sections = useList<{ id: number; name: string; class_name: string }>("/api/academics/sections", { limit: 100 });
  const subjects = useList<{ id: number; name: string }>("/api/academics/subjects", { limit: 100 });
  const staff = useList<{ id: number; name: string }>("/api/staff", { limit: 100 });
  const [sectionId, setSectionId] = useState("");
  const list = useList<{ id: number; day: string; period_no: number; start_time?: string; end_time?: string; subject_name?: string; teacher_name?: string; room?: string }>(
    sectionId ? "/api/academics/timetable" : null as never,
    { section_id: sectionId },
    [sectionId]
  );
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ day: "Monday", period_no: "1", start_time: "08:00", end_time: "08:45", subject_id: "", teacher_id: "", room: "" });

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost("/api/academics/timetable", {
        section_id: Number(sectionId),
        ...form,
        period_no: Number(form.period_no),
        subject_id: form.subject_id ? Number(form.subject_id) : null,
        teacher_id: form.teacher_id ? Number(form.teacher_id) : null,
      });
      toast("Period added");
      setOpen(false);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  const grid: Record<string, typeof list.rows> = {};
  for (const d of DAYS) grid[d] = [];
  for (const row of list.rows) if (grid[row.day]) grid[row.day].push(row);

  return (
    <div>
      <SectionTitle
        title="Timetable"
        subtitle="Weekly period grid per section"
        right={
          sectionId ? (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Period
            </Button>
          ) : undefined
        }
      />
      <div className="mb-4">
        <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="w-auto min-w-[220px]">
          <option value="">Select section…</option>
          {sections.rows.map((s) => <option key={s.id} value={s.id}>{s.class_name} — {s.name}</option>)}
        </Select>
      </div>
      {sectionId && (
        <Card className="overflow-x-auto p-4">
          <table className="w-full text-xs min-w-[700px]">
            <thead>
              <tr>
                <th className="p-2 text-left text-muted-foreground font-semibold">Day</th>
                {[1, 2, 3, 4, 5, 6].map((p) => (
                  <th key={p} className="p-2 text-center text-muted-foreground font-semibold">P{p}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((day) => (
                <tr key={day} className="border-t border-border">
                  <td className="p-2 font-semibold whitespace-nowrap">{day}</td>
                  {[1, 2, 3, 4, 5, 6].map((p) => {
                    const cell = grid[day].find((r) => r.period_no === p);
                    return (
                      <td key={p} className="p-1.5 align-top">
                        {cell ? (
                          <div className="bg-secondary rounded-lg p-2 border border-border">
                            <div className="font-semibold text-primary">{cell.subject_name || "—"}</div>
                            <div className="text-muted-foreground">{cell.start_time}–{cell.end_time}</div>
                            <div className="text-muted-foreground">{cell.teacher_name || ""}</div>
                            <button
                              className="text-destructive mt-1"
                              onClick={async () => {
                                try { await apiDelete(`/api/academics/timetable/${cell.id}`); list.reload(); } catch (err) { toast(errMsg(err), "error"); }
                              }}
                            >
                              <Trash2 className="h-3 w-3 inline" />
                            </button>
                          </div>
                        ) : (
                          <button
                            className="w-full h-16 rounded-lg border border-dashed border-border hover:border-primary/50 text-muted-foreground"
                            onClick={() => { setForm({ ...form, day, period_no: String(p) }); setOpen(true); }}
                          >
                            +
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Add Timetable Period">
        <form onSubmit={add} className="grid sm:grid-cols-2 gap-4">
          <Field label="Day">
            <Select value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })}>
              {DAYS.map((d) => <option key={d}>{d}</option>)}
            </Select>
          </Field>
          <Field label="Period"><TextInput type="number" min={1} max={8} value={form.period_no} onChange={(e) => setForm({ ...form, period_no: e.target.value })} /></Field>
          <Field label="Start"><TextInput type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} /></Field>
          <Field label="End"><TextInput type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} /></Field>
          <Field label="Subject">
            <Select value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
              <option value="">Select…</option>
              {subjects.rows.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Teacher">
            <Select value={form.teacher_id} onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}>
              <option value="">Select…</option>
              {staff.rows.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Room"><TextInput value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} /></Field>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Add</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

const ATT_STATES = ["present", "absent", "late", "half_day", "holiday"];

function AttendanceArea() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const classes = useList<{ id: number; name: string }>("/api/academics/classes", { limit: 100 });
  const sections = useList<{ id: number; name: string; class_id: number }>("/api/academics/sections", { limit: 100 });
  const roster = useList<{ id: number; first_name: string; last_name?: string; admission_no: string; status?: string; class_name?: string; section_name?: string }>(
    "/api/attendance/roster",
    { date, class_id: classId, section_id: sectionId },
    [date, classId, sectionId]
  );
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [staffMode, setStaffMode] = useState(false);
  const staffList = useList<{ id: number; name: string; employee_id: string }>("/api/staff", { limit: 100 });
  const staffAtt = useList<{ staff_id: number; status: string }>("/api/attendance/staff", { date }, [date]);

  const save = async () => {
    setSaving(true);
    try {
      if (staffMode) {
        const entries = staffList.rows.map((s) => ({
          staff_id: s.id,
          status: marks[s.id] || staffAtt.rows.find((a) => a.staff_id === s.id)?.status || "present",
        }));
        await apiPost("/api/attendance/staff", { date, entries: JSON.stringify(entries) });
        toast("Staff attendance saved");
      } else {
        const entries = roster.rows.map((r) => ({
          student_id: r.id,
          status: marks[r.id] || r.status || "present",
        }));
        await apiPost("/api/attendance/students", { date, entries: JSON.stringify(entries) });
        toast("Attendance saved");
      }
      roster.reload();
      staffAtt.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const setAll = (status: string) => {
    const next: Record<number, string> = {};
    if (staffMode) staffList.rows.forEach((s) => (next[s.id] = status));
    else roster.rows.forEach((r) => (next[r.id] = status));
    setMarks(next);
  };

  const rows = staffMode
    ? staffList.rows.map((s) => ({
        id: s.id,
        name: s.name,
        admission_no: s.employee_id,
        current: marks[s.id] || staffAtt.rows.find((a) => a.staff_id === s.id)?.status || "",
      }))
    : roster.rows.map((r) => ({
        id: r.id,
        name: `${r.first_name} ${r.last_name || ""}`,
        admission_no: r.admission_no,
        current: marks[r.id] || r.status || "",
      }));

  return (
    <div>
      <SectionTitle
        title="Daily Attendance"
        subtitle="Mark student or staff attendance — saved to database instantly"
        right={
          <Button size="sm" variant="gold" loading={saving} onClick={save}>
            <CheckCircle2 className="h-3.5 w-3.5" /> Save Attendance
          </Button>
        }
      />
      <div className="flex flex-wrap gap-3 mb-4 items-center">
        <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-auto" />
        {!staffMode && (
          <>
            <Select value={classId} onChange={(e) => { setClassId(e.target.value); setSectionId(""); }} className="w-auto">
              <option value="">All classes</option>
              {classes.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="w-auto">
              <option value="">All sections</option>
              {sections.rows.filter((s) => !classId || s.class_id === Number(classId)).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
          </>
        )}
        <div className="flex gap-1.5">
          <Button size="sm" variant={staffMode ? "ghost" : "primary"} onClick={() => { setStaffMode(false); setMarks({}); }}>Students</Button>
          <Button size="sm" variant={staffMode ? "primary" : "ghost"} onClick={() => { setStaffMode(true); setMarks({}); }}>Staff</Button>
        </div>
        <div className="flex gap-1.5 ml-auto">
          {ATT_STATES.slice(0, 4).map((st2) => (
            <Button key={st2} size="sm" variant="ghost" onClick={() => setAll(st2)}>All {st2}</Button>
          ))}
        </div>
      </div>
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-secondary/60 text-left">
              <th className="px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">{staffMode ? "Emp ID" : "Admission No"}</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Name</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Status</th>
            </tr>
          </thead>
          <tbody>
            {(staffMode ? staffList.loading : roster.loading) && (
              <tr><td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">Loading…</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-border/60">
                <td className="px-4 py-2.5 font-mono text-xs">{r.admission_no}</td>
                <td className="px-4 py-2.5 font-semibold">{r.name}</td>
                <td className="px-4 py-2.5">
                  <div className="flex gap-1.5 flex-wrap">
                    {ATT_STATES.filter((s) => !staffMode || s !== "holiday").map((s2) => {
                      const active = (r.current || "present") === s2;
                      return (
                        <button
                          key={s2}
                          onClick={() => setMarks((prev) => ({ ...prev, [r.id]: s2 }))}
                          className={`px-3 py-1 rounded-full text-xs font-semibold border transition-smooth ${
                            active
                              ? s2 === "present"
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : s2 === "absent"
                                ? "bg-destructive text-white border-destructive"
                                : "bg-amber-500 text-white border-amber-500"
                              : "border-border hover:border-primary/50"
                          }`}
                        >
                          {s2.replace("_", " ")}
                        </button>
                      );
                    })}
                  </div>
                </td>
              </tr>
            ))}
            {!rows.length && !(staffMode ? staffList.loading : roster.loading) && (
              <tr><td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">No records — pick a class/section</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function HomeworkArea() {
  const classes = useList<{ id: number; name: string }>("/api/academics/classes", { limit: 100 });
  const subjects = useList<{ id: number; name: string }>("/api/academics/subjects", { limit: 100 });
  const list = useList<{ id: number; title: string; class_name?: string; subject_name?: string; teacher_name?: string; due_date?: string }>(
    "/api/academics/homework"
  );
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ class_id: "", subject_id: "", title: "", description: "", due_date: "" });
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost("/api/academics/homework", {
        class_id: Number(form.class_id),
        subject_id: form.subject_id ? Number(form.subject_id) : null,
        title: form.title,
        description: form.description,
        due_date: form.due_date || null,
      });
      toast("Homework assigned");
      setOpen(false);
      setForm({ class_id: "", subject_id: "", title: "", description: "", due_date: "" });
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };
  return (
    <div>
      <SectionTitle
        title="Homework & Assignments"
        subtitle="Visible to students & parents in their dashboards"
        right={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" /> New Homework</Button>}
      />
      <DataTable
        columns={[
          { key: "title", label: "Title" },
          { key: "class_name", label: "Class" },
          { key: "subject_name", label: "Subject" },
          { key: "teacher_name", label: "Teacher" },
          { key: "due_date", label: "Due", render: (r) => fmtDate(String(r.due_date || "")) },
          {
            key: "_a", label: "", className: "text-right",
            render: (r) => (
              <button className="text-destructive" onClick={async (e) => {
                e.stopPropagation();
                try { await apiDelete(`/api/academics/homework/${r.id}`); list.reload(); } catch (err) { toast(errMsg(err), "error"); }
              }}><Trash2 className="h-4 w-4" /></button>
            ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="New Homework">
        <form onSubmit={add} className="space-y-4">
          <Field label="Class" required>
            <Select value={form.class_id} onChange={(e) => setForm({ ...form, class_id: e.target.value })} required>
              <option value="">Select…</option>
              {classes.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Subject">
            <Select value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
              <option value="">Select…</option>
              {subjects.rows.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Title" required><TextInput value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
          <Field label="Description"><TextArea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Due date"><TextInput type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Assign</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function MaterialsArea() {
  const classes = useList<{ id: number; name: string }>("/api/academics/classes", { limit: 100 });
  const subjects = useList<{ id: number; name: string }>("/api/academics/subjects", { limit: 100 });
  const list = useList<{ id: number; title: string; class_name?: string; subject_name?: string; file_path?: string; url?: string; uploader?: string }>(
    "/api/academics/materials"
  );
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", class_id: "", subject_id: "", url: "" });
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { apiForm } = await import("@/lib/api");
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v) fd.append(k, k.endsWith("_id") ? String(Number(v)) : v); });
      if (file) fd.append("file", file);
      await apiForm("/api/academics/materials", fd);
      toast("Material uploaded");
      setOpen(false);
      setFile(null);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };
  return (
    <div>
      <SectionTitle
        title="Study Materials"
        subtitle="Notes & files shared with students"
        right={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" /> Upload Material</Button>}
      />
      <DataTable
        columns={[
          { key: "title", label: "Title" },
          { key: "class_name", label: "Class" },
          { key: "subject_name", label: "Subject" },
          { key: "uploader", label: "By" },
          {
            key: "_a", label: "Link", render: (r) =>
              r.file_path ? <a className="text-primary font-semibold text-xs" href={String(r.file_path)} target="_blank" rel="noreferrer">Open file ↗</a>
              : r.url ? <a className="text-primary font-semibold text-xs" href={String(r.url)} target="_blank" rel="noreferrer">Open link ↗</a> : "—",
          },
          {
            key: "_d", label: "", className: "text-right",
            render: (r) => (
              <button className="text-destructive" onClick={async (e) => {
                e.stopPropagation();
                try { await apiDelete(`/api/academics/materials/${r.id}`); list.reload(); } catch (err) { toast(errMsg(err), "error"); }
              }}><Trash2 className="h-4 w-4" /></button>
            ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Upload Study Material">
        <form onSubmit={add} className="space-y-4">
          <Field label="Title" required><TextInput value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
          <Field label="Class">
            <Select value={form.class_id} onChange={(e) => setForm({ ...form, class_id: e.target.value })}>
              <option value="">All classes</option>
              {classes.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Subject">
            <Select value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
              <option value="">Select…</option>
              {subjects.rows.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Description"><TextArea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="File (PDF etc.)">
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:px-4 file:py-2 file:rounded-full file:border-0 file:bg-primary file:text-primary-foreground file:text-xs file:font-semibold" />
          </Field>
          <Field label="…or external URL"><TextInput value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://…" /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Upload</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function LeavesArea() {
  const [statusF, setStatusF] = useState("pending");
  const list = useList<{
    id: number; applicant_type: string; applicant_name?: string;
    from_date: string; to_date: string; reason: string; status: string; decided_by_name?: string;
  }>("/api/staff/leaves/all", { status: statusF }, [statusF]);

  const decide = async (id: number, decision: string) => {
    try {
      const { apiPut } = await import("@/lib/api");
      await apiPut(`/api/staff/leaves/${id}/decide`, { status: decision, remarks: decision === "approved" ? "Approved by admin" : "Rejected" });
      toast(`Leave ${decision}`);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  return (
    <div>
      <SectionTitle title="Leave Applications" subtitle="Staff & student leave requests" />
      <div className="flex gap-2 mb-4">
        {["pending", "approved", "rejected", ""].map((s) => (
          <button
            key={s}
            onClick={() => setStatusF(s)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold border ${statusF === s ? "bg-primary text-primary-foreground border-primary" : "border-border"}`}
          >
            {s || "All"}
          </button>
        ))}
      </div>
      <DataTable
        columns={[
          { key: "applicant_name", label: "Applicant" },
          { key: "applicant_type", label: "Type" },
          { key: "from_date", label: "From", render: (r) => fmtDate(String(r.from_date)) },
          { key: "to_date", label: "To", render: (r) => fmtDate(String(r.to_date)) },
          { key: "reason", label: "Reason", render: (r) => <span className="line-clamp-2">{String(r.reason)}</span> },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
          {
            key: "_a", label: "", className: "text-right whitespace-nowrap",
            render: (r) =>
              r.status === "pending" ? (
                <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <Button size="sm" variant="primary" onClick={() => decide(r.id as number, "approved")}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => decide(r.id as number, "rejected")}>
                    Reject
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">{r.decided_by_name || ""}</span>
              ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
      />
    </div>
  );
}
