import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Menu, X, Phone, ChevronDown, LogIn } from "lucide-react";
import { useSite } from "@/lib/hooks";
import { useAuth, ROLE_HOME } from "@/lib/auth";

const loginRoles = [
  ["admin", "Admin Login"],
  ["teacher", "Teacher Login"],
  ["student", "Student Login"],
  ["parent", "Parent / Guardian Login"],
  ["accountant", "Accountant Login"],
  ["admission_staff", "Admission Staff Login"],
];

type NavItem = { id: number; url: string; label: string; parent_id?: number | null; position?: number };

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [dropOpen, setDropOpen] = useState<number | null>(null);
  const { settings, header } = useSite();
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const loginRef = useRef<HTMLDivElement>(null);

  // Close the login dropdown when clicking anywhere outside it (or pressing Escape).
  useEffect(() => {
    if (!loginOpen) return;
    const onDown = (e: MouseEvent) => {
      if (loginRef.current && !loginRef.current.contains(e.target as Node)) setLoginOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLoginOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [loginOpen]);

  const fallbackNav: NavItem[] = [
    { id: 0, url: "/", label: "Home" },
    { id: 1, url: "/about", label: "About" },
    { id: 3, url: "/admissions", label: "Admissions" },
    { id: 5, url: "/notices", label: "Notices" },
    { id: 6, url: "/gallery", label: "Gallery" },
    { id: 10, url: "/contact", label: "Contact" },
  ];

  const items: NavItem[] = header && header.length ? header : fallbackNav;
  const byOrder = (a: NavItem, b: NavItem) => (a.position ?? 0) - (b.position ?? 0) || a.id - b.id;
  const topItems = items.filter((m) => !m.parent_id).sort(byOrder);
  const childrenOf = (p: NavItem) => items.filter((m) => m.parent_id === p.id).sort(byOrder);
  const pathOf = (u: string) => u.split("#")[0];
  const treeActive = (p: NavItem, kids: NavItem[]) =>
    pathname === pathOf(p.url) || kids.some((k) => pathname === pathOf(k.url));

  const isExternal = (url: string) => url.startsWith("http");

  const NavLink = ({ to, label, className, onClick }: { to: string; label: string; className: string; onClick?: () => void }) =>
    isExternal(to) ? (
      <a href={to} target="_blank" rel="noreferrer" className={className} onClick={onClick}>
        {label}
      </a>
    ) : (
      <Link to={to} className={className} onClick={onClick} activeProps={{ className: className.replace(/text-\S+|font-medium/, "") + " text-primary font-semibold bg-accent" }}>
        {label}
      </Link>
    );

  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-background/85 border-b border-border">
      <div className="bg-primary text-primary-foreground text-xs">
        <div className="container mx-auto px-4 py-1.5 flex justify-between items-center">
          <span className="hidden sm:block">{settings?.school_address || "Hussainpur Kalan, Uttar Pradesh 251309, India"}</span>
          <div className="flex items-center gap-4">
            <a href={`tel:${settings?.school_phone || "9458625149"}`} className="flex items-center gap-1.5 hover:text-gold transition-smooth">
              <Phone className="h-3 w-3" /> {settings?.school_phone || "9458625149"}
            </a>
            {settings?.school_facebook && (
              <a href={settings.school_facebook} target="_blank" rel="noreferrer" className="hidden sm:block hover:text-gold transition-smooth">
                Facebook
              </a>
            )}
          </div>
        </div>
      </div>
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-20 gap-3">
          <Link to="/" className="flex items-center gap-3 group shrink-0">
            <img
              src={settings?.logo_path || "/src/assets/logo.png"}
              alt={settings?.school_name || "School logo"}
              className="h-14 w-14 object-contain transition-smooth group-hover:scale-105 bg-white rounded-full p-0.5"
              onError={(e) => ((e.currentTarget.style.display = "none"))}
            />
            <div className="hidden sm:block min-w-0">
              <div className="font-display font-bold text-base md:text-lg leading-tight text-primary truncate max-w-[220px]">
                {(settings?.school_name || "Jamia Miftahul Qura'an").replace(" Husainniya", "")}
              </div>
              <div className="text-xs text-muted-foreground tracking-wide">
                {settings?.school_tagline || "HUSAINNIYA · EST. 2022"}
              </div>
            </div>
          </Link>

          <nav className="hidden xl:flex items-center gap-1">
            {topItems.map((n) => {
              const kids = childrenOf(n);
              if (!kids.length) {
                return (
                  <NavLink
                    key={n.id}
                    to={n.url}
                    label={n.label}
                    className="px-3 py-2 text-sm font-medium text-foreground/80 rounded-md hover:text-primary hover:bg-accent transition-smooth"
                  />
                );
              }
              const active = treeActive(n, kids);
              const isOpen = dropOpen === n.id;
              return (
                <div
                  key={n.id}
                  className="relative"
                  onMouseEnter={() => setDropOpen(n.id)}
                  onMouseLeave={() => setDropOpen(null)}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setDropOpen(isOpen ? null : n.id)}
                    className={`px-3 py-2 text-sm font-medium rounded-md inline-flex items-center gap-1 transition-smooth ${
                      active
                        ? "text-primary font-semibold bg-accent"
                        : "text-foreground/80 hover:text-primary hover:bg-accent"
                    }`}
                  >
                    {n.label}
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="absolute left-0 top-full w-56 bg-card border border-border rounded-2xl shadow-elegant p-2 z-50 animate-fade-up">
                      {n.url && n.url !== "#" && !kids.some((k) => k.url === n.url) && (
                        <NavLink
                          to={n.url}
                          label={n.label}
                          onClick={() => setDropOpen(null)}
                          className="block px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-accent hover:text-primary"
                        />
                      )}
                      {kids.map((k) => (
                        <NavLink
                          key={k.id}
                          to={k.url}
                          label={k.label}
                          onClick={() => setDropOpen(null)}
                          className="block px-4 py-2.5 rounded-xl text-sm hover:bg-accent hover:text-primary"
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="hidden xl:flex items-center gap-2">
            <Link
              to="/apply"
              className="inline-flex items-center px-5 py-2.5 rounded-full bg-gradient-gold text-gold-foreground font-semibold text-sm shadow-gold hover:scale-105 transition-smooth"
            >
              Apply Now
            </Link>
            {/* Login dropdown — always the LAST control */}
            <div className="relative" ref={loginRef}>
              <button
                onClick={() => setLoginOpen(!loginOpen)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border-2 border-primary text-primary font-semibold text-sm hover:bg-primary hover:text-primary-foreground transition-smooth"
              >
                <LogIn className="h-4 w-4" /> {user ? "My Dashboard" : "Login"} <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {loginOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-card border border-border rounded-2xl shadow-elegant p-2 z-50 animate-fade-up">
                  {user ? (
                    <>
                      <Link to={ROLE_HOME[user.role]} onClick={() => setLoginOpen(false)} className="block px-4 py-2.5 rounded-xl text-sm font-semibold text-primary hover:bg-accent">
                        Go to Dashboard
                      </Link>
                      <button onClick={() => { setLoginOpen(false); logout(); }} className="block w-full text-left px-4 py-2.5 rounded-xl text-sm hover:bg-accent">
                        Logout
                      </button>
                    </>
                  ) : (
                    loginRoles.map(([role, label]) => (
                      <Link
                        key={role}
                        to="/login"
                        search={{ role } as never}
                        onClick={() => setLoginOpen(false)}
                        className="block px-4 py-2.5 rounded-xl text-sm hover:bg-accent hover:text-primary font-medium"
                      >
                        {label}
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <button
            onClick={() => {
              setOpen(!open);
              if (open) setDropOpen(null);
            }}
            className="xl:hidden p-2 rounded-md hover:bg-accent"
            aria-label="Menu"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="xl:hidden border-t border-border bg-background animate-fade-up max-h-[75vh] overflow-y-auto">
          <nav className="container mx-auto px-4 py-4 flex flex-col gap-1">
            {topItems.map((n) => {
              const kids = childrenOf(n);
              if (!kids.length) {
                return (
                  <NavLink
                    key={n.id}
                    to={n.url}
                    label={n.label}
                    onClick={() => setOpen(false)}
                    className="px-3 py-3 rounded-md text-sm font-medium hover:bg-accent"
                  />
                );
              }
              const active = treeActive(n, kids);
              const isOpen = dropOpen === n.id;
              return (
                <div key={n.id}>
                  <button
                    type="button"
                    onClick={() => setDropOpen(isOpen ? null : n.id)}
                    className={`w-full flex items-center justify-between px-3 py-3 rounded-md text-sm font-medium hover:bg-accent ${
                      active ? "text-primary bg-accent" : ""
                    }`}
                  >
                    {n.label}
                    <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="pl-4 flex flex-col">
                      {n.url && n.url !== "#" && !kids.some((k) => k.url === n.url) && (
                        <NavLink
                          to={n.url}
                          label={n.label}
                          onClick={() => setOpen(false)}
                          className="px-3 py-2.5 rounded-md text-sm font-medium hover:bg-accent"
                        />
                      )}
                      {kids.map((k) => (
                        <NavLink
                          key={k.id}
                          to={k.url}
                          label={k.label}
                          onClick={() => setOpen(false)}
                          className="px-3 py-2.5 rounded-md text-sm text-muted-foreground hover:bg-accent hover:text-primary"
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="border-t border-border my-2" />
            <Link
              to="/apply"
              onClick={() => setOpen(false)}
              className="mt-2 text-center px-5 py-3 rounded-full bg-gradient-gold text-gold-foreground font-semibold shadow-gold"
            >
              Apply Now
            </Link>
            {user ? (
              <>
                <Link to={ROLE_HOME[user.role]} onClick={() => setOpen(false)} className="px-3 py-3 rounded-md text-sm font-semibold text-primary hover:bg-accent">
                  My Dashboard ({user.display_name})
                </Link>
                <button onClick={() => { setOpen(false); logout(); }} className="px-3 py-3 rounded-md text-sm text-left hover:bg-accent">
                  Logout
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {loginRoles.map(([role, label]) => (
                  <Link
                    key={role}
                    to="/login"
                    search={{ role } as never}
                    onClick={() => setOpen(false)}
                    className="px-3 py-2.5 rounded-xl text-xs font-semibold border border-border hover:border-primary hover:text-primary text-center"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
