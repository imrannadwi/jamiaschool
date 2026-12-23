import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth, ROLE_LABEL } from "@/lib/auth";
import { Menu, X, LogOut, Bell, ExternalLink, ChevronDown } from "lucide-react";
import { api } from "@/lib/api";
import { useList } from "@/lib/hooks";
import { Badge } from "./ui";

export interface NavItem {
  key: string;
  label: string;
  icon?: ReactNode;
  adminOnly?: boolean;
  roles?: string[];
}

export function DashboardShell({
  items,
  active,
  onNavigate,
  title,
  children,
}: {
  items: NavItem[];
  active: string;
  onNavigate: (key: string) => void;
  title: string;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifs = useList<{ id: number; title: string; body: string; created_at: string }>(
    "/api/comms/notifications",
    {},
    []
  );

  const visible = items.filter((i) => !i.roles || !user || i.roles.includes(user.role));

  const doLogout = async () => {
    await logout();
    navigate({ to: "/login" });
  };

  const markRead = async () => {
    try {
      await api("/api/comms/notifications/read", { method: "POST", body: {} });
      notifs.reload();
    } catch {}
  };

  return (
    <div className="min-h-screen bg-secondary/30 flex">
      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 z-50 h-screen w-64 bg-primary text-primary-foreground flex flex-col transition-transform lg:transition-none ${
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
          <Link to="/" className="font-display font-bold leading-tight">
            Jamia <span className="text-gold">SMS</span>
          </Link>
          <button className="lg:hidden p-1" onClick={() => setOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5 text-sm">
          {visible.map((item) => (
            <button
              key={item.key}
              onClick={() => {
                onNavigate(item.key);
                setOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-smooth text-left ${
                active === item.key
                  ? "bg-white/15 text-gold font-semibold"
                  : "text-white/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="px-4 py-4 border-t border-white/10 text-xs space-y-2">
          <Link to="/" className="flex items-center gap-2 text-white/80 hover:text-gold">
            <ExternalLink className="h-3.5 w-3.5" /> View Website
          </Link>
          <button onClick={doLogout} className="flex items-center gap-2 text-white/80 hover:text-gold w-full">
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-40 bg-background/90 backdrop-blur-xl border-b border-border">
          <div className="flex items-center justify-between px-4 sm:px-6 h-16 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button className="lg:hidden p-2 rounded-lg hover:bg-accent" onClick={() => setOpen(true)}>
                <Menu className="h-5 w-5" />
              </button>
              <h1 className="font-bold truncate">{title}</h1>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="relative">
                <button
                  className="relative p-2 rounded-lg hover:bg-accent"
                  onClick={() => {
                    setNotifOpen(!notifOpen);
                    if (!notifOpen) markRead();
                  }}
                >
                  <Bell className="h-5 w-5" />
                  {(notifs.unread as unknown as number) > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center">
                      {notifs.unread}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto bg-card border border-border rounded-2xl shadow-elegant p-2 z-50">
                    <div className="px-3 py-2 text-xs font-bold uppercase text-muted-foreground">Notifications</div>
                    {notifs.rows.length === 0 && <div className="px-3 py-4 text-sm text-muted-foreground">No notifications</div>}
                    {notifs.rows.slice(0, 12).map((n) => (
                      <div key={n.id} className="px-3 py-2.5 rounded-xl hover:bg-secondary text-sm">
                        <div className="font-semibold">{n.title}</div>
                        {n.body && <div className="text-muted-foreground text-xs mt-0.5 line-clamp-2">{n.body}</div>}
                        <div className="text-[10px] text-muted-foreground mt-1">{n.created_at}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-border">
                <div className="h-8 w-8 rounded-full bg-gradient-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                  {(user?.display_name || "?").slice(0, 1).toUpperCase()}
                </div>
                <div className="leading-tight">
                  <div className="text-sm font-semibold max-w-[140px] truncate">{user?.display_name}</div>
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {user ? ROLE_LABEL[user.role] : ""}
                  </div>
                </div>
              </div>
              <button onClick={doLogout} className="p-2 rounded-lg hover:bg-accent text-muted-foreground" title="Logout">
                <LogOut className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </header>
        <main className="p-4 sm:p-6 flex-1">{children}</main>
      </div>
    </div>
  );
}

export function SectionTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {right && <div className="flex flex-wrap gap-2">{right}</div>}
    </div>
  );
}
