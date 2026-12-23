import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { Play } from "lucide-react";
import assembly from "@/assets/assembly.jpg";
import awards from "@/assets/awards.jpg";
import sports from "@/assets/sports.jpg";
import campus from "@/assets/campus.jpg";

const videos = [
  { thumb: assembly, title: "Annual Assembly Highlights", desc: "Director's address and student parade." },
  { thumb: awards, title: "Award Ceremony 2024", desc: "Honoring our top performers." },
  { thumb: sports, title: "Sports Day Memories", desc: "Volleyball, cricket, and athletic events." },
  { thumb: campus, title: "Campus Virtual Tour", desc: "A walk through our facilities." },
];

export const Route = createFileRoute("/videos")({
  head: () => ({
    meta: [
      { title: "Video Gallery — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Watch official videos: events, ceremonies, and campus life." },
      { property: "og:title", content: "Video Gallery" },
      { property: "og:description", content: "Official Jamia videos." },
    ],
  }),
  component: Videos,
});

function Videos() {
  return (
    <Layout>
      <PageHero title="Video Gallery" subtitle="Events, ceremonies, and stories from our campus." />
      <section className="container mx-auto px-4 py-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {videos.map((v) => (
            <div key={v.title} className="bg-card rounded-2xl overflow-hidden border border-border shadow-soft hover:shadow-elegant hover:-translate-y-1 transition-smooth cursor-pointer group">
              <div className="relative aspect-video">
                <img src={v.thumb} alt={v.title} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-primary/40 group-hover:bg-primary/30 transition-smooth flex items-center justify-center">
                  <div className="h-16 w-16 rounded-full bg-gradient-gold flex items-center justify-center shadow-gold group-hover:scale-110 transition-smooth">
                    <Play className="h-7 w-7 text-gold-foreground ml-1" />
                  </div>
                </div>
              </div>
              <div className="p-5">
                <h3 className="font-bold">{v.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">{v.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </Layout>
  );
}
