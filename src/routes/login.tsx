import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth, ROLE_LABEL, ROLE_HOME, type Role } from "@/lib/auth";
import { Button, TextInput, Field, toast } from "@/components/sms/ui";
import { GraduationCap, ShieldCheck, ArrowRight } from "lucide-react";
import { Layout } from "@/components/site/Layout";
import { errMsg } from "@/lib/hooks";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Login — Jamia Miftahul Qura'an Husainniya" }] }),
  component: LoginPage,
});

const roleAccounts: { role: Role; username: string; hint: string }[] = [
  { role: "admin", username: "admin", hint: "Administrator" },
  { role: "teacher", username: "teacher", hint: "Teacher" },
  { role: "student", username: "student", hint: "Student" },
  { role: "parent", username: "parent", hint: "Parent / Guardian" },
  { role: "accountant", username: "accountant", hint: "Accountant" },
  { role: "admission_staff", username: "admission", hint: "Admission Staff" },
  { role: "staff", username: "staff", hint: "Other Staff" },
];

function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { role?: string };
  const [username, setUsername] = useState(search.role ? roleAccounts.find((r) => r.role === search.role)?.username || "" : "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (user) {
    navigate({ to: ROLE_HOME[user.role] || "/dashboard", replace: true });
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const u = await login(username.trim(), password);
      toast(`Welcome, ${u.display_name}!`);
      navigate({ to: ROLE_HOME[u.role] || "/dashboard" });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <section className="bg-gradient-hero text-primary-foreground">
        <div className="islamic-pattern">
          <div className="container mx-auto px-4 py-16 text-center">
            <ShieldCheck className="h-10 w-10 mx-auto mb-3 text-gold" />
            <h1 className="text-3xl md:text-4xl font-bold">Secure Login</h1>
            <p className="mt-2 opacity-90">School Management System — Jamia Miftahul Qura'an Husainniya</p>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12 max-w-md">
        <div className="bg-card rounded-3xl border border-border shadow-elegant p-7">
          <form onSubmit={submit} className="space-y-4">
            {error && (
              <div className="px-4 py-3 rounded-xl bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>
            )}
            <Field label="Username or Email" required>
              <TextInput
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. admin"
                autoComplete="username"
                required
              />
            </Field>
            <Field label="Password" required>
              <TextInput
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
            </Field>
            <Button type="submit" loading={loading} className="w-full" variant="gold">
              Login <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-border">
            <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-3">Login as</div>
            <div className="grid grid-cols-2 gap-2">
              {roleAccounts.map((r) => (
                <button
                  key={r.role}
                  type="button"
                  onClick={() => {
                    setUsername(r.username);
                    setPassword("");
                  }}
                  className="px-3 py-2 rounded-xl border border-border text-xs font-semibold hover:bg-accent hover:border-primary/40 transition-smooth text-left"
                >
                  {ROLE_LABEL[r.role]}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground mt-3">
              Click a role to auto-fill its username, then enter the password provided by the administration.
            </p>
          </div>

          <div className="mt-5 flex items-center justify-between text-sm">
            <Link to="/apply" className="text-primary font-semibold hover:gap-1 inline-flex items-center gap-1">
              <GraduationCap className="h-4 w-4" /> Apply for Admission
            </Link>
            <Link to="/" className="text-muted-foreground hover:text-primary">
              ← Back to site
            </Link>
          </div>
        </div>
      </section>
    </Layout>
  );
}
