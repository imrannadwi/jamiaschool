import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pencil, Trash2, Plus, Eye, EyeOff } from "lucide-react";
import {
  Button, DataTable, Modal, Field, TextInput, TextArea, Select, Badge, toast, type Column,
} from "@/components/sms/ui";
import { apiDelete, apiPost, apiPut, api, apiForm } from "@/lib/api";
import { useList, fmtDate, errMsg } from "@/lib/hooks";
import { SectionTitle } from "@/components/sms/Shell";

export interface FieldDef {
  name: string;
  label: string;
  type?: "text" | "textarea" | "select" | "date" | "number" | "file" | "password" | "json" | "datetime";
  options?: { value: string | number; label: string }[];
  required?: boolean;
  half?: boolean;
  placeholder?: string;
  hint?: string;
  accept?: string;
  help?: string;
  default?: string;
  /** URL of a list endpoint; rows become <option>s (value=id, label from name/title/label). */
  loadOptions?: string;
}

export interface ResourceConfig {
  title: string;
  subtitle?: string;
  endpoint: string; // list/create share endpoint; /:id for update/delete
  columns: Column<Record<string, unknown>>[];
  fields: FieldDef[];
  search?: boolean;
  searchPlaceholder?: string;
  filters?: { name: string; label: string; options: { value: string; label: string }[] }[];
  pageSize?: number;
  rowActions?: (row: Record<string, unknown>, reload: () => void) => ReactNode;
  onRowClick?: (row: Record<string, unknown>) => void;
  createLabel?: string;
  extraRight?: ReactNode;
  transformRowForEdit?: (row: Record<string, unknown>) => Record<string, unknown>;
}

