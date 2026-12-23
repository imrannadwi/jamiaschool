import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { BookOpen, Download, Loader2 } from "lucide-react";
import { useList } from "@/lib/hooks";
import { toast } from "@/components/sms/ui";
import { downloadFile } from "@/lib/api";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "Digital Library — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Downloadable publications, magazines, syllabi and Islamic study resources." },
    ],
  }),
  component: Library,
});

interface Pub {
  id: number;
  title: string;
  description?: string;
  category?: string;
  file_size?: string;
  file_path?: string;
  downloads?: number;
}

function Library() {
  const list = useList<Pub>("/api/public/library");

  const dl = async (p: Pub) => {
    try {
      await downloadFile(`/api/public/library/download/${p.id}`, `${p.title.replace(/[^\w]+/g, "_")}.pdf`);
      toast("Download started");
      list.reload();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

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
      <PageHero title="Digital Library" subtitle="Publications, magazines, and study resources." />
      <section className="container mx-auto px-4 py-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 max-w-6xl mx-auto">
          {list.rows.map((p) => (
            <div key={p.id} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant hover:-translate-y-1 transition-smooth flex flex-col">
              <div className="h-14 w-14 rounded-2xl bg-gradient-primary flex items-center justify-center mb-4">
                <BookOpen className="h-7 w-7 text-primary-foreground" />
              </div>
              <h3 className="font-bold mb-1">{p.title}</h3>
              <div className="text-xs text-muted-foreground mb-3">
                {p.file_size || "PDF"} {p.category ? `· ${p.category}` : ""} {p.downloads ? `· ${p.downloads} downloads` : ""}
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4 flex-1">{p.description}</p>
              <button
                onClick={() => dl(p)}
                disabled={!p.file_path}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary-glow transition-smooth disabled:opacity-50"
              >
                <Download className="h-4 w-4" /> Download
              </button>
            </div>
          ))}
        </div>
        <div className="text-center mt-10">
          <Link to="/contact" className="text-primary font-semibold">
            Request a publication →
          </Link>
        </div>
      </section>
    </Layout>
  );
}
