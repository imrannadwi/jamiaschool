import { useState } from "react";
import { Send, Trash2, Download } from "lucide-react";
import { Badge, Button, DataTable, Modal, Field, TextInput, TextArea, Select, toast, StatCard } from "@/components/sms/ui";
import { SectionTitle } from "@/components/sms/Shell";
import { useList, fmtDate, errMsg } from "@/lib/hooks";
import { apiPost, apiDelete, downloadFile, openPdf } from "@/lib/api";
import { ResourceSection, statusOpts } from "./generic";

export type CommsTab = "messages" | "complaints" | "notifications" | "certificates";

export function CommsArea({ tab }: { tab: CommsTab }) {
  switch (tab) {
    case "messages":
      return <Messages />;
    case "complaints":
      return <Complaints />;
    case "notifications":
      return <Notifications />;
    case "certificates":
      return <Certificates />;
    default:
      return null;
  }
}

function Messages() {
  const [box, setBox] = useState<"inbox" | "sent">("inbox");
  const list = useList<{
    id: number; sender_name?: string; receiver_name?: string; subject?: string; body: string;
    read_at?: string; created_at: string;
  }>("/api/comms/messages", { box }, [box]);
  const recipients = useList<{ id: number; display_name: string; role: string }>("/api/comms/messages/recipients");
  const [roleF, setRoleF] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ receiver_id: "", subject: "", body: "" });
  const [sending, setSending] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await apiPost("/api/comms/messages", {
        receiver_id: Number(form.receiver_id),
        subject: form.subject || undefined,
        body: form.body,
      });
      toast("Message sent");
      setOpen(false);
      setForm({ receiver_id: "", subject: "", body: "" });
      setBox("sent");
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSending(false);
    }
  };

  const filtered = recipients.rows.filter((r) => !roleF || r.role === roleF);

  return (
    <div>
      <SectionTitle
        title="Internal Messages"
        subtitle="Inbox & sent messages between users"
        right={
          <div className="flex gap-2">
            <Button size="sm" variant={box === "inbox" ? "primary" : "ghost"} onClick={() => setBox("inbox")}>Inbox</Button>
            <Button size="sm" variant={box === "sent" ? "primary" : "ghost"} onClick={() => setBox("sent")}>Sent</Button>
            <Button size="sm" onClick={() => setOpen(true)}><Send className="h-3.5 w-3.5" /> Compose</Button>
          </div>
        }
      />
      <DataTable
        columns={[
          { key: "who", label: box === "inbox" ? "From" : "To", render: (r) => String(r.sender_name || r.receiver_name || "—") },
          { key: "subject", label: "Subject", render: (r) => String(r.subject || "—") },
          { key: "body", label: "Message", render: (r) => <span className="line-clamp-2 text-muted-foreground">{String(r.body)}</span> },
          {
            key: "read", label: "Status",
            render: (r) => (box === "sent" ? <Badge value="sent" /> : <Badge value={r.read_at ? "read" : "unread"} />),
          },
          { key: "created_at", label: "When", render: (r) => String(r.created_at).slice(0, 16) },
          {
            key: "_a", label: "", className: "text-right",
            render: (r) =>
              box === "inbox" && !r.read_at ? (
                <Button size="sm" variant="ghost" onClick={async (e) => {
                  e.stopPropagation();
                  try {
                    const { apiPost: post } = await import("@/lib/api");
                    await post(`/api/comms/messages/${r.id}/read`, {});
                    list.reload();
                  } catch (err) { toast(errMsg(err), "error"); }
                }}>
                  Mark read
                </Button>
              ) : null,
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
        emptyText={box === "inbox" ? "No messages in inbox" : "No sent messages"}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Compose Message">
        <form onSubmit={send} className="space-y-4">
          <Field label="Recipient" required>
            <Select value={form.receiver_id} onChange={(e) => setForm({ ...form, receiver_id: e.target.value })} required>
              <option value="">Select user…</option>
              {filtered.map((r) => <option key={r.id} value={r.id}>{r.display_name} ({r.role})</option>)}
            </Select>
          </Field>
          <Field label="Role filter">
            <Select value={roleF} onChange={(e) => setRoleF(e.target.value)}>
              <option value="">All roles</option>
              {["admin", "teacher", "student", "parent", "accountant", "admission_staff", "staff"].map((r) => <option key={r}>{r}</option>)}
            </Select>
          </Field>
          <Field label="Subject"><TextInput value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
          <Field label="Message" required><TextArea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={sending}>Send</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function Complaints() {
  const [statusF, setStatusF] = useState("");
  const list = useList<{
    id: number; complaint_no: string; title: string; description?: string;
    complainant_name?: string; category?: string; priority: string; status: string;
    assigned_to_name?: string; created_at: string; response?: string;
  }>("/api/comms/complaints", { status: statusF }, [statusF]);
  const [replyFor, setReplyFor] = useState<number | null>(null);
  const [reply, setReply] = useState("");

  const update = async (id: number, body: Record<string, string>) => {
    try {
      const { apiPut } = await import("@/lib/api");
      await apiPut(`/api/comms/complaints/${id}`, body);
      toast("Updated");
      setReplyFor(null);
      setReply("");
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  const stats = {
    open: list.rows.filter((r) => r.status === "open").length,
    progress: list.rows.filter((r) => r.status === "in_progress").length,
    resolved: list.rows.filter((r) => r.status === "resolved").length,
  };

  return (
    <div>
      <SectionTitle title="Complaints & Suggestions" subtitle="Track, assign and resolve complaints" />
      <div className="grid grid-cols-3 gap-3 mb-4">
        <StatCard label="Open" value={stats.open} accent="red" />
        <StatCard label="In Progress" value={stats.progress} />
        <StatCard label="Resolved" value={stats.resolved} accent="green" />
      </div>
      <div className="flex gap-2 mb-4">
        {["", "open", "in_progress", "resolved", "rejected"].map((s) => (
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
          { key: "complaint_no", label: "No", render: (r) => <span className="font-mono text-xs">{r.complaint_no}</span> },
          { key: "title", label: "Title" },
          { key: "complainant_name", label: "By" },
          { key: "category", label: "Category" },
          { key: "priority", label: "Priority", render: (r) => <Badge value={String(r.priority)} /> },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
          { key: "created_at", label: "When", render: (r) => String(r.created_at).slice(0, 10) },
          {
            key: "_a", label: "", className: "text-right whitespace-nowrap",
            render: (r) => (
              <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                {r.status !== "resolved" && r.status !== "rejected" && (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => { setReplyFor(r.id as number); setReply(r.response || ""); }}>
                      Reply
                    </Button>
                    <Button size="sm" variant="gold" onClick={() => update(r.id as number, { status: "resolved", response: r.response || "Resolved" })}>
                      Resolve
                    </Button>
                  </>
                )}
              </div>
            ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
        emptyText="No complaints 🎉"
      />
      <Modal open={!!replyFor} onClose={() => setReplyFor(null)} title="Reply / Resolve">
        <div className="space-y-4">
          <Field label="Resolution note">
            <TextArea rows={4} value={reply} onChange={(e) => setReply(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReplyFor(null)}>Cancel</Button>
            <Button variant="gold" onClick={() => replyFor && update(replyFor, { status: "resolved", response: reply })}>
              Resolve with note
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Notifications() {
  const list = useList<{ id: number; title: string; body?: string; audience?: string; created_at: string }>(
    "/api/comms/notifications"
  );
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", body: "", audience: "all" });
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost("/api/comms/notifications/broadcast", form);
      toast("Broadcast sent");
      setOpen(false);
      setForm({ title: "", body: "", audience: "all" });
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };
  return (
    <div>
      <SectionTitle
        title="Notifications & Broadcasts"
        subtitle="Announcements to students, parents & staff"
        right={<Button size="sm" onClick={() => setOpen(true)}><Send className="h-3.5 w-3.5" /> Broadcast</Button>}
      />
      <DataTable
        columns={[
          { key: "title", label: "Title" },
          { key: "body", label: "Body", render: (r) => <span className="line-clamp-2 text-muted-foreground">{String(r.body || "")}</span> },
          { key: "audience", label: "Audience" },
          { key: "created_at", label: "When", render: (r) => String(r.created_at).slice(0, 16) },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Broadcast Notification">
        <form onSubmit={send} className="space-y-4">
          <Field label="Title" required><TextInput value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
          <Field label="Body" required><TextArea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required /></Field>
          <Field label="Audience">
            <Select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
              <option value="all">Everyone</option>
              <option value="students">Students</option>
              <option value="parents">Parents</option>
              <option value="staff">Staff</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Send</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function Certificates() {
  return (
    <ResourceSection
      config={{
        title: "Certificates",
        subtitle: "Generate character / bonafide / transfer certificates — print as PDF",
        endpoint: "/api/documents/certificates",
        columns: [
          { key: "cert_no", label: "Cert No", render: (r) => <span className="font-mono text-xs font-semibold">{String(r.cert_no)}</span> },
          { key: "type", label: "Type" },
          { key: "student", label: "Student", render: (r) => `${String(r.first_name || "")} ${String(r.last_name || "")}`.trim() },
          { key: "admission_no", label: "Admission No" },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status || "issued")} /> },
          {
            key: "_a", label: "", className: "text-right",
            render: (r) => (
              <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                <Button size="sm" variant="ghost" onClick={() => openPdf(`/api/documents/certificates/${r.id}.pdf`)}>
                  <Download className="h-3.5 w-3.5" /> PDF
                </Button>
                <button className="text-destructive p-1.5" onClick={async (e) => {
                  e.stopPropagation();
                  try { await apiDelete(`/api/documents/certificates/${r.id}`); location.reload(); } catch (err) { toast(errMsg(err), "error"); }
                }}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ),
          },
        ],
        fields: [
          { name: "student_id", label: "Student", type: "select", required: true, loadOptions: "/api/students?limit=200" },
          { name: "type", label: "Type", type: "select", required: true, default: "Character", options: [
            { value: "Character", label: "Character Certificate" },
            { value: "Bonafide", label: "Bonafide Certificate" },
            { value: "TC", label: "Transfer Certificate" },
            { value: "Other", label: "Other" },
          ] },
        ],
      }}
    />
  );
}
