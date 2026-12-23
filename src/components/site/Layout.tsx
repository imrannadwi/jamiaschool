import { ReactNode } from "react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function PageHero({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <section className="bg-gradient-hero text-primary-foreground">
      <div className="islamic-pattern">
        <div className="container mx-auto px-4 py-20 md:py-28 text-center">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-balance">{title}</h1>
          {subtitle && <p className="text-lg opacity-90 max-w-2xl mx-auto text-balance">{subtitle}</p>}
          <div className="mt-6 flex justify-center">
            <div className="h-1 w-24 bg-gradient-gold rounded-full" />
          </div>
        </div>
      </div>
    </section>
  );
}
