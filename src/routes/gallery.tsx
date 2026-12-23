import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import campus from "@/assets/campus.jpg";
import assembly from "@/assets/assembly.jpg";
import sports from "@/assets/sports.jpg";
import awards from "@/assets/awards.jpg";
import poster from "@/assets/admission-poster.jpg";

const images = [campus, assembly, sports, awards, poster, campus, assembly, sports, awards, campus, poster, assembly];

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "Photo Gallery — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Photo gallery of campus life, events, awards, and academic activities." },
      { property: "og:title", content: "Photo Gallery" },
      { property: "og:description", content: "Glimpses of campus life and events." },
    ],
  }),
  component: Gallery,
});

function Gallery() {
  return (
    <Layout>
      <PageHero title="Photo Gallery" subtitle="Moments from campus life, events, and achievements." />
      <section className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {images.map((src, i) => (
            <div key={i} className="group relative overflow-hidden rounded-2xl shadow-soft hover:shadow-elegant transition-smooth cursor-pointer aspect-square">
              <img src={src} alt={`Gallery ${i+1}`} className="w-full h-full object-cover group-hover:scale-110 transition-smooth duration-700" />
              <div className="absolute inset-0 bg-gradient-to-t from-primary/70 to-transparent opacity-0 group-hover:opacity-100 transition-smooth" />
            </div>
          ))}
        </div>
      </section>
    </Layout>
  );
}
