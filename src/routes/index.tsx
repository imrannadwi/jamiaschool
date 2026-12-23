import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout } from "@/components/site/Layout";
import {
  ArrowRight, BookOpen, Users, Shield, Award, GraduationCap, Sparkles,
  Calendar, Phone, MapPin, MessageCircle, Download, Play, Quote, Star, Loader2,
} from "lucide-react";
import { useList, useSite, fmtDate } from "@/lib/hooks";
import type { SiteSettings } from "@/lib/hooks";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Jamia Miftahul Qura'an Husainniya — Premier Islamic Girls Institution" },
      { name: "description", content: "A premier Islamic educational institution for girls in Hussainpur Kalan, UP. Hifz, Alimiyyah, modern education, and Islamic values since 2022." },
      { property: "og:title", content: "Jamia Miftahul Qura'an Husainniya" },
      { property: "og:description", content: "Premier Islamic girls institution offering Hifz, Alimiyyah & modern education." },
    ],
  }),
  component: Home,
});

const ICONS: Record<string, typeof BookOpen> = {
  book: BookOpen, graduation: GraduationCap, award: Award, sparkles: Sparkles,
  shield: Shield, users: Users, star: Sparkles, calendar: Calendar, check: Shield,
  gift: Award, home: Users, monitor: GraduationCap, moon: BookOpen,
};
const icon = (name?: string) => ICONS[name || "star"] || Sparkles;

interface Slider { id: number; title: string; subtitle?: string; badge?: string; image?: string; btn_label?: string; btn_url?: string; }
interface Named { id: number; name?: string; title?: string; label?: string; value?: string; short_desc?: string; description?: string; content?: string; icon?: string; image?: string; path?: string; thumb?: string; url?: string; tag?: string; published_on?: string; role?: string; rating?: number; category?: string; file_size?: string; file_path?: string; }

