import { Badge, Button, DataTable, toast } from "@/components/sms/ui";
import { SectionTitle } from "@/components/sms/Shell";
import { useList, errMsg } from "@/lib/hooks";
import { openPdf, apiPut } from "@/lib/api";
import { useState } from "react";

type Tab = "students" | "staff" | "admission" | "verified";

export function DocumentsSection() {
  const [tab, setTab] = useState<Tab>("students");
  return (
    <div>
      <SectionTitle title="Documents & Verification" subtitle="Uploaded documents — verify, reject, print ID cards" />
      <div className="flex flex-wrap gap-2 mb-5">
        {(
          [
            ["students", "Student Documents"],
            ["staff", "Staff Documents"],
            ["admission", "Admission Documents"],
            ["verified", "Verification Queue"],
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
      {tab === "students" && <DocTable type="student" />}
      {tab === "staff" && <DocTable type="staff" />}
      {tab === "admission" && <DocTable type="application" />}
      {tab === "verified" && <DocTable type="student" pending />}
    </div>
  );
}

interface DocRow {
  id: number;
  doc_type: string;
  file_path?: string;
  verified: number | null;
  owner: string;
  owner_id: number;
  sub: string;
  type: string;
}

function DocTable({ type, pending }: { type: string; pending?: boolean }) {
  const list = useList<DocRow>("/api/documents/list", { type, ...(pending ? { pending: 1 } : {}) }, [type, pending]);
  const [busy, setBusy] = useState(false);

  const decide = async (row: DocRow, verified: boolean) => {
    setBusy(true);
    try {
      if (row.type === "student") {
        await apiPut(`/api/documents/student/${row.owner_id}/docs/${row.id}`, { verified });
      } else if (row.type === "application") {
        await apiPut(`/api/admissions/applications/${row.owner_id}/documents/${row.id}`, {
          status: verified ? "verified" : "rejected",
          remarks: verified ? "Verified by admin" : "Rejected by admin",
        });
      } else {
        toast("Staff documents have no verification step", "error");
        return;
      }
      toast(verified ? "Verified ✓" : "Rejected");
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DataTable
      columns={[
        { key: "type", label: "Type", render: (r) => <Badge value={String(r.type)} /> },
        { key: "owner", label: "Owner" },
        { key: "sub", label: "Details" },
        { key: "doc_type", label: "Document", render: (r) => <Badge value={r.doc_type} /> },
        {
          key: "file", label: "File",
          render: (r) =>
            r.file_path ? (
              <a className="text-primary font-semibold text-xs" href={String(r.file_path)} target="_blank" rel="noreferrer">
                View ↗
              </a>
            ) : (
              "—"
            ),
        },
        {
          key: "verified", label: "Status",
          render: (r) =>
            r.type === "staff" ? <Badge value="uploaded" /> : Number(r.verified) ? <Badge value="verified" /> : <Badge value="pending" />,
        },
        {
          key: "_a", label: "", className: "text-right whitespace-nowrap",
          render: (r) => (
            <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
              {r.type !== "staff" && !Number(r.verified) && (
                <>
                  <Button size="sm" variant="primary" disabled={busy} onClick={() => decide(r, true)}>
                    Verify
                  </Button>
                  <Button size="sm" variant="danger" disabled={busy} onClick={() => decide(r, false)}>
                    Reject
                  </Button>
                </>
              )}
              {r.type === "student" && (
                <Button size="sm" variant="ghost" onClick={() => openPdf(`/api/documents/student/${r.owner_id}/idcard.pdf`)}>
                  ID Card
                </Button>
              )}
              {r.type === "staff" && (
                <Button size="sm" variant="ghost" onClick={() => openPdf(`/api/documents/staff/${r.owner_id}/idcard.pdf`)}>
                  ID Card
                </Button>
              )}
            </div>
          ),
        },
      ]}
      rows={list.rows}
      loading={list.loading}
      total={list.total}
      search={false}
      emptyText={pending ? "No pending documents 🎉" : "No documents found"}
    />
  );
}
