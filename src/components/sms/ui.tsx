import { useEffect, useState, type ReactNode } from "react";
import { X, Search, ChevronLeft, ChevronRight, Plus, Pencil, Trash2, Loader2, Inbox } from "lucide-react";
import { clsx } from "clsx";

/* ============ CARD / STAT ============ */
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-card rounded-2xl border border-border shadow-soft ${className}`}>{children}</div>;
}

export function StatCard({
  label,
  value,
  sub,
  accent = "primary",
  onClick,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  accent?: "primary" | "gold" | "green" | "red";
  onClick?: () => void;
}) {
  const colors = {
    primary: "bg-primary text-primary-foreground",
    gold: "bg-gold text-gold-foreground",
    green: "bg-emerald-600 text-white",
    red: "bg-destructive text-destructive-foreground",
  };
  return (
    <div
      onClick={onClick}
      className={`bg-card rounded-2xl border border-border shadow-soft p-5 ${onClick ? "cursor-pointer hover:shadow-elegant transition-smooth" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm text-muted-foreground">{label}</div>
          <div className="text-2xl font-bold text-primary mt-1">{value}</div>
          {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
        </div>
        <div className={`h-10 w-10 rounded-xl ${colors[accent]} flex items-center justify-center text-sm font-bold`}>
          {String(label).slice(0, 1).toUpperCase()}
        </div>
      </div>
    </div>
  );
}

/* ============ BADGE ============ */
const badgeTones: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  published: "bg-emerald-100 text-emerald-800",
  approved: "bg-emerald-100 text-emerald-800",
  paid: "bg-emerald-100 text-emerald-800",
  present: "bg-emerald-100 text-emerald-800",
  verified: "bg-emerald-100 text-emerald-800",
  resolved: "bg-emerald-100 text-emerald-800",
  returned: "bg-emerald-100 text-emerald-800",
  enrolled: "bg-sky-100 text-sky-800",
  under_review: "bg-sky-100 text-sky-800",
  in_progress: "bg-sky-100 text-sky-800",
  partial: "bg-amber-100 text-amber-800",
  pending: "bg-amber-100 text-amber-800",
  submitted: "bg-amber-100 text-amber-800",
  need_correction: "bg-orange-100 text-orange-800",
  late: "bg-orange-100 text-orange-800",
  scheduled: "bg-sky-100 text-sky-800",
  draft: "bg-slate-100 text-slate-700",
  new: "bg-sky-100 text-sky-800",
  read: "bg-slate-100 text-slate-600",
  open: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-700",
  failed: "bg-red-100 text-red-700",
  absent: "bg-red-100 text-red-700",
  void: "bg-red-100 text-red-700",
  inactive: "bg-slate-100 text-slate-600",
  transferred: "bg-orange-100 text-orange-800",
  graduated: "bg-sky-100 text-sky-800",
  completed: "bg-emerald-100 text-emerald-800",
  closed: "bg-slate-100 text-slate-600",
  overdue: "bg-red-100 text-red-700",
  waived: "bg-slate-100 text-slate-600",
  unpaid: "bg-red-100 text-red-700",
  sent: "bg-emerald-100 text-emerald-800",
  queued: "bg-amber-100 text-amber-800",
  issued: "bg-sky-100 text-sky-800",
  approved_: "bg-emerald-100 text-emerald-800",
};

export function Badge({ value }: { value: string }) {
  const key = String(value || "").toLowerCase();
  const tone = badgeTones[key] || "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${tone}`}>
      {String(value || "—").replace(/_/g, " ")}
    </span>
  );
}

