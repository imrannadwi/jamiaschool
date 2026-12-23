import { Link } from "@tanstack/react-router";
import { Facebook, Mail, MapPin, Phone, MessageCircle, Youtube, Instagram } from "lucide-react";
import { useSite } from "@/lib/hooks";

export function SiteFooter() {
  const { settings, footer } = useSite();
  const quickLinks = (footer && footer.length ? footer : null) || [
    { id: 1, url: "/about", label: "About" },
    { id: 2, url: "/departments", label: "Departments" },
    { id: 3, url: "/admissions", label: "Admissions" },
    { id: 4, url: "/notices", label: "Notices" },
    { id: 5, url: "/gallery", label: "Gallery" },
    { id: 6, url: "/contact", label: "Contact" },
  ];
  const year = new Date().getFullYear();
  const ext = (u: string) => u.startsWith("http");

  return (
    <footer className="bg-primary text-primary-foreground mt-20">
      <div className="islamic-pattern">
        <div className="container mx-auto px-4 py-14 grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <img
                src={settings?.logo_path || "/src/assets/logo.png"}
                alt="Logo"
                className="h-14 w-14 bg-white rounded-full p-1 object-contain"
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
              <div>
                <div className="font-display font-bold">{settings?.school_name || "Jamia Miftahul Qura'an"}</div>
                <div className="text-xs opacity-80">Husainniya</div>
              </div>
            </div>
            <p className="text-sm opacity-85 leading-relaxed">{settings?.footer_tagline}</p>
          </div>
          <div>
            <h4 className="font-semibold mb-4 text-gold">Quick Links</h4>
            <ul className="space-y-2 text-sm opacity-90">
              {quickLinks.map((l) => (
                <li key={l.id}>
                  {ext(l.url) ? (
                    <a href={l.url} target="_blank" rel="noreferrer" className="hover:text-gold transition-smooth">
                      {l.label}
                    </a>
                  ) : (
                    <Link to={l.url} className="hover:text-gold transition-smooth">
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-semibold mb-4 text-gold">Contact</h4>
            <ul className="space-y-3 text-sm opacity-90">
              <li className="flex gap-2">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0" /> {settings?.school_address}
              </li>
              <li className="flex gap-2">
                <Phone className="h-4 w-4 shrink-0" />{" "}
                <a href={`tel:${settings?.school_phone}`} className="hover:text-gold">
                  {settings?.school_phone}
                </a>
              </li>
              <li className="flex gap-2">
                <MessageCircle className="h-4 w-4 shrink-0" />{" "}
                <a href={`https://wa.me/${settings?.school_whatsapp || "919458625149"}`} target="_blank" rel="noreferrer" className="hover:text-gold">
                  WhatsApp
                </a>
              </li>
              <li className="flex gap-2">
                <Mail className="h-4 w-4 shrink-0" /> {settings?.school_email}
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold mb-4 text-gold">Follow Us</h4>
            <div className="flex flex-wrap gap-2">
              {settings?.school_facebook && (
                <a href={settings.school_facebook} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-full transition-smooth text-sm">
                  <Facebook className="h-4 w-4" /> Facebook
                </a>
              )}
              {settings?.school_youtube && (
                <a href={settings.school_youtube} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-full transition-smooth text-sm">
                  <Youtube className="h-4 w-4" /> YouTube
                </a>
              )}
              {settings?.school_instagram && (
                <a href={settings.school_instagram} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-full transition-smooth text-sm">
                  <Instagram className="h-4 w-4" /> Instagram
                </a>
              )}
            </div>
            <p className="text-xs opacity-75 mt-6 leading-relaxed">{settings?.footer_quote}</p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="container mx-auto px-4 py-5 text-xs opacity-80 flex flex-col sm:flex-row justify-between gap-2">
            <span>
              © {year} {settings?.school_name || "Jamia Miftahul Qura'an Husainniya"}. All rights reserved.
            </span>
            <span>Built with care for Islamic education.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
