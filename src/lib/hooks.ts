import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api, qs, type ApiError } from "./api";

/* ---------- generic data hook (list endpoints) ---------- */
export function useList<T = Record<string, unknown>>(
  path: string,
  params: Record<string, string | number | undefined> = {},
  deps: unknown[] = []
) {
  const [data, setData] = useState<{ rows: T[]; total: number; page: number; pages: number }>({
    rows: [],
    total: 0,
    page: 1,
    pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const query = qs(params as Record<string, string | number>);
  const key = path ? path + query : "";

  const load = useCallback(() => {
    if (!key) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api<unknown>(key)
      .then((d) => {
        // Endpoints return one of three shapes:
        //   1) { rows, total, page, pages }  — paginated lists (admin)
        //   2) a plain array                 — public lists (/api/public/notices …)
        //   3) a single object               — aggregates (/api/public/home …)
        // Normalise so `rows` is ALWAYS an array (undefined[0] / undefined.map
        // used to crash pages after the fetch resolved) while KEEPING every
        // original top-level key, so consumers that read raw fields still work.
        if (d && typeof d === "object" && Array.isArray((d as { rows?: unknown[] }).rows)) {
          setData(d as { rows: T[]; total: number; page: number; pages: number });
        } else if (Array.isArray(d)) {
          setData({ ...(d as unknown as object), rows: d as T[], total: d.length, page: 1, pages: 1 } as { rows: T[]; total: number; page: number; pages: number });
        } else if (d && typeof d === "object") {
          setData({ ...(d as object), rows: [d as T], total: 1, page: 1, pages: 1 } as { rows: T[]; total: number; page: number; pages: number });
        } else {
          setData({ rows: [], total: 0, page: 1, pages: 1 });
        }
        setError(null);
      })
      .catch((e: ApiError) => setError(e.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ...deps]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...data, loading, error, reload: load };
}

/* ---------- single object hook ---------- */
export function useItem<T = Record<string, unknown>>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    if (!path) return;
    setLoading(true);
    api<T>(path)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e: ApiError) => setError(e.message))
      .finally(() => setLoading(false));
  }, [path]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, loading, error, reload: load, setData };
}

/* ---------- site identity (public) ---------- */
export interface SiteSettings {
  school_name: string;
  school_tagline: string;
  school_address: string;
  school_phone: string;
  school_whatsapp: string;
  school_email: string;
  school_facebook: string;
  school_instagram: string;
  school_youtube: string;
  school_twitter: string;
  logo_path: string;
  favicon_path: string;
  map_embed: string;
  footer_tagline: string;
  footer_quote: string;
  meta_title: string;
  meta_description: string;
  [key: string]: string;
}

export interface MenuItem {
  id: number;
  area: string;
  label: string;
  url: string;
  position: number;
  target: string;
  /** Non-null = child of another menu item (renders inside its dropdown). */
  parent_id?: number | null;
}

let siteCache: { settings: SiteSettings; header: MenuItem[]; footer: MenuItem[]; links: unknown[] } | null = null;

export function useSite() {
  const [state, setState] = useState(siteCache);
  const [loading, setLoading] = useState(!siteCache);
  useEffect(() => {
    if (siteCache) return;
    api<{ settings: SiteSettings; header: MenuItem[]; footer: MenuItem[]; links: unknown[] }>("/api/public/site")
      .then((d) => {
        siteCache = d;
        setState(d);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  return { ...state, loading };
}

export function clearSiteCache() {
  siteCache = null;
}

/* ---------- page content ---------- */
export interface PageSection {
  title: string;
  content: string;
  image?: string;
}
export interface PageRecord {
  slug: string;
  title: string;
  subtitle?: string;
  content: string;
  meta_title?: string;
  meta_desc?: string;
}

export function usePage(slug: string) {
  const { data, loading, error } = useItem<PageRecord>(`/api/public/pages/${slug}`);
  let sections: PageSection[] = [];
  try {
    sections = data?.content ? JSON.parse(data.content) : [];
  } catch {
    sections = [];
  }
  return { page: data, sections, loading, error };
}

/* ---------- small helpers ---------- */
export const fmtDate = (d?: string | null) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return d;
  }
};

export const fmtMoney = (n?: number | null) =>
  "₹ " + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export function errMsg(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: string }).message);
  return "Something went wrong";
}

export type IconName =
  | "book" | "graduation" | "award" | "sparkles" | "shield" | "users" | "star"
  | "calendar" | "check" | "gift" | "home" | "monitor" | "moon";

export function iconFor(name?: string): ReactNode {
  return null; // resolved in components via lucide map
}
