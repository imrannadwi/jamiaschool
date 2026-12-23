import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout } from "@/components/site/Layout";
import { ArrowRight, BookOpen, Users, Shield, Award, GraduationCap, Sparkles, Calendar, Phone, MapPin, MessageCircle, Download, Play, Quote, Star } from "lucide-react";
import campus from "@/assets/campus.jpg";
import assembly from "@/assets/assembly.jpg";
import sports from "@/assets/sports.jpg";
import awards from "@/assets/awards.jpg";
import poster from "@/assets/admission-poster.jpg";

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

const departments = [
  { icon: BookOpen, name: "Hifz-ul-Quran", desc: "Complete memorization with Tajweed mastery." },
  { icon: BookOpen, name: "Nazirah Quran", desc: "Fluent recitation with proper articulation." },
  { icon: GraduationCap, name: "Alimiyyah", desc: "Advanced Islamic scholarship program." },
  { icon: Award, name: "Fazilat", desc: "Highest tier of Islamic specialization." },
  { icon: Sparkles, name: "Arabic Language", desc: "Classical & modern Arabic proficiency." },
  { icon: Sparkles, name: "Urdu Language", desc: "Literature, grammar, and composition." },
  { icon: Sparkles, name: "Hindi Language", desc: "Reading, writing, and conversation." },
  { icon: Sparkles, name: "English Language", desc: "Communication and academic English." },
  { icon: GraduationCap, name: "Computer Education", desc: "Modern digital literacy and skills." },
];

const features = [
  { icon: Shield, t: "Safe Environment", d: "Secure, dedicated girls-only campus with 24/7 supervision." },
  { icon: Users, t: "Experienced Faculty", d: "Qualified female teachers and Islamic scholars." },
  { icon: BookOpen, t: "Islamic Values", d: "Deep grounding in Qur'an, Sunnah, and Akhlaq." },
  { icon: Award, t: "Excellence Awards", d: "Multiple recognitions for academic distinction." },
  { icon: GraduationCap, t: "Modern Facilities", d: "Libraries, computer labs, sports, and hostels." },
  { icon: Sparkles, t: "Holistic Growth", d: "Balanced focus on spiritual and worldly knowledge." },
];

const notices = [
  { date: "Nov 2026", title: "Admissions Open 2026–2027", tag: "Admission" },
  { date: "Oct 2026", title: "Annual Hifz Examination Schedule Released", tag: "Exam" },
  { date: "Sep 2026", title: "Quarterly Results Now Available", tag: "Result" },
  { date: "Aug 2026", title: "Parent–Teacher Meeting Notification", tag: "Event" },
];

const testimonials = [
  { name: "Parent of a Hifz Student", text: "The discipline and Islamic environment here are unmatched. My daughter has flourished academically and spiritually." },
  { name: "Alumni 2024", text: "Jamia gave me both deen and dunya. The teachers truly care and the facilities are excellent." },
  { name: "Local Community Leader", text: "One of the most trustworthy girls institutions in the region. Highly recommended for serious Islamic education." },
];

