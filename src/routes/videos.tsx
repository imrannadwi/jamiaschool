import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { Play, Loader2 } from "lucide-react";
import { useList } from "@/lib/hooks";

export const Route = createFileRoute("/videos")({
  head: () => ({
    meta: [
      { title: "Video Gallery — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Watch official videos: events, ceremonies, and campus life." },
    ],
  }),
  component: Videos,
});

interface Video {
  id: number;
  title: string;
  description?: string;
  url: string;
  thumb?: string;
}

function Videos() {
  const list = useList<Video>("/api/public/videos");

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
      <PageHero title="Video Gallery" subtitle="Events, ceremonies, and stories from our campus." />
      <section className="container mx-auto px-4 py-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {list.rows.map((v) => (
            <a
              key={v.id}
              href={v.url}
              target="_blank"
              rel="noreferrer"
              className="bg-card rounded-2xl overflow-hidden border border-border shadow-soft hover:shadow-elegant hover:-translate-y-1 transition-smooth cursor-pointer group"
            >
              <div className="relative aspect-video">
                <img src={v.thumb || "/src/assets/assembly.jpg"} alt={v.title} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-primary/40 group-hover:bg-primary/30 transition-smooth flex items-center justify-center">
                  <div className="h-16 w-16 rounded-full bg-gradient-gold flex items-center justify-center shadow-gold group-hover:scale-110 transition-smooth">
                    <Play className="h-7 w-7 text-gold-foreground ml-1" />
                  </div>
                </div>
              </div>
              <div className="p-5">
                <h3 className="font-bold">{v.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">{v.description}</p>
              </div>
            </a>
          ))}
        </div>
      </section>
    </Layout>
  );
}
