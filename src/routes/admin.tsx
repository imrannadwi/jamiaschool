import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, UserPlus, GraduationCap, Users, BookOpen, CalendarDays, CalendarCheck,
  ClipboardList, FileText, Wallet, FileCheck, Library, BookMarked, Bus, Home,
  Package, ArrowLeftRight, TrendingUp, TrendingDown, MessageSquare, AlertCircle, Bell,
  Award, Globe, UserCog, History, BarChart3, Database, Settings, Route as RouteIcon,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { DashboardShell, type NavItem } from "@/components/sms/Shell";
import { PageLoading } from "@/components/sms/ui";
import { AdminDashboard } from "@/components/admin/DashboardSection";
import { AdmissionsSection } from "@/components/admin/AdmissionsSection";
import { StudentsSection } from "@/components/admin/StudentsSection";
import { StaffSection } from "@/components/admin/StaffSection";
import { AcademicsArea, type AcademicsTab } from "@/components/admin/AcademicsSections";
import { FeesSection } from "@/components/admin/FeesSection";
import { ExamsSection } from "@/components/admin/ExamsSection";
import { DocumentsSection } from "@/components/admin/DocumentsSection";
import { OpsArea, type OpsTab } from "@/components/admin/OpsSections";
import { CommsArea, type CommsTab } from "@/components/admin/CommsSection";
import { CmsSection, UsersSection, LogsSection, ReportsSection, BackupSection, SettingsSection } from "@/components/admin/SystemSections";
import { websiteConfigs } from "@/components/admin/generic";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin Panel — Jamia Miftahul Qura'an Husainniya" }] }),
  component: AdminPage,
});

const ALLOWED = ["admin", "accountant", "admission_staff"];

function AdminPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { section?: string };
  const [picked, setPicked] = useState<string | null>(search.section || null);

  useEffect(() => {
    if (search.section) setPicked(search.section);
  }, [search.section]);

  if (loading) return <PageLoading />;

  if (!user) {
    navigate({ to: "/login", replace: true });
    return <PageLoading />;
  }
  if (!ALLOWED.includes(user.role)) {
    navigate({ to: "/dashboard", replace: true });
    return <PageLoading />;
  }

  const roleDefault = user.role === "accountant" ? "fees" : user.role === "admission_staff" ? "admissions" : "dashboard";
  const active = picked || roleDefault;

  const items: NavItem[] = [
    { key: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" />, roles: ["admin"] },
    { key: "admissions", label: "Admissions", icon: <UserPlus className="h-4 w-4" />, roles: ["admin", "admission_staff"] },
    { key: "students", label: "Students", icon: <GraduationCap className="h-4 w-4" />, roles: ["admin", "admission_staff"] },
    { key: "staff", label: "Staff", icon: <Users className="h-4 w-4" />, roles: ["admin"] },
    { key: "academics", label: "Academics", icon: <BookOpen className="h-4 w-4" />, roles: ["admin"] },
    { key: "timetable", label: "Timetable", icon: <CalendarDays className="h-4 w-4" />, roles: ["admin"] },
    { key: "attendance", label: "Attendance", icon: <CalendarCheck className="h-4 w-4" />, roles: ["admin"] },
    { key: "homework", label: "Homework", icon: <ClipboardList className="h-4 w-4" />, roles: ["admin"] },
    { key: "materials", label: "Study Material", icon: <FileText className="h-4 w-4" />, roles: ["admin"] },
    { key: "leaves", label: "Leaves", icon: <CalendarCheck className="h-4 w-4" />, roles: ["admin"] },
    { key: "fees", label: "Fees & Finance", icon: <Wallet className="h-4 w-4" />, roles: ["admin", "accountant"] },
    { key: "exams", label: "Exams & Results", icon: <Award className="h-4 w-4" />, roles: ["admin"] },
    { key: "documents", label: "Documents", icon: <FileCheck className="h-4 w-4" />, roles: ["admin", "admission_staff"] },
    { key: "library", label: "Library", icon: <Library className="h-4 w-4" />, roles: ["admin"] },
    { key: "issues", label: "Issue & Return", icon: <BookMarked className="h-4 w-4" />, roles: ["admin"] },
    { key: "transport", label: "Transport Routes", icon: <Bus className="h-4 w-4" />, roles: ["admin"] },
    { key: "route-students", label: "Route Students", icon: <RouteIcon className="h-4 w-4" />, roles: ["admin"] },
    { key: "hostel", label: "Hostel Rooms", icon: <Home className="h-4 w-4" />, roles: ["admin"] },
    { key: "allotments", label: "Hostel Allotments", icon: <Home className="h-4 w-4" />, roles: ["admin"] },
    { key: "inventory", label: "Inventory", icon: <Package className="h-4 w-4" />, roles: ["admin"] },
    { key: "inventory-tx", label: "Stock Transactions", icon: <ArrowLeftRight className="h-4 w-4" />, roles: ["admin"] },
    { key: "income", label: "Income", icon: <TrendingUp className="h-4 w-4" />, roles: ["admin", "accountant"] },
    { key: "expenses", label: "Expenses", icon: <TrendingDown className="h-4 w-4" />, roles: ["admin", "accountant"] },
    { key: "messages", label: "Messages", icon: <MessageSquare className="h-4 w-4" />, roles: ["admin"] },
    { key: "complaints", label: "Complaints", icon: <AlertCircle className="h-4 w-4" />, roles: ["admin"] },
    { key: "notifications", label: "Notifications", icon: <Bell className="h-4 w-4" />, roles: ["admin"] },
    { key: "certificates", label: "Certificates", icon: <Award className="h-4 w-4" />, roles: ["admin"] },
    { key: "website", label: "Website CMS", icon: <Globe className="h-4 w-4" />, roles: ["admin"] },
    { key: "users", label: "User Accounts", icon: <UserCog className="h-4 w-4" />, roles: ["admin"] },
    { key: "logs", label: "Activity Logs", icon: <History className="h-4 w-4" />, roles: ["admin"] },
    { key: "reports", label: "Reports", icon: <BarChart3 className="h-4 w-4" />, roles: ["admin"] },
    { key: "backup", label: "Backup & System", icon: <Database className="h-4 w-4" />, roles: ["admin"] },
    { key: "settings", label: "Site Settings", icon: <Settings className="h-4 w-4" />, roles: ["admin"] },
  ];

  const activeLabel = items.find((i) => i.key === active)?.label || "Admin";

  const renderSection = () => {
    switch (active) {
      case "dashboard": return <AdminDashboard goto={setPicked} />;
      case "admissions": return <AdmissionsSection />;
      case "students": return <StudentsSection />;
      case "staff": return <StaffSection />;
      case "academics": return <AcademicsTabs />;
      case "timetable": return <AcademicsArea tab="timetable" />;
      case "attendance": return <AcademicsArea tab="attendance" />;
      case "homework": return <AcademicsArea tab="homework" />;
      case "materials": return <AcademicsArea tab="materials" />;
      case "leaves": return <AcademicsArea tab="leaves" />;
      case "fees": return <FeesSection />;
      case "exams": return <ExamsSection />;
      case "documents": return <DocumentsSection />;
      case "library": return <OpsArea tab="library" />;
      case "issues": return <OpsArea tab="issues" />;
      case "transport": return <OpsArea tab="routes" />;
      case "route-students": return <OpsArea tab="students-transport" />;
      case "hostel": return <OpsArea tab="hostel" />;
      case "allotments": return <OpsArea tab="allotments" />;
      case "inventory": return <OpsArea tab="inventory" />;
      case "inventory-tx": return <OpsArea tab="transactions" />;
      case "income": return <OpsArea tab="income" />;
      case "expenses": return <OpsArea tab="expenses" />;
      case "messages": return <CommsArea tab="messages" />;
      case "complaints": return <CommsArea tab="complaints" />;
      case "notifications": return <CommsArea tab="notifications" />;
      case "certificates": return <CommsArea tab="certificates" />;
      case "website": return <WebsiteCms />;
      case "users": return <UsersSection />;
      case "logs": return <LogsSection />;
      case "reports": return <ReportsSection />;
      case "backup": return <BackupSection />;
      case "settings": return <SettingsSection />;
      default: return <AdminDashboard goto={setPicked} />;
    }
  };

  return (
    <DashboardShell
      items={items}
      active={active}
      onNavigate={(k) => {
        setPicked(k);
        // keep URL shareable
        window.history.replaceState(null, "", `/admin?section=${encodeURIComponent(k)}`);
      }}
      title={`${activeLabel} — Admin Panel`}
    >
      {renderSection()}
    </DashboardShell>
  );
}

/* ---- Academics: sessions / classes / sections / subjects / allocations ---- */
function AcademicsTabs() {
  const [tab, setTab] = useState<AcademicsTab>("classes");
  const tabs: [AcademicsTab, string][] = [
    ["classes", "Classes"],
    ["sections", "Sections"],
    ["subjects", "Subjects"],
    ["sessions", "Sessions"],
    ["allocations", "Subject → Teacher"],
  ];
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-5">
        {tabs.map(([k, label]) => (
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
      <AcademicsArea tab={tab} />
    </div>
  );
}

/* ---- Website CMS: all content modules ---- */
function WebsiteCms() {
  const modules = Object.keys(websiteConfigs());
  const [mod, setMod] = useState(modules[0] || "sliders");
  const labels: Record<string, string> = {
    sliders: "Home Banners", notices: "Notices", events: "Events", gallery: "Gallery",
    videos: "Videos", testimonials: "Testimonials", stats: "Stats", features: "Features",
    courses: "Courses / Departments", messages: "Messages", facilities: "Facilities",
    library: "Digital Library", links: "Important Links", "contact-messages": "Contact Messages",
    pages: "Pages", menus: "Menus",
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-5">
        {modules.map((m) => (
          <button
            key={m}
            onClick={() => setMod(m)}
            className={`px-4 py-2 rounded-full text-sm font-semibold border transition-smooth ${
              mod === m ? "bg-primary text-primary-foreground border-primary" : "border-border hover:border-primary/50"
            }`}
          >
            {labels[m] || m}
          </button>
        ))}
      </div>
      <CmsSection module={mod} />
    </div>
  );
}
