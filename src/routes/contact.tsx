import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Layout, PageHero } from "@/components/site/Layout";
import { MapPin, Phone, MessageCircle, Mail, Facebook } from "lucide-react";
import { useSite, errMsg } from "@/lib/hooks";
import { api } from "@/lib/api";
import { Button, TextArea, TextInput, toast } from "@/components/sms/ui";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Contact us: Hussainpur Kalan, UP 251309. Call 9458625149 or WhatsApp." },
    ],
  }),
  component: Contact,
});

function Contact() {
  const { settings } = useSite();
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", subject: "", message: "" });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api("/api/public/contact", { method: "POST", body: form });
      setSent(true);
      toast("Message sent — Jazak Allah Khair!");
    } catch (err) {
      toast(errMsg(err), "error");
    } finally {
      setLoading(false);
    }
  };

  const contactCards = [
    { icon: MapPin, t: "Address", v: settings?.school_address || "Hussainpur Kalan, Uttar Pradesh 251309, India" },
    { icon: Phone, t: "Phone", v: settings?.school_phone || "9458625149", href: `tel:${settings?.school_phone || "9458625149"}` },
    { icon: MessageCircle, t: "WhatsApp", v: "Chat on WhatsApp", href: `https://wa.me/${settings?.school_whatsapp || "919458625149"}` },
    { icon: Mail, t: "Email", v: settings?.school_email || "info@jamiamiftahul.edu", href: `mailto:${settings?.school_email || "info@jamiamiftahul.edu"}` },
    ...(settings?.school_facebook
      ? [{ icon: Facebook, t: "Facebook", v: "Follow our page", href: settings.school_facebook }]
      : []),
  ];

  return (
    <Layout>
      <PageHero title="Contact Us" subtitle="We welcome your inquiries, visits, and partnerships." />
      <section className="container mx-auto px-4 py-16 grid lg:grid-cols-2 gap-10">
        <div className="space-y-4">
          {contactCards.map((c) => (
            <a
              key={c.t}
              href={c.href || "#"}
              target={c.href?.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
              className="flex items-center gap-4 bg-card rounded-2xl p-5 border border-border shadow-soft hover:shadow-elegant transition-smooth"
            >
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
              src={settings?.map_embed || "https://www.google.com/maps?q=Hussainpur+Kalan+Uttar+Pradesh+251309&output=embed"}
              className="w-full h-full"
              loading="lazy"
            />
          </div>
        </div>
        <form onSubmit={submit} className="bg-card rounded-2xl p-7 border border-border shadow-soft space-y-4 h-fit">
          <h2 className="text-2xl font-bold">Send us a Message</h2>
          <p className="text-sm text-muted-foreground">We respond within 24 hours, inshaAllah.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <TextInput required placeholder="Full name" value={form.name} onChange={set("name")} />
            <TextInput required placeholder="Phone" value={form.phone} onChange={set("phone")} />
          </div>
          <TextInput type="email" placeholder="Email (optional)" value={form.email} onChange={set("email")} />
          <TextInput placeholder="Subject" value={form.subject} onChange={set("subject")} />
          <TextArea required rows={5} placeholder="Your message..." value={form.message} onChange={set("message")} />
          <Button type="submit" loading={loading} variant="gold" className="w-full">
            {sent ? "Message Sent — Jazak Allah Khair" : "Send Message"}
          </Button>
        </form>
      </section>
    </Layout>
  );
}
