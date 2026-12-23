import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { User, Loader2 } from "lucide-react";
import { useList } from "@/lib/hooks";

export const Route = createFileRoute("/faculty")({
  head: () => ({
    meta: [
      { title: "Faculty & Staff — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Meet our experienced scholars, hafizahs, and teaching staff." },
    ],
  }),
  component: Faculty,
});

interface StaffRow {
  id: number;
  name: string;
  designation?: string;
  department?: string;
  notes?: string;
  photo?: string;
}

function Faculty() {
  const list = useList<StaffRow>("/api/public/staff");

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
      <PageHero title="Faculty & Staff" subtitle="Dedicated scholars and educators behind our excellence." />
      <section className="container mx-auto px-4 py-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {list.rows.map((s) => (
            <div key={s.id} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant transition-smooth text-center">
              <div className="h-24 w-24 mx-auto rounded-full bg-gradient-primary flex items-center justify-center mb-4 overflow-hidden">
                {s.photo ? (
                  <img src={s.photo} alt={s.name} className="h-full w-full object-cover" />
                ) : (
                  <User className="h-12 w-12 text-primary-foreground" />
                )}
              </div>
              <h3 className="font-bold">{s.name}</h3>
              <div className="text-sm text-gold-foreground font-semibold mt-1">{s.designation}</div>
              <p className="text-sm text-muted-foreground mt-3">{s.notes}</p>
            </div>
          ))}
        </div>
      </section>
    </Layout>
  );
}
