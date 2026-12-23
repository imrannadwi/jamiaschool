import { createFileRoute } from "@tanstack/react-router";
import { Layout, PageHero } from "@/components/site/Layout";
import { BookOpen, Award, Heart, Users } from "lucide-react";
import campus from "@/assets/campus.jpg";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — Jamia Miftahul Qura'an Husainniya" },
      { name: "description", content: "Established 2022 in Hussainpur Kalan, UP. Premier Islamic girls institution with award-winning programs." },
      { property: "og:title", content: "About Jamia Miftahul Qura'an Husainniya" },
      { property: "og:description", content: "Premier Islamic girls institution — mission, vision, and history." },
    ],
  }),
  component: About,
});

function About() {
  return (
    <Layout>
      <PageHero title="About Our Jamia" subtitle="A premier girls Islamic institution dedicated to authentic learning and modern excellence." />
      <section className="container mx-auto px-4 py-16 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <h2 className="text-3xl font-bold mb-4">Our Story</h2>
          <p className="text-muted-foreground leading-relaxed">
            Founded in 2022 in Hussainpur Kalan, Muzaffarnagar, Jamia Miftahul Qura'an Husainniya has rapidly grown into one of the most respected girls Islamic institutions in Uttar Pradesh and neighboring states. Our blend of authentic Islamic scholarship and modern academics has produced a generation of confident, knowledgeable young women.
          </p>
          <p className="mt-4 text-muted-foreground leading-relaxed">
            With 2200+ seats, fully free education, and instruction across Arabic, English, Hindi, and Urdu mediums, the Jamia continues to set new standards for girls Islamic education in the region.
          </p>
        </div>
        <div className="rounded-3xl overflow-hidden shadow-elegant border-4 border-card">
          <img src={campus} alt="Jamia campus" className="w-full h-[400px] object-cover" />
        </div>
      </section>
      <section className="bg-secondary/50 py-16">
        <div className="container mx-auto px-4 grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: BookOpen, t: "Mission", d: "Cultivate Qur'anic knowledge and modern skills in equal measure." },
            { icon: Heart, t: "Vision", d: "Raise righteous, educated women who serve their families and Ummah." },
            { icon: Award, t: "Values", d: "Discipline, integrity, compassion, and excellence." },
            { icon: Users, t: "Community", d: "A safe, nurturing sisterhood of learners and teachers." },
          ].map((v) => (
            <div key={v.t} className="bg-card rounded-2xl p-6 border border-border shadow-soft hover:shadow-elegant transition-smooth">
              <v.icon className="h-10 w-10 text-primary mb-4" />
              <h3 className="font-bold text-lg mb-2">{v.t}</h3>
              <p className="text-sm text-muted-foreground">{v.d}</p>
            </div>
          ))}
        </div>
      </section>
    </Layout>
  );
}
