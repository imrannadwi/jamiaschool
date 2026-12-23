import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  CalendarDays, Wallet, Award, Bell, ClipboardList, IdCard, FileText, Send,
  GraduationCap, Users, TrendingUp, UserPlus, Briefcase, CalendarCheck, BookOpen,
} from "lucide-react";
import { useAuth, ROLE_LABEL } from "@/lib/auth";
import { DashboardShell, SectionTitle, type NavItem } from "@/components/sms/Shell";
import {
  Badge, Button, Card, StatCard, Modal, Field, TextInput, TextArea, PageLoading, toast,
} from "@/components/sms/ui";
import { useList, useItem, fmtDate, fmtMoney, errMsg } from "@/lib/hooks";
import { apiPost, openPdf } from "@/lib/api";
import { AcademicsArea } from "@/components/admin/AcademicsSections";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Jamia Miftahul Qura'an Husainniya" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  if (loading) return <PageLoading />;
  if (!user) {
    navigate({ to: "/login", replace: true });
    return <PageLoading />;
  }
  if (user.role === "admin") {
    navigate({ to: "/admin", replace: true });
    return <PageLoading />;
  }

  switch (user.role) {
    case "teacher": return <TeacherPanel />;
    case "student": return <StudentPanel />;
    case "parent": return <ParentPanel />;
    case "accountant": return <AccountantPanel />;
    case "admission_staff": return <AdmissionPanel />;
    case "staff": return <StaffPanel />;
    default: return <PageLoading />;
  }
}

/* ================= LEAVE FORM (shared) ================= */
function ApplyLeave({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ from_date: "", to_date: "", reason: "" });
  const [saving, setSaving] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiPost("/api/staff/leaves", form);
      toast("Leave application submitted");
      setOpen(false);
      setForm({ from_date: "", to_date: "", reason: "" });
      onDone();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Send className="h-3.5 w-3.5" /> Apply Leave
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Apply for Leave">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="From" required><TextInput type="date" value={form.from_date} onChange={(e) => setForm({ ...form, from_date: e.target.value })} required /></Field>
            <Field label="To" required><TextInput type="date" value={form.to_date} onChange={(e) => setForm({ ...form, to_date: e.target.value })} required /></Field>
          </div>
          <Field label="Reason" required><TextArea rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Submit</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