function Home() {
  const { settings } = useSite() as { settings?: SiteSettings };
  const home = useList<Record<string, Named[]>>("/api/public/home");

  const sliders = home.rows[0]?.sliders || [];
  const stats = home.rows[0]?.stats || [];
  const features = home.rows[0]?.features || [];
  const courses = home.rows[0]?.courses || [];
  const messages = home.rows[0]?.messages || [];
  const notices = home.rows[0]?.notices || [];
  const testimonials = home.rows[0]?.testimonials || [];
  const gallery = home.rows[0]?.gallery || [];
  const videos = home.rows[0]?.videos || [];
  const library = home.rows[0]?.library || [];

  const hero = sliders[0];
  const slideImage = hero?.image;

  if (home.loading && !home.rows.length) {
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
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-hero text-primary-foreground">
        <div className="absolute inset-0 islamic-pattern opacity-40" />
        <div className="container mx-auto px-4 relative grid lg:grid-cols-2 gap-12 items-center py-20 lg:py-28">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-semibold tracking-wide uppercase">
              <Sparkles className="h-3 w-3 text-gold" /> {hero?.badge || "Established 2022 · Award-Winning Institution"}
            </span>
            <h1 className="mt-6 text-4xl md:text-5xl lg:text-6xl font-bold leading-tight text-balance">
              {hero?.title || "Nurturing Knowledge, Faith & Excellence"}
            </h1>
            <p className="mt-5 text-lg opacity-90 max-w-xl text-balance">
              {hero?.subtitle || settings?.school_name}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to={hero?.btn_url?.startsWith("/") ? (hero.btn_url as "/" | "/admissions" | "/apply") : "/apply"}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-gold text-gold-foreground font-semibold shadow-gold hover:scale-105 transition-smooth"
              >
                {hero?.btn_label || "Apply Now"} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/departments" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 border border-white/30 hover:bg-white/20 font-semibold transition-smooth">
                Explore Departments
              </Link>
              <Link to="/contact" className="inline-flex items-center gap-2 px-6 py-3 rounded-full hover:bg-white/10 font-semibold transition-smooth">
                Contact Us
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-3 gap-6 max-w-md">
              {stats.slice(0, 3).map((s) => (
                <div key={s.label}>
                  <div className="text-2xl md:text-3xl font-bold text-gold">{s.value}</div>
                  <div className="text-xs opacity-80 mt-1">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative animate-fade-up">
            <div className="absolute -inset-4 bg-gradient-gold opacity-20 blur-3xl rounded-full" />
            <div className="relative rounded-3xl overflow-hidden shadow-elegant border-4 border-white/20">
              <img src={slideImage || "/src/assets/campus.jpg"} alt={hero?.title || "Jamia campus"} className="w-full h-[420px] md:h-[520px] object-cover" />
            </div>
            <div className="absolute -bottom-6 -left-6 bg-card text-card-foreground rounded-2xl shadow-elegant p-4 hidden sm:flex items-center gap-3 max-w-xs">
              <div className="h-12 w-12 rounded-full bg-gradient-gold flex items-center justify-center">
                <Award className="h-6 w-6 text-gold-foreground" />
              </div>
              <div>
                <div className="font-bold text-sm">Award-Winning</div>
                <div className="text-xs text-muted-foreground">Recognized excellence</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* WELCOME */}
      <section className="container mx-auto px-4 py-20">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="text-sm font-semibold tracking-wider uppercase text-primary">Welcome</span>
            <h2 className="mt-2 text-3xl md:text-4xl font-bold text-balance">A Trusted Home for Islamic Learning</h2>
            <p className="mt-5 text-muted-foreground leading-relaxed">
              Located in Hussainpur Kalan, Muzaffarnagar, {settings?.school_name} stands as one of the most respected girls Islamic institutions in the region. Since our founding in 2022, we have committed ourselves to combining authentic Qur'anic and Islamic scholarship with strong modern academics.
            </p>
            <p className="mt-4 text-muted-foreground leading-relaxed">
              Our students graduate with confidence, character, and a deep connection to their faith — ready to serve their families, communities, and the Ummah.
            </p>
            <Link to="/about" className="mt-6 inline-flex items-center gap-2 text-primary font-semibold hover:gap-3 transition-all">
              Learn More About Us <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {stats.map((s) => (
              <div key={s.label} className="bg-card rounded-2xl p-6 shadow-soft border border-border hover:shadow-elegant transition-smooth">
                <div className="text-3xl font-bold text-primary">{s.value}</div>
                <div className="text-sm text-muted-foreground mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DIRECTOR MESSAGE */}
      {messages[0] && (
        <section className="bg-secondary/50 py-20">
          <div className="container mx-auto px-4 grid lg:grid-cols-3 gap-10 items-center">
            <div className="relative">
              <div className="aspect-[4/5] rounded-3xl overflow-hidden shadow-elegant border-4 border-card">
                <img src={messages[0].image || "/src/assets/assembly.jpg"} alt="Director" className="w-full h-full object-cover" />
              </div>
              <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 bg-gradient-gold text-gold-foreground rounded-full px-5 py-2 font-semibold text-sm shadow-gold">
                {messages[0].role || "Director"}
              </div>
            </div>
            <div className="lg:col-span-2">
              <Quote className="h-12 w-12 text-gold mb-4" />
              <h2 className="text-3xl md:text-4xl font-bold text-balance">A Message From Our {messages[0].role || "Director"}</h2>
              {(messages[0].content || "").split("\n\n").map((p, i) => (
                <p key={i} className={`${i === 0 ? "mt-5 text-lg italic" : "mt-4"} text-muted-foreground leading-relaxed`}>
                  {p}
                </p>
              ))}
              <div className="mt-6 font-display">
                <div className="font-bold text-primary">{messages[0].name}</div>
                <div className="text-sm text-muted-foreground">{settings?.school_name}</div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* WHY CHOOSE US */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="text-sm font-semibold tracking-wider uppercase text-primary">Why Choose Us</span>
          <h2 className="mt-2 text-3xl md:text-4xl font-bold text-balance">Excellence in Every Dimension</h2>
          <p className="mt-4 text-muted-foreground">Six pillars that define our commitment to your daughter's growth.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f) => {
            const Ico = icon(f.icon);
            return (
              <div key={f.title} className="group bg-card rounded-2xl p-7 border border-border shadow-soft hover:shadow-elegant hover:-translate-y-1 transition-smooth">
                <div className="h-12 w-12 rounded-xl bg-gradient-primary flex items-center justify-center mb-5 group-hover:scale-110 transition-smooth">
                  <Ico className="h-6 w-6 text-primary-foreground" />
                </div>
                <h3 className="font-bold text-lg mb-2">{f.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* DEPARTMENTS */}
      <section className="bg-secondary/50 py-20">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-sm font-semibold tracking-wider uppercase text-primary">Departments</span>
            <h2 className="mt-2 text-3xl md:text-4xl font-bold text-balance">Comprehensive Academic Programs</h2>
            <p className="mt-4 text-muted-foreground">From Hifz-ul-Quran to Computer Education — a complete learning journey.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {courses.map((d) => {
              const Ico = icon(d.icon);
              return (
                <div key={d.name} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant hover:border-primary/30 transition-smooth group">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-accent flex items-center justify-center group-hover:bg-gradient-gold transition-smooth">
                      <Ico className="h-6 w-6 text-primary group-hover:text-gold-foreground transition-smooth" />
                    </div>
                    <h3 className="font-bold">{d.name}</h3>
                  </div>
                  <p className="mt-4 text-sm text-muted-foreground leading-relaxed">{d.short_desc}</p>
                </div>
              );
            })}
          </div>
          <div className="text-center mt-10">
            <Link to="/departments" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-primary-foreground font-semibold hover:bg-primary-glow transition-smooth">
              View All Departments <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ADMISSION OPEN */}
      <section className="container mx-auto px-4 py-20">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-hero text-primary-foreground p-8 md:p-14 grid lg:grid-cols-2 gap-10 items-center shadow-elegant">
          <div className="absolute inset-0 islamic-pattern opacity-30" />
          <div className="relative">
            <span className="inline-block px-4 py-1.5 rounded-full bg-gold text-gold-foreground text-xs font-bold tracking-wide uppercase">Admission Open</span>
            <h2 className="mt-5 text-3xl md:text-5xl font-bold text-balance">2026–2027 Academic Session</h2>
            <p className="mt-5 opacity-90 max-w-lg">
              2200 seats available · Fully free education · Arabic, English, Hindi & Urdu mediums · Premium hostel facilities.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/apply" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-gold text-gold-foreground font-semibold shadow-gold hover:scale-105 transition-smooth">
                Enroll Now <ArrowRight className="h-4 w-4" />
              </Link>
              <a href={`tel:${settings?.school_phone || "9458625149"}`} className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 border border-white/30 hover:bg-white/20 font-semibold transition-smooth">
                <Phone className="h-4 w-4" /> Call {settings?.school_phone || "9458625149"}
              </a>
            </div>
          </div>
          <div className="relative">
            <img src="/src/assets/admission-poster.jpg" alt="Admission Open 2026-2027" className="rounded-2xl shadow-elegant w-full max-h-[500px] object-cover object-top" />
          </div>
        </div>
      </section>

      {/* NOTICES */}
      <section className="bg-secondary/50 py-20">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-sm font-semibold tracking-wider uppercase text-primary">Latest Notices</span>
              <h2 className="mt-2 text-3xl md:text-4xl font-bold">Important Announcements</h2>
            </div>
            <Link to="/notices" className="text-primary font-semibold inline-flex items-center gap-2 hover:gap-3 transition-all">
              View All <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {notices.map((n) => (
              <div key={n.id} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant hover:-translate-y-1 transition-smooth">
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-gold/15 text-gold-foreground font-semibold">{n.tag}</span>
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {fmtDate(n.published_on)}
                  </span>
                </div>
                <h3 className="font-bold mt-4 leading-snug">{n.title}</h3>
                <Link to="/notices" className="mt-4 text-sm text-primary font-semibold inline-flex items-center gap-1 hover:gap-2 transition-all">
                  Read more <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* GALLERY */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-sm font-semibold tracking-wider uppercase text-primary">Gallery</span>
          <h2 className="mt-2 text-3xl md:text-4xl font-bold">Glimpses of Our Campus</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          {gallery.map((g, i) => (
            <div key={g.id} className={`relative overflow-hidden rounded-2xl group cursor-pointer ${i % 5 === 0 ? "col-span-2 row-span-2" : ""}`}>
              <img src={g.path} alt={g.title || `Campus ${i + 1}`} className="w-full h-full object-cover aspect-square group-hover:scale-110 transition-smooth duration-700" />
              <div className="absolute inset-0 bg-gradient-to-t from-primary/80 to-transparent opacity-0 group-hover:opacity-100 transition-smooth" />
            </div>
          ))}
        </div>
        <div className="text-center mt-8">
          <Link to="/gallery" className="inline-flex items-center gap-2 px-6 py-3 rounded-full border-2 border-primary text-primary font-semibold hover:bg-primary hover:text-primary-foreground transition-smooth">
            View Full Gallery <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* VIDEO + LIBRARY */}
      <section className="bg-secondary/50 py-20">
        <div className="container mx-auto px-4 grid lg:grid-cols-2 gap-10">
          <div>
            <span className="text-sm font-semibold tracking-wider uppercase text-primary">Videos</span>
            <h2 className="mt-2 text-3xl font-bold mb-6">Watch & Listen</h2>
            <div className="space-y-4">
              {videos.slice(0, 2).map((v) => (
                <a key={v.id} href={v.url} target="_blank" rel="noreferrer" className="block bg-card rounded-2xl border border-border overflow-hidden shadow-soft hover:shadow-elegant transition-smooth group">
                  <div className="relative aspect-video bg-gradient-primary flex items-center justify-center">
                    <img src={v.thumb || "/src/assets/assembly.jpg"} alt={v.title} className="absolute inset-0 w-full h-full object-cover opacity-70" />
                    <div className="relative h-16 w-16 rounded-full bg-gradient-gold flex items-center justify-center shadow-gold group-hover:scale-110 transition-smooth">
                      <Play className="h-7 w-7 text-gold-foreground ml-1" />
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="font-semibold">{v.title}</h3>
                    <p className="text-xs text-muted-foreground mt-1">{v.description}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>
          <div>
            <span className="text-sm font-semibold tracking-wider uppercase text-primary">Digital Library</span>
            <h2 className="mt-2 text-3xl font-bold mb-6">Publications & Resources</h2>
            <div className="space-y-3">
              {library.map((p) => (
                <div key={p.id} className="flex items-center gap-4 bg-card p-4 rounded-2xl border border-border shadow-soft hover:shadow-elegant transition-smooth">
                  <div className="h-12 w-12 rounded-xl bg-accent flex items-center justify-center shrink-0">
                    <BookOpen className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{p.title}</div>
                    <div className="text-xs text-muted-foreground">{p.file_size}</div>
                  </div>
                  <a
                    href={p.file_path ? `/api/public/library/download/${p.id}` : "#"}
                    className="h-10 w-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary-glow transition-smooth shrink-0"
                    title="Download"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-sm font-semibold tracking-wider uppercase text-primary">Testimonials</span>
          <h2 className="mt-2 text-3xl md:text-4xl font-bold">Voices of Trust</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {testimonials.map((t) => (
            <div key={t.id} className="bg-card rounded-2xl p-7 border border-border shadow-soft hover:shadow-elegant transition-smooth">
              <div className="flex gap-1 text-gold mb-4">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <p className="text-muted-foreground leading-relaxed italic">"{t.content}"</p>
              <div className="mt-5 font-semibold text-primary">{t.name}</div>
            </div>
          ))}
        </div>
      </section>

      {/* CONTACT */}
      <section className="bg-gradient-hero text-primary-foreground py-20 relative overflow-hidden">
        <div className="absolute inset-0 islamic-pattern opacity-30" />
        <div className="container mx-auto px-4 relative">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl md:text-4xl font-bold">Get in Touch</h2>
            <p className="mt-3 opacity-90">We welcome your inquiries and visits.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {[
              { icon: MapPin, t: "Visit Us", v: settings?.school_address || "Hussainpur Kalan, UP 251309" },
              { icon: Phone, t: "Call Us", v: settings?.school_phone || "9458625149", href: `tel:${settings?.school_phone || "9458625149"}` },
              { icon: MessageCircle, t: "WhatsApp", v: "Chat with us", href: `https://wa.me/${settings?.school_whatsapp || "919458625149"}` },
            ].map((c) => (
              <a key={c.t} href={c.href || "#"} className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-6 hover:bg-white/20 transition-smooth">
                <c.icon className="h-8 w-8 text-gold mb-3" />
                <div className="font-bold">{c.t}</div>
                <div className="text-sm opacity-90 mt-1">{c.v}</div>
              </a>
            ))}
          </div>
          <div className="text-center mt-10">
            <Link to="/contact" className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-gradient-gold text-gold-foreground font-semibold shadow-gold hover:scale-105 transition-smooth">
              Full Contact Page <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </Layout>
  );
}
