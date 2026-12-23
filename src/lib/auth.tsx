import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, setCsrf } from "./api";

export type Role = "admin" | "teacher" | "student" | "parent" | "accountant" | "admission_staff" | "staff";

export interface SessionUser {
  id: number;
  role: Role;
  username: string;
  display_name: string;
  email?: string | null;
  phone?: string | null;
  ref_type?: string | null;
  ref_id?: number | null;
  csrf_token: string;
}

interface AuthState {
  user: SessionUser | null;
  profile: unknown;
  loading: boolean;
  login: (username: string, password: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export const ROLE_HOME: Record<Role, string> = {
  admin: "/admin",
  teacher: "/dashboard",
  student: "/dashboard",
  parent: "/dashboard",
  accountant: "/dashboard",
  admission_staff: "/dashboard",
  staff: "/dashboard",
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrator",
  teacher: "Teacher",
  student: "Student",
  parent: "Parent / Guardian",
  accountant: "Accountant",
  admission_staff: "Admission Staff",
  staff: "Staff",
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profile, setProfile] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: SessionUser | null; profile: unknown }>("/api/auth/me");
      setUser(data.user);
      setProfile(data.profile ?? null);
      setCsrf(data.user?.csrf_token ?? null);
    } catch {
      setUser(null);
      setProfile(null);
      setCsrf(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (username: string, password: string) => {
    const data = await api<{ user: SessionUser }>("/api/auth/login", {
      method: "POST",
      body: { username, password },
    });
    setUser(data.user);
    setCsrf(data.user.csrf_token);
    await refresh();
    return data.user;
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
    } finally {
      setUser(null);
      setProfile(null);
      setCsrf(null);
    }
  }, []);

  return <AuthContext.Provider value={{ user, profile, loading, login, logout, refresh }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
