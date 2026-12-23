import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { Calendar, Loader2, Paperclip } from "lucide-react";
import { useList, fmtDate } from "@/lib/hooks";

export const Route = createFileRoute("/notices")({
  head: () => ({
    meta: [
      { title: "Notice Board — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Official notices, announcements, results, and updates from the Jamia." },
    ],
  }),
  component: Notices,
});

interface Notice {
  id: number;
  title: string;
  tag?: string;
  content?: string;
  attachment?: string;
  published_on?: string;
}

function Notices() {
  const list = useList<Notice>("/api/public/notices");

  if (list.loading && !list.rows.length) {
    return (
      <Layout>
        <div className="flex justify-center py-32">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <PageHero title="Notice Board" subtitle="Official announcements, results, and updates." />
      <section className="container mx-auto px-4 py-16">
        <div className="grid md:grid-cols-2 gap-5 max-w-5xl mx-auto">
          {list.rows.map((n) => (
            <article key={n.id} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant transition-smooth">
              <div className="flex items-center gap-2 text-xs mb-3">
                <span className="px-2.5 py-1 rounded-full bg-gold/15 text-gold-foreground font-semibold">{n.tag || "Notice"}</span>
                <span className="text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {fmtDate(n.published_on)}
                </span>
              </div>
              <h3 className="font-bold text-lg mb-2">{n.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{n.content}</p>
              {n.attachment && (
                <a
                  href={n.attachment}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:gap-2 transition-all"
                >
                  <Paperclip className="h-3.5 w-3.5" /> Attachment
                </a>
              )}
            </article>
          ))}
        </div>
      </section>
    </Layout>
  );
}
