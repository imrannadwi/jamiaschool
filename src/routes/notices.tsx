import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { Calendar } from "lucide-react";

export const Route = createFileRoute("/notices")({
  head: () => ({
    meta: [
      { title: "Notice Board — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Official notices, announcements, results, and updates from the Jamia." },
      { property: "og:title", content: "Notice Board" },
      { property: "og:description", content: "Latest announcements and updates." },
    ],
  }),
  component: Notices,
});

const notices = [
  { date: "Nov 15, 2026", title: "Admissions Open 2026–2027", tag: "Admission", desc: "Applications are now being accepted for the 2026-27 academic session. 2200 seats available across all departments." },
  { date: "Oct 28, 2026", title: "Annual Hifz Examination Schedule", tag: "Exam", desc: "Hifz-ul-Quran annual examinations will commence from November 5th. Detailed schedule published in classrooms." },
  { date: "Sep 12, 2026", title: "Quarterly Results Available", tag: "Result", desc: "First quarter results for all departments are now available. Parents may collect from the administration office." },
  { date: "Aug 22, 2026", title: "Parent–Teacher Meeting", tag: "Event", desc: "PTM scheduled for August 30th at 10 AM. All parents are requested to attend." },
  { date: "Jul 10, 2026", title: "Summer Workshop on Tajweed", tag: "Workshop", desc: "Two-week intensive Tajweed workshop for students of Hifz and Nazirah departments." },
  { date: "Jun 5, 2026", title: "New Computer Lab Inauguration", tag: "Update", desc: "Our upgraded computer lab with 40 new systems has been inaugurated." },
];

function Notices() {
  return (
    <Layout>
      <PageHero title="Notice Board" subtitle="Official announcements, results, and updates." />
      <section className="container mx-auto px-4 py-16">
        <div className="grid md:grid-cols-2 gap-5 max-w-5xl mx-auto">
          {notices.map((n) => (
            <article key={n.title} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant transition-smooth">
              <div className="flex items-center gap-2 text-xs mb-3">
                <span className="px-2.5 py-1 rounded-full bg-gold/15 text-gold-foreground font-semibold">{n.tag}</span>
                <span className="text-muted-foreground flex items-center gap-1"><Calendar className="h-3 w-3" />{n.date}</span>
              </div>
              <h3 className="font-bold text-lg mb-2">{n.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{n.desc}</p>
            </article>
          ))}
        </div>
      </section>
    </Layout>
  );
}
