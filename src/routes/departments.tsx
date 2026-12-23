import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { BookOpen, GraduationCap, Award, Sparkles } from "lucide-react";

export const Route = createFileRoute("/departments")({
  head: () => ({
    meta: [
      { title: "Departments — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Hifz, Nazirah, Alimiyyah, Fazilat, Arabic, Urdu, Hindi, English & Computer Education." },
      { property: "og:title", content: "Academic Departments" },
      { property: "og:description", content: "Nine comprehensive programs covering Islamic and modern education." },
    ],
  }),
  component: Departments,
});

const list = [
  { icon: BookOpen, name: "Hifz-ul-Quran", desc: "Complete memorization of the Holy Qur'an with proper Tajweed under expert female hafizahs." },
  { icon: BookOpen, name: "Nazirah Quran", desc: "Foundational fluent recitation with articulation and rules of Tajweed." },
  { icon: GraduationCap, name: "Alimiyyah", desc: "Advanced Islamic scholarship covering Tafsir, Hadith, Fiqh, and classical Arabic." },
  { icon: Award, name: "Fazilat", desc: "Highest specialization in Islamic sciences for aspiring scholars and teachers." },
  { icon: Sparkles, name: "Arabic Language", desc: "Classical and modern Arabic — grammar, literature, and conversation." },
  { icon: Sparkles, name: "Urdu Language", desc: "Literature, grammar, composition, and fluent expression." },
  { icon: Sparkles, name: "Hindi Language", desc: "Reading, writing, and conversational proficiency." },
  { icon: Sparkles, name: "English Language", desc: "Academic and communicative English for modern needs." },
  { icon: GraduationCap, name: "Computer Education", desc: "Digital literacy, productivity, and modern technology skills." },
];

function Departments() {
  return (
    <Layout>
      <PageHero title="Academic Departments" subtitle="Nine integrated programs balancing deen and dunya." />
      <section className="container mx-auto px-4 py-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {list.map((d) => (
            <div key={d.name} className="bg-card rounded-2xl p-7 border border-border shadow-soft hover:shadow-elegant hover:-translate-y-1 transition-smooth">
              <div className="h-14 w-14 rounded-2xl bg-gradient-primary flex items-center justify-center mb-5">
                <d.icon className="h-7 w-7 text-primary-foreground" />
              </div>
              <h3 className="font-bold text-lg mb-2">{d.name}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{d.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </Layout>
  );
}
