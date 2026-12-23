import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { CheckCircle2, Phone, FileText } from "lucide-react";
import { usePage, useSite } from "@/lib/hooks";

export const Route = createFileRoute("/admissions")({
  head: () => ({
    meta: [
      { title: "Admissions 2026-2027 — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Admissions Open for 2026-2027. 2200 seats, fully free education for girls. Call 9458625149." },
    ],
  }),
  component: Admissions,
});

function Admissions() {
  const { page, sections } = usePage("admissions-page");
  const { settings } = useSite();
  const whyApply = sections.find((s) => s.title === "Why Apply?");
  const process = sections.find((s) => s.title === "Application Process");
  const benefits = (whyApply?.content || "").split("\n").filter(Boolean);
  const steps = (process?.content || "").split("\n").filter(Boolean);

  return (
    <Layout>
      <PageHero title={page?.title || "Admissions 2026–2027"} subtitle={page?.subtitle || "2200 seats available · Fully free education · Apply today."} />
      <section className="container mx-auto px-4 py-16 grid lg:grid-cols-2 gap-12 items-start">
        <div>
          <h2 className="text-3xl font-bold mb-6">Why Apply?</h2>
          <ul className="space-y-4">
            {benefits.map((b) => (
              <li key={b} className="flex gap-3 items-start">
                <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <span className="text-muted-foreground">{b}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/apply"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-gold text-gold-foreground font-semibold shadow-gold hover:scale-105 transition-smooth"
            >
              Apply Online Now →
            </Link>
            <a
              href={`tel:${settings?.school_phone || "9458625149"}`}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-primary-foreground font-semibold hover:bg-primary-glow transition-smooth"
            >
              <Phone className="h-4 w-4" /> Call {settings?.school_phone || "9458625149"}
            </a>
            <a
              href={`https://wa.me/${settings?.school_whatsapp || "919458625149"}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full border-2 border-primary text-primary font-semibold hover:bg-primary hover:text-primary-foreground transition-smooth"
            >
              WhatsApp Inquiry
            </a>
          </div>
        </div>
        <div className="space-y-6">
          <div className="rounded-3xl overflow-hidden shadow-elegant border-4 border-card">
            <img src="/src/assets/admission-poster.jpg" alt="Admission poster" className="w-full" />
          </div>
          <div className="bg-card border border-border rounded-2xl p-6 shadow-soft">
            <div className="flex items-center gap-3 mb-4">
              <FileText className="h-6 w-6 text-primary" />
              <h3 className="font-bold">Application Process</h3>
            </div>
            <ol className="space-y-3 text-sm text-muted-foreground list-decimal pl-5">
              {steps.map((s) => (
                <li key={s}>{s.replace(/^\d+\.\s*/, "")}</li>
              ))}
            </ol>
            <Link to="/apply" className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-gold text-gold-foreground text-sm font-semibold shadow-gold hover:scale-105 transition-smooth">
              Start Application →
            </Link>
          </div>
        </div>
      </section>
    </Layout>
  );
}
