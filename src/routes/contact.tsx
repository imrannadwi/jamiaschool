import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { MapPin, Phone, MessageCircle, Mail, Facebook } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Contact us: Hussainpur Kalan, UP 251309. Call 9458625149 or WhatsApp." },
      { property: "og:title", content: "Contact Us" },
      { property: "og:description", content: "Get in touch with the Jamia." },
    ],
  }),
  component: Contact,
});

function Contact() {
  const [sent, setSent] = useState(false);
  return (
    <Layout>
      <PageHero title="Contact Us" subtitle="We welcome your inquiries, visits, and partnerships." />
      <section className="container mx-auto px-4 py-16 grid lg:grid-cols-2 gap-10">
        <div className="space-y-4">
          {[
            { icon: MapPin, t: "Address", v: "Hussainpur Kalan, Uttar Pradesh 251309, India" },
            { icon: Phone, t: "Phone", v: "9458625149", href: "tel:9458625149" },
            { icon: MessageCircle, t: "WhatsApp", v: "Chat on WhatsApp", href: "https://wa.me/919458625149" },
            { icon: Mail, t: "Email", v: "info@jamiamiftahul.edu", href: "mailto:info@jamiamiftahul.edu" },
            { icon: Facebook, t: "Facebook", v: "Follow our page", href: "https://www.facebook.com/profile.php?id=61582547049578" },
          ].map((c) => (
            <a key={c.t} href={c.href || "#"} target={c.href?.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="flex items-center gap-4 bg-card rounded-2xl p-5 border border-border shadow-soft hover:shadow-elegant transition-smooth">
              <div className="h-12 w-12 rounded-xl bg-gradient-primary flex items-center justify-center shrink-0">
                <c.icon className="h-6 w-6 text-primary-foreground" />
              </div>
              <div className="min-w-0">
                <div className="font-bold">{c.t}</div>
                <div className="text-sm text-muted-foreground truncate">{c.v}</div>
              </div>
            </a>
          ))}
          <div className="rounded-2xl overflow-hidden border border-border shadow-soft h-72">
            <iframe
              title="Map"
              src="https://www.google.com/maps?q=Hussainpur+Kalan+Uttar+Pradesh+251309&output=embed"
              className="w-full h-full"
              loading="lazy"
            />
          </div>
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); setSent(true); }}
          className="bg-card rounded-2xl p-7 border border-border shadow-soft space-y-4 h-fit"
        >
          <h2 className="text-2xl font-bold">Send us a Message</h2>
          <p className="text-sm text-muted-foreground">We respond within 24 hours, inshaAllah.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <input required placeholder="Full name" className="px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
            <input required placeholder="Phone" className="px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <input type="email" placeholder="Email (optional)" className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
          <input placeholder="Subject" className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
          <textarea required rows={5} placeholder="Your message..." className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
          <button type="submit" className="w-full px-6 py-3 rounded-full bg-gradient-gold text-gold-foreground font-semibold shadow-gold hover:scale-[1.02] transition-smooth">
            {sent ? "Message Sent — Jazak Allah Khair" : "Send Message"}
          </button>
        </form>
      </section>
    </Layout>
  );
}
