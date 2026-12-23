import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X, Phone } from "lucide-react";
import logo from "@/assets/logo.png";

const nav = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/departments", label: "Departments" },
  { to: "/admissions", label: "Admissions" },
  { to: "/notices", label: "Notices" },
  { to: "/gallery", label: "Gallery" },
  { to: "/videos", label: "Videos" },
  { to: "/library", label: "Library" },
  { to: "/faculty", label: "Faculty" },
  { to: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-background/85 border-b border-border">
      <div className="bg-primary text-primary-foreground text-xs">
        <div className="container mx-auto px-4 py-1.5 flex justify-between items-center">
          <span className="hidden sm:block">Hussainpur Kalan, Uttar Pradesh 251309, India</span>
          <a href="tel:9458625149" className="flex items-center gap-1.5 hover:text-gold transition-smooth">
            <Phone className="h-3 w-3" /> 9458625149
          </a>
        </div>
      </div>
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-20">
          <Link to="/" className="flex items-center gap-3 group">
            <img src={logo} alt="Jamia Miftahul Qura'an Husainniya logo" className="h-14 w-14 object-contain transition-smooth group-hover:scale-105" />
            <div className="hidden sm:block">
              <div className="font-display font-bold text-base md:text-lg leading-tight text-primary">Jamia Miftahul Qura'an</div>
              <div className="text-xs text-muted-foreground tracking-wide">HUSAINNIYA · EST. 2022</div>
            </div>
          </Link>
          <nav className="hidden xl:flex items-center gap-1">
            {nav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="px-3 py-2 text-sm font-medium text-foreground/80 rounded-md hover:text-primary hover:bg-accent transition-smooth"
                activeProps={{ className: "px-3 py-2 text-sm font-semibold rounded-md text-primary bg-accent" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <Link to="/admissions" className="hidden xl:inline-flex items-center px-5 py-2.5 rounded-full bg-gradient-gold text-gold-foreground font-semibold text-sm shadow-gold hover:scale-105 transition-smooth">
            Apply Now
          </Link>
          <button onClick={() => setOpen(!open)} className="xl:hidden p-2 rounded-md hover:bg-accent" aria-label="Menu">
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="xl:hidden border-t border-border bg-background animate-fade-up">
          <nav className="container mx-auto px-4 py-4 flex flex-col gap-1">
            {nav.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="px-3 py-3 rounded-md text-sm font-medium hover:bg-accent" activeProps={{ className: "px-3 py-3 rounded-md text-sm font-semibold bg-accent text-primary" }}>
                {n.label}
              </Link>
            ))}
            <Link to="/admissions" onClick={() => setOpen(false)} className="mt-2 text-center px-5 py-3 rounded-full bg-gradient-gold text-gold-foreground font-semibold shadow-gold">
              Apply Now
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
