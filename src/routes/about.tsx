import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { BookOpen, Award, Heart, Users, Loader2 } from "lucide-react";
import { usePage, useList, type PageSection } from "@/lib/hooks";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Established 2022 in Hussainpur Kalan, UP. Premier Islamic girls institution with award-winning programs." },
    ],
  }),
  component: About,
});

const VALUE_ICONS = [BookOpen, Heart, Award, Users];

function About() {
  const { page, sections, loading } = usePage("about");
  const stats = useList<{ label: string; value: string }>("/api/public/stats");
  const story = sections.find((s: PageSection) => s.title === "Our Story");
  const valueSections = sections.filter((s: PageSection) => ["Mission", "Vision", "Values", "Community"].includes(s.title));

  if (loading) {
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
      <PageHero title={page?.title || "About Our Jamia"} subtitle={page?.subtitle} />
      <section className="container mx-auto px-4 py-16 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <h2 className="text-3xl font-bold mb-4">{story?.title || "Our Story"}</h2>
          {(story?.content || "").split("\n\n").map((p, i) => (
            <p key={i} className={`${i ? "mt-4 " : ""}text-muted-foreground leading-relaxed`}>
              {p}
            </p>
          ))}
        </div>
        <div className="rounded-3xl overflow-hidden shadow-elegant border-4 border-card">
          <img src={story?.image || "/src/assets/campus.jpg"} alt="Jamia campus" className="w-full h-[400px] object-cover" />
        </div>
      </section>
      <section className="bg-secondary/50 py-16">
        <div className="container mx-auto px-4 grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {(valueSections.length ? valueSections : sections.slice(1, 5)).map((v, i) => {
            const Ico = VALUE_ICONS[i % 4];
            return (
              <div key={v.title} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant transition-smooth">
                <Ico className="h-10 w-10 text-primary mb-4" />
                <h3 className="font-bold text-lg mb-2">{v.title}</h3>
                <p className="text-sm text-muted-foreground">{v.content}</p>
              </div>
            );
          })}
        </div>
      </section>
      {stats.rows.length > 0 && (
        <section className="container mx-auto px-4 py-16">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {stats.rows.map((s) => (
              <div key={s.label} className="text-center bg-card rounded-2xl p-7 border border-border shadow-soft">
                <div className="text-4xl font-bold text-primary">{s.value}</div>
                <div className="text-sm text-muted-foreground mt-2">{s.label}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </Layout>
  );
}
