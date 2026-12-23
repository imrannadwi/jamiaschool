import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { BookOpen, Download } from "lucide-react";

const items = [
  { t: "Annual Magazine 2024", s: "PDF · 12 MB", c: "Featured stories, results, and student work." },
  { t: "Curriculum Handbook", s: "PDF · 4 MB", c: "Complete academic curriculum across departments." },
  { t: "Hifz Syllabus Guide", s: "PDF · 2 MB", c: "Year-wise memorization plan and assessment." },
  { t: "Islamic Studies Reader", s: "PDF · 8 MB", c: "Selected readings in Tafsir and Hadith." },
  { t: "Arabic Grammar Primer", s: "PDF · 5 MB", c: "Foundational Arabic morphology and syntax." },
  { t: "Admission Brochure", s: "PDF · 3 MB", c: "Programs, fees structure, and facilities." },
];

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "Digital Library — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Downloadable publications, magazines, syllabi and Islamic study resources." },
      { property: "og:title", content: "Digital Library" },
      { property: "og:description", content: "Official Jamia publications and resources." },
    ],
  }),
  component: Library,
});

function Library() {
  return (
    <Layout>
      <PageHero title="Digital Library" subtitle="Publications, magazines, and study resources." />
      <section className="container mx-auto px-4 py-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 max-w-6xl mx-auto">
          {items.map((p) => (
            <div key={p.t} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant hover:-translate-y-1 transition-smooth">
              <div className="h-14 w-14 rounded-2xl bg-gradient-primary flex items-center justify-center mb-4">
                <BookOpen className="h-7 w-7 text-primary-foreground" />
              </div>
              <h3 className="font-bold mb-1">{p.t}</h3>
              <div className="text-xs text-muted-foreground mb-3">{p.s}</div>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">{p.c}</p>
              <button className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary-glow transition-smooth">
                <Download className="h-4 w-4" /> Download
              </button>
            </div>
          ))}
        </div>
      </section>
    </Layout>
  );
}