/* ============ MODAL ============ */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/50 p-4 overflow-y-auto" onMouseDown={onClose}>
      <div
        className={`bg-card rounded-2xl shadow-elegant border border-border w-full ${wide ? "max-w-4xl" : "max-w-xl"} my-8 animate-fade-up`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h3 className="font-bold text-lg">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-accent" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6 max-h-[75vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/* ============ FORM FIELD ============ */
export function Field({
  label,
  children,
  required,
  hint,
  half,
}: {
  label: string;
  children: ReactNode;
  required?: boolean;
  hint?: string;
  half?: boolean;
}) {
  return (
    <label className={`block ${half ? "sm:w-1/2" : ""}`}>
      <span className="text-sm font-medium text-foreground">
        {label} {required && <span className="text-destructive">*</span>}
      </span>
      <div className="mt-1">{children}</div>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full px-3.5 py-2.5 rounded-xl border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className || ""}`} />;
}
export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputCls} ${props.className || ""}`} />;
}
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} ${props.className || ""}`} />;
}

/* ============ BUTTON ============ */
export function Button({
  children,
  variant = "primary",
  size = "md",
  loading,
  ...rest
}: {
  children: ReactNode;
  variant?: "primary" | "gold" | "outline" | "danger" | "ghost";
  size?: "sm" | "md";
  loading?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const variants = {
    primary: "bg-primary text-primary-foreground hover:bg-primary-glow",
    gold: "bg-gradient-gold text-gold-foreground shadow-gold",
    outline: "border-2 border-primary text-primary hover:bg-primary hover:text-primary-foreground",
    danger: "bg-destructive text-destructive-foreground hover:opacity-90",
    ghost: "bg-accent text-accent-foreground hover:bg-accent/70",
  };
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-smooth disabled:opacity-50 disabled:cursor-not-allowed ${
        size === "sm" ? "px-3.5 py-1.5 text-xs" : "px-5 py-2.5 text-sm"
      } ${variants[variant]} ${rest.className || ""}`}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

/* ============ DATA TABLE ============ */
export interface Column<T> {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
  className?: string;
}

export function DataTable<T extends object>({
  columns,
  rows,
  loading,
  page,
  pages,
  total,
  onPage,
  onRowClick,
  emptyText = "No records found",
  right,
  search,
  onSearch,
  searchPlaceholder = "Search…",
}: {
  columns: Column<T>[];
  rows: T[];
  loading?: boolean;
  page?: number;
  pages?: number;
  total?: number;
  onPage?: (p: number) => void;
  onRowClick?: (row: T) => void;
  emptyText?: string;
  right?: ReactNode;
  search?: string | false;
  onSearch?: (v: string) => void;
  searchPlaceholder?: string;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-5 py-4 border-b border-border">
        {onSearch ? (
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={search || ""}
              onChange={(e) => onSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className={`${inputCls} pl-9`}
            />
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">
            {total !== undefined ? `${total} record${total === 1 ? "" : "s"}` : ""}
          </div>
        )}
        <div className="flex items-center gap-2">
          {total !== undefined && onSearch && <span className="text-xs text-muted-foreground mr-2 hidden sm:block">{total} total</span>}
          {right}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-secondary/60 text-left">
              {columns.map((c) => (
                <th key={c.key} className={`px-4 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground ${c.className || ""}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-muted-foreground">
                  <Inbox className="h-8 w-8 mx-auto mb-2 opacity-40" /> {emptyText}
                </td>
              </tr>
            ) : (
              rows.map((row, i) => (
                <tr
                  key={(row as { id?: number }).id ?? i}
                  onClick={() => onRowClick?.(row)}
                  className={`border-b border-border/60 last:border-0 ${onRowClick ? "cursor-pointer hover:bg-secondary/40" : ""}`}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={`px-4 py-3 align-middle ${c.className || ""}`}>
                      {c.render ? c.render(row) : ((row as Record<string, unknown>)[c.key] as ReactNode) ?? "—"}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {onPage && pages && pages > 1 && (
        <div className="flex items-center justify-between px-5 py-3 border-t border-border">
          <span className="text-xs text-muted-foreground">
            Page {page} of {pages}
          </span>
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" disabled={(page || 1) <= 1} onClick={() => onPage((page || 1) - 1)}>
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </Button>
            <Button size="sm" variant="ghost" disabled={(page || 1) >= (pages || 1)} onClick={() => onPage((page || 1) + 1)}>
              Next <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ============ TOAST ============ */
let toastFn: ((msg: string, type?: "success" | "error") => void) | null = null;
export function registerToast(fn: typeof toastFn) {
  toastFn = fn;
}
export function toast(msg: string, type: "success" | "error" = "success") {
  toastFn?.(msg, type);
}

/* ============ EMPTY ============ */
export function Empty({ text }: { text: string }) {
  return (
    <div className="text-center py-12 text-muted-foreground">
      <Inbox className="h-10 w-10 mx-auto mb-3 opacity-40" />
      <p>{text}</p>
    </div>
  );
}

export function PageLoading() {
  return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}
