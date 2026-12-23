import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { User } from "lucide-react";

const staff = [
  { n: "Mufti Sahab", r: "Director & Senior Scholar", d: "Leading the academic vision of the Jamia." },
  { n: "Senior Hafizah", r: "Head, Hifz Department", d: "30+ years of Hifz teaching expertise." },
  { n: "Maulana Sahab", r: "Head, Alimiyyah Program", d: "Specialist in Tafsir and classical sciences." },
  { n: "Ustazah", r: "Head, Arabic Language", d: "Modern and classical Arabic instruction." },
  { n: "Principal", r: "Head, Modern Studies", d: "Oversees English, Hindi, and Computer Education." },
  { n: "Administrator", r: "Student Affairs", d: "Hostel, welfare, and discipline oversight." },
];

export const Route = createFileRoute("/faculty")({
  head: () => ({
    meta: [
      { title: "Faculty & Staff — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Meet our experienced scholars, hafizahs, and teaching staff." },
      { property: "og:title", content: "Faculty & Staff" },
      { property: "og:description", content: "Our dedicated team of educators and scholars." },
    ],
  }),
  component: Faculty,
});

function Faculty() {
  return (
    <Layout>
      <PageHero title="Faculty & Staff" subtitle="Dedicated scholars and educators behind our excellence." />
      <section className="container mx-auto px-4 py-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {staff.map((s) => (
            <div key={s.n} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant transition-smooth text-center">
              <div className="h-24 w-24 mx-auto rounded-full bg-gradient-primary flex items-center justify-center mb-4">
                <User className="h-12 w-12 text-primary-foreground" />
              </div>
              <h3 className="font-bold">{s.n}</h3>
              <div className="text-sm text-gold-foreground font-semibold mt-1">{s.r}</div>
              <p className="text-sm text-muted-foreground mt-3">{s.d}</p>
            </div>
          ))}
        </div>
      </section>
    </Layout>
  );
}
