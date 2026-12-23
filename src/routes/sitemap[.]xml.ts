import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

const BASE_URL = "";
const STATIC_PATHS = [
  "/", "/about", "/departments", "/admissions", "/notices", "/gallery",
  "/videos", "/library", "/faculty", "/contact", "/apply", "/login",
];

/** Collect dynamic slugs (published notices + CMS pages) straight from the SQLite DB. */
async function dynamicPaths(): Promise<string[]> {
  const paths: string[] = [];
  try {
    const [{ default: Database }, pathMod] = await Promise.all([
      import("better-sqlite3"),
      import("node:path"),
    ]);
    const dbPath = pathMod.join(process.cwd(), "server", "data", "school.db");
    const db = new Database(dbPath, { readonly: true, fileMustExist: true });
    try {
      for (const r of db
        .prepare("SELECT id FROM notices WHERE status='active' ORDER BY published_on DESC LIMIT 50")
        .all() as { id: number }[]) {
        paths.push(`/notices/${r.id}`);
      }
      for (const r of db
        .prepare(
          "SELECT slug FROM pages WHERE status='active' AND slug NOT IN ('about','admissions','contact','gallery','library','videos','faculty','departments','notices')"
        )
        .all() as { slug: string }[]) {
        paths.push(`/${r.slug}`);
      }
    } finally {
      db.close();
    }
  } catch {
    // DB not reachable from this process — fall back to static paths only
  }
  return paths;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const paths = [...new Set([...STATIC_PATHS, ...(await dynamicPaths())])];
        const urls = paths
          .map((p) => `  <url><loc>${BASE_URL}${p}</loc><changefreq>weekly</changefreq></url>`)
          .join("\n");
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
        return new Response(xml, {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