/* ================= TEACHER ================= */
function TeacherPanel() {
  const { user } = useAuth();
  const [view, setView] = useState("home");
  const data = useItem<{
    staff: { name: string; employee_id: string; designation?: string; department?: string };
    timetableToday: { id: number; period_no: number; start_time?: string; end_time?: string; subject_name?: string; class_name?: string; section_name?: string }[];
    classes: { class_name: string; section_name?: string }[];
    myHomework: number;
    recentHomework: { id: number; title: string; class_name?: string; subject_name?: string; due_date?: string }[];
    leaves: { id: number; from_date: string; to_date: string; status: string; reason: string }[];
    pendingLeave: number;
    studentsToday: number;
    attendanceMarkedToday: number;
  }>(view === "home" ? "/api/dashboard/teacher" : null);
  const items: NavItem[] = [
    { key: "home", label: "Overview", icon: <LayoutIcon /> },
    { key: "attendance", label: "Mark Attendance", icon: <CalendarCheck className="h-4 w-4" /> },
    { key: "homework", label: "Homework", icon: <ClipboardList className="h-4 w-4" /> },
    { key: "leaves", label: "My Leaves", icon: <CalendarDays className="h-4 w-4" /> },
  ];

  const d = data.data;
  return (
    <DashboardShell items={items} active={view} onNavigate={setView} title={`Teacher Panel — ${user?.display_name || ""}`}>
      {view === "home" && (
        <div className="space-y-5">
          {data.loading && <PageLoading />}
          {d && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Classes Today" value={new Set(d.timetableToday.map((t) => `${t.class_name}${t.section_name || ""}`)).size} />
                <StatCard label="Students Today" value={d.studentsToday} accent="green" />
                <StatCard label="Attendance Marked" value={d.attendanceMarkedToday} accent={d.attendanceMarkedToday ? "green" : "red"} sub={d.attendanceMarkedToday ? "today" : "not yet today"} />
                <StatCard label="Pending Leave" value={d.pendingLeave} accent={d.pendingLeave ? "red" : "green"} />
              </div>

              <div className="grid lg:grid-cols-2 gap-5">
                <Card className="p-5">
                  <h3 className="font-bold mb-3 flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" /> Today's Timetable</h3>
                  {d.timetableToday.length ? (
                    d.timetableToday.map((t) => (
                      <div key={t.id} className="flex justify-between items-center border-b border-border py-2.5 text-sm">
                        <div>
                          <b>P{t.period_no}</b> · {t.subject_name || "—"}
                          <div className="text-muted-foreground text-xs">{t.start_time}–{t.end_time}</div>
                        </div>
                        <Badge value={`${t.class_name} ${t.section_name || ""}`.trim()} />
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">No classes scheduled today 🌴</p>
                  )}
                </Card>

                <Card className="p-5">
                  <h3 className="font-bold mb-3 flex items-center gap-2"><BookOpen className="h-4 w-4 text-primary" /> My Classes</h3>
                  <div className="flex flex-wrap gap-2">
                    {d.classes.map((c, i) => (
                      <span key={i} className="px-3 py-1.5 rounded-full bg-secondary border border-border text-sm font-semibold">
                        {c.class_name} {c.section_name || ""}
                      </span>
                    ))}
                    {!d.classes.length && <p className="text-sm text-muted-foreground">No allocations yet</p>}
                  </div>
                  <h3 className="font-bold mt-4 mb-2">Recent Homework ({d.myHomework} in 14 days)</h3>
                  {d.recentHomework.map((h) => (
                    <div key={h.id} className="text-sm border-b border-border py-1.5 flex justify-between">
                      <span>{h.title}</span>
                      <span className="text-muted-foreground text-xs">{h.class_name} · {h.subject_name || ""}</span>
                    </div>
                  ))}
                </Card>
              </div>

              <Card className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold">My Leave Applications</h3>
                  <ApplyLeave onDone={data.reload} />
                </div>
                <div className="space-y-2">
                  {d.leaves.map((l) => (
                    <div key={l.id} className="flex justify-between items-center text-sm border-b border-border py-2">
                      <span>{fmtDate(l.from_date)} → {fmtDate(l.to_date)}</span>
                      <span className="text-muted-foreground flex-1 mx-3 truncate">{l.reason}</span>
                      <Badge value={l.status} />
                    </div>
                  ))}
                  {!d.leaves.length && <p className="text-sm text-muted-foreground">No leave applications</p>}
                </div>
              </Card>
            </>
          )}
        </div>
      )}
      {view === "attendance" && <AcademicsArea tab="attendance" />}
      {view === "homework" && <AcademicsArea tab="homework" />}
      {view === "leaves" && <TeacherLeaves onDone={() => data.reload()} />}
    </DashboardShell>
  );
}

function LayoutIcon() {
  return <CalendarDays className="h-4 w-4" />;
}

function TeacherLeaves({ onDone }: { onDone: () => void }) {
  const { user } = useAuth();
  const mine = user && (user.role === "teacher" || user.role === "staff") ? 1 : undefined;
  const list = useList<{ id: number; from_date: string; to_date: string; reason: string; status: string }>(
    "/api/staff/leaves/all",
    { mine },
    [mine]
  );
  return (
    <div>
      <SectionTitle
        title="My Leave Applications"
        subtitle={`Logged in as ${user?.display_name || ""}`}
        right={<ApplyLeave onDone={() => { list.reload(); onDone(); }} />}
      />
      <Card className="divide-y divide-border">
        {list.rows.map((l) => (
          <div key={l.id} className="px-5 py-3.5 flex justify-between items-center text-sm">
            <div>
              <b>{fmtDate(l.from_date)} → {fmtDate(l.to_date)}</b>
              <div className="text-muted-foreground text-xs">{l.reason}</div>
            </div>
            <Badge value={l.status} />
          </div>
        ))}
        {!list.rows.length && <div className="px-5 py-6 text-sm text-muted-foreground">No applications yet</div>}
      </Card>
    </div>
  );
}

/* ================= STUDENT ================= */
function StudentPanel() {
  const { user } = useAuth();
  const [view, setView] = useState("home");
  const data = useItem<{
    student: {
      id: number; first_name: string; last_name?: string; admission_no: string; roll_no?: string;
      class_name?: string; section_name?: string; session_name?: string; photo?: string;
      father_name?: string; phone?: string;
    };
    attMonth: { status: string; c: number }[];
    attToday?: { status: string };
    fees: { assigned: number; paid: number; discount: number; balance: number };
    recentPayments: { id: number; receipt_no: string; amount: number; paid_on: string; mode: string }[];
    results: { id: number; name: string; percentage: number; obtained: number; max_marks: number }[];
    notices: { id: number; title: string; tag?: string; published_on: string }[];
    homework: { id: number; title: string; description?: string; class_name?: string; subject_name?: string; teacher_name?: string; due_date?: string }[];
    leaves: { id: number; from_date: string; to_date: string; status: string; reason: string }[];
  }>("/api/dashboard/student");

  const items: NavItem[] = [
    { key: "home", label: "Overview", icon: <GraduationCap className="h-4 w-4" /> },
    { key: "fees", label: "My Fees", icon: <Wallet className="h-4 w-4" /> },
    { key: "results", label: "Results", icon: <Award className="h-4 w-4" /> },
    { key: "notices", label: "Notices", icon: <Bell className="h-4 w-4" /> },
    { key: "homework", label: "Homework", icon: <ClipboardList className="h-4 w-4" /> },
    { key: "attendance", label: "My Attendance", icon: <CalendarCheck className="h-4 w-4" /> },
  ];

  const d = data.data;
  const s = d?.student;

  const attPct = (d?.attMonth || []).length
    ? Math.round(
        (((d?.attMonth.find((a) => a.status === "present")?.c || 0) +
          (d?.attMonth.find((a) => a.status === "late")?.c || 0)) /
          (d?.attMonth || []).reduce((x, a) => x + a.c, 0)) *
          100
      )
    : 0;

  return (
    <DashboardShell items={items} active={view} onNavigate={setView} title={`Student Panel — ${user?.display_name || ""}`}>
      {view === "home" && (
        <div className="space-y-5">
          {data.loading && <PageLoading />}
          {d && s && (
            <>
              <Card className="p-5 flex flex-wrap items-center gap-5">
                <div className="h-16 w-16 rounded-2xl bg-gradient-primary text-primary-foreground flex items-center justify-center text-xl font-bold overflow-hidden">
                  {s.photo ? <img src={s.photo} alt="" className="h-full w-full object-cover" /> : (s.first_name || "?")[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-[200px]">
                  <h2 className="text-lg font-bold">{s.first_name} {s.last_name || ""}</h2>
                  <p className="text-sm text-muted-foreground">
                    {s.admission_no} · {s.class_name} {s.section_name || ""} · Roll {s.roll_no || "—"} · {s.session_name || ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="gold" onClick={() => openPdf(`/api/documents/student/${s.id}/idcard.pdf`)}>
                    <IdCard className="h-3.5 w-3.5" /> ID Card
                  </Button>
                </div>
              </Card>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Attendance (month)" value={`${attPct}%`} accent={attPct >= 75 ? "green" : "red"} sub={d.attToday ? `today: ${d.attToday.status}` : "today: not marked"} />
                <StatCard label="Fee Balance" value={fmtMoney(d.fees.balance)} accent={d.fees.balance > 0 ? "red" : "green"} sub={`paid ${fmtMoney(d.fees.paid)} of ${fmtMoney(d.fees.assigned)}`} />
                <StatCard label="Published Results" value={d.results.length} accent="green" />
                <StatCard label="Homework" value={d.homework.length} />
              </div>

              <div className="grid lg:grid-cols-2 gap-5">
                <Card className="p-5">
                  <h3 className="font-bold mb-3 flex items-center gap-2"><Award className="h-4 w-4 text-primary" /> Latest Results</h3>
                  {d.results.map((r) => (
                    <div key={r.id} className="flex justify-between items-center border-b border-border py-2.5 text-sm">
                      <div>
                        <b>{r.name}</b>
                        <div className="text-muted-foreground text-xs">{r.obtained}/{r.max_marks} marks</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <b>{r.percentage}%</b>
                        <Badge value={r.percentage >= 33 ? "passed" : "failed"} />
                        <button className="text-primary text-xs font-semibold" onClick={() => openPdf(`/api/exams/${r.id}/reportcard/${s.id}.pdf`)}>
                          Report ↗
                        </button>
                      </div>
                    </div>
                  ))}
                  {!d.results.length && <p className="text-sm text-muted-foreground">No published results yet</p>}
                </Card>

                <Card className="p-5">
                  <h3 className="font-bold mb-3 flex items-center gap-2"><Wallet className="h-4 w-4 text-primary" /> Recent Payments</h3>
                  {d.recentPayments.map((p) => (
                    <div key={p.id} className="flex justify-between items-center border-b border-border py-2.5 text-sm">
                      <div>
                        <b>{fmtMoney(p.amount)}</b>
                        <div className="text-muted-foreground text-xs">{p.receipt_no} · {fmtDate(p.paid_on)} · {p.mode.toUpperCase()}</div>
                      </div>
                      <button className="text-primary text-xs font-semibold" onClick={() => openPdf(`/api/fees/payments/${p.id}/receipt.pdf`)}>
                        Receipt ↗
                      </button>
                    </div>
                  ))}
                  {!d.recentPayments.length && <p className="text-sm text-muted-foreground">No payments yet</p>}
                </Card>
              </div>

              <Card className="p-5">
                <h3 className="font-bold mb-3 flex items-center gap-2"><Bell className="h-4 w-4 text-primary" /> Notices</h3>
                {d.notices.map((n) => (
                  <div key={n.id} className="flex justify-between border-b border-border py-2 text-sm">
                    <span>{n.title}</span>
                    <span className="text-muted-foreground text-xs">{fmtDate(n.published_on)}</span>
                  </div>
                ))}
                {!d.notices.length && <p className="text-sm text-muted-foreground">No notices</p>}
              </Card>
            </>
          )}
        </div>
      )}

      {view === "fees" && d && s && (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-4">
            <StatCard label="Assigned" value={fmtMoney(d.fees.assigned)} />
            <StatCard label="Paid" value={fmtMoney(d.fees.paid)} accent="green" />
            <StatCard label="Balance" value={fmtMoney(d.fees.balance)} accent={d.fees.balance > 0 ? "red" : "green"} />
          </div>
          <Card className="divide-y divide-border">
            {d.recentPayments.map((p) => (
              <div key={p.id} className="px-5 py-3.5 flex justify-between items-center text-sm">
                <div>
                  <b>{fmtMoney(p.amount)}</b> <span className="text-muted-foreground">· {p.mode.toUpperCase()}</span>
                  <div className="text-muted-foreground text-xs">{p.receipt_no} · {fmtDate(p.paid_on)}</div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => openPdf(`/api/fees/payments/${p.id}/receipt.pdf`)}>
                  <FileText className="h-3.5 w-3.5" /> Receipt
                </Button>
              </div>
            ))}
            {!d.recentPayments.length && <div className="px-5 py-6 text-sm text-muted-foreground">No payments recorded</div>}
          </Card>
        </div>
      )}

      {view === "results" && d && s && (
        <div>
          <SectionTitle title="Examination Results" subtitle="Published results with printable report cards & admit cards" />
          <div className="space-y-3">
            {d.results.map((r) => (
              <Card key={r.id} className="p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold">{r.name}</h3>
                  <p className="text-sm text-muted-foreground">{r.obtained} / {r.max_marks} marks · {r.percentage}%</p>
                </div>
                <div className="flex gap-2">
                  <Badge value={r.percentage >= 33 ? "passed" : "failed"} />
                  <Button size="sm" variant="gold" onClick={() => openPdf(`/api/exams/${r.id}/reportcard/${s.id}.pdf`)}>
                    <FileText className="h-3.5 w-3.5" /> Report Card
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openPdf(`/api/exams/${r.id}/admitcard/${s.id}.pdf`)}>
                    <IdCard className="h-3.5 w-3.5" /> Admit Card
                  </Button>
                </div>
              </Card>
            ))}
            {!d.results.length && <p className="text-muted-foreground text-sm">No published results yet — results appear here once exams are published.</p>}
          </div>
        </div>
      )}

      {view === "notices" && d && (
        <div>
          <SectionTitle title="School Notices" />
          <div className="space-y-3">
            {d.notices.map((n) => (
              <Card key={n.id} className="p-5 flex justify-between items-center">
                <div>
                  <h3 className="font-semibold">{n.title}</h3>
                  <p className="text-xs text-muted-foreground">{fmtDate(n.published_on)}</p>
                </div>
                {n.tag && <Badge value={n.tag} />}
              </Card>
            ))}
            {!d.notices.length && <p className="text-muted-foreground text-sm">No notices</p>}
          </div>
        </div>
      )}

      {view === "homework" && (
        <div>
          <SectionTitle title="Homework & Assignments" />
          <div className="space-y-3">
            {(d?.homework || []).map((h) => (
              <Card key={h.id} className="p-5">
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <h3 className="font-semibold">{h.title}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{h.class_name} · {h.subject_name || ""} · {h.teacher_name || ""}</p>
                    {h.description && <p className="text-sm mt-2">{h.description}</p>}
                  </div>
                  {h.due_date && <Badge value={`due ${fmtDate(h.due_date)}`} />}
                </div>
              </Card>
            ))}
            {!d?.homework?.length && <p className="text-muted-foreground text-sm">No homework assigned</p>}
          </div>
        </div>
      )}

      {view === "attendance" && d && (
        <div>
          <SectionTitle title="My Attendance" subtitle={`This month: ${attPct}% present`} />
          <Card className="p-5 flex flex-wrap gap-3">
            {(d.attMonth || []).map((a) => (
              <div key={a.status} className="px-4 py-3 rounded-2xl bg-secondary border border-border text-center min-w-[90px]">
                <div className="text-2xl font-bold">{a.c}</div>
                <div className="text-xs text-muted-foreground capitalize">{a.status.replace("_", " ")}</div>
              </div>
            ))}
            {!d.attMonth?.length && <p className="text-sm text-muted-foreground">No attendance recorded this month</p>}
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}

/* ================= PARENT ================= */
function ParentPanel() {
  const { user } = useAuth();
  const data = useItem<{
    children: {
      student: {
        id: number; first_name: string; last_name?: string; admission_no: string;
        class_name?: string; section_name?: string; photo?: string;
      };
      attMonth: { status: string; c: number }[];
      fees: { assigned: number; paid: number; balance: number };
      result: { exam: { id: number; name: string }; obtained: number; max_marks: number; percentage: number } | null;
      notices: { id: number; title: string; published_on: string }[];
    }[];
    messages: { id: number; sender_name: string; subject?: string; body: string; created_at: string; is_read: number }[];
  }>("/api/dashboard/parent");

  const d = data.data;

  return (
    <DashboardShell
      items={[
        { key: "home", label: "My Children", icon: <Users className="h-4 w-4" /> },
        { key: "messages", label: "Messages", icon: <Send className="h-4 w-4" /> },
      ]}
      active="home"
      onNavigate={() => {}}
      title={`Parent Panel — ${user?.display_name || ""}`}
    >
      {data.loading && <PageLoading />}
      {d && (
        <div className="space-y-5">
          {d.children.map((c) => {
            const s = c.student;
            const total = (c.attMonth || []).reduce((x, a) => x + a.c, 0);
            const present = (c.attMonth || []).filter((a) => a.status === "present" || a.status === "late").reduce((x, a) => x + a.c, 0);
            const pct = total ? Math.round((present / total) * 100) : 0;
            return (
              <Card key={s.id} className="p-5">
                <div className="flex flex-wrap items-center gap-4 mb-4">
                  <div className="h-12 w-12 rounded-xl bg-gradient-primary text-primary-foreground flex items-center justify-center font-bold overflow-hidden">
                    {s.photo ? <img src={s.photo} alt="" className="h-full w-full object-cover" /> : (s.first_name || "?")[0].toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold">{s.first_name} {s.last_name || ""}</h3>
                    <p className="text-xs text-muted-foreground">{s.admission_no} · {s.class_name} {s.section_name || ""}</p>
                  </div>
                  <Button size="sm" variant="gold" onClick={() => openPdf(`/api/documents/student/${s.id}/idcard.pdf`)}>
                    <IdCard className="h-3.5 w-3.5" /> ID Card
                  </Button>
                  {c.result && (
                    <Button size="sm" variant="outline" onClick={() => openPdf(`/api/exams/${c.result!.exam.id}/reportcard/${s.id}.pdf`)}>
                      <FileText className="h-3.5 w-3.5" /> Report Card
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-secondary rounded-xl p-3 text-center">
                    <div className="text-xl font-bold">{pct}%</div>
                    <div className="text-xs text-muted-foreground">Attendance (mo)</div>
                  </div>
                  <div className="bg-secondary rounded-xl p-3 text-center">
                    <div className="text-xl font-bold">{fmtMoney(c.fees.balance)}</div>
                    <div className="text-xs text-muted-foreground">Fee balance</div>
                  </div>
                  <div className="bg-secondary rounded-xl p-3 text-center">
                    <div className="text-xl font-bold">{c.result ? `${c.result.percentage}%` : "—"}</div>
                    <div className="text-xs text-muted-foreground">{c.result ? c.result.exam.name : "No result"}</div>
                  </div>
                  <div className="bg-secondary rounded-xl p-3 text-center">
                    <div className="text-xl font-bold">{fmtMoney(c.fees.paid)}</div>
                    <div className="text-xs text-muted-foreground">Paid</div>
                  </div>
                </div>
              </Card>
            );
          })}
          {!d.children.length && <p className="text-muted-foreground text-sm">No children linked to this account. Contact the school office.</p>}

          <Card className="p-5">
            <h3 className="font-bold mb-3">Messages from School</h3>
            <div className="space-y-2">
              {d.messages.map((m) => (
                <div key={m.id} className="border-b border-border py-2.5 text-sm">
                  <div className="flex justify-between">
                    <b>{m.sender_name}</b>
                    <span className="text-xs text-muted-foreground">{String(m.created_at).slice(0, 16)}</span>
                  </div>
                  {m.subject && <div className="font-medium text-primary text-xs">{m.subject}</div>}
                  <p className="text-muted-foreground mt-1">{m.body}</p>
                </div>
              ))}
              {!d.messages.length && <p className="text-sm text-muted-foreground">No messages</p>}
            </div>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}

/* ================= ACCOUNTANT ================= */
function AccountantPanel() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const data = useItem<{
    summary: { todayCollection: number; monthCollection: number; totalCollection: number; outstanding: number; defaulters: number };
    recent: { id: number; receipt_no: string; amount: number; paid_on: string; mode: string; first_name: string; last_name?: string; admission_no: string }[];
    collections: { ym: string; total: number }[];
    expensesMonth: number;
  }>("/api/dashboard/accountant");
  const d = data.data;

  return (
    <DashboardShell
      items={[
        { key: "home", label: "Overview", icon: <TrendingUp className="h-4 w-4" /> },
        { key: "desk", label: "Fee Desk", icon: <Wallet className="h-4 w-4" /> },
      ]}
      active="home"
      onNavigate={(k) => { if (k === "desk") navigate({ to: "/admin", search: { section: "fees" } as never }); }}
      title={`Accountant Panel — ${user?.display_name || ""}`}
    >
      <div className="space-y-5">
        {data.loading && <PageLoading />}
        {d && (
          <>
            <div className="flex justify-between items-center">
              <SectionTitle title="Fee Collection Overview" subtitle="Live figures from the fee ledger" />
              <Button variant="gold" onClick={() => navigate({ to: "/admin", search: { section: "fees" } as never })}>
                <Wallet className="h-4 w-4" /> Open Fee Desk
              </Button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <StatCard label="Today" value={fmtMoney(d.summary.todayCollection)} accent="green" />
              <StatCard label="This Month" value={fmtMoney(d.summary.monthCollection)} accent="green" />
              <StatCard label="Lifetime" value={fmtMoney(d.summary.totalCollection)} />
              <StatCard label="Outstanding" value={fmtMoney(d.summary.outstanding)} accent="red" />
              <StatCard label="Defaulters" value={d.summary.defaulters} accent="red" />
            </div>

            <div className="grid lg:grid-cols-2 gap-5">
              <Card className="p-5">
                <h3 className="font-bold mb-3">Recent Payments</h3>
                {d.recent.map((p) => (
                  <div key={p.id} className="flex justify-between items-center border-b border-border py-2.5 text-sm">
                    <div>
                      <b>{p.first_name} {p.last_name || ""}</b>
                      <div className="text-muted-foreground text-xs">{p.admission_no} · {p.receipt_no} · {fmtDate(p.paid_on)}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <b>{fmtMoney(p.amount)}</b>
                      <button className="text-primary text-xs font-semibold" onClick={() => openPdf(`/api/fees/payments/${p.id}/receipt.pdf`)}>Receipt ↗</button>
                    </div>
                  </div>
                ))}
                {!d.recent.length && <p className="text-sm text-muted-foreground">No payments</p>}
              </Card>

              <Card className="p-5">
                <h3 className="font-bold mb-3">Monthly Collections</h3>
                <div className="flex items-end gap-2 h-40">
                  {d.collections.map((c) => {
                    const max = Math.max(...d.collections.map((x) => x.total), 1);
                    return (
                      <div key={c.ym} className="flex-1 flex flex-col items-center gap-1">
                        <span className="text-[10px] font-semibold">{Math.round(c.total / 1000)}k</span>
                        <div className="w-full bg-primary rounded-t-lg" style={{ height: `${(c.total / max) * 100}%` }} />
                        <span className="text-[10px] text-muted-foreground">{c.ym.slice(5)}</span>
                      </div>
                    );
                  })}
                  {!d.collections.length && <p className="text-sm text-muted-foreground">No collections yet</p>}
                </div>
                <div className="mt-4 pt-3 border-t border-border flex justify-between text-sm">
                  <span className="text-muted-foreground">Expenses this month</span>
                  <b className="text-destructive">{fmtMoney(d.expensesMonth)}</b>
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}

/* ================= ADMISSION STAFF ================= */
function AdmissionPanel() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const data = useItem<{
    stats: { total: number; submitted: number; under_review: number; approved: number; rejected: number; enrolled: number; need_correction: number; docsPending: number };
    recent: { id: number; app_no: string; student_name: string; father_name?: string; guardian_phone?: string; status: string; created_at: string; class_name?: string }[];
    sessions: { id: number; name: string; status: string }[];
  }>("/api/dashboard/admission");
  const d = data.data;

  return (
    <DashboardShell
      items={[
        { key: "home", label: "Overview", icon: <UserPlus className="h-4 w-4" /> },
        { key: "desk", label: "Admission Desk", icon: <GraduationCap className="h-4 w-4" /> },
      ]}
      active="home"
      onNavigate={(k) => { if (k === "desk") navigate({ to: "/admin", search: { section: "admissions" } as never }); }}
      title={`Admission Panel — ${user?.display_name || ""}`}
    >
      <div className="space-y-5">
        {data.loading && <PageLoading />}
        {d && (
          <>
            <div className="flex justify-between items-center">
              <SectionTitle title="Admissions Overview" subtitle="Applications pipeline at a glance" />
              <Button variant="gold" onClick={() => navigate({ to: "/admin", search: { section: "admissions" } as never })}>
                <UserPlus className="h-4 w-4" /> Open Admission Desk
              </Button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label="Total Applications" value={d.stats.total} />
              <StatCard label="Submitted" value={d.stats.submitted} accent="green" />
              <StatCard label="Under Review" value={d.stats.under_review} />
              <StatCard label="Need Correction" value={d.stats.need_correction} accent="red" />
              <StatCard label="Approved" value={d.stats.approved} accent="green" />
              <StatCard label="Rejected" value={d.stats.rejected} accent="red" />
              <StatCard label="Enrolled" value={d.stats.enrolled} accent="green" />
              <StatCard label="Docs Pending" value={d.stats.docsPending} accent="red" />
            </div>

            <Card className="overflow-hidden">
              <div className="px-5 py-4 border-b border-border"><h3 className="font-bold">Recent Applications</h3></div>
              <table className="w-full text-sm">
                <tbody>
                  {d.recent.map((a) => (
                    <tr key={a.id} className="border-b border-border">
                      <td className="px-5 py-3 font-mono text-xs">{a.app_no}</td>
                      <td className="px-5 py-3 font-semibold">{a.student_name}</td>
                      <td className="px-5 py-3 text-muted-foreground">{a.class_name || ""}</td>
                      <td className="px-5 py-3 text-muted-foreground">{a.guardian_phone || ""}</td>
                      <td className="px-5 py-3"><Badge value={a.status} /></td>
                      <td className="px-5 py-3 text-xs text-muted-foreground">{String(a.created_at).slice(0, 10)}</td>
                    </tr>
                  ))}
                  {!d.recent.length && (
                    <tr><td colSpan={6} className="px-5 py-6 text-center text-muted-foreground">No applications yet</td></tr>
                  )}
                </tbody>
              </table>
            </Card>

            <Card className="p-5">
              <h3 className="font-bold mb-3">Admission Sessions</h3>
              <div className="flex flex-wrap gap-2">
                {d.sessions.map((s) => (
                  <span key={s.id} className="px-4 py-2 rounded-full bg-secondary border border-border text-sm">
                    {s.name} <Badge value={s.status} />
                  </span>
                ))}
                {!d.sessions.length && <p className="text-sm text-muted-foreground">No sessions created</p>}
              </div>
            </Card>
          </>
        )}
      </div>
    </DashboardShell>
  );
}

/* ================= OTHER STAFF ================= */
function StaffPanel() {
  const { user } = useAuth();
  const [view, setView] = useState("home");
  const data = useItem<{
    staff: { id: number; employee_id: string; name: string; designation?: string; department?: string; photo?: string; phone?: string };
    timetableToday: { id: number; period_no: number; start_time?: string; end_time?: string; subject_name?: string; class_name?: string; section_name?: string }[];
    leaves: { id: number; from_date: string; to_date: string; status: string; reason: string }[];
    notices: { id: number; title: string; tag?: string; published_on: string }[];
  }>(view === "home" ? "/api/dashboard/staff" : null);

  const d = data.data;

  return (
    <DashboardShell
      items={[
        { key: "home", label: "Overview", icon: <Briefcase className="h-4 w-4" /> },
        { key: "leaves", label: "My Leaves", icon: <CalendarDays className="h-4 w-4" /> },
        { key: "notices", label: "Notices", icon: <Bell className="h-4 w-4" /> },
      ]}
      active={view}
      onNavigate={setView}
      title={`Staff Panel — ${user?.display_name || ""}`}
    >
      {view === "home" && (
        <div className="space-y-5">
          {data.loading && <PageLoading />}
          {d && (
            <>
              <Card className="p-5 flex items-center gap-4">
                <div className="h-14 w-14 rounded-2xl bg-gradient-primary text-primary-foreground flex items-center justify-center font-bold overflow-hidden">
                  {d.staff?.photo ? <img src={d.staff.photo} alt="" className="h-full w-full object-cover" /> : (d.staff?.name || "?")[0].toUpperCase()}
                </div>
                <div className="flex-1">
                  <h2 className="font-bold">{d.staff?.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    {d.staff?.employee_id} · {d.staff?.designation || "Staff"} · {d.staff?.department || ""}
                  </p>
                </div>
                <ApplyLeave onDone={data.reload} />
              </Card>

              <div className="grid lg:grid-cols-2 gap-5">
                <Card className="p-5">
                  <h3 className="font-bold mb-3 flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" /> Today's Duties</h3>
                  {d.timetableToday.length ? (
                    d.timetableToday.map((t) => (
                      <div key={t.id} className="flex justify-between border-b border-border py-2 text-sm">
                        <span>P{t.period_no} · {t.subject_name || "—"}</span>
                        <span className="text-muted-foreground">{t.class_name} {t.section_name || ""} · {t.start_time}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">No scheduled duties today</p>
                  )}
                </Card>
                <Card className="p-5">
                  <h3 className="font-bold mb-3 flex items-center gap-2"><Bell className="h-4 w-4 text-primary" /> School Notices</h3>
                  {d.notices.map((n) => (
                    <div key={n.id} className="flex justify-between border-b border-border py-2 text-sm">
                      <span>{n.title}</span>
                      <span className="text-xs text-muted-foreground">{fmtDate(n.published_on)}</span>
                    </div>
                  ))}
                  {!d.notices.length && <p className="text-sm text-muted-foreground">No notices</p>}
                </Card>
              </div>

              <Card className="p-5">
                <h3 className="font-bold mb-3">Recent Leave</h3>
                {d.leaves.map((l) => (
                  <div key={l.id} className="flex justify-between border-b border-border py-2 text-sm">
                    <span>{fmtDate(l.from_date)} → {fmtDate(l.to_date)} · {l.reason}</span>
                    <Badge value={l.status} />
                  </div>
                ))}
                {!d.leaves.length && <p className="text-sm text-muted-foreground">No leave applications</p>}
              </Card>
            </>
          )}
        </div>
      )}
      {view === "leaves" && <TeacherLeaves onDone={data.reload} />}
      {view === "notices" && d && (
        <div className="space-y-3">
          {d.notices.map((n) => (
            <Card key={n.id} className="p-5 flex justify-between">
              <span className="font-semibold">{n.title}</span>
              <span className="text-xs text-muted-foreground">{fmtDate(n.published_on)}</span>
            </Card>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
