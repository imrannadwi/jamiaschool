import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { CheckCircle2, Phone, FileText } from "lucide-react";
import poster from "@/assets/admission-poster.jpg";

export const Route = createFileRoute("/admissions")({
  head: () => ({
    meta: [
      { title: "Admissions 2026-2027 — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Admissions Open for 2026-2027. 2200 seats, fully free education for girls. Call 9458625149." },
      { property: "og:title", content: "Admissions Open 2026-2027" },
      { property: "og:description", content: "Apply now for India's premier Muslim girls' school." },
      { property: "og:image", content: "/og-admissions.jpg" },
    ],
  }),
  component: Admissions,
});

function Admissions() {
  return (
    <Layout>
      <PageHero title="Admissions 2026–2027" subtitle="2200 seats available · Fully free education · Apply today." />
      <section className="container mx-auto px-4 py-16 grid lg:grid-cols-2 gap-12 items-start">
        <div>
          <h2 className="text-3xl font-bold mb-6">Why Apply?</h2>
          <ul className="space-y-4">
            {[
              "Fully free Islamic and modern education",
              "Premium VIP hostel accommodation",
              "Female teaching and support staff",
              "Spacious classrooms and dedicated girls campus",
              "Computer and English speaking labs",
              "Primary education (Play to Class 5)",
              "Daily Islamic and moral training",
              "Award-winning learning environment",
            ].map((b) => (
              <li key={b} className="flex gap-3 items-start">
                <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <span className="text-muted-foreground">{b}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="tel:9458625149" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-gold text-gold-foreground font-semibold shadow-gold hover:scale-105 transition-smooth">
              <Phone className="h-4 w-4" /> Call 9458625149
            </a>
            <a href="https://wa.me/919458625149" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-primary-foreground font-semibold hover:bg-primary-glow transition-smooth">
              WhatsApp Inquiry
            </a>
          </div>
        </div>
        <div className="space-y-6">
          <div className="rounded-3xl overflow-hidden shadow-elegant border-4 border-card">
            <img src={poster} alt="Admission poster" className="w-full" />
          </div>
          <div className="bg-card border border-border rounded-2xl p-6 shadow-soft">
            <div className="flex items-center gap-3 mb-4">
              <FileText className="h-6 w-6 text-primary" />
              <h3 className="font-bold">Application Process</h3>
            </div>
            <ol className="space-y-3 text-sm text-muted-foreground list-decimal pl-5">
              <li>Contact us via call or WhatsApp to express interest.</li>
              <li>Receive the application form and document checklist.</li>
              <li>Submit completed form with required documents.</li>
              <li>Attend the orientation and interview session.</li>
              <li>Receive admission confirmation and welcome kit.</li>
            </ol>
          </div>
        </div>
      </section>
    </Layout>
  );
}