/** Generic CRUD section: real API-backed create/read/update/delete with search + pagination. */
export function ResourceSection({ config }: { config: ResourceConfig }) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState<Record<string, unknown> | null>(null);
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [dynOptions, setDynOptions] = useState<Record<string, { value: string; label: string }[]>>({});

  // load dynamic <select> options from field.loadOptions URLs
  useEffect(() => {
    const urls = [...new Set(config.fields.filter((f) => f.loadOptions).map((f) => f.loadOptions!))];
    if (!urls.length) return;
    let alive = true;
    Promise.all(
      urls.map((u) =>
        api<{ rows: Record<string, unknown>[] }>(u)
          .then((d) => [u, d.rows] as const)
          .catch(() => [u, [] as Record<string, unknown>[]] as const)
      )
    ).then((results) => {
      if (!alive) return;
      const next: Record<string, { value: string; label: string }[]> = {};
      for (const [u, rows] of results) {
        next[u] = rows.map((row) => {
          const label =
            String(row.label ?? row.name ?? row.title ?? ([row.first_name, row.last_name].filter(Boolean).join(" ") || row.id));
          return { value: String(row.id), label: `${row.admission_no ? `${row.admission_no} — ` : ""}${label}` };
        });
      }
      setDynOptions(next);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.fields]);

  const params: Record<string, string | number> = { page, limit: config.pageSize || 15 };
  if (q) params.q = q;
  for (const [k, v] of Object.entries(filters)) if (v) params[`f_${k}`] = v;
  const list = useList<Record<string, unknown>>(config.endpoint, params, [JSON.stringify(params)]);

  const openCreate = () => {
    const initial: Record<string, string> = {};
    for (const f of config.fields) initial[f.name] = f.default ?? "";
    setForm(initial);
    setFiles({});
    setEditing(null);
    setShowForm(true);
  };

  const openEdit = (row: Record<string, unknown>) => {
    const mapped = config.transformRowForEdit ? config.transformRowForEdit(row) : { ...row };
    const initial: Record<string, string> = {};
    for (const f of config.fields) {
      const v = mapped[f.name];
      initial[f.name] = v === null || v === undefined ? "" : String(v);
    }
    setForm(initial);
    setFiles({});
    setEditing(row);
    setShowForm(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body: Record<string, unknown> = {};
      for (const f of config.fields) {
        let v: unknown = form[f.name];
        if (f.type === "number") v = v === "" ? null : Number(v);
        if (f.type === "json" && typeof v === "string" && v.trim()) {
          try {
            v = JSON.parse(v);
          } catch {
            /* keep as string — server validates */
          }
        }
        body[f.name] = v;
      }
      // upload any files first, then reference their paths
      for (const [k, f] of Object.entries(files)) {
        if (!f) continue;
        const fd = new FormData();
        fd.append("file", f);
        const uploaded = await apiForm<{ path: string }[]>("/api/cms/upload", fd);
        if (uploaded?.[0]?.path) body[k] = uploaded[0].path;
      }
      if (editing) await apiPut(config.endpoint + "/" + (editing.id as number), body);
      else await apiPost(config.endpoint, body);
      toast(editing ? "Updated successfully" : "Created successfully");
      setShowForm(false);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    if (!confirmDel) return;
    try {
      await apiDelete(`${config.endpoint}/${confirmDel.id}`);
      toast("Deleted");
      setConfirmDel(null);
      list.reload();
    } catch (err) {
      toast(errMsg(err), "error");
      setConfirmDel(null);
    }
  };

  const columns = useMemo(() => {
    const base: Column<Record<string, unknown>>[] = [...config.columns];
    base.push({
      key: "_actions",
      label: "",
      className: "text-right whitespace-nowrap",
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-primary"
            title={row.status === "active" ? "Click to deactivate (uses edit)" : "Edit"}
            onClick={() => openEdit(row)}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-destructive"
            title="Delete"
            onClick={() => setConfirmDel(row)}
          >
            <Trash2 className="h-4 w-4" />
          </button>
          {config.rowActions?.(row, list.reload)}
        </div>
      ),
    });
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.columns, list.reload]);

  return (
    <div>
      <SectionTitle
        title={config.title}
        subtitle={config.subtitle}
        right={
          <>
            {config.extraRight}
            <Button onClick={openCreate} size="sm">
              <Plus className="h-4 w-4" /> {config.createLabel || "New"}
            </Button>
          </>
        }
      />

      {config.filters && (
        <div className="flex flex-wrap gap-3 mb-4">
          {config.filters.map((f) => (
            <Select
              key={f.name}
              value={filters[f.name] || ""}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, [f.name]: e.target.value }));
                setPage(1);
              }}
              className="w-auto min-w-[160px]"
            >
              <option value="">All {f.label}</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          ))}
        </div>
      )}

      <DataTable
        columns={columns}
        rows={list.rows}
        loading={list.loading}
        page={list.page}
        pages={list.pages}
        total={list.total}
        onPage={setPage}
        onRowClick={config.onRowClick}
        search={config.search === false ? undefined : q}
        onSearch={
          config.search === false
            ? undefined
            : (v) => {
                setQ(v);
                setPage(1);
              }
        }
        searchPlaceholder={config.searchPlaceholder}
      />

      {/* CREATE / EDIT */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title={`${editing ? "Edit" : "Create"} — ${config.title}`} wide>
        <form onSubmit={save} className="grid sm:grid-cols-2 gap-4">
          {config.fields.map((f) => (
            <div key={f.name} className={f.half === false || f.type === "textarea" || f.type === "json" ? "sm:col-span-2" : ""}>
              <Field label={f.label} required={f.required} hint={f.hint}>
                {f.type === "textarea" || f.type === "json" ? (
                  <TextArea
                    rows={f.type === "json" ? 6 : 4}
                    value={form[f.name] || ""}
                    onChange={(e) => setForm((prev) => ({ ...prev, [f.name]: e.target.value }))}
                    placeholder={f.placeholder}
                    required={f.required}
                    className={f.type === "json" ? "font-mono text-xs" : ""}
                  />
                ) : f.type === "select" ? (
                  <Select
                    value={form[f.name] || ""}
                    onChange={(e) => setForm((prev) => ({ ...prev, [f.name]: e.target.value }))}
                    required={f.required}
                  >
                    <option value="">Select…</option>
                    {(f.options || dynOptions[f.loadOptions || ""] || []).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                ) : f.type === "file" ? (
                  <div>
                    <input
                      ref={(el) => { fileRefs.current[f.name] = el; }}
                      type="file"
                      accept={f.accept || "*"}
                      onChange={(e) => setFiles((prev) => ({ ...prev, [f.name]: e.target.files?.[0] || null }))}
                      className="w-full text-xs file:mr-3 file:px-4 file:py-2 file:rounded-full file:border-0 file:bg-primary file:text-primary-foreground file:text-xs file:font-semibold"
                    />
                    {editing && (editing as Record<string, string>)[f.name] && (
                      <div className="text-xs text-muted-foreground mt-1">
                        Current: <a className="text-primary" href={String((editing as Record<string, string>)[f.name])} target="_blank" rel="noreferrer">view</a>
                      </div>
                    )}
                    {files[f.name] && <div className="text-xs text-muted-foreground mt-1">Selected: {files[f.name]!.name}</div>}
                  </div>
                ) : (
                  <TextInput
                    type={f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "password" ? "password" : f.type === "datetime" ? "datetime-local" : "text"}
                    value={form[f.name] || ""}
                    onChange={(e) => setForm((prev) => ({ ...prev, [f.name]: e.target.value }))}
                    placeholder={f.placeholder}
                    required={f.required}
                    step={f.type === "number" ? "any" : undefined}
                  />
                )}
                {f.help && <div className="text-[11px] text-muted-foreground mt-1">{f.help}</div>}
              </Field>
            </div>
          ))}
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save Changes" : "Create"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* DELETE CONFIRM */}
      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title="Confirm Delete">
        <p className="text-sm text-muted-foreground mb-5">
          Are you sure you want to delete this record? This action cannot be undone.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDel(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={doDelete}>
            Delete Permanently
          </Button>
        </div>
      </Modal>
    </div>
  );
}

/* ============ WEBSITE CMS SECTION CONFIGS ============ */

export const statusOpts = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export function websiteConfigs(): Record<string, ResourceConfig> {
  return {
    sliders: {
      title: "Homepage Sliders / Banners",
      subtitle: "Hero banner slides shown on the homepage",
      endpoint: "/api/cms/sliders",
      columns: [
        { key: "title", label: "Title" },
        { key: "badge", label: "Badge" },
        { key: "position", label: "Order" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
        { key: "image", label: "Image", render: (r) => (r.image ? <img src={String(r.image)} alt="" className="h-10 w-14 object-cover rounded-lg" /> : "—") },
      ],
      fields: [
        { name: "title", label: "Title", required: true },
        { name: "badge", label: "Badge text" },
        { name: "subtitle", label: "Subtitle", type: "textarea", half: false },
        { name: "image", label: "Image", type: "file", accept: "image/*" },
        { name: "btn_label", label: "Button label" },
        { name: "btn_url", label: "Button URL", placeholder: "/apply" },
        { name: "position", label: "Order", type: "number", default: "0" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    notices: {
      title: "Notices & Announcements",
      subtitle: "Shown on homepage + notice board page",
      endpoint: "/api/cms/notices",
      columns: [
        { key: "title", label: "Title" },
        { key: "tag", label: "Tag" },
        { key: "published_on", label: "Published", render: (r) => fmtDate(String(r.published_on)) },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "title", label: "Title", required: true },
        { name: "tag", label: "Tag", placeholder: "Admission / Exam / Result / Event", default: "Notice" },
        { name: "published_on", label: "Published date", type: "date", required: true },
        { name: "content", label: "Content", type: "textarea", half: false },
        { name: "attachment", label: "Attachment URL (optional)" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    events: {
      title: "Events / Academic Calendar",
      endpoint: "/api/cms/events",
      columns: [
        { key: "title", label: "Event" },
        { key: "starts_on", label: "Starts", render: (r) => fmtDate(String(r.starts_on)) },
        { key: "ends_on", label: "Ends", render: (r) => fmtDate(String(r.ends_on)) },
        { key: "location", label: "Location" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "title", label: "Title", required: true },
        { name: "starts_on", label: "Start date", type: "date", required: true },
        { name: "ends_on", label: "End date", type: "date" },
        { name: "location", label: "Location" },
        { name: "description", label: "Description", type: "textarea", half: false },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    gallery: {
      title: "Photo Gallery",
      endpoint: "/api/cms/gallery",
      columns: [
        { key: "path", label: "Photo", render: (r) => <img src={String(r.path)} alt="" className="h-12 w-16 object-cover rounded-lg" /> },
        { key: "title", label: "Title" },
        { key: "album", label: "Album" },
        { key: "position", label: "Order" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "title", label: "Title" },
        { name: "album", label: "Album", default: "General" },
        { name: "path", label: "Photo", type: "file", accept: "image/*" },
        { name: "position", label: "Order", type: "number", default: "0" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    videos: {
      title: "Video Gallery",
      endpoint: "/api/cms/videos",
      columns: [
        { key: "title", label: "Title" },
        { key: "url", label: "URL" },
        { key: "thumb", label: "Thumb", render: (r) => (r.thumb ? <img src={String(r.thumb)} alt="" className="h-10 w-16 object-cover rounded-lg" /> : "—") },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "title", label: "Title", required: true },
        { name: "url", label: "Video URL (YouTube)", required: true },
        { name: "description", label: "Description", type: "textarea" },
        { name: "thumb", label: "Thumbnail", type: "file", accept: "image/*" },
        { name: "position", label: "Order", type: "number", default: "0" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    testimonials: {
      title: "Testimonials",
      endpoint: "/api/cms/testimonials",
      columns: [
        { key: "name", label: "Name" },
        { key: "role", label: "Role" },
        { key: "content", label: "Text", render: (r) => <span className="line-clamp-2">{String(r.content)}</span> },
        { key: "rating", label: "Rating" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "name", label: "Name", required: true },
        { name: "role", label: "Role / Relation" },
        { name: "content", label: "Testimonial", type: "textarea", required: true, half: false },
        { name: "rating", label: "Rating (1-5)", type: "number", default: "5" },
        { name: "position", label: "Order", type: "number", default: "0" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    stats: {
      title: "Statistics / Highlights",
      subtitle: "Numbers shown on homepage",
      endpoint: "/api/cms/stats",
      columns: [
        { key: "label", label: "Label" },
        { key: "value", label: "Value" },
        { key: "position", label: "Order" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "label", label: "Label", required: true, placeholder: "Student Seats" },
        { name: "value", label: "Value", required: true, placeholder: "2200+" },
        { name: "icon", label: "Icon (users/book/award/calendar)", default: "award" },
        { name: "position", label: "Order", type: "number", default: "0" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    features: {
      title: "Why Choose Us",
      endpoint: "/api/cms/features",
      columns: [
        { key: "title", label: "Title" },
        { key: "description", label: "Description" },
        { key: "position", label: "Order" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "title", label: "Title", required: true },
        { name: "description", label: "Description", type: "textarea", required: true },
        { name: "icon", label: "Icon", default: "star" },
        { name: "position", label: "Order", type: "number", default: "0" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    courses: {
      title: "Departments / Courses",
      endpoint: "/api/cms/courses",
      columns: [
        { key: "name", label: "Name" },
        { key: "short_desc", label: "Short description" },
        { key: "position", label: "Order" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "name", label: "Name", required: true },
        { name: "short_desc", label: "Short description" },
        { name: "long_desc", label: "Long description", type: "textarea", half: false },
        { name: "icon", label: "Icon (book/graduation/award/sparkles)", default: "book" },
        { name: "position", label: "Order", type: "number", default: "0" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    messages: {
      title: "Director / Principal Messages",
      endpoint: "/api/cms/messages",
      columns: [
        { key: "type", label: "Type" },
        { key: "name", label: "Name" },
        { key: "designation", label: "Designation" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "type", label: "Type", type: "select", options: [
          { value: "director", label: "Director" }, { value: "principal", label: "Principal" }, { value: "welcome", label: "Welcome" },
        ], default: "director" },
        { name: "name", label: "Name", required: true },
        { name: "designation", label: "Designation" },
        { name: "content", label: "Message", type: "textarea", required: true, half: false },
        { name: "image", label: "Photo", type: "file", accept: "image/*" },
        { name: "position", label: "Order", type: "number", default: "0" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    facilities: {
      title: "Facilities",
      endpoint: "/api/cms/facilities",
      columns: [
        { key: "title", label: "Title" },
        { key: "description", label: "Description" },
        { key: "position", label: "Order" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "title", label: "Title", required: true },
        { name: "description", label: "Description", type: "textarea" },
        { name: "icon", label: "Icon", default: "check" },
        { name: "position", label: "Order", type: "number", default: "0" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    library: {
      title: "Digital Library Publications",
      endpoint: "/api/cms/library",
      columns: [
        { key: "title", label: "Title" },
        { key: "category", label: "Category" },
        { key: "file_size", label: "Size" },
        { key: "downloads", label: "Downloads" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "title", label: "Title", required: true },
        { name: "description", label: "Description", type: "textarea" },
        { name: "category", label: "Category", default: "Publication" },
        { name: "file_path", label: "PDF file", type: "file", accept: ".pdf", hint: "Upload a PDF" },
        { name: "file_size", label: "Display size", placeholder: "PDF · 4 MB" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    links: {
      title: "Important Links",
      endpoint: "/api/cms/links",
      columns: [
        { key: "label", label: "Label" },
        { key: "url", label: "URL" },
        { key: "position", label: "Order" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "label", label: "Label", required: true },
        { name: "url", label: "URL", required: true },
        { name: "position", label: "Order", type: "number", default: "0" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    "contact-messages": {
      title: "Contact Inbox",
      subtitle: "Messages from the public contact form",
      endpoint: "/api/cms/contact-messages",
      columns: [
        { key: "name", label: "From" },
        { key: "phone", label: "Phone" },
        { key: "subject", label: "Subject" },
        { key: "message", label: "Message", render: (r) => <span className="line-clamp-2">{String(r.message)}</span> },
        { key: "created_at", label: "Date", render: (r) => fmtDate(String(r.created_at)) },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "name", label: "Name", required: true },
        { name: "phone", label: "Phone" },
        { name: "email", label: "Email" },
        { name: "subject", label: "Subject" },
        { name: "message", label: "Message", type: "textarea", required: true, half: false },
        { name: "status", label: "Status", type: "select", options: [
          { value: "new", label: "New" }, { value: "read", label: "Read" }, { value: "replied", label: "Replied" }, { value: "archived", label: "Archived" },
        ], default: "new" },
      ],
    },
    pages: {
      title: "Website Pages",
      subtitle: "About / History / Mission / Vision / Infrastructure content",
      endpoint: "/api/cms/pages",
      columns: [
        { key: "slug", label: "Slug" },
        { key: "title", label: "Title" },
        { key: "meta_title", label: "SEO Title" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "slug", label: "Slug", required: true, hint: "e.g. about, history, mission" },
        { name: "title", label: "Page title", required: true },
        { name: "subtitle", label: "Subtitle" },
        { name: "meta_title", label: "SEO meta title" },
        { name: "meta_desc", label: "SEO meta description" },
        { name: "content", label: 'Sections (JSON array: [{"title":"...","content":"...","image":"..."}])', type: "json", half: false, required: true },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
    menus: {
      title: "Navigation Menus",
      subtitle: "Header and footer links",
      endpoint: "/api/cms/menus",
      columns: [
        { key: "area", label: "Area" },
        { key: "label", label: "Label" },
        { key: "url", label: "URL" },
        { key: "position", label: "Order" },
        { key: "status", label: "Status", render: (r) => <Badge value={String(r.status)} /> },
      ],
      fields: [
        { name: "area", label: "Area", type: "select", options: [
          { value: "header", label: "Header" }, { value: "footer", label: "Footer" },
        ], required: true, default: "header" },
        { name: "label", label: "Label", required: true },
        { name: "url", label: "URL", required: true, placeholder: "/about or https://..." },
        {
          name: "parent_id",
          label: "Parent (dropdown)",
          type: "select",
          loadOptions: "/api/cms/menus?f_area=header",
          help: "Empty = top-level item. Pick a parent to nest this item inside its dropdown.",
        },
        { name: "position", label: "Order", type: "number", default: "0" },
        { name: "target", label: "Target", type: "select", options: [
          { value: "_self", label: "Same tab" }, { value: "_blank", label: "New tab" },
        ], default: "_self" },
        { name: "status", label: "Status", type: "select", options: statusOpts, default: "active" },
      ],
    },
  };
}
