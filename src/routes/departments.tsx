import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { BookOpen, GraduationCap, Award, Sparkles, Loader2, ArrowRight } from "lucide-react";
import { useList, type PageSection } from "@/lib/hooks";
import { usePage } from "@/lib/hooks";

export const Route = createFileRoute("/departments")({
  head: () => ({
    meta: [
      { title: "Departments — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Hifz, Nazirah, Alimiyyah, Fazilat, Arabic, Urdu, Hindi, English & Computer Education." },
    ],
  }),
  component: Departments,
});

const ICONS = [BookOpen, GraduationCap, Award, Sparkles];

interface Course {
  id: number;
  name: string;
  short_desc?: string;
  long_desc?: string;
  icon?: string;
}

function Departments() {
  const list = useList<Course>("/api/public/departments");
  const { page } = usePage("departments");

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
      <PageHero title="Academic Departments" subtitle={page?.subtitle || "Nine integrated programs balancing deen and dunya."} />
      <section className="container mx-auto px-4 py-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {list.rows.map((d, i) => {
            const Ico = ICONS[i % 4];
            return (
              <div key={d.id} className="bg-card rounded-2xl p-7 border border-border shadow-soft hover:shadow-elegant hover:-translate-y-1 transition-smooth">
                <div className="h-14 w-14 rounded-2xl bg-gradient-primary flex items-center justify-center mb-5">
                  <Ico className="h-7 w-7 text-primary-foreground" />
                </div>
                <h3 className="font-bold text-lg mb-2">{d.name}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{d.long_desc || d.short_desc}</p>
              </div>
            );
          })}
        </div>
        <div className="text-center mt-10">
          <Link to="/apply" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-gold text-gold-foreground font-semibold shadow-gold hover:scale-105 transition-smooth">
            Apply for Admission <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </Layout>
  );
}
