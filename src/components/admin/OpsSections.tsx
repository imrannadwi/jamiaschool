import { useState } from "react";
import { Plus, Trash2, CheckCircle2, ArrowLeftRight } from "lucide-react";
import { Badge, Button, Card, DataTable, Modal, Field, TextInput, Select, toast, StatCard } from "@/components/sms/ui";
import { SectionTitle } from "@/components/sms/Shell";
import { useList, fmtDate, fmtMoney, errMsg } from "@/lib/hooks";
import { apiPost, apiPut, apiDelete } from "@/lib/api";
import { ResourceSection, statusOpts } from "./generic";

export type OpsTab =
  | "library" | "issues" | "routes" | "students-transport" | "hostel" | "allotments"
  | "inventory" | "transactions" | "income" | "expenses";

export function OpsArea({ tab }: { tab: OpsTab }) {
  switch (tab) {
    case "library":
      return (
        <ResourceSection
          config={{
            title: "Library Books",
            subtitle: "Catalogue — issue/return happens in Issue & Return tab",
            endpoint: "/api/modules/books",
            columns: [
              { key: "accession_no", label: "Accession", render: (r) => <span className="font-mono text-xs">{String(r.accession_no)}</span> },
              { key: "title", label: "Title" },
              { key: "author", label: "Author" },
              { key: "category", label: "Category" },
              { key: "total_copies", label: "Copies" },
              { key: "available_copies", label: "Available", render: (r) => (
                <b className={Number(r.available_copies) === 0 ? "text-destructive" : "text-emerald-700"}>{String(r.available_copies)}</b>
              ) },
              { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
            ],
            fields: [
              { name: "accession_no", label: "Accession No", required: true, placeholder: "LIB-001" },
              { name: "title", label: "Title", required: true },
              { name: "author", label: "Author" },
              { name: "category", label: "Category" },
              { name: "total_copies", label: "Total copies", type: "number", default: "1" },
              { name: "price", label: "Price", type: "number" },
              { name: "shelf_location", label: "Shelf" },
              { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
            ],
          }}
        />
      );
    case "issues":
      return <BookIssues />;
    case "routes":
      return <BusRoutes />;
    case "students-transport":
      return <RouteStudents />;
    case "hostel":
      return (
        <ResourceSection
          config={{
            title: "Hostel Rooms",
            endpoint: "/api/modules/rooms",
            columns: [
              { key: "room_no", label: "Room" },
              { key: "block", label: "Block" },
              { key: "capacity", label: "Capacity" },
              { key: "occupied", label: "Occupied" },
              { key: "mess_fee_monthly", label: "Mess Fee", render: (r) => fmtMoney(Number(r.mess_fee_monthly)) },
              { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
            ],
            fields: [
              { name: "room_no", label: "Room No", required: true },
              { name: "block", label: "Block" },
              { name: "capacity", label: "Capacity", type: "number", default: "4" },
              { name: "mess_fee_monthly", label: "Mess fee / month", type: "number", default: "0" },
              { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
            ],
          }}
        />
      );
    case "allotments":
      return <Allotments />;
    case "inventory":
      return (
        <ResourceSection
          config={{
            title: "Inventory Items",
            endpoint: "/api/modules/inventory",
            columns: [
              { key: "name", label: "Item" },
              { key: "category", label: "Category" },
              { key: "quantity", label: "Qty", render: (r) => (
                <b className={Number(r.quantity) <= Number(r.reorder_level || 0) ? "text-destructive" : ""}>{String(r.quantity)}</b>
              ) },
              { key: "reorder_level", label: "Reorder At" },
              { key: "unit_price", label: "Unit Price", render: (r) => fmtMoney(Number(r.unit_price)) },
              { key: "location", label: "Location" },
            ],
            fields: [
              { name: "name", label: "Item name", required: true },
              { name: "category", label: "Category", placeholder: "Furniture / Stationery / Lab" },
              { name: "quantity", label: "Quantity", type: "number", default: "0" },
              { name: "reorder_level", label: "Reorder level", type: "number", default: "5" },
              { name: "unit_price", label: "Unit price", type: "number" },
              { name: "location", label: "Location" },
            ],
          }}
        />
      );
    case "transactions":
      return <InventoryTx />;
    case "income":
      return (
        <ResourceSection
          config={{
            title: "Income Records",
            subtitle: "Donations, grants, rent & other income",
            endpoint: "/api/modules/income",
            columns: [
              { key: "date", label: "Date", render: (r) => fmtDate(String(r.date)) },
              { key: "category", label: "Category" },
              { key: "source", label: "Source" },
              { key: "amount", label: "Amount", render: (r) => <b className="text-emerald-700">{fmtMoney(Number(r.amount))}</b> },
              { key: "mode", label: "Mode" },
              { key: "notes", label: "Notes", render: (r) => <span className="line-clamp-1 text-muted-foreground">{String(r.notes || r.reference || "")}</span> },
            ],
            fields: [
              { name: "date", label: "Date", type: "date", required: true },
              { name: "category", label: "Category", required: true, placeholder: "Donation / Grant / Rent" },
              { name: "source", label: "Source / Payer" },
              { name: "amount", label: "Amount", type: "number", required: true },
              { name: "mode", label: "Mode", type: "select", options: [
                { value: "cash", label: "Cash" }, { value: "upi", label: "UPI" },
                { value: "bank", label: "Bank" }, { value: "cheque", label: "Cheque" },
              ], default: "cash" },
              { name: "reference", label: "Reference / Txn ID" },
              { name: "notes", label: "Notes", type: "textarea" },
            ],
          }}
        />
      );
    case "expenses":
      return (
        <ResourceSection
          config={{
            title: "Expenses",
            subtitle: "Salary, utilities, repairs & operational spending",
            endpoint: "/api/modules/expenses",
            columns: [
              { key: "date", label: "Date", render: (r) => fmtDate(String(r.date)) },
              { key: "category", label: "Category" },
              { key: "vendor", label: "Vendor / Payee" },
              { key: "amount", label: "Amount", render: (r) => <b className="text-destructive">{fmtMoney(Number(r.amount))}</b> },
              { key: "mode", label: "Mode" },
              { key: "notes", label: "Notes", render: (r) => <span className="line-clamp-1 text-muted-foreground">{String(r.notes || r.reference || "")}</span> },
            ],
            fields: [
              { name: "date", label: "Date", type: "date", required: true },
              { name: "category", label: "Category", required: true, placeholder: "Salary / Utilities / Repairs" },
              { name: "vendor", label: "Vendor / Payee" },
              { name: "amount", label: "Amount", type: "number", required: true },
              { name: "mode", label: "Mode", type: "select", options: [
                { value: "cash", label: "Cash" }, { value: "upi", label: "UPI" },
                { value: "bank", label: "Bank" }, { value: "cheque", label: "Cheque" },
              ], default: "cash" },
              { name: "reference", label: "Reference / Bill No" },
              { name: "notes", label: "Notes", type: "textarea" },
            ],
          }}
        />
      );
    default:
      return null;
  }
}

function BookIssues() {
  const books = useList<{ id: number; title: string; accession_no: string }>("/api/modules/books", { limit: 200 });
  const students = useList<{ id: number; first_name: string; last_name?: string; admission_no: string }>("/api/students", { limit: 200 });
  const staff = useList<{ id: number; name: string; employee_id: string }>("/api/staff", { limit: 100 });
  const list = useList<{
    id: number; book_title: string; accession_no: string; borrower_name: string; borrower_type: string;
    issued_on: string; due_date: string; returned_on?: string; fine_amount: number; status: string;
  }>("/api/modules/issues");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ book_id: "", borrower_type: "student", borrower_id: "", days: "14" });
  const [saving, setSaving] = useState(false);

  const issue = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const dueOn = new Date(Date.now() + Number(form.days || 14) * 86400000).toISOString().slice(0, 10);
      await apiPost("/api/modules/issues", {
        book_id: Number(form.book_id),
        member_type: form.borrower_type,
        member_id: Number(form.borrower_id),
        due_on: dueOn,
      });
      toast("Book issued");
      setOpen(false);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const ret = async (id: number) => {
    try {
      await apiPost(`/api/modules/issues/${id}/return`, {});
      toast("Returned ✓");
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };

  const borrowers = form.borrower_type === "student" ? students.rows : staff.rows;

  return (
    <div>
      <SectionTitle
        title="Issue & Return"
        subtitle="Track books issued to students & staff with due dates"
        right={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" /> Issue Book</Button>}
      />
      <DataTable
        columns={[
          { key: "accession_no", label: "Accession", render: (r) => <span className="font-mono text-xs">{String(r.accession_no)}</span> },
          { key: "book_title", label: "Book" },
          { key: "borrower_name", label: "Borrower" },
          { key: "borrower_type", label: "Type" },
          { key: "issued_on", label: "Issued", render: (r) => fmtDate(String(r.issued_on)) },
          { key: "due_date", label: "Due", render: (r) => fmtDate(String(r.due_date)) },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
          {
            key: "_a", label: "", className: "text-right",
            render: (r) =>
              !r.returned_on ? (
                <Button size="sm" variant="gold" onClick={(e) => { e.stopPropagation(); ret(r.id as number); }}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Return
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">{fmtDate(String(r.returned_on))}</span>
              ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
        emptyText="No issues yet"
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Issue Book">
        <form onSubmit={issue} className="space-y-4">
          <Field label="Book" required>
            <Select value={form.book_id} onChange={(e) => setForm({ ...form, book_id: e.target.value })} required>
              <option value="">Select…</option>
              {books.rows.map((b) => <option key={b.id} value={b.id}>{b.accession_no} — {b.title}</option>)}
            </Select>
          </Field>
          <Field label="Borrower type">
            <Select value={form.borrower_type} onChange={(e) => setForm({ ...form, borrower_type: e.target.value, borrower_id: "" })}>
              <option value="student">Student</option>
              <option value="staff">Staff</option>
            </Select>
          </Field>
          <Field label="Borrower" required>
            <Select value={form.borrower_id} onChange={(e) => setForm({ ...form, borrower_id: e.target.value })} required>
              <option value="">Select…</option>
              {borrowers.map((b) => (
                <option key={b.id} value={b.id}>
                  {"admission_no" in b ? `${b.admission_no} — ${b.first_name} ${b.last_name || ""}` : `${(b as { employee_id: string }).employee_id} — ${(b as { name: string }).name}`}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Loan period (days)"><TextInput type="number" value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Issue</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function BusRoutes() {
  const list = useList<{
    id: number; name: string; code: string; driver_name?: string; driver_phone?: string;
    vehicle_no?: string; fare_monthly: number; student_count?: number; status: string;
  }>("/api/modules/routes");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", driver_name: "", driver_phone: "", vehicle_no: "", fare_monthly: "0" });
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost("/api/modules/routes", { ...form, fare_monthly: Number(form.fare_monthly) });
      toast("Route created");
      setOpen(false);
      setForm({ name: "", code: "", driver_name: "", driver_phone: "", vehicle_no: "", fare_monthly: "0" });
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };
  return (
    <div>
      <SectionTitle
        title="Transport Routes"
        subtitle="Bus routes, drivers, vehicles & monthly fare"
        right={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" /> New Route</Button>}
      />
      <DataTable
        columns={[
          { key: "code", label: "Code", render: (r) => <span className="font-mono text-xs font-semibold">{String(r.code)}</span> },
          { key: "name", label: "Route" },
          { key: "driver_name", label: "Driver" },
          { key: "driver_phone", label: "Phone" },
          { key: "vehicle_no", label: "Vehicle" },
          { key: "fare_monthly", label: "Fare/mo", render: (r) => fmtMoney(Number(r.fare_monthly)) },
          { key: "student_count", label: "Students" },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
          {
            key: "_a", label: "", className: "text-right",
            render: (r) => (
              <button className="text-destructive" onClick={async (e) => {
                e.stopPropagation();
                try { await apiDelete(`/api/modules/routes/${r.id}`); list.reload(); } catch (err) { toast(errMsg(err), "error"); }
              }}><Trash2 className="h-4 w-4" /></button>
            ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="New Route">
        <form onSubmit={add} className="grid sm:grid-cols-2 gap-4">
          <Field label="Code" required><TextInput value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="R1" required /></Field>
          <Field label="Route name" required><TextInput value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
          <Field label="Driver"><TextInput value={form.driver_name} onChange={(e) => setForm({ ...form, driver_name: e.target.value })} /></Field>
          <Field label="Driver phone"><TextInput value={form.driver_phone} onChange={(e) => setForm({ ...form, driver_phone: e.target.value })} /></Field>
          <Field label="Vehicle no"><TextInput value={form.vehicle_no} onChange={(e) => setForm({ ...form, vehicle_no: e.target.value })} /></Field>
          <Field label="Monthly fare"><TextInput type="number" value={form.fare_monthly} onChange={(e) => setForm({ ...form, fare_monthly: e.target.value })} /></Field>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function RouteStudents() {
  const routes = useList<{ id: number; name: string; code: string }>("/api/modules/routes", { limit: 100 });
  const students = useList<{ id: number; first_name: string; last_name?: string; admission_no: string }>("/api/students", { limit: 200 });
  const [routeId, setRouteId] = useState("");
  const list = useList<{ id: number; student_id: number; admission_no: string; name: string; pickup_point?: string; active: number }>(
    routeId ? `/api/modules/routes/${routeId}/students` : null as never,
    {},
    [routeId]
  );
  const [form, setForm] = useState({ student_id: "", pickup_point: "" });
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost(`/api/modules/routes/${routeId}/students`, {
        student_id: Number(form.student_id),
        pickup_point: form.pickup_point || null,
      });
      toast("Student added to route");
      setForm({ student_id: "", pickup_point: "" });
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };
  return (
    <div>
      <SectionTitle title="Students on Route" subtitle="Pickup points & enrolment per bus route" />
      <div className="mb-4">
        <Select value={routeId} onChange={(e) => setRouteId(e.target.value)} className="w-auto min-w-[220px]">
          <option value="">Select route…</option>
          {routes.rows.map((r) => <option key={r.id} value={r.id}>{r.code} — {r.name}</option>)}
        </Select>
      </div>
      {routeId && (
        <>
          <Card className="p-4 mb-4">
            <form onSubmit={add} className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[220px]">
                <Field label="Student">
                  <Select value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })}>
                    <option value="">Select…</option>
                    {students.rows.map((s) => <option key={s.id} value={s.id}>{s.admission_no} — {s.first_name} {s.last_name || ""}</option>)}
                  </Select>
                </Field>
              </div>
              <div className="flex-1 min-w-[180px]">
                <Field label="Pickup point"><TextInput value={form.pickup_point} onChange={(e) => setForm({ ...form, pickup_point: e.target.value })} /></Field>
              </div>
              <Button type="submit" size="sm" disabled={!form.student_id}>Add</Button>
            </form>
          </Card>
          <DataTable
            columns={[
              { key: "admission_no", label: "Admission No" },
              { key: "name", label: "Student" },
              { key: "pickup_point", label: "Pickup Point" },
              { key: "active", label: "Active", render: (r) => <Badge value={Number(r.active) ? "active" : "inactive"} /> },
              {
                key: "_a", label: "", className: "text-right",
                render: (r) => (
                  <button className="text-destructive" onClick={async (e) => {
                    e.stopPropagation();
                    try { await apiDelete(`/api/modules/route-students/${r.id}`); list.reload(); } catch (err) { toast(errMsg(err), "error"); }
                  }}><Trash2 className="h-4 w-4" /></button>
                ),
              },
            ]}
            rows={list.rows}
            loading={list.loading}
            total={list.total}
            search={false}
          />
        </>
      )}
    </div>
  );
}

function Allotments() {
  const rooms = useList<{ id: number; room_no: string; block?: string }>("/api/modules/rooms", { limit: 100 });
  const students = useList<{ id: number; first_name: string; last_name?: string; admission_no: string }>("/api/students", { limit: 200 });
  const list = useList<{
    id: number; room_no: string; block?: string; student_name: string; admission_no: string;
    allotment_date: string; leave_date?: string; status: string;
  }>("/api/modules/allotments");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ room_id: "", student_id: "", allotment_date: new Date().toISOString().slice(0, 10) });
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost("/api/modules/allotments", {
        room_id: Number(form.room_id),
        student_id: Number(form.student_id),
        allotment_date: form.allotment_date,
      });
      toast("Room allotted");
      setOpen(false);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };
  const leave = async (id: number) => {
    try {
      await apiPut(`/api/modules/allotments/${id}/leave`, {});
      toast("Checkout recorded");
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };
  return (
    <div>
      <SectionTitle
        title="Hostel Allotments"
        right={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" /> Allot Room</Button>}
      />
      <DataTable
        columns={[
          { key: "room_no", label: "Room", render: (r) => `${String(r.room_no)}${r.block ? ` (${r.block})` : ""}` },
          { key: "admission_no", label: "Admission No" },
          { key: "student_name", label: "Student" },
          { key: "allotment_date", label: "Allotted", render: (r) => fmtDate(String(r.allotment_date)) },
          { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
          {
            key: "_a", label: "", className: "text-right",
            render: (r) =>
              r.status === "active" ? (
                <Button size="sm" variant="gold" onClick={(e) => { e.stopPropagation(); leave(r.id as number); }}>
                  Checkout
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">{fmtDate(String(r.leave_date || ""))}</span>
              ),
          },
        ]}
        rows={list.rows}
        loading={list.loading}
        total={list.total}
        search={false}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Allot Room">
        <form onSubmit={add} className="space-y-4">
          <Field label="Room" required>
            <Select value={form.room_id} onChange={(e) => setForm({ ...form, room_id: e.target.value })} required>
              <option value="">Select…</option>
              {rooms.rows.map((r) => <option key={r.id} value={r.id}>{r.room_no} {r.block || ""}</option>)}
            </Select>
          </Field>
          <Field label="Student" required>
            <Select value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} required>
              <option value="">Select…</option>
              {students.rows.map((s) => <option key={s.id} value={s.id}>{s.admission_no} — {s.first_name} {s.last_name || ""}</option>)}
            </Select>
          </Field>
          <Field label="Allotment date"><TextInput type="date" value={form.allotment_date} onChange={(e) => setForm({ ...form, allotment_date: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Allot</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function InventoryTx() {
  const items = useList<{ id: number; name: string; quantity: number }>("/api/modules/inventory", { limit: 200 });
  const [itemId, setItemId] = useState("");
  const list = useList<{ id: number; type: string; qty: number; date: string; reference?: string; notes?: string; handled_by?: number }>(
    itemId ? `/api/modules/inventory/${itemId}/transactions` : null as never,
    {},
    [itemId]
  );
  const [form, setForm] = useState({ type: "in", quantity: "1", note: "" });
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiPost(`/api/modules/inventory/${itemId}/transaction`, {
        type: form.type,
        qty: Number(form.quantity),
        notes: form.note || undefined,
      });
      toast("Transaction recorded");
      setForm({ type: "in", quantity: "1", note: "" });
      list.reload();
      items.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    }
  };
  return (
    <div>
      <SectionTitle title="Inventory Transactions" subtitle="Stock in / out with running quantity" />
      <div className="mb-4">
        <Select value={itemId} onChange={(e) => setItemId(e.target.value)} className="w-auto min-w-[240px]">
          <option value="">Select item…</option>
          {items.rows.map((i) => <option key={i.id} value={i.id}>{i.name} (qty {i.quantity})</option>)}
        </Select>
      </div>
      {itemId && (
        <>
          <Card className="p-4 mb-4">
            <form onSubmit={add} className="flex flex-wrap gap-3 items-end">
              <div className="w-32">
                <Field label="Type">
                  <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                    <option value="in">Stock In</option>
                    <option value="out">Stock Out</option>
                  </Select>
                </Field>
              </div>
              <div className="w-28">
                <Field label="Qty"><TextInput type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></Field>
              </div>
              <div className="flex-1 min-w-[200px]">
                <Field label="Note"><TextInput value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Issued to classroom / new stock…" /></Field>
              </div>
              <Button type="submit" size="sm"><ArrowLeftRight className="h-3.5 w-3.5" /> Record</Button>
            </form>
          </Card>
          <DataTable
            columns={[
              { key: "type", label: "Type", render: (r) => <Badge value={String(r.type) === "in" ? "in" : "out"} /> },
              { key: "qty", label: "Qty" },
              { key: "notes", label: "Notes" },
              { key: "reference", label: "Reference" },
              { key: "date", label: "Date", render: (r) => String(r.date) },
            ]}
            rows={list.rows}
            loading={list.loading}
            total={list.total}
            search={false}
          />
        </>
      )}
    </div>
  );
}
