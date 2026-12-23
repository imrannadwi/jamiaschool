import { useState } from "react";
import { Plus, CalendarDays, PenLine, Award, Send, IdCard, FileText, Trash2, CheckCircle2 } from "lucide-react";
import { Badge, Button, Card, DataTable, Modal, Field, TextInput, Select, toast, StatCard, PageLoading } from "@/components/sms/ui";
import { SectionTitle } from "@/components/sms/Shell";
import { useList, useItem, fmtDate, errMsg } from "@/lib/hooks";
import { apiPost, apiPut, apiDelete, openPdf } from "@/lib/api";

type Tab = "exams" | "schedule" | "marks" | "results" | "grades";

export function ExamsSection() {
  const [tab, setTab] = useState<Tab>("exams");
  const [examId, setExamId] = useState<number | null>(null);
  const exams = useList<{ id: number; name: string; type: string; status: string; published_on?: string; subject_count: number }>(
    "/api/exams",
    { limit: 50 }
  );
  const currentExam = exams.rows.find((e) => e.id === examId) || exams.rows[0];

  return (
    <div>
      <SectionTitle
        title="Examinations & Results"
        subtitle="Schedule → marks entry → verification → publish → report cards"
        right={
          <Select
            value={currentExam?.id || ""}
            onChange={(e) => setExamId(Number(e.target.value))}
            className="w-auto min-w-[240px]"
          >
            {exams.rows.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} ({e.status})
              </option>
            ))}
          </Select>
        }
      />
      <div className="flex flex-wrap gap-2 mb-5">
        {(
          [
            ["exams", "Exams"],
            ["schedule", "Schedule"],
            ["marks", "Marks Entry"],
            ["results", "Results & Report Cards"],
            ["grades", "Grade Scale"],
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
      {tab === "exams" && <ExamsList onChanged={exams.reload} />}
      {tab === "schedule" && currentExam && <Schedule exam={currentExam} onChanged={exams.reload} />}
      {tab === "marks" && currentExam && <MarksEntry exam={currentExam} />}
      {tab === "results" && currentExam && <Results exam={currentExam} />}
      {tab === "grades" && <GradeScale />}
      {!currentExam && tab !== "exams" && tab !== "grades" && <p className="text-muted-foreground text-sm">Create an exam first.</p>}
    </div>
  );
}

function ExamsList({ onChanged }: { onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", type: "quarterly", start_date: "", end_date: "" });
  const [saving, setSaving] = useState(false);
  const list = useList<{ id: number; name: string; type: string; status: string; published_on?: string; subject_count: number; session_name?: string }>(
    "/api/exams",
    { limit: 50 }
  );

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiPost("/api/exams", form);
      toast("Exam created");
      setOpen(false);
      setForm({ name: "", type: "quarterly", start_date: "", end_date: "" });
      list.reload();
      onChanged();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const publish = async (id: number) => {
    if (!confirm("Publish results? Students and parents will see report cards.")) return;
    try {
      await apiPut(`/api/exams/${id}`, { status: "published" });
      toast("Results published!");
      list.reload();
      onChanged();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  const remove = async (id: number) => {
    if (!confirm("Delete exam with all schedule & marks?")) return;
    try {
      await apiDelete(`/api/exams/${id}`);
      toast("Exam deleted");
      list.reload();
      onChanged();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  return (
    <div>
      <SectionTitle
        title="Exams"
        right={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New Exam
          </Button>
        }
      />
      <DataTable
        columns={[
          { key: "name", label: "Exam" },
          { key: "type", label: "Type" },
          { key: "session_name", label: "Session" },
          { key: "subject_count", label: "Subjects" },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
          { key: "published_on", label: "Published", render: (r) => fmtDate(String(r.published_on || "")) },
          {
            key: "_a", label: "", className: "text-right whitespace-nowrap",
            render: (r) => (
              <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                {r.status !== "published" && (
                  <Button size="sm" variant="gold" onClick={() => publish(r.id as number)}>
                    <Send className="h-3.5 w-3.5" /> Publish
                  </Button>
                )}
                <button className="p-1.5 text-destructive" onClick={() => remove(r.id as number)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Create Exam">
        <form onSubmit={create} className="space-y-4">
          <Field label="Exam name" required><TextInput value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Annual Examination 2026-27" required /></Field>
          <Field label="Type">
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {["unit", "quarterly", "half_yearly", "annual"].map((t) => <option key={t}>{t}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start"><TextInput type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></Field>
            <Field label="End"><TextInput type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function Schedule({ exam, onChanged }: { exam: { id: number; name: string; status: string }; onChanged: () => void }) {
  const classes = useList<{ id: number; name: string }>("/api/academics/classes", { limit: 100 });
  const subjects = useList<{ id: number; name: string }>("/api/academics/subjects", { limit: 100 });
  const list = useList<{ id: number; subject_name: string; class_name: string; exam_date?: string; start_time?: string; max_marks: number; pass_marks: number }>(
    `/api/exams/${exam.id}/schedule`
  );
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ class_id: "", subject_id: "", exam_date: "", start_time: "09:00", max_marks: "100", pass_marks: "35" });
  const [saving, setSaving] = useState(false);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiPost(`/api/exams/${exam.id}/schedule`, {
        ...form,
        class_id: Number(form.class_id),
        subject_id: Number(form.subject_id),
        max_marks: Number(form.max_marks),
        pass_marks: Number(form.pass_marks),
      });
      toast("Scheduled");
      setOpen(false);
      list.reload();
      onChanged();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const del = async (id: number) => {
    try {
      await apiDelete(`/api/exams/schedule/${id}`);
      list.reload();
      onChanged();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  return (
    <div>
      <SectionTitle
        title={`Schedule — ${exam.name}`}
        subtitle="Subjects, dates, max & passing marks"
        right={
          <Button size="sm" onClick={() => setOpen(true)}>
            <CalendarDays className="h-3.5 w-3.5" /> Add Subject
          </Button>
        }
      />
      <DataTable
        columns={[
          { key: "class_name", label: "Class" },
          { key: "subject_name", label: "Subject" },
          { key: "exam_date", label: "Date", render: (r) => fmtDate(String(r.exam_date || "")) },
          { key: "start_time", label: "Time" },
          { key: "max_marks", label: "Max" },
          { key: "pass_marks", label: "Pass" },
          {
            key: "_a", label: "", className: "text-right",
            render: (r) => (
              <button className="text-destructive" onClick={(e) => { e.stopPropagation(); del(r.id as number); }}>
                <Trash2 className="h-4 w-4" />
              </button>
            ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Schedule Subject">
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
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><TextInput type="date" value={form.exam_date} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} /></Field>
            <Field label="Start time"><TextInput type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} /></Field>
            <Field label="Max marks"><TextInput type="number" value={form.max_marks} onChange={(e) => setForm({ ...form, max_marks: e.target.value })} /></Field>
            <Field label="Pass marks"><TextInput type="number" value={form.pass_marks} onChange={(e) => setForm({ ...form, pass_marks: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Add</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function MarksEntry({ exam }: { exam: { id: number; name: string; status: string } }) {
  const classes = useList<{ id: number; name: string }>("/api/academics/classes", { limit: 100 });
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const subjects = useList<{ id: number; name: string }>(
    classId ? "/api/academics/class-subjects" : null as never,
    { limit: 100 },
    [classId]
  );
  const roster = useList<{
    student_id: number; first_name: string; last_name?: string; admission_no: string; roll_no?: string;
    mark_id?: number; marks_obtained?: number | null; status?: string;
  }>(classId && subjectId ? `/api/exams/${exam.id}/marks` : null as never, { class_id: classId, subject_id: subjectId }, [classId, subjectId, exam.id]);

  const [entries, setEntries] = useState<Record<number, { marks: string; status: string }>>({});
  const [saving, setSaving] = useState(false);

  const loaded = roster.rows[0];
  const rows = roster.rows;
  const examSubject = (roster as unknown as { exam_subject?: { max_marks: number; pass_marks: number } }).exam_subject;
  // roster endpoint returns { exam_subject, rows } — but useList expects {rows}. Handle both:
  const listData = roster as unknown as { rows: unknown; exam_subject?: { max_marks: number; pass_marks: number } };

  const getVal = (r: (typeof rows)[0]) => {
    const e = entries[r.student_id];
    if (e) return e;
    return { marks: r.marks_obtained != null ? String(r.marks_obtained) : "", status: r.status === "absent" ? "absent" : "appeared" };
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = rows.map((r) => {
        const v = getVal(r);
        return {
          student_id: r.student_id,
          marks_obtained: v.status === "absent" ? null : v.marks === "" ? null : Number(v.marks),
          status: v.status === "absent" ? "absent" : v.marks === "" ? "appeared" : "appeared",
        };
      });
      const res = await apiPost<{ saved: number; errors: string[] }>(`/api/exams/${exam.id}/marks`, {
        class_id: Number(classId),
        subject_id: Number(subjectId),
        marks: JSON.stringify(payload),
      });
      toast(`Saved ${res.saved} marks`);
      if (res.errors.length) alert(res.errors.join("\n"));
      roster.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const generateRolls = async () => {
    try {
      const res = await apiPost<{ generated: number }>(`/api/exams/${exam.id}/rollnumbers`, { class_id: Number(classId) });
      toast(`Generated ${res.generated} roll numbers`);
      roster.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  const maxMarks = (listData as { exam_subject?: { max_marks: number } }).exam_subject?.max_marks ?? 100;

  if (exam.status === "published") {
    return <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-800">🔒 Results are published — marks are locked. Create a new exam to enter fresh marks.</div>;
  }

  return (
    <div>
      <SectionTitle
        title={`Marks Entry — ${exam.name}`}
        subtitle="Roll numbers, then enter marks subject-wise (auto total, grade, pass/fail on results page)"
        right={
          classId ? (
            <Button size="sm" variant="outline" onClick={generateRolls}>
              Generate Roll Numbers
            </Button>
          ) : undefined
        }
      />
      <div className="flex flex-wrap gap-3 mb-4">
        <Select value={classId} onChange={(e) => { setClassId(e.target.value); setSubjectId(""); setEntries({}); }} className="w-auto">
          <option value="">Select class…</option>
          {classes.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setEntries({}); }} className="w-auto" disabled={!classId}>
          <option value="">Select subject…</option>
          {subjects.rows.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        {classId && subjectId && (
          <div className="flex items-center gap-3 ml-auto">
            <span className="text-xs text-muted-foreground">Max: {maxMarks}</span>
            <Button size="sm" loading={saving} onClick={save} variant="gold">
              <PenLine className="h-3.5 w-3.5" /> Save Marks
            </Button>
          </div>
        )}
      </div>

      {classId && subjectId && (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-secondary/60 text-left">
                <th className="px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Roll</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Student</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Admission No</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase text-muted-foreground w-40">Marks (0–{maxMarks})</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase text-muted-foreground">Status</th>
              </tr>
            </thead>
            <tbody>
              {roster.loading && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Loading…</td></tr>
              )}
              {!roster.loading && rows.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No students found in this class</td></tr>
              )}
              {rows.map((r) => {
                const v = getVal(r);
                return (
                  <tr key={r.student_id} className="border-b border-border/60">
                    <td className="px-4 py-2.5 font-mono text-xs">{r.roll_no || "—"}</td>
                    <td className="px-4 py-2.5 font-semibold">{r.first_name} {r.last_name || ""}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{r.admission_no}</td>
                    <td className="px-4 py-2.5">
                      <TextInput
                        type="number"
                        min={0}
                        max={maxMarks}
                        disabled={v.status === "absent"}
                        value={v.marks}
                        onChange={(e) =>
                          setEntries((prev) => ({
                            ...prev,
                            [r.student_id]: { ...v, marks: e.target.value },
                          }))
                        }
                        className="py-1.5"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <Select
                        value={v.status}
                        onChange={(e) =>
                          setEntries((prev) => ({
                            ...prev,
                            [r.student_id]: { ...v, status: e.target.value },
                          }))
                        }
                        className="py-1.5 w-32"
                      >
                        <option value="appeared">Appeared</option>
                        <option value="absent">Absent</option>
                      </Select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function Results({ exam }: { exam: { id: number; name: string; status: string } }) {
  const classes = useList<{ id: number; name: string }>("/api/academics/classes", { limit: 100 });
  const [classId, setClassId] = useState("");
  const results = useList<{
    id: number; first_name: string; last_name?: string; admission_no: string; roll_no?: string; section_name?: string;
    total: number; maxTotal: number; percentage: number; grade: string; passed: boolean; allEntered: boolean;
  }>(classId ? `/api/exams/${exam.id}/result/${classId}` : null as never, {}, [classId, exam.id]);

  const publish = async () => {
    try {
      await apiPut(`/api/exams/${exam.id}`, { status: "published" });
      toast("Results published");
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  return (
    <div>
      <SectionTitle
        title={`Results — ${exam.name}`}
        subtitle="Class-wise results with totals, percentage, grade and printable report cards"
        right={
          exam.status !== "published" ? (
            <Button size="sm" variant="gold" onClick={publish}>
              <Send className="h-3.5 w-3.5" /> Publish Results
            </Button>
          ) : (
            <Badge value="published" />
          )
        }
      />
      <div className="mb-4">
        <Select value={classId} onChange={(e) => setClassId(e.target.value)} className="w-auto">
          <option value="">Select class…</option>
          {classes.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </div>
      {classId && (
        <DataTable
          columns={[
            { key: "roll_no", label: "Roll", render: (r) => <span className="font-mono text-xs">{r.roll_no || "—"}</span> },
            { key: "name", label: "Student", render: (r) => `${r.first_name} ${r.last_name || ""}` },
            { key: "admission_no", label: "Admission No" },
            { key: "section_name", label: "Section" },
            { key: "total", label: "Obtained", render: (r) => <b>{r.total}/{r.maxTotal}</b> },
            { key: "percentage", label: " %", render: (r) => `${Number(r.percentage).toFixed(1)}%` },
            { key: "grade", label: "Grade", render: (r) => <b>{r.grade}</b> },
            { key: "passed", label: "Result", render: (r) => <Badge value={r.passed ? "passed" : "failed"} /> },
            {
              key: "_a", label: "", className: "text-right whitespace-nowrap",
              render: (r) => (
                <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <Button size="sm" variant="ghost" onClick={() => openPdf(`/api/exams/${exam.id}/reportcard/${r.id}.pdf`)}>
                    <FileText className="h-3.5 w-3.5" /> Report Card
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => openPdf(`/api/exams/${exam.id}/admitcard/${r.id}.pdf`)}>
                    <IdCard className="h-3.5 w-3.5" /> Admit
                  </Button>
                </div>
              ),
            },
          ]}
          rows={results.rows}
          loading={results.loading}
          total={results.total}
          search={false}
          emptyText="No results — check schedule & marks entry"
        />
      )}
    </div>
  );
}

function GradeScale() {
  const list = useList<{ id: number; min_pct: number; max_pct: number; grade: string; point: number }>("/api/exams/grade-scale");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ min_pct: "", max_pct: "", grade: "", point: "0" });
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost("/api/exams/grade-scale", { ...form, min_pct: Number(form.min_pct), max_pct: Number(form.max_pct), point: Number(form.point) });
      toast("Grade added");
      setOpen(false);
      setForm({ min_pct: "", max_pct: "", grade: "", point: "0" });
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };
  return (
    <div>
      <SectionTitle
        title="Grading System"
        subtitle="Percentage ranges → grades used on report cards"
        right={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Add Grade
          </Button>
        }
      />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {list.rows.map((g) => (
          <Card key={g.id} className="p-5 text-center">
            <div className="text-3xl font-bold text-primary">{g.grade}</div>
            <div className="text-sm text-muted-foreground mt-1">{g.min_pct}% – {g.max_pct}%</div>
            <div className="text-xs text-muted-foreground">Point: {g.point}</div>
          </Card>
        ))}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Add Grade">
        <form onSubmit={add} className="grid grid-cols-2 gap-3">
          <Field label="Min %" required><TextInput type="number" value={form.min_pct} onChange={(e) => setForm({ ...form, min_pct: e.target.value })} required /></Field>
          <Field label="Max %" required><TextInput type="number" value={form.max_pct} onChange={(e) => setForm({ ...form, max_pct: e.target.value })} required /></Field>
          <Field label="Grade" required><TextInput value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} required /></Field>
          <Field label="Point"><TextInput type="number" step="0.1" value={form.point} onChange={(e) => setForm({ ...form, point: e.target.value })} /></Field>
          <div className="col-span-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Add</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