function Home() {
  return (
    <Layout>
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-hero text-primary-foreground">
        <div className="absolute inset-0 islamic-pattern opacity-40" />
        <div className="container mx-auto px-4 relative grid lg:grid-cols-2 gap-12 items-center py-20 lg:py-28">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-semibold tracking-wide uppercase">
              <Sparkles className="h-3 w-3 text-gold" /> Established 2022 · Award-Winning Institution
            </span>
            <h1 className="mt-6 text-4xl md:text-5xl lg:text-6xl font-bold leading-tight text-balance">
              Nurturing Knowledge, <span className="text-gold">Faith</span> & Excellence
            </h1>
            <p className="mt-5 text-lg opacity-90 max-w-xl text-balance">
              Jamia Miftahul Qura'an Husainniya — a premier girls Islamic educational institution combining authentic deen with modern academics.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/admissions" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-gold text-gold-foreground font-semibold shadow-gold hover:scale-105 transition-smooth">
                Apply Now <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/departments" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 border border-white/30 hover:bg-white/20 font-semibold transition-smooth">
                Explore Departments
              </Link>
              <Link to="/contact" className="inline-flex items-center gap-2 px-6 py-3 rounded-full hover:bg-white/10 font-semibold transition-smooth">
                Contact Us
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-3 gap-6 max-w-md">
              {[["2200+","Seats"],["9+","Departments"],["100%","Free Education"]].map(([n,l]) => (
                <div key={l}>
                  <div className="text-2xl md:text-3xl font-bold text-gold">{n}</div>
                  <div className="text-xs opacity-80 mt-1">{l}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative animate-fade-up">
            <div className="absolute -inset-4 bg-gradient-gold opacity-20 blur-3xl rounded-full" />
            <div className="relative rounded-3xl overflow-hidden shadow-elegant border-4 border-white/20">
              <img src={campus} alt="Jamia campus building" className="w-full h-[420px] md:h-[520px] object-cover" />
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
              Located in Hussainpur Kalan, Muzaffarnagar, Jamia Miftahul Qura'an Husainniya stands as one of the most respected girls Islamic institutions in the region. Since our founding in 2022, we have committed ourselves to combining authentic Qur'anic and Islamic scholarship with strong modern academics.
            </p>
            <p className="mt-4 text-muted-foreground leading-relaxed">
              Our students graduate with confidence, character, and a deep connection to their faith — ready to serve their families, communities, and the Ummah.
            </p>
            <Link to="/about" className="mt-6 inline-flex items-center gap-2 text-primary font-semibold hover:gap-3 transition-all">
              Learn More About Us <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[["2200+","Student Seats"],["9","Departments"],["2022","Established"],["100%","Free Tuition"]].map(([n,l]) => (
              <div key={l} className="bg-card rounded-2xl p-6 shadow-soft border border-border hover:shadow-elegant transition-smooth">
                <div className="text-3xl font-bold text-primary">{n}</div>
                <div className="text-sm text-muted-foreground mt-1">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DIRECTOR MESSAGE */}
      <section className="bg-secondary/50 py-20">
        <div className="container mx-auto px-4 grid lg:grid-cols-3 gap-10 items-center">
          <div className="relative">
            <div className="aspect-[4/5] rounded-3xl overflow-hidden shadow-elegant border-4 border-card">
              <img src={assembly} alt="Director addressing the assembly" className="w-full h-full object-cover" />
            </div>
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 bg-gradient-gold text-gold-foreground rounded-full px-5 py-2 font-semibold text-sm shadow-gold">
              Director
            </div>
          </div>
          <div className="lg:col-span-2">
            <Quote className="h-12 w-12 text-gold mb-4" />
            <h2 className="text-3xl md:text-4xl font-bold text-balance">A Message From Our Director</h2>
            <p className="mt-5 text-lg text-muted-foreground leading-relaxed italic">
              "Bismillah. At Jamia Miftahul Qura'an Husainniya, we believe true education shapes both the mind and the soul. Our mission is to raise a generation of righteous, knowledgeable, and confident young women — rooted in the Qur'an and Sunnah, equipped for the world."
            </p>
            <p className="mt-4 text-muted-foreground leading-relaxed">
              We invite parents and students to join a community where Islamic values, academic excellence, and personal growth come together with care and discipline.
            </p>
            <div className="mt-6 font-display">
              <div className="font-bold text-primary">Director's Office</div>
              <div className="text-sm text-muted-foreground">Jamia Miftahul Qura'an Husainniya</div>
            </div>
          </div>
        </div>
      </section>

      {/* WHY CHOOSE US */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="text-sm font-semibold tracking-wider uppercase text-primary">Why Choose Us</span>
          <h2 className="mt-2 text-3xl md:text-4xl font-bold text-balance">Excellence in Every Dimension</h2>
          <p className="mt-4 text-muted-foreground">Six pillars that define our commitment to your daughter's growth.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f) => (
            <div key={f.t} className="group bg-card rounded-2xl p-7 border border-border shadow-soft hover:shadow-elegant hover:-translate-y-1 transition-smooth">
              <div className="h-12 w-12 rounded-xl bg-gradient-primary flex items-center justify-center mb-5 group-hover:scale-110 transition-smooth">
                <f.icon className="h-6 w-6 text-primary-foreground" />
              </div>
              <h3 className="font-bold text-lg mb-2">{f.t}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.d}</p>
            </div>
          ))}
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
            {departments.map((d) => (
              <div key={d.name} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant hover:border-primary/30 transition-smooth group">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-accent flex items-center justify-center group-hover:bg-gradient-gold transition-smooth">
                    <d.icon className="h-6 w-6 text-primary group-hover:text-gold-foreground transition-smooth" />
                  </div>
                  <h3 className="font-bold">{d.name}</h3>
                </div>
                <p className="mt-4 text-sm text-muted-foreground leading-relaxed">{d.desc}</p>
              </div>
            ))}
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
              <Link to="/admissions" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-gold text-gold-foreground font-semibold shadow-gold hover:scale-105 transition-smooth">
                Enroll Now <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="tel:9458625149" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 border border-white/30 hover:bg-white/20 font-semibold transition-smooth">
                <Phone className="h-4 w-4" /> Call 9458625149
              </a>
            </div>
          </div>
          <div className="relative">
            <img src={poster} alt="Admission Open 2026-2027" className="rounded-2xl shadow-elegant w-full max-h-[500px] object-cover object-top" />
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
            <Link to="/notices" className="text-primary font-semibold inline-flex items-center gap-2 hover:gap-3 transition-all">View All <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {notices.map((n) => (
              <div key={n.title} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant hover:-translate-y-1 transition-smooth">
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-gold/15 text-gold-foreground font-semibold">{n.tag}</span>
                  <span className="text-muted-foreground flex items-center gap-1"><Calendar className="h-3 w-3" />{n.date}</span>
                </div>
                <h3 className="font-bold mt-4 leading-snug">{n.title}</h3>
                <button className="mt-4 text-sm text-primary font-semibold inline-flex items-center gap-1 hover:gap-2 transition-all">Read more <ArrowRight className="h-3 w-3" /></button>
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
          {[campus, assembly, sports, awards, poster, campus, assembly, sports].map((src, i) => (
            <div key={i} className={`relative overflow-hidden rounded-2xl group cursor-pointer ${i % 5 === 0 ? "col-span-2 row-span-2" : ""}`}>
              <img src={src} alt={`Campus ${i+1}`} className="w-full h-full object-cover aspect-square group-hover:scale-110 transition-smooth duration-700" />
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
              {[1,2].map(i => (
                <div key={i} className="bg-card rounded-2xl border border-border overflow-hidden shadow-soft hover:shadow-elegant transition-smooth group cursor-pointer">
                  <div className="relative aspect-video bg-gradient-primary flex items-center justify-center">
                    <img src={i === 1 ? assembly : awards} alt="Video thumbnail" className="absolute inset-0 w-full h-full object-cover opacity-70" />
                    <div className="relative h-16 w-16 rounded-full bg-gradient-gold flex items-center justify-center shadow-gold group-hover:scale-110 transition-smooth">
                      <Play className="h-7 w-7 text-gold-foreground ml-1" />
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="font-semibold">{i === 1 ? "Annual Assembly Highlights" : "Award Ceremony 2024"}</h3>
                    <p className="text-xs text-muted-foreground mt-1">Official Jamia channel</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <span className="text-sm font-semibold tracking-wider uppercase text-primary">Digital Library</span>
            <h2 className="mt-2 text-3xl font-bold mb-6">Publications & Resources</h2>
            <div className="space-y-3">
              {[
                ["Annual Magazine 2024", "PDF · 12 MB"],
                ["Curriculum Handbook", "PDF · 4 MB"],
                ["Hifz Syllabus Guide", "PDF · 2 MB"],
                ["Islamic Studies Reader", "PDF · 8 MB"],
              ].map(([t, m]) => (
                <div key={t} className="flex items-center gap-4 bg-card p-4 rounded-2xl border border-border shadow-soft hover:shadow-elegant transition-smooth">
                  <div className="h-12 w-12 rounded-xl bg-accent flex items-center justify-center shrink-0">
                    <BookOpen className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{t}</div>
                    <div className="text-xs text-muted-foreground">{m}</div>
                  </div>
                  <button className="h-10 w-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary-glow transition-smooth shrink-0">
                    <Download className="h-4 w-4" />
                  </button>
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
            <div key={t.name} className="bg-card rounded-2xl p-7 border border-border shadow-soft hover:shadow-elegant transition-smooth">
              <div className="flex gap-1 text-gold mb-4">
                {[...Array(5)].map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}
              </div>
              <p className="text-muted-foreground leading-relaxed italic">"{t.text}"</p>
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
              { icon: MapPin, t: "Visit Us", v: "Hussainpur Kalan, UP 251309" },
              { icon: Phone, t: "Call Us", v: "9458625149", href: "tel:9458625149" },
              { icon: MessageCircle, t: "WhatsApp", v: "Chat with us", href: "https://wa.me/919458625149" },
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
