import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Layout, PageHero } from "@/components/site/Layout";
import { Button, Field, TextInput, TextArea, Select, Badge, Card, toast } from "@/components/sms/ui";
import { api, apiForm } from "@/lib/api";
import { useList, useSite, fmtDate, errMsg, type SiteSettings } from "@/lib/hooks";
import { FileText, Search, CheckCircle2, Upload } from "lucide-react";

export const Route = createFileRoute("/apply")({
  head: () => ({
    meta: [
      { title: "Apply Online — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Online admission application for 2026-2027. Apply now and track your application status." },
    ],
  }),
  component: ApplyPage,
});

interface AdmissionInfo {
  sessions: { id: number; name: string; status: string }[];
  classes: { id: number; name: string; level: string }[];
  requirements: string;
}

function ApplyPage() {
  const { settings } = useSite() as { settings?: SiteSettings };
  const [info, setInfo] = useState<AdmissionInfo | null>(null);
  const [form, setForm] = useState({
    session_id: "",
    class_applied: "",
    student_name: "",
    gender: "Female",
    dob: "",
    father_name: "",
    mother_name: "",
    guardian_phone: "",
    phone: "",
    email: "",
    address: "",
    previous_school: "",
    doc_types: "Birth Certificate,Previous Marksheet,Aadhaar Card,Passport Photos",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [docs, setDocs] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ app_no: string; message: string } | null>(null);
  const [error, setError] = useState("");

  // status check
  const [appNo, setAppNo] = useState("");
  const [checking, setChecking] = useState(false);
  const [statusData, setStatusData] = useState<{
    application: Record<string, string>;
    history: { status: string; remarks: string; created_at: string }[];
  } | null>(null);
  const [statusErr, setStatusErr] = useState("");

  useEffect(() => {
    api<AdmissionInfo>("/api/public/admission/sessions")
      .then((d) => {
        setInfo(d);
        if (d.sessions[0]) setForm((f) => ({ ...f, session_id: String(d.sessions[0].id) }));
      })
      .catch(() => {});
  }, []);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v ?? "")));
      if (photo) fd.append("photo", photo);
      docs.forEach((d) => fd.append("docs", d));
      const res = await apiForm<{ app_no: string; message: string }>("/api/public/admission/apply", fd);
      setResult(res);
      toast("Application submitted successfully!");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(errMsg(err));
      toast(errMsg(err), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const checkStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setStatusErr("");
    setStatusData(null);
    try {
      const d = await api<{ application: Record<string, string>; history: { status: string; remarks: string; created_at: string }[] }>(
        `/api/public/admission/status/${encodeURIComponent(appNo.trim().toUpperCase())}`
      );
      setStatusData(d);
    } catch (err) {
      setStatusErr(errMsg(err));
    } finally {
      setChecking(false);
    }
  };

  if (result) {
    return (
      <Layout>
        <PageHero title="Application Submitted" subtitle="Jazak Allah Khair — your application has been received." />
        <section className="container mx-auto px-4 py-16 max-w-2xl">
          <Card className="p-8 text-center">
            <CheckCircle2 className="h-16 w-16 mx-auto text-emerald-600 mb-4" />
            <h2 className="text-2xl font-bold mb-2">Thank You!</h2>
            <p className="text-muted-foreground mb-5">{result.message}</p>
            <div className="inline-block px-6 py-4 rounded-2xl bg-secondary border border-border mb-6">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Application Number</div>
              <div className="text-3xl font-bold text-primary mt-1">{result.app_no}</div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <a href={`/api/public/admission/confirm/${result.app_no}`} target="_blank" rel="noreferrer">
                <Button variant="gold">Download Confirmation PDF</Button>
              </a>
              <Button variant="outline" onClick={() => { setResult(null); setAppNo(result.app_no); }}>
                Check Status
              </Button>
              <Button variant="ghost" onClick={() => { setResult(null); setForm({ ...form, student_name: "", father_name: "", guardian_phone: "", address: "", previous_school: "", email: "", phone: "", dob: "", mother_name: "" }); setPhoto(null); setDocs([]); }}>
                Submit Another
              </Button>
            </div>
          </Card>
        </section>
      </Layout>
    );
  }

  return (
    <Layout>
      <PageHero title="Online Admission Application" subtitle="Apply for the 2026–2027 academic session — fully free education." />

      <section className="container mx-auto px-4 py-12 grid lg:grid-cols-3 gap-8 items-start">
        {/* FORM */}
        <div className="lg:col-span-2">
          <Card className="p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-6">
              <FileText className="h-6 w-6 text-primary" />
              <h2 className="text-xl font-bold">Admission Form</h2>
            </div>
            {error && <div className="mb-4 px-4 py-3 rounded-xl bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}
            <form onSubmit={submit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Academic Session" required>
                  <Select value={form.session_id} onChange={set("session_id")} required>
                    {(info?.sessions || []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                    {!info?.sessions.length && <option value="">Loading…</option>}
                  </Select>
                </Field>
                <Field label="Class Applying For" required>
                  <Select value={form.class_applied} onChange={set("class_applied")} required>
                    <option value="">Select class…</option>
                    {(info?.classes || []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Student Full Name" required>
                  <TextInput value={form.student_name} onChange={set("student_name")} placeholder="e.g. Ayesha Fatima" required />
                </Field>
                <Field label="Gender">
                  <Select value={form.gender} onChange={set("gender")}>
                    <option>Female</option>
                    <option>Male</option>
                  </Select>
                </Field>
                <Field label="Date of Birth">
                  <TextInput type="date" value={form.dob} onChange={set("dob")} />
                </Field>
                <Field label="Father's Name" required>
                  <TextInput value={form.father_name} onChange={set("father_name")} required />
                </Field>
                <Field label="Mother's Name">
                  <TextInput value={form.mother_name} onChange={set("mother_name")} />
                </Field>
                <Field label="Guardian Phone" required hint="WhatsApp preferred">
                  <TextInput type="tel" value={form.guardian_phone} onChange={set("guardian_phone")} placeholder="9XXXXXXXXX" required />
                </Field>
                <Field label="Alternate Phone">
                  <TextInput type="tel" value={form.phone} onChange={set("phone")} />
                </Field>
                <Field label="Email (optional)">
                  <TextInput type="email" value={form.email} onChange={set("email")} />
                </Field>
                <Field label="Previous School">
                  <TextInput value={form.previous_school} onChange={set("previous_school")} />
                </Field>
              </div>
              <Field label="Address" required>
                <TextArea rows={3} value={form.address} onChange={set("address")} placeholder="Village / Town, Post, District" required />
              </Field>

              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-border">
                <Field label="Student Photo" hint="JPG/PNG, max 8 MB">
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                    className="w-full text-xs file:mr-3 file:px-4 file:py-2 file:rounded-full file:border-0 file:bg-primary file:text-primary-foreground file:text-xs file:font-semibold"
                  />
                </Field>
                <Field label="Documents" hint="Up to 5 files (PDF/JPG/PNG)">
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                    onChange={(e) => setDocs(Array.from(e.target.files || []).slice(0, 5))}
                    className="w-full text-xs file:mr-3 file:px-4 file:py-2 file:rounded-full file:border-0 file:bg-primary file:text-primary-foreground file:text-xs file:font-semibold"
                  />
                </Field>
              </div>
              {docs.length > 0 && (
                <div className="text-xs text-muted-foreground flex flex-wrap gap-2">
                  {docs.map((d, i) => (
                    <span key={i} className="px-2 py-1 rounded-lg bg-secondary border border-border">
                      {d.name}
                    </span>
                  ))}
                </div>
              )}

              <Button type="submit" loading={submitting} variant="gold" className="w-full sm:w-auto">
                <Upload className="h-4 w-4" /> Submit Application
              </Button>
            </form>
          </Card>
        </div>

        {/* SIDEBAR: requirements + status check */}
        <div className="space-y-6">
          <Card className="p-6">
            <h3 className="font-bold mb-3">Required Documents</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {(info?.requirements || "").split("·").map((r, i) => (
                <li key={i} className="flex gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" /> {r.trim()}
                </li>
              ))}
            </ul>
            <div className="mt-4 pt-4 border-t border-border text-sm">
              <div className="font-semibold mb-1">Need help?</div>
              <a href={`tel:${settings?.school_phone || "9458625149"}`} className="text-primary font-semibold">
                📞 {settings?.school_phone || "9458625149"}
              </a>
            </div>
          </Card>

          <Card className="p-6" id="status">
            <div className="flex items-center gap-2 mb-3">
              <Search className="h-5 w-5 text-primary" />
              <h3 className="font-bold">Check Application Status</h3>
            </div>
            <form onSubmit={checkStatus} className="flex gap-2">
              <TextInput value={appNo} onChange={(e) => setAppNo(e.target.value)} placeholder="APP-00001" required />
              <Button type="submit" loading={checking} size="sm" className="shrink-0">
                Check
              </Button>
            </form>
            {statusErr && <p className="text-destructive text-xs mt-2">{statusErr}</p>}
            {statusData && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{statusData.application.app_no}</span>
                  <Badge value={statusData.application.status} />
                </div>
                <div className="text-sm text-muted-foreground">
                  <div>{statusData.application.student_name}</div>
                  <div>
                    Class: {statusData.application.class_name || "—"} · Session: {statusData.application.session_name || "—"}
                  </div>
                  <div>Submitted: {fmtDate(statusData.application.created_at)}</div>
                </div>
                <div className="space-y-1.5 pt-2 border-t border-border">
                  {statusData.history.map((h, i) => (
                    <div key={i} className="text-xs flex gap-2">
                      <Badge value={h.status} />
                      <span className="text-muted-foreground">{fmtDate(h.created_at)}</span>
                    </div>
                  ))}
                </div>
                <a href={`/api/public/admission/confirm/${statusData.application.app_no}`} target="_blank" rel="noreferrer" className="text-primary text-sm font-semibold inline-block">
                  ↓ Download confirmation PDF
                </a>
              </div>
            )}
          </Card>
        </div>
      </section>
    </Layout>
  );
}
