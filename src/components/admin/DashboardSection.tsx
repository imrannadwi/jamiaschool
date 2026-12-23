import { useAuth } from "@/lib/auth";
import { useList, fmtMoney, fmtDate } from "@/lib/hooks";
import { StatCard, Badge, Card, DataTable, PageLoading, Button } from "@/components/sms/ui";
import { SectionTitle } from "@/components/sms/Shell";
import { Link } from "@tanstack/react-router";
import { downloadFile } from "@/lib/api";

interface AdminDash {
  stats: Record<string, number>;
  collections: { ym: string; total: number }[];
  attendance: { present: number; absent: number; total: number; rate: number };
  recentApps: { id: number; app_no: string; student_name: string; status: string; created_at: string }[];
  recentPayments: { receipt_no: string; amount: number; paid_on: string; first_name: string; last_name: string }[];
  activity: { id: number; user_name: string; action: string; entity: string; created_at: string }[];
  notices: { id: number; title: string; tag: string; published_on: string }[];
}

function BarChart({ data, labelKey, valueKey }: { data: Record<string, unknown>[]; labelKey: string; valueKey: string }) {
  const max = Math.max(1, ...data.map((d) => Number(d[valueKey]) || 0));
  return (
    <div className="space-y-2.5">
      {data.length === 0 && <p className="text-sm text-muted-foreground">No data yet</p>}
      {data.map((d, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="text-xs text-muted-foreground w-24 shrink-0 truncate">{String(d[labelKey])}</div>
          <div className="flex-1 bg-secondary rounded-full h-5 overflow-hidden">
            <div
              className="h-full bg-gradient-primary rounded-full transition-all duration-700"
              style={{ width: `${Math.max(3, (Number(d[valueKey]) / max) * 100)}%` }}
            />
          </div>
          <div className="text-xs font-semibold w-16 text-right">{typeof d[valueKey] === "number" && d[valueKey] > 999 ? fmtMoney(Number(d[valueKey])) : String(d[valueKey])}</div>
        </div>
      ))}
    </div>
  );
}

export function AdminDashboard({ goto }: { goto: (k: string) => void }) {
  const { user } = useAuth();
  const dash = useList<AdminDash>("/api/dashboard/admin");
  const d = dash.rows[0];

  if (dash.loading && !d) return <PageLoading />;
  if (!d) return <p className="text-muted-foreground">Failed to load dashboard.</p>;

  const s = d.stats;
  const maxCol = Math.max(1, ...d.collections.map((c) => c.total));

  return (
    <div>
      <SectionTitle
        title={`Assalamu Alaikum, ${user?.display_name?.split(" ")[0] || "Admin"} 👋`}
        subtitle="Here's what's happening at the Jamia today."
        right={
          <>
            <Button size="sm" variant="outline" onClick={() => goto("reports")}>
              Reports
            </Button>
            <Button size="sm" variant="gold" onClick={() => goto("students")}>
              + Add Student
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Active Students" value={s.students} sub={`${s.studentsTotal} total records`} onClick={() => goto("students")} />
        <StatCard label="Staff / Teachers" value={s.staff} sub={`${s.teachers} in academics`} onClick={() => goto("staff")} />
        <StatCard label="Pending Applications" value={s.applicationsPending} sub={`${s.applicationsTotal} total`} accent="gold" onClick={() => goto("admissions")} />
        <StatCard label="Open Complaints" value={s.complaintsOpen} sub={`${s.contactNew} new contact msgs`} accent="red" onClick={() => goto("communication")} />
        <StatCard label="Classes" value={s.classes} sub="Active sections & classes" onClick={() => goto("academics")} />
        <StatCard label="Pending Leaves" value={s.leavesPending} sub="Awaiting approval" accent="gold" onClick={() => goto("academics")} />
        <StatCard label="Active Users" value={s.users} sub="Logins on system" onClick={() => goto("users")} />
        <StatCard label="Library Books" value={s.books} sub={`${s.inventoryLow} low-stock items`} onClick={() => goto("library")} />
      </div>

      <div className="grid lg:grid-cols-3 gap-5 mb-6">
        <Card className="p-5 lg:col-span-2">
          <h3 className="font-bold mb-4">Fee Collection (last 6 months)</h3>
          <BarChart data={d.collections.map((c) => ({ label: c.ym, value: c.total }))} labelKey="label" valueKey="value" />
        </Card>
        <Card className="p-5">
          <h3 className="font-bold mb-4">Attendance (30 days)</h3>
          <div className="text-center py-3">
            <div className="text-5xl font-bold text-primary">{d.attendance.rate}%</div>
            <div className="text-sm text-muted-foreground mt-2">
              {d.attendance.present} present · {d.attendance.absent} absent
            </div>
            <div className="mt-4 h-3 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-gradient-gold" style={{ width: `${d.attendance.rate}%` }} />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <Card className="overflow-hidden lg:col-span-2">
          <div className="px-5 py-4 border-b border-border flex justify-between items-center">
            <h3 className="font-bold">Recent Applications</h3>
            <button className="text-primary text-sm font-semibold" onClick={() => goto("admissions")}>
              View all →
            </button>
          </div>
          <div className="divide-y divide-border">
            {d.recentApps.map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                <div>
                  <span className="font-semibold">{a.app_no}</span>
                  <span className="text-muted-foreground ml-2">{a.student_name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{fmtDate(a.created_at)}</span>
                  <Badge value={a.status} />
                </div>
              </div>
            ))}
            {!d.recentApps.length && <div className="px-5 py-6 text-sm text-muted-foreground">No applications yet</div>}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="font-bold">Activity Log</h3>
          </div>
          <div className="divide-y divide-border max-h-80 overflow-y-auto">
            {d.activity.map((a) => (
              <div key={a.id} className="px-5 py-3 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold">{a.action.replace(/_/g, " ")}</span>
                  <span className="text-[10px] text-muted-foreground">{fmtDate(a.created_at)}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {a.user_name || "system"} · {a.entity || "-"}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-5 mt-5">
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex justify-between items-center">
            <h3 className="font-bold">Latest Payments</h3>
            <button className="text-primary text-sm font-semibold" onClick={() => goto("fees")}>
              Fees →
            </button>
          </div>
          <div className="divide-y divide-border">
            {d.recentPayments.map((p, i) => (
              <div key={i} className="px-5 py-3 flex justify-between text-sm">
                <span>
                  {p.first_name} {p.last_name} <span className="text-muted-foreground">· {p.receipt_no}</span>
                </span>
                <span className="font-semibold text-primary">{fmtMoney(p.amount)}</span>
              </div>
            ))}
            {!d.recentPayments.length && <div className="px-5 py-6 text-sm text-muted-foreground">No payments yet</div>}
          </div>
        </Card>
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex justify-between items-center">
            <h3 className="font-bold">Backup & Export</h3>
          </div>
          <div className="p-5 space-y-3 text-sm text-muted-foreground">
            <p>Download a full SQL backup of the database, or export student records as CSV.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => downloadFile("/api/admin/backup", "jamia_backup.sql")}>
                ⬇ Database Backup (.sql)
              </Button>
              <Button size="sm" variant="outline" onClick={() => downloadFile("/api/students/export/csv", "students.csv")}>
                ⬇ Students CSV
              </Button>
            </div>
            <p className="text-xs">
              Need help? <Link to="/contact" className="text-primary font-semibold">Contact support</Link>
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
