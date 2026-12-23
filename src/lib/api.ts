let csrfToken: string | null = null;

export function setCsrf(token: string | null) {
  csrfToken = token;
}

export function getCsrf() {
  return csrfToken;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Fetch wrapper: same-origin /api, JSON, CSRF header, friendly errors. */
export async function api<T = unknown>(path: string, options: RequestInit & { formData?: FormData } = {}): Promise<T> {
  const method = options.method || "GET";
  const headers: Record<string, string> = { ...(options.headers as Record<string, string>) };
  let body: BodyInit | undefined;

  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  if (!["GET", "HEAD"].includes(method.toUpperCase()) && csrfToken) {
    headers["X-CSRF-Token"] = csrfToken;
  }

  const res = await fetch(path, { ...options, method, headers, body, credentials: "same-origin" });
  const ct = res.headers.get("content-type") || "";
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (ct.includes("application/json")) {
      const data = await res.json().catch(() => ({}));
      message = data.error || message;
    } else {
      message = await res.text().catch(() => message);
    }
    if (res.status === 401 && typeof window !== "undefined" && !path.includes("/auth/me")) {
      csrfToken = null;
      if (!window.location.pathname.startsWith("/login")) {
        window.location.href = "/login";
        throw new ApiError(401, "Session expired — please login again");
      }
    }
    throw new ApiError(res.status, message);
  }
  if (ct.includes("application/json")) return res.json();
  return (await res.blob()) as unknown as T;
}

export const apiGet = <T = unknown>(path: string) => api<T>(path);
export const apiPost = <T = unknown>(path: string, body?: unknown) => api<T>(path, { method: "POST", body: body ?? {} });
export const apiPut = <T = unknown>(path: string, body?: unknown) => api<T>(path, { method: "PUT", body: body ?? {} });
export const apiDelete = <T = unknown>(path: string) => api<T>(path, { method: "DELETE" });
export const apiForm = <T = unknown>(path: string, formData: FormData, method = "POST") => api<T>(path, { method, formData });

/** Build query string from object (skips empty values) */
export function qs(params: Record<string, string | number | undefined | null>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Authenticated file download (receipts, PDFs, exports) */
export async function downloadFile(path: string, filename?: string) {
  const res = await fetch(path, { credentials: "same-origin" });
  if (!res.ok) {
    let msg = "Download failed";
    try {
      const j = await res.json();
      msg = j.error || msg;
    } catch {}
    throw new ApiError(res.status, msg);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || path.split("/").pop() || "download";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function openPdf(path: string) {
  window.open(path, "_blank");
}
