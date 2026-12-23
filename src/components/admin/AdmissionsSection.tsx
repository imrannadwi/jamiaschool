import { useState } from "react";
import { CheckCircle2, XCircle, Eye, RefreshCw, UserPlus, FileCheck2 } from "lucide-react";
import { Badge, Button, Card, DataTable, Modal, Field, TextInput, TextArea, Select, toast, StatCard } from "@/components/sms/ui";
import { SectionTitle } from "@/components/sms/Shell";
import { useList, useItem, fmtDate, errMsg } from "@/lib/hooks";
import { api, apiPut, apiPost, downloadFile } from "@/lib/api";

interface AppRow {
  id: number;
  app_no: string;
  student_name: string;
  gender?: string;
  dob?: string;
  father_name?: string;
  mother_name?: string;
  guardian_phone?: string;
  phone?: string;
  email?: string;
  address?: string;
  previous_school?: string;
  photo?: string;
  status: string;
  review_notes?: string;
  created_at: string;
  class_name?: string;
  session_name?: string;
  student_id?: number;
  doc_count?: number;
  doc_verified?: number;
}

const STATUS_OPTS = [
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under Review" },
  { value: "need_correction", label: "Need Correction" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export function AdmissionsSection() {
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [convertId, setConvertId] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const stats = useList<{ rows: { status: string; c: number }[] }>("/api/admissions/applications/stats");
  const statRows = stats.rows[0]?.rows || [];
  const stat = (k: string) => statRows.find((x) => x.status === k)?.c || 0;

  const list = useList<AppRow>("/api/admissions/applications", { status, q, page, limit: 15 }, [status, q, page]);
  const detail = useItem<{ application: AppRow; documents: { id: number; doc_type: string; file_path: string; status: string; remarks?: string }[]; history: { status: string; remarks: string; created_at: string; changed_by_name?: string }[] }>(
    detailId ? `/api/admissions/applications/${detailId}` : null
  );

  const setStatus_ = async (row: AppRow, newStatus: string) => {
    setBusy(true);
    try {
      await apiPut(`/api/admissions/applications/${row.id}/status`, { status: newStatus, review_notes: notes || undefined });
      toast(`Application ${row.app_no} → ${newStatus.replace("_", " ")}`);
      list.reload();
      if (detailId) detail.reload();
    } catch (e) {
      toast(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const reviewDoc = async (docId: number, docStatus: string) => {
    try {
      await apiPut(`/api/admissions/applications/${detailId}/documents/${docId}`, { status: docStatus });
      toast("Document updated");
      detail.reload();
      list.reload();
    } catch (e) {
      toast(errMsg(e), "error");
    }
  };

  const convert = async (form: React.FormEvent) => {
    form.preventDefault();
    setBusy(true);
    const fd = new FormData(form.currentTarget as HTMLFormElement);
    try {
      const res = await apiPost<{ admission_no: string; login?: { username: string; password: string } }>(
        `/api/admissions/applications/${convertId}/convert`,
        Object.fromEntries(fd.entries())
      );
      toast(`Converted to student ${res.admission_no}!`);
      if (res.login) {
        setTimeout(
          () =>
            alert(
              `Student account created!\nUsername: ${res.login!.username}\nPassword: ${res.login!.password}`
            ),
          300
        );
      }
      setConvertId(null);
      setDetailId(null);
      list.reload();
    } catch (e) {
      toast(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const a = detail.data?.application;
  const canConvert = a && a.status === "approved" && !a.student_id;

  return (
    <div>
      <SectionTitle
        title="Admission Management"
        subtitle="Review applications, verify documents, approve and convert to students"
        right={
          <Button size="sm" variant="outline" onClick={() => list.reload()}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
        <StatCard label="Total" value={list.total || statRows.reduce((s, x) => s + x.c, 0)} />
        <StatCard label="Submitted" value={stat("submitted")} accent="gold" />
        <StatCard label="In Review" value={stat("under_review")} accent="gold" />
        <StatCard label="Approved" value={stat("approved")} accent="green" />
        <StatCard label="Corrections" value={stat("need_correction")} accent="red" />
        <StatCard label="Enrolled" value={stat("enrolled")} />
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {["", ...STATUS_OPTS.map((s) => s.value)].map((v) => (
          <button
            key={v}
            onClick={() => {
              setStatus(v);
              setPage(1);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-smooth ${
              status === v ? "bg-primary text-primary-foreground border-primary" : "border-border hover:border-primary/50"
            }`}
          >
            {v ? v.replace("_", " ") : "All"}
          </button>
        ))}
      </div>

      <DataTable
        columns={[
          { key: "app_no", label: "App No", render: (r) => <span className="font-mono font-semibold">{r.app_no}</span> },
          { key: "student_name", label: "Student" },
          { key: "class_name", label: "Class" },
          { key: "father_name", label: "Father" },
          { key: "guardian_phone", label: "Phone" },
          { key: "doc_count", label: "Docs", render: (r) => `${r.doc_verified || 0}/${r.doc_count || 0}` },
          { key: "created_at", label: "Date", render: (r) => fmtDate(String(r.created_at)) },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
          {
            key: "_a",
            label: "",
            className: "text-right",
            render: (r) => (
              <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                <Button size="sm" variant="ghost" onClick={() => setDetailId(r.id)}>
                  <Eye className="h-3.5 w-3.5" /> Review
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
        onSearch={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder="Search name / app no / phone…"
        onRowClick={(r) => setDetailId(r.id)}
      />

      {/* DETAIL MODAL */}
      <Modal open={!!detailId} onClose={() => setDetailId(null)} title={`Application ${a?.app_no || ""}`} wide>
        {detail.loading && <p className="text-muted-foreground text-sm">Loading…</p>}
        {a && (
          <div className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-2">
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Student</span>
                  <span className="font-semibold">{a.student_name}</span>
                </div>
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Class</span>
                  <span>{a.class_name || "—"}</span>
                </div>
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Session</span>
                  <span>{a.session_name || "—"}</span>
                </div>
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">DOB</span>
                  <span>{fmtDate(a.dob)}</span>
                </div>
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Gender</span>
                  <span>{a.gender || "—"}</span>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Father</span>
                  <span className="font-semibold">{a.father_name || "—"}</span>
                </div>
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Mother</span>
                  <span>{a.mother_name || "—"}</span>
                </div>
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Phone</span>
                  <span>{a.guardian_phone || a.phone || "—"}</span>
                </div>
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Email</span>
                  <span>{a.email || "—"}</span>
                </div>
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span className="text-muted-foreground">Status</span>
                  <Badge value={a.status} />
                </div>
              </div>
            </div>
            <div className="text-sm">
              <div className="text-muted-foreground mb-1">Address:</div>
              <div>{a.address || "—"}</div>
              {a.previous_school && (
                <>
                  <div className="text-muted-foreground mt-2 mb-1">Previous school:</div>
                  <div>{a.previous_school}</div>
                </>
              )}
            </div>

            {a.photo && (
              <div>
                <div className="text-sm font-semibold mb-2">Photo</div>
                <img src={a.photo} alt="Applicant" className="h-28 rounded-xl border border-border" />
              </div>
            )}

            {/* documents */}
            <div>
              <div className="text-sm font-semibold mb-2 flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-primary" /> Documents ({detail.data?.documents?.length || 0})
              </div>
              <div className="space-y-2">
                {detail.data?.documents?.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between gap-3 bg-secondary/50 rounded-xl px-4 py-2.5 text-sm">
                    <div className="min-w-0">
                      <span className="font-semibold">{doc.doc_type}</span>
                      <Badge value={doc.status} />
                      {doc.remarks && <span className="text-xs text-muted-foreground ml-2">{doc.remarks}</span>}
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <a href={doc.file_path} target="_blank" rel="noreferrer" className="text-primary text-xs font-semibold">
                        View
                      </a>
                      <button className="text-emerald-700 text-xs font-semibold" onClick={() => reviewDoc(doc.id, "verified")}>
                        Verify
                      </button>
                      <button className="text-destructive text-xs font-semibold" onClick={() => reviewDoc(doc.id, "rejected")}>
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
                {!detail.data?.documents?.length && <p className="text-sm text-muted-foreground">No documents uploaded.</p>}
              </div>
            </div>

            {/* history */}
            <div>
              <div className="text-sm font-semibold mb-2">Status History</div>
              <div className="space-y-1.5">
                {detail.data?.history?.map((h, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    <Badge value={h.status} />
                    <span className="text-muted-foreground">{fmtDate(h.created_at)}</span>
                    {h.changed_by_name && <span>· {h.changed_by_name}</span>}
                    {h.remarks && <span className="text-muted-foreground">— {h.remarks}</span>}
                  </div>
                ))}
              </div>
            </div>

            {/* actions */}
            {a.status !== "enrolled" && (
              <div className="border-t border-border pt-4 space-y-3">
                <TextArea
                  rows={2}
                  placeholder="Review notes (optional) — shown in status history…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" loading={busy} onClick={() => setStatus_(a, "under_review")} variant="ghost">
                    <Eye className="h-3.5 w-3.5" /> Start Review
                  </Button>
                  <Button size="sm" loading={busy} onClick={() => setStatus_(a, "need_correction")} variant="ghost">
                    <RefreshCw className="h-3.5 w-3.5" /> Request Correction
                  </Button>
                  <Button size="sm" loading={busy} onClick={() => setStatus_(a, "approved")} variant="primary">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button size="sm" loading={busy} onClick={() => setStatus_(a, "rejected")} variant="danger">
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </Button>
                  <a href={`/api/public/admission/confirm/${a.app_no}`} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="outline">
                      Confirmation PDF
                    </Button>
                  </a>
                </div>
              </div>
            )}

            {canConvert && (
              <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4">
                <div className="font-bold text-sm mb-1 flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-primary" /> Convert to Student
                </div>
                <p className="text-xs text-muted-foreground mb-3">
                  Creates a student record with a unique admission number, carries verified documents, and links guardians — no duplicates.
                </p>
                <Button size="sm" variant="gold" onClick={() => setConvertId(a.id)}>
                  Convert Application → Student
                </Button>
              </div>
            )}
            {a.student_id && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-sm text-emerald-800">
                ✅ Already enrolled as student ID #{a.student_id}.
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* CONVERT MODAL */}
      <Modal open={!!convertId} onClose={() => setConvertId(null)} title="Convert to Student">
        <form onSubmit={convert} className="space-y-4">
          <ClassPicker defaultName={a?.class_name} />
          <Field label="Roll No (optional)">
            <TextInput name="roll_no" />
          </Field>
          <Field label="Admission Date">
            <TextInput type="date" name="admission_date" defaultValue={new Date().toISOString().slice(0, 10)} />
          </Field>
          <Field label="Create login account for student" hint="Login credentials shown after conversion">
            <Select name="create_login" defaultValue="0">
              <option value="0">No</option>
              <option value="1">Yes — generate username & password</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="ghost" onClick={() => setConvertId(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy} variant="gold">
              Convert Now
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function ClassPicker({ defaultName }: { defaultName?: string }) {
  const classes = useList<{ id: number; name: string }>("/api/academics/classes", { limit: 50 });
  return (
    <Field label="Class" required>
      <Select name="class_id" required>
        <option value="">Select class…</option>
        {classes.rows.map((c) => (
          <option key={c.id} value={c.id} selected={c.name === defaultName}>
            {c.name}
          </option>
        ))}
      </Select>
    </Field>
  );
}
