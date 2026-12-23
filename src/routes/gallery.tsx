import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Layout, PageHero } from "@/components/site/Layout";
import { Loader2, X } from "lucide-react";
import { useList } from "@/lib/hooks";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "Photo Gallery — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Photo gallery of campus life, events, awards, and academic activities." },
    ],
  }),
  component: Gallery,
});

interface Img {
  id: number;
  title?: string;
  album?: string;
  path: string;
}

function Gallery() {
  const list = useList<Img>("/api/public/gallery");
  const [lightbox, setLightbox] = useState<Img | null>(null);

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
      <PageHero title="Photo Gallery" subtitle="Moments from campus life, events, and achievements." />
      <section className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {list.rows.map((img) => (
            <div
              key={img.id}
              className="group relative overflow-hidden rounded-2xl shadow-soft hover:shadow-elegant transition-smooth cursor-pointer aspect-square"
              onClick={() => setLightbox(img)}
            >
              <img src={img.path} alt={img.title || "Gallery"} className="w-full h-full object-cover group-hover:scale-110 transition-smooth duration-700" />
              <div className="absolute inset-0 bg-gradient-to-t from-primary/70 to-transparent opacity-0 group-hover:opacity-100 transition-smooth" />
              {img.title && (
                <div className="absolute bottom-0 inset-x-0 p-3 text-white text-xs font-semibold opacity-0 group-hover:opacity-100 transition-smooth">
                  {img.title}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
      {lightbox && (
        <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
          <button className="absolute top-5 right-5 text-white p-2" aria-label="Close">
            <X className="h-8 w-8" />
          </button>
          <div className="max-w-4xl max-h-[85vh] text-center" onClick={(e) => e.stopPropagation()}>
            <img src={lightbox.path} alt={lightbox.title || ""} className="max-w-full max-h-[78vh] object-contain rounded-2xl mx-auto" />
            <div className="text-white mt-3 font-semibold">{lightbox.title}</div>
            {lightbox.album && <div className="text-white/60 text-sm">{lightbox.album}</div>}
          </div>
        </div>
      )}
    </Layout>
  );
}
