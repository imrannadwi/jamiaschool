import { Link } from "@tanstack/react-router";
import { Facebook, Mail, MapPin, Phone, MessageCircle } from "lucide-react";
import logo from "@/assets/logo.png";

export function SiteFooter() {
  return (
    <footer className="bg-primary text-primary-foreground mt-20">
      <div className="islamic-pattern">
        <div className="container mx-auto px-4 py-14 grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <img src={logo} alt="Logo" className="h-14 w-14 bg-white rounded-full p-1" />
              <div>
                <div className="font-display font-bold">Jamia Miftahul Qura'an</div>
                <div className="text-xs opacity-80">Husainniya</div>
              </div>
            </div>
            <p className="text-sm opacity-85 leading-relaxed">
              A premier Islamic educational institution for girls, established 2022. Nurturing knowledge, faith, and excellence.
            </p>
          </div>
          <div>
            <h4 className="font-semibold mb-4 text-gold">Quick Links</h4>
            <ul className="space-y-2 text-sm opacity-90">
              {[["/about","About"],["/departments","Departments"],["/admissions","Admissions"],["/notices","Notices"],["/gallery","Gallery"],["/contact","Contact"]].map(([to,l]) => (
                <li key={to}><Link to={to} className="hover:text-gold transition-smooth">{l}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-semibold mb-4 text-gold">Contact</h4>
            <ul className="space-y-3 text-sm opacity-90">
              <li className="flex gap-2"><MapPin className="h-4 w-4 mt-0.5 shrink-0" /> Hussainpur Kalan, Uttar Pradesh 251309, India</li>
              <li className="flex gap-2"><Phone className="h-4 w-4 shrink-0" /> <a href="tel:9458625149" className="hover:text-gold">9458625149</a></li>
              <li className="flex gap-2"><MessageCircle className="h-4 w-4 shrink-0" /> <a href="https://wa.me/919458625149" className="hover:text-gold">WhatsApp</a></li>
              <li className="flex gap-2"><Mail className="h-4 w-4 shrink-0" /> info@jamiamiftahul.edu</li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold mb-4 text-gold">Follow Us</h4>
            <a href="https://www.facebook.com/profile.php?id=61582547049578" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-full transition-smooth">
              <Facebook className="h-4 w-4" /> Facebook
            </a>
            <p className="text-xs opacity-75 mt-6 leading-relaxed">
              "And say: My Lord, increase me in knowledge." — Qur'an 20:114
            </p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="container mx-auto px-4 py-5 text-xs opacity-80 flex flex-col sm:flex-row justify-between gap-2">
            <span>© {new Date().getFullYear()} Jamia Miftahul Qura'an Husainniya. All rights reserved.</span>
            <span>Built with care for Islamic education.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
