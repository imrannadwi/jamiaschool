import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { db, initSchema, ROOT, UPLOAD_DIR, setSetting } from "./db.js";
import { hashPassword } from "./lib/auth.js";

/* ============================================================
 * SEED: migrates ALL static website content into the database
 * and creates demo School-Management data so every module,
 * dashboard and report works with real records.
 * Run: node server/seed.js
 * ============================================================ */

initSchema();

/* Idempotent menu migrations (run on every seed via start.js):
   1) "Admissions" dropdown — nest Apply Online + Admission Status.
   2) "Gallery" dropdown    — nest Videos under Gallery.
   Guards keep them one-time-ish so later admin edits stick. */
function ensureMenuDropdowns() {
  try {
    // --- Admissions dropdown (guarded by the Admission Status row) ---
    const status = db
      .prepare("SELECT id FROM menus WHERE area='header' AND url LIKE '/apply#status%' LIMIT 1")
      .get();
    if (!status) {
      const adm = db
        .prepare("SELECT id FROM menus WHERE area='header' AND url='/admissions' AND parent_id IS NULL LIMIT 1")
        .get();
      if (adm) {
        const apply = db
          .prepare("SELECT id FROM menus WHERE area='header' AND url='/apply' AND parent_id IS NULL LIMIT 1")
          .get();
        if (apply) db.prepare("UPDATE menus SET parent_id = ? WHERE id = ?").run(adm.id, apply.id);
        db.prepare(
          "INSERT INTO menus(area, parent_id, label, url, position, status, target) VALUES ('header', ?, ?, ?, 11, 'active', '_self')"
        ).run(adm.id, "Admission Status", "/apply#status");
        console.log("Menus: Admissions dropdown ensured (Apply Online + Admission Status nested)");
      }
    }

    // --- Gallery dropdown (only while Videos is still top-level) ---
    const gallery = db
      .prepare("SELECT id FROM menus WHERE area='header' AND url='/gallery' AND parent_id IS NULL LIMIT 1")
      .get();
    const videos = db
      .prepare("SELECT id FROM menus WHERE area='header' AND url='/videos' AND parent_id IS NULL LIMIT 1")
      .get();
    if (gallery && videos) {
      db.prepare("UPDATE menus SET parent_id = ? WHERE id = ?").run(gallery.id, videos.id);
      console.log("Menus: Gallery dropdown ensured (Videos nested)");
    }

    // --- Academics dropdown (Departments + Faculty + Library) ---
    // Parent has no page of its own → url '#', which SiteHeader renders as a
    // toggle-only dropdown (no first item).
    const dep = db
      .prepare("SELECT id, position, parent_id FROM menus WHERE area='header' AND url='/departments' LIMIT 1")
      .get();
    if (dep) {
      let acadId;
      const existing = db
        .prepare("SELECT id FROM menus WHERE area='header' AND url = '#' AND label = 'Academics' LIMIT 1")
        .get();
      if (existing) {
        acadId = existing.id;
      } else {
        const r = db
          .prepare(
            "INSERT INTO menus(area, parent_id, label, url, position, status, target) VALUES ('header', NULL, 'Academics', '#', ?, 'active', '_self')"
          )
          .run(dep.position);
        acadId = Number(r.lastInsertRowid);
        console.log("Menus: Academics dropdown created");
      }
      const nest = [
        ["/departments", 1],
        ["/faculty", 2],
        ["/library", 3],
      ];
      for (const [url, pos] of nest) {
        const row = db
          .prepare("SELECT id, parent_id FROM menus WHERE area='header' AND url = ? LIMIT 1")
          .get(url);
        if (row && row.parent_id == null) {
          db.prepare("UPDATE menus SET parent_id = ?, position = ? WHERE id = ?").run(acadId, pos, row.id);
        }
      }
    }

    // --- Footer: Login is always the LAST tab ---
    const loginF = db
      .prepare("SELECT id, position FROM menus WHERE area='footer' AND url='/login' LIMIT 1")
      .get();
    if (loginF) {
      const maxPos = db
        .prepare("SELECT COALESCE(MAX(position), -1) AS p FROM menus WHERE area='footer'")
        .get().p;
      if (loginF.position < maxPos) {
        db.prepare("UPDATE menus SET position = ? WHERE id = ?").run(maxPos + 1, loginF.id);
        console.log("Menus: footer Login moved to last");
      }
    }
  } catch (e) {
    console.warn("Menus: dropdown migration skipped —", e.message);
  }
}

const already = db.prepare("SELECT COUNT(*) AS c FROM settings").get().c;
if (already > 0) {
  if (process.argv.includes("--force")) {
    console.log("--force: wiping existing data...");
    db.pragma("foreign_keys = OFF");
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
    db.exec("DELETE FROM sqlite_sequence WHERE name IN (" + tables.map((t) => `'${t.name}'`).join(",") + ");");
    for (const t of tables.reverse()) db.exec(`DELETE FROM "${t.name}";`);
    db.pragma("foreign_keys = ON");
  } else {
    ensureMenuDropdowns();
    console.log("Database already seeded. Use --force to re-seed.");
    process.exit(0);
  }
}

const seedDir = path.join(UPLOAD_DIR, "seed");
fs.mkdirSync(seedDir, { recursive: true });

/* ---------- copy existing site assets into uploads ---------- */
const assets = ["logo.png", "campus.jpg", "assembly.jpg", "sports.jpg", "awards.jpg", "admission-poster.jpg"];
for (const a of assets) {
  const src = path.join(ROOT, "src", "assets", a);
  const dst = path.join(seedDir, a);
  if (fs.existsSync(src) && !fs.existsSync(dst)) fs.copyFileSync(src, dst);
}
const up = (f) => `/uploads/seed/${f}`;

/* ============================================================
 * 1. SITE SETTINGS (school identity, contact, social, SEO)
 * ============================================================ */
const settings = {
  school_name: "Jamia Miftahul Qura'an Husainniya",
  school_tagline: "HUSAINNIYA · EST. 2022",
  school_address: "Hussainpur Kalan, Uttar Pradesh 251309, India",
  school_phone: "9458625149",
  school_whatsapp: "919458625149",
  school_email: "info@jamiamiftahul.edu",
  school_facebook: "https://www.facebook.com/profile.php?id=61582547049578",
  school_instagram: "",
  school_youtube: "",
  school_twitter: "",
  logo_path: up("logo.png"),
  favicon_path: "/favicon.ico",
  map_embed: "https://www.google.com/maps?q=Hussainpur+Kalan+Uttar+Pradesh+251309&output=embed",
  footer_tagline:
    "A premier Islamic educational institution for girls, established 2022. Nurturing knowledge, faith, and excellence.",
  footer_quote: "\"And say: My Lord, increase me in knowledge.\" — Qur'an 20:114",
  meta_title: "Jamia Miftahul Qura'an Husainniya — Premier Islamic Girls Institution",
  meta_description:
    "A premier Islamic educational institution for girls in Hussainpur Kalan, UP. Hifz, Alimiyyah, modern education, and Islamic values since 2022.",
  admission_requirements:
    "Birth certificate · Previous marksheet · Transfer certificate (if applicable) · 4 passport photos · Aadhaar card copy",
  admit_instructions:
    "1. Reach the examination hall 30 minutes before the exam starts.\n2. Carry this admit card and school ID card.\n3. Electronic devices are strictly prohibited.\n4. No candidate shall be allowed without an admit card.",
  principal_name: "Principal",
  director_name: "Director's Office",
  currency_symbol: "Rs.",
  school_bank_details: "",
  sms_provider: "",
  sms_api_key: "",
  sms_sender: "",
  email_from: "info@jamiamiftahul.edu",
  whatsapp_api_key: "",
};
for (const [k, v] of Object.entries(settings)) setSetting(k, v);

/* ============================================================
 * 2. MENUS (header + footer) — from SiteHeader / SiteFooter
 * ============================================================ */
const headerNav = [
  ["/", "Home"], ["/about", "About"], ["/departments", "Departments"],
  ["/admissions", "Admissions"], ["/notices", "Notices"], ["/gallery", "Gallery"],
  ["/videos", "Videos"], ["/library", "Library"], ["/faculty", "Faculty"],
  ["/contact", "Contact"], ["/apply", "Apply Online"],
];
headerNav.forEach(([url, label], i) => {
  db.prepare("INSERT INTO menus(area, label, url, position, status) VALUES ('header',?,?,?,'active')").run(label, url, i);
});
const footerNav = [
  ["/about", "About"], ["/departments", "Departments"], ["/admissions", "Admissions"],
  ["/notices", "Notices"], ["/gallery", "Gallery"], ["/contact", "Contact"],
  ["/login", "Login"], ["/apply", "Apply Online"],
];
footerNav.forEach(([url, label], i) => {
  db.prepare("INSERT INTO menus(area, label, url, position, status) VALUES ('footer',?,?,?,'active')").run(label, url, i);
});

/* ============================================================
 * 3. PAGES (About / History / Mission / Vision / Infrastructure)
 * ============================================================ */
const pages = [
  {
    slug: "about",
    title: "About Our Jamia",
    subtitle: "A premier girls Islamic institution dedicated to authentic learning and modern excellence.",
    meta_title: "About — Jamia Miftahul Qura'an Husainniya",
    meta_desc: "Established 2022 in Hussainpur Kalan, UP. Premier Islamic girls institution with award-winning programs.",
    content: JSON.stringify([
      {
        title: "Our Story",
        content:
          "Founded in 2022 in Hussainpur Kalan, Muzaffarnagar, Jamia Miftahul Qura'an Husainniya has rapidly grown into one of the most respected girls Islamic institutions in Uttar Pradesh and neighboring states. Our blend of authentic Islamic scholarship and modern academics has produced a generation of confident, knowledgeable young women.\n\nWith 2200+ seats, fully free education, and instruction across Arabic, English, Hindi, and Urdu mediums, the Jamia continues to set new standards for girls Islamic education in the region.",
        image: up("campus.jpg"),
      },
      {
        title: "Mission",
        content: "Cultivate Qur'anic knowledge and modern skills in equal measure.",
      },
      {
        title: "Vision",
        content: "Raise righteous, educated women who serve their families and Ummah.",
      },
      { title: "Values", content: "Discipline, integrity, compassion, and excellence." },
      { title: "Community", content: "A safe, nurturing sisterhood of learners and teachers." },
    ]),
  },
  {
    slug: "history",
    title: "Our History",
    subtitle: "From a humble beginning in 2022 to one of the region's leading girls institutions.",
    meta_title: "History — Jamia Miftahul Qura'an Husainniya",
    meta_desc: "The story of Jamia Miftahul Qura'an Husainniya, established 2022 in Hussainpur Kalan, Muzaffarnagar.",
    content: JSON.stringify([
      {
        title: "Establishment",
        content:
          "Jamia Miftahul Qura'an Husainniya was established in 2022 in Hussainpur Kalan, Uttar Pradesh, with a clear vision: to provide girls with authentic Islamic education alongside modern academics — completely free of cost.\n\nWithin a short period, the Jamia became one of the best girls Jamias in Muzaffarnagar and nearby states, welcoming students from across the region into its Hifz, Nazirah, Alimiyyah, and modern education programs.",
      },
      {
        title: "Milestones",
        content:
          "2022 — Foundation and first admissions\n2023 — Departments expanded to nine programs\n2024 — Award ceremonies and sports achievements\n2025 — Upgraded computer lab with 40 systems\n2026 — 2200+ seat capacity and premium hostel facilities",
      },
    ]),
  },
  {
    slug: "mission",
    title: "Our Mission",
    subtitle: "Rooted in the Qur'an and Sunnah, equipped for the world.",
    meta_title: "Mission — Jamia Miftahul Qura'an Husainniya",
    meta_desc: "Our mission: cultivate Qur'anic knowledge and modern skills in equal measure.",
    content: JSON.stringify([
      {
        title: "Mission Statement",
        content:
          "To cultivate Qur'anic knowledge and modern skills in equal measure — raising a generation of righteous, knowledgeable, and confident young women rooted in the Qur'an and Sunnah, equipped for the world, and ready to serve their families, communities, and the Ummah.",
      },
      { title: "Our Commitment", content: "Fully free education · Safe environment · Experienced female faculty · Holistic growth." },
    ]),
  },
  {
    slug: "vision",
    title: "Our Vision",
    subtitle: "Raise righteous, educated women who serve their families and Ummah.",
    meta_title: "Vision — Jamia Miftahul Qura'an Husainniya",
    meta_desc: "Our vision: righteous, educated women who serve their families and Ummah.",
    content: JSON.stringify([
      {
        title: "Vision Statement",
        content:
          "To be the most trusted and excellent girls Islamic educational institution in the region — a place where deen and dunya meet, where every student graduates with confidence, character, and a deep connection to her faith.",
      },
    ]),
  },
  {
    slug: "infrastructure",
    title: "Infrastructure & Facilities",
    subtitle: "Modern, safe, and purpose-built campus for girls education.",
    meta_title: "Infrastructure — Jamia Miftahul Qura'an Husainniya",
    meta_desc: "Spacious classrooms, libraries, computer labs, sports and premium hostel facilities.",
    content: JSON.stringify([
      {
        title: "Our Campus",
        content:
          "The Jamia offers spacious classrooms and a dedicated girls-only campus with 24/7 supervision, a well-stocked library, upgraded computer lab with 40 new systems, English speaking lab, sports grounds, and premium VIP hostel accommodation.",
        image: up("campus.jpg"),
      },
      { title: "Hostel", content: "Premium VIP hostel accommodation with female wardens and round-the-clock care." },
      { title: "Labs & Library", content: "Computer lab with 40 systems, English speaking lab, and a growing digital & physical library." },
    ]),
  },
  {
    slug: "admissions-page",
    title: "Admissions 2026–2027",
    subtitle: "2200 seats available · Fully free education · Apply today.",
    meta_title: "Admissions 2026-2027 — Jamia Miftahul Qura'an Husainniya",
    meta_desc: "Admissions Open for 2026-2027. 2200 seats, fully free education for girls. Call 9458625149.",
    content: JSON.stringify([
      {
        title: "Why Apply?",
        content: [
          "Fully free Islamic and modern education",
          "Premium VIP hostel accommodation",
          "Female teaching and support staff",
          "Spacious classrooms and dedicated girls campus",
          "Computer and English speaking labs",
          "Primary education (Play to Class 5)",
          "Daily Islamic and moral training",
          "Award-winning learning environment",
        ].join("\n"),
      },
      {
        title: "Application Process",
        content:
          "1. Contact us via call or WhatsApp to express interest.\n2. Receive the application form and document checklist.\n3. Submit completed form with required documents.\n4. Attend the orientation and interview session.\n5. Receive admission confirmation and welcome kit.",
      },
    ]),
  },
];
for (const p of pages) {
  const exists = db.prepare("SELECT id FROM pages WHERE slug=?").get(p.slug);
  if (exists) {
    db.prepare("UPDATE pages SET title=?, subtitle=?, content=?, meta_title=?, meta_desc=? WHERE slug=?").run(
      p.title, p.subtitle, p.content, p.meta_title, p.meta_desc, p.slug
    );
  } else {
    db.prepare("INSERT INTO pages(slug, title, subtitle, content, meta_title, meta_desc) VALUES (?,?,?,?,?,?)").run(
      p.slug, p.title, p.subtitle, p.content, p.meta_title, p.meta_desc
    );
  }
}

/* ============================================================
 * 4. HOMEPAGE SLIDERS / BANNERS
 * ============================================================ */
db.prepare(
  `INSERT INTO sliders(title, subtitle, badge, image, btn_label, btn_url, position) VALUES (?,?,?,?,?,?,0)`
).run(
  "Nurturing Knowledge, Faith & Excellence",
  "Jamia Miftahul Qura'an Husainniya — a premier girls Islamic educational institution combining authentic deen with modern academics.",
  "Established 2022 · Award-Winning Institution",
  up("campus.jpg"), "Apply Now", "/apply"
);
db.prepare(
  `INSERT INTO sliders(title, subtitle, badge, image, btn_label, btn_url, position) VALUES (?,?,?,?,?,?,1)`
).run(
  "2026–2027 Admission Open",
  "2200 seats available · Fully free education · Arabic, English, Hindi & Urdu mediums · Premium hostel facilities.",
  "Admissions Open",
  up("admission-poster.jpg"), "Enroll Now", "/apply"
);

/* ============================================================
 * 5. DEPARTMENTS / COURSES (9 from site)
 * ============================================================ */
const courses = [
  ["Hifz-ul-Quran", "Complete memorization with Tajweed mastery.", "Complete memorization of the Holy Qur'an with proper Tajweed under expert female hafizahs.", "book"],
  ["Nazirah Quran", "Fluent recitation with proper articulation.", "Foundational fluent recitation with articulation and rules of Tajweed.", "book"],
  ["Alimiyyah", "Advanced Islamic scholarship program.", "Advanced Islamic scholarship covering Tafsir, Hadith, Fiqh, and classical Arabic.", "graduation"],
  ["Fazilat", "Highest tier of Islamic specialization.", "Highest specialization in Islamic sciences for aspiring scholars and teachers.", "award"],
  ["Arabic Language", "Classical & modern Arabic proficiency.", "Classical and modern Arabic — grammar, literature, and conversation.", "sparkles"],
  ["Urdu Language", "Literature, grammar, and composition.", "Literature, grammar, composition, and fluent expression.", "sparkles"],
  ["Hindi Language", "Reading, writing, and conversation.", "Reading, writing, and conversational proficiency.", "sparkles"],
  ["English Language", "Communication and academic English.", "Academic and communicative English for modern needs.", "sparkles"],
  ["Computer Education", "Modern digital literacy and skills.", "Digital literacy, productivity, and modern technology skills.", "graduation"],
];
courses.forEach(([name, short_desc, long_desc, icon], i) => {
  db.prepare("INSERT INTO courses(name, short_desc, long_desc, icon, position) VALUES (?,?,?,?,?)").run(name, short_desc, long_desc, icon, i);
});

/* ============================================================
 * 6. WHY-CHOOSE-US FEATURES
 * ============================================================ */
const features = [
  ["Safe Environment", "Secure, dedicated girls-only campus with 24/7 supervision.", "shield"],
  ["Experienced Faculty", "Qualified female teachers and Islamic scholars.", "users"],
  ["Islamic Values", "Deep grounding in Qur'an, Sunnah, and Akhlaq.", "book"],
  ["Excellence Awards", "Multiple recognitions for academic distinction.", "award"],
  ["Modern Facilities", "Libraries, computer labs, sports, and hostels.", "graduation"],
  ["Holistic Growth", "Balanced focus on spiritual and worldly knowledge.", "sparkles"],
];
features.forEach(([t, d, icon], i) => {
  db.prepare("INSERT INTO features(title, description, icon, position) VALUES (?,?,?,?)").run(t, d, icon, i);
});

/* ============================================================
 * 7. SITE STATS
 * ============================================================ */
const stats = [
  ["Student Seats", "2200+", "users"], ["Departments", "9", "book"],
  ["Established", "2022", "calendar"], ["Free Education", "100%", "award"],
];
stats.forEach(([label, value, icon], i) => {
  db.prepare("INSERT INTO site_stats(label, value, icon, position) VALUES (?,?,?,?)").run(label, value, icon, i);
});

/* ============================================================
 * 8. DIRECTOR MESSAGE
 * ============================================================ */
db.prepare("INSERT INTO messages(type, name, designation, content, image, position) VALUES ('director',?,?,?,?,0)").run(
  "Director's Office",
  "Director & Senior Scholar",
  "\"Bismillah. At Jamia Miftahul Qura'an Husainniya, we believe true education shapes both the mind and the soul. Our mission is to raise a generation of righteous, knowledgeable, and confident young women — rooted in the Qur'an and Sunnah, equipped for the world.\"\n\nWe invite parents and students to join a community where Islamic values, academic excellence, and personal growth come together with care and discipline.",
  up("assembly.jpg")
);

/* ============================================================
 * 9. NOTICES (from notice board page)
 * ============================================================ */
const notices = [
  ["Nov 15, 2026", "Admissions Open 2026–2027", "Admission", "Applications are now being accepted for the 2026-27 academic session. 2200 seats available across all departments."],
  ["Oct 28, 2026", "Annual Hifz Examination Schedule", "Exam", "Hifz-ul-Quran annual examinations will commence from November 5th. Detailed schedule published in classrooms."],
  ["Sep 12, 2026", "Quarterly Results Available", "Result", "First quarter results for all departments are now available. Parents may collect from the administration office."],
  ["Aug 22, 2026", "Parent–Teacher Meeting", "Event", "PTM scheduled for August 30th at 10 AM. All parents are requested to attend."],
  ["Jul 10, 2026", "Summer Workshop on Tajweed", "Workshop", "Two-week intensive Tajweed workshop for students of Hifz and Nazirah departments."],
  ["Jun 5, 2026", "New Computer Lab Inauguration", "Update", "Our upgraded computer lab with 40 new systems has been inaugurated."],
];
const iso = (d) => {
  const m = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
  const [mon, day, year] = d.replace(",", "").split(/\s+/);
  return `${year}-${m[mon]}-${String(day).padStart(2, "0")}`;
};
notices.forEach(([date, title, tag, content]) => {
  db.prepare("INSERT INTO notices(title, tag, content, published_on) VALUES (?,?,?,?)").run(title, tag, content, iso(date));
});

/* ============================================================
 * 10. EVENTS
 * ============================================================ */
db.prepare("INSERT INTO events(title, description, starts_on, location) VALUES (?,?,?,?)").run(
  "Admissions Deadline 2026-27", "Last date to submit online and offline admission applications.", "2027-03-31", "Admission Office"
);
db.prepare("INSERT INTO events(title, description, starts_on, location) VALUES (?,?,?,?)").run(
  "Annual Exam Results Declaration", "Half-yearly examination results published on dashboards.", "2027-01-20", "Online Dashboard"
);

/* ============================================================
 * 11. GALLERY IMAGES (site pattern)
 * ============================================================ */
const gallery = [
  ["Campus", "Jamia Campus Building", "campus.jpg"], ["Assembly", "Morning Assembly", "assembly.jpg"],
  ["Sports", "Sports Day", "sports.jpg"], ["Awards", "Award Ceremony", "awards.jpg"],
  ["Admissions", "Admission Poster 2026-27", "admission-poster.jpg"], ["Campus", "Campus Green View", "campus.jpg"],
  ["Assembly", "Student Parade", "assembly.jpg"], ["Sports", "Athletic Events", "sports.jpg"],
  ["Awards", "Top Performers Honoured", "awards.jpg"], ["Campus", "Main Building", "campus.jpg"],
  ["Admissions", "Admissions Open", "admission-poster.jpg"], ["Assembly", "Director Address", "assembly.jpg"],
];
gallery.forEach(([album, title, file], i) => {
  db.prepare("INSERT INTO gallery_images(album, title, path, position) VALUES (?,?,?,?)").run(album, title, up(file), i);
});

/* ============================================================
 * 12. VIDEO GALLERY (YouTube-style entries)
 * ============================================================ */
const videos = [
  ["Annual Assembly Highlights", "Director's address and student parade.", "assembly.jpg", "https://www.youtube.com/watch?v=1"],
  ["Award Ceremony 2024", "Honoring our top performers.", "awards.jpg", "https://www.youtube.com/watch?v=2"],
  ["Sports Day Memories", "Volleyball, cricket, and athletic events.", "sports.jpg", "https://www.youtube.com/watch?v=3"],
  ["Campus Virtual Tour", "A walk through our facilities.", "campus.jpg", "https://www.youtube.com/watch?v=4"],
];
videos.forEach(([title, description, file, url], i) => {
  db.prepare("INSERT INTO gallery_videos(title, description, url, thumb, position) VALUES (?,?,?,?,?)").run(title, description, url, up(file), i);
});

/* ============================================================
 * 13. TESTIMONIALS
 * ============================================================ */
const testimonials = [
  ["Parent of a Hifz Student", "Parent", "The discipline and Islamic environment here are unmatched. My daughter has flourished academically and spiritually.", 5],
  ["Alumni 2024", "Alumna", "Jamia gave me both deen and dunya. The teachers truly care and the facilities are excellent.", 5],
  ["Local Community Leader", "Community", "One of the most trustworthy girls institutions in the region. Highly recommended for serious Islamic education.", 5],
];
testimonials.forEach(([name, role, content, rating], i) => {
  db.prepare("INSERT INTO testimonials(name, role, content, rating, position) VALUES (?,?,?,?,?)").run(name, role, content, rating, i);
});

/* ============================================================
 * 14. FACILITIES (Why-apply list)
 * ============================================================ */
const facilities = [
  ["Fully Free Education", "Islamic and modern education completely free of tuition.", "gift"],
  ["Premium Hostel", "VIP hostel accommodation for outstation students.", "home"],
  ["Female Staff", "All-female teaching and support staff.", "users"],
  ["Girls Campus", "Spacious classrooms in a dedicated girls-only campus.", "shield"],
  ["Computer & English Labs", "Computer lab with 40 systems and English speaking lab.", "monitor"],
  ["Primary Education", "Play to Class 5 primary education.", "book"],
  ["Islamic Training", "Daily Islamic and moral training.", "moon"],
  ["Award-Winning Environment", "Recognized excellence in academics and activities.", "award"],
];
facilities.forEach(([title, description, icon], i) => {
  db.prepare("INSERT INTO facilities(title, description, icon, position) VALUES (?,?,?,?)").run(title, description, icon, i);
});

/* ============================================================
 * 15. DIGITAL LIBRARY (publications) + generated sample PDFs
 * ============================================================ */
function makePdf(filePath, title, lines) {
  // write a minimal valid single-page PDF manually (no external deps)
  const esc = (s) => String(s).replace(/[^\x20-\x7E]/g, "-").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  let content = "BT /F1 14 Tf 60 780 Td (" + esc(title) + ") Tj ET\n";
  let y = 750;
  for (const l of lines) {
    content += "BT /F1 10 Tf 60 " + y + " Td (" + esc(l) + ") Tj ET\n";
    y -= 16;
  }
  const objs = [];
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[2] = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>";
  objs[3] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>";
  objs[4] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  objs[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  for (let i = 1; i <= 5; i++) {
    offsets[i] = pdf.length;
    pdf += `${i} 0 obj\n${objs[i]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n`;
  for (let i = 1; i <= 5; i++) pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, pdf, "latin1");
}

const libraryItems = [
  ["Annual Magazine 2024", "Featured stories, results, and student work.", "Publication", 12],
  ["Curriculum Handbook", "Complete academic curriculum across departments.", "Curriculum", 4],
  ["Hifz Syllabus Guide", "Year-wise memorization plan and assessment.", "Syllabus", 2],
  ["Islamic Studies Reader", "Selected readings in Tafsir and Hadith.", "Studies", 8],
  ["Arabic Grammar Primer", "Foundational Arabic morphology and syntax.", "Language", 5],
  ["Admission Brochure", "Programs, fees structure, and facilities.", "Admissions", 3],
];
for (const [title, description, category, size] of libraryItems) {
  const fname = crypto.randomBytes(8).toString("hex") + ".pdf";
  makePdf(path.join(UPLOAD_DIR, "library", fname), title, [
    title,
    "",
    description,
    "",
    "Jamia Miftahul Qura'an Husainniya — Hussainpur Kalan, UP 251309",
    "Phone: 9458625149",
    "",
    "This is an official digital publication of the Jamia.",
    "Visit the campus library for the complete collection.",
  ]);
  db.prepare("INSERT INTO digital_library(title, description, category, file_path, file_size) VALUES (?,?,?,?,?)").run(
    title, description, category, `/uploads/library/${fname}`, `PDF · ${size} MB`
  );
}

/* ============================================================
 * 16. IMPORTANT LINKS
 * ============================================================ */
db.prepare("INSERT INTO important_links(label, url, position) VALUES (?,?,0)").run("Apply Online Admission", "/apply");
db.prepare("INSERT INTO important_links(label, url, position) VALUES (?,?,1)").run("Check Application Status", "/apply#status");
db.prepare("INSERT INTO important_links(label, url, position) VALUES (?,?,2)").run("Facebook Page", settings.school_facebook);

/* ============================================================
 * 17. ACADEMIC SESSIONS / CLASSES / SECTIONS / SUBJECTS
 * ============================================================ */
db.prepare("INSERT INTO academic_sessions(name, start_date, end_date, is_current, status) VALUES ('2025-26','2025-04-01','2026-03-31',0,'archived')").run();
const curSess = db.prepare("INSERT INTO academic_sessions(name, start_date, end_date, is_current, status) VALUES ('2026-27','2026-04-01','2027-03-31',1,'active')").run().lastInsertRowid;

const classDefs = [
  ["Play", "pre_primary"], ["Nursery", "pre_primary"], ["LKG", "pre_primary"], ["UKG", "pre_primary"],
  ["Class 1", "primary"], ["Class 2", "primary"], ["Class 3", "primary"], ["Class 4", "primary"], ["Class 5", "primary"],
  ["Hifz", "deeni"], ["Nazirah", "deeni"], ["Alimiyyah", "secondary"], ["Fazilat", "secondary"],
];
const classIds = {};
classDefs.forEach(([name, level], i) => {
  classIds[name] = db.prepare("INSERT INTO classes(name, level, position) VALUES (?,?,?)").run(name, level, i).lastInsertRowid;
});
const sectionIds = {};
for (const name of Object.keys(classIds)) {
  const secA = db.prepare("INSERT INTO sections(class_id, name, capacity) VALUES (?,?,40)").run(classIds[name], "A").lastInsertRowid;
  sectionIds[`${name}:A`] = secA;
  if (["Class 1", "Class 2", "Class 3", "Hifz"].includes(name)) {
    sectionIds[`${name}:B`] = db.prepare("INSERT INTO sections(class_id, name, capacity) VALUES (?,?,40)").run(classIds[name], "B").lastInsertRowid;
  }
}

const subjectDefs = [
  ["Quran & Hifz", "QUR", "deeni"], ["Tajweed", "TJW", "deeni"], ["Nazirah", "NZR", "deeni"],
  ["Tafsir", "TFS", "deeni"], ["Hadith", "HDT", "deeni"], ["Fiqh", "FQH", "deeni"],
  ["Arabic", "ARB", "theory"], ["Urdu", "URD", "theory"], ["Hindi", "HIN", "theory"],
  ["English", "ENG", "theory"], ["Mathematics", "MTH", "theory"], ["Science", "SCI", "theory"],
  ["Social Studies", "SST", "theory"], ["Computer", "CMP", "practical"], ["Islamic Studies", "ISL", "deeni"],
];
const subjectIds = {};
subjectDefs.forEach(([name, code, type], i) => {
  subjectIds[name] = db.prepare("INSERT INTO subjects(name, code, type, position) VALUES (?,?,?,?)").run(name, code, type, i).lastInsertRowid;
});

/* ============================================================
 * 18. STAFF (Faculty page profiles + extras)
 * ============================================================ */
const staffDefs = [
  ["Mufti Abdul Hamid", "Director & Senior Scholar", "Administration", "Leading the academic vision of the Jamia.", 35000],
  ["Hafizah Amina Begum", "Head, Hifz Department", "Hifz", "30+ years of Hifz teaching expertise.", 28000],
  ["Maulana Rizwan Ahmed", "Head, Alimiyyah Program", "Academic", "Specialist in Tafsir and classical sciences.", 30000],
  ["Ustazah Khadija Noor", "Head, Arabic Language", "Languages", "Modern and classical Arabic instruction.", 25000],
  ["Ms. Farhana Sheikh", "Principal", "Administration", "Oversees English, Hindi, and Computer Education.", 32000],
  ["Sister Salma Rahman", "Student Affairs", "Welfare", "Hostel, welfare, and discipline oversight.", 22000],
  ["Ms. Zainab Khan", "Teacher — Modern Studies", "Academic", "Mathematics and Science", 24000],
  ["Ms. Rabia Siddiqui", "Teacher — Primary", "Academic", "Primary section class teacher", 22000],
];
const staffIds = [];
staffDefs.forEach(([name, designation, department, notes, salary], i) => {
  const empId = "EMP-" + String(i + 1).padStart(4, "0");
  const id = db
    .prepare(
      `INSERT INTO staff(employee_id, name, gender, phone, email, department, designation, qualification, join_date, base_salary, status, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?, 'active', ?)`
    )
    .run(
      empId, name, i === 0 || i === 2 ? "Male" : "Female",
      "945862514" + String(10 + i), `staff${i + 1}@jamiamiftahul.edu`,
      department, designation, "M.A. / Islamic Studies", `2022-04-${String(1 + i).padStart(2, "0")}`, salary, notes
    ).lastInsertRowid;
  staffIds.push(id);
});

/* class teachers */
db.prepare("UPDATE sections SET class_teacher_id = ? WHERE class_id = ? AND name='A'").run(staffIds[7], classIds["Class 1"]);
db.prepare("UPDATE sections SET class_teacher_id = ? WHERE class_id = ? AND name='A'").run(staffIds[6], classIds["Class 2"]);
db.prepare("UPDATE sections SET class_teacher_id = ? WHERE class_id = ? AND name='A'").run(staffIds[1], classIds["Hifz"]);
db.prepare("UPDATE sections SET class_teacher_id = ? WHERE class_id = ? AND name='A'").run(staffIds[3], classIds["Alimiyyah"]);

/* class-subject allocations */
function alloc(className, subjectNames, teacherIdx = 7) {
  for (const sn of subjectNames) {
    db.prepare("INSERT OR IGNORE INTO class_subjects(class_id, subject_id, teacher_id) VALUES (?,?,?)").run(
      classIds[className], subjectIds[sn], staffIds[teacherIdx]
    );
  }
}
alloc("Class 1", ["Mathematics", "English", "Urdu", "Hindi", "Science", "Islamic Studies"], 7);
alloc("Class 2", ["Mathematics", "English", "Urdu", "Hindi", "Science", "Islamic Studies"], 6);
alloc("Class 3", ["Mathematics", "English", "Urdu", "Science", "Islamic Studies"], 6);
alloc("Class 4", ["Mathematics", "English", "Urdu", "Science", "Islamic Studies"], 4);
alloc("Class 5", ["Mathematics", "English", "Urdu", "Science", "Computer"], 4);
alloc("Hifz", ["Quran & Hifz", "Tajweed", "Nazirah", "Arabic"], 1);
alloc("Nazirah", ["Nazirah", "Tajweed", "Quran & Hifz"], 1);
alloc("Alimiyyah", ["Tafsir", "Hadith", "Fiqh", "Arabic"], 2);
alloc("Fazilat", ["Tafsir", "Hadith", "Fiqh", "Arabic"], 2);

/* ============================================================
 * 19. STUDENTS + GUARDIANS (24 demo students)
 * ============================================================ */
const studentDefs = [
  ["Ayesha", "Fatima", "Class 1", "A", "Female", "2018-05-12", "Rahim Khan", "9876543210"],
  ["Zainab", "Ali", "Class 1", "B", "Female", "2018-03-22", "Mohammad Ali", "9876543211"],
  ["Maryam", "Hassan", "Class 1", "A", "Female", "2018-07-01", "Hassan Raza", "9876543212"],
  ["Fatima", "Noor", "Class 2", "A", "Female", "2017-04-18", "Noor Ahmed", "9876543213"],
  ["Safia", "Khan", "Class 2", "A", "Female", "2017-09-09", "Imran Khan", "9876543214"],
  ["Ruqayya", "Siddiqui", "Class 2", "A", "Female", "2017-12-30", "Tanvir Siddiqui", "9876543215"],
  ["Hafsa", "Usman", "Class 3", "A", "Female", "2016-06-15", "Usman Ghani", "9876543216"],
  ["Khadija", "Basit", "Class 3", "A", "Female", "2016-02-25", "Basit Ali", "9876543217"],
  ["Sumayya", "Qureshi", "Class 3", "A", "Female", "2016-11-05", "Adnan Qureshi", "9876543218"],
  ["Iqra", "Malik", "Class 4", "A", "Female", "2015-08-20", "Sajid Malik", "9876543219"],
  ["Anisa", "Sheikh", "Class 4", "A", "Female", "2015-01-14", "Rashid Sheikh", "9876543220"],
  ["Mahnoor", "Akhtar", "Class 5", "A", "Female", "2014-10-02", "Javed Akhtar", "9876543221"],
  ["Laiba", "Aslam", "Class 5", "A", "Female", "2014-05-30", "Mohammad Aslam", "9876543222"],
  ["Hoorain", "Javed", "Class 5", "A", "Female", "2014-12-11", "Javed Iqbal", "9876543223"],
  ["Amatullah", "Rahman", "Hifz", "A", "Female", "2015-03-08", "Abdul Rahman", "9876543224"],
  ["Suhaila", "Ahmed", "Hifz", "B", "Female", "2015-07-27", "Saleem Ahmed", "9876543225"],
  ["Hasna", "Perveen", "Hifz", "A", "Female", "2015-11-19", "Shakeel Perveen", "9876543226"],
  ["Amina", "Bibi", "Hifz", "B", "Female", "2016-01-05", "Yusuf Ansari", "9876543227"],
  ["Noor", "Jahan", "Nazirah", "A", "Female", "2017-06-12", "Wahid Hussain", "9876543228"],
  ["Rabia", "Zahra", "Nazirah", "A", "Female", "2017-10-23", "Zahid Hussain", "9876543229"],
  ["Sidra", "Mubarak", "Alimiyyah", "A", "Female", "2012-09-17", "Mubarak Ali", "9876543230"],
  ["Tasnim", "Faisal", "Alimiyyah", "A", "Female", "2012-12-04", "Faisal Ahmad", "9876543231"],
  ["Bushra", "Kamal", "Fazilat", "A", "Female", "2011-05-28", "Kamal ud Din", "9876543232"],
  ["Nazia", "Sultana", "Fazilat", "A", "Female", "2011-08-13", "Rafiq Sultana", "9876543233"],
];
const studentIds = [];
const guardianIds = [];
studentDefs.forEach(([first, middle, className, sec, gender, dob, guardian, gphone], i) => {
  const admNo = "JMH/" + String(i + 1).padStart(4, "0");
  const id = db
    .prepare(
      `INSERT INTO students(admission_no, roll_no, first_name, middle_name, last_name, gender, dob, phone, address, city, state, pincode,
         session_id, class_id, section_id, admission_date, status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'active')`
    )
    .run(
      admNo, String(i + 1).padStart(2, "0"), first, middle, "Begum", gender, dob,
      "9" + String(876543210 + i).slice(0, 9), "Hussainpur Kalan", "Muzaffarnagar", "Uttar Pradesh", "251309",
      curSess, classIds[className], sectionIds[`${className}:${sec}`],
      i < 10 ? "2026-04-05" : "2026-04-10"
    ).lastInsertRowid;
  studentIds.push(id);
  const gid = db
    .prepare("INSERT INTO guardians(student_id, relation, name, phone, occupation, is_primary) VALUES (?,?,?,?,?,1)")
    .run(id, "Father", guardian, gphone, "Business").lastInsertRowid;
  guardianIds.push(gid);
  if (i === 0) {
    // mother as second guardian for first student
    db.prepare("INSERT INTO guardians(student_id, relation, name, phone, is_primary) VALUES (?,?,?,?,0)").run(id, "Mother", "Sara Bibi", "9876543201");
  }
});

/* ============================================================
 * 20. USERS / LOGINS (all roles)
 * ============================================================ */
function makeUser(role, username, password, display, refType, refId, email) {
  try {
    return db
      .prepare("INSERT INTO users(role, username, password_hash, display_name, email, ref_type, ref_id) VALUES (?,?,?,?,?,?,?)")
      .run(role, username, hashPassword(password), display, email || null, refType || null, refId || null).lastInsertRowid;
  } catch (e) {
    return null;
  }
}
const adminUser = makeUser("admin", "admin", "Admin@123", "Super Administrator", null, null, "admin@jamiamiftahul.edu");
makeUser("teacher", "teacher", "Teacher@123", "Hafizah Amina Begum", "staff", staffIds[1], "staff2@jamiamiftahul.edu");
makeUser("student", "student", "Student@123", `${studentDefs[0][0]} ${studentDefs[0][1]} Begum`, "student", studentIds[0]);
makeUser("parent", "parent", "Parent@123", "Rahim Khan", "guardian", guardianIds[0], "rahim@example.com");
makeUser("accountant", "accountant", "Account@123", "Accounts Office", null, null, "accounts@jamiamiftahul.edu");
makeUser("admission_staff", "admission", "Admission@123", "Admission Cell", null, null, "admissions@jamiamiftahul.edu");
makeUser("staff", "staff", "Staff@123", "Sister Salma Rahman", "staff", staffIds[5]);

/* ============================================================
 * 21. FEE STRUCTURES + ASSIGNMENTS + PAYMENTS
 * ============================================================ */
function makeFeeStructure(className, items) {
  const sid = db.prepare("INSERT INTO fee_structures(session_id, class_id, name) VALUES (?,?,?)").run(curSess, classIds[className], `${className} Standard Fees`).lastInsertRowid;
  const ins = db.prepare("INSERT INTO fee_structure_items(structure_id, head, amount, frequency, due_day) VALUES (?,?,?,?,?)");
  for (const [head, amount, frequency, due_day] of items) ins.run(sid, head, amount, frequency, due_day);
  return sid;
}
const stdItems = [
  ["Admission Fee", 1000, "one_time", 10],
  ["Examination Fee", 120, "quarterly", 5],
  ["Library Fee", 50, "yearly", 15],
  ["Monthly Development", 50, "monthly", 10],
];
const hostelItems = [...stdItems, ["Hostel Fee", 800, "monthly", 5]];
const transportItems = [...stdItems, ["Transport Fee", 300, "monthly", 5]];
const feeStructures = {
  "Class 1": makeFeeStructure("Class 1", stdItems),
  "Class 2": makeFeeStructure("Class 2", stdItems),
  "Class 3": makeFeeStructure("Class 3", stdItems),
  "Class 5": makeFeeStructure("Class 5", stdItems),
  "Hifz": makeFeeStructure("Hifz", hostelItems),
  "Nazirah": makeFeeStructure("Nazirah", transportItems),
  "Alimiyyah": makeFeeStructure("Alimiyyah", stdItems),
  "Fazilat": makeFeeStructure("Fazilat", stdItems),
};

function assignFee(studentIdx, structureKey, discount = 0) {
  const studentId = studentIds[studentIdx];
  const structureId = feeStructures[structureKey];
  const sfId = db.prepare("INSERT INTO student_fees(student_id, structure_id, session_id, discount_amount, status) VALUES (?,?,?,?, 'active')").run(studentId, structureId, curSess, discount).lastInsertRowid;
  const items = db.prepare("SELECT * FROM fee_structure_items WHERE structure_id=?").all(structureId);
  const now = new Date();
  const year = now.getFullYear(), month = now.getMonth();
  for (const it of items) {
    const mk = (dt) => db.prepare("INSERT INTO fee_instalments(student_fee_id, head, due_date, amount) VALUES (?,?,?,?)").run(sfId, it.head, dt.toISOString().slice(0, 10), it.amount);
    if (it.frequency === "one_time") mk(new Date(year, month, it.due_day));
    else if (it.frequency === "monthly") { for (let m = 0; m < 6; m++) mk(new Date(year, month + m, it.due_day)); }
    else if (it.frequency === "quarterly") { for (let q = 0; q < 2; q++) mk(new Date(year, month + q * 3, it.due_day)); }
    else if (it.frequency === "yearly") mk(new Date(year, month, it.due_day));
  }
  return sfId;
}
/* assign to first14 students across structures */
assignFee(0, "Class 1");
assignFee(1, "Class 1", 200);
assignFee(2, "Class 1");
assignFee(3, "Class 2");
assignFee(4, "Class 2");
assignFee(6, "Class 3");
assignFee(9, "Class 5");
assignFee(11, "Class 5");
assignFee(14, "Hifz", 500);
assignFee(15, "Hifz");
assignFee(18, "Nazirah");
assignFee(20, "Alimiyyah");
assignFee(22, "Fazilat");

/* make payments against some instalments */
function payFees(studentIdx, amount, mode, daysAgo) {
  const studentId = studentIds[studentIdx];
  const instalments = db
    .prepare(
      `SELECT i.* FROM fee_instalments i JOIN student_fees sf ON sf.id=i.student_fee_id
       WHERE sf.student_id=? AND i.status IN ('unpaid','partial') ORDER BY i.due_date LIMIT 10`
    )
    .all(studentId);
  let remaining = amount;
  const receiptNo = "RCP-" + String(db.prepare("SELECT COUNT(*) AS c FROM fee_payments").get().c + 1).padStart(5, "0");
  const paidOn = new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10);
  const pid = db.prepare("INSERT INTO fee_payments(receipt_no, student_id, amount, mode, paid_on, collected_by, status) VALUES (?,?,?,?,?,?, 'active')").run(receiptNo, studentId, amount, mode, paidOn, adminUser).lastInsertRowid;
  for (const inst of instalments) {
    if (remaining <= 0) break;
    const due = Math.max(0, inst.amount - inst.paid_amount);
    const pay = Math.min(due, remaining);
    if (pay <= 0) continue;
    db.prepare("INSERT INTO fee_payment_items(payment_id, instalment_id, head, amount) VALUES (?,?,?,?)").run(pid, inst.id, inst.head, pay);
    db.prepare("UPDATE fee_instalments SET paid_amount = paid_amount + ?, status = CASE WHEN paid_amount + ? >= amount THEN 'paid' ELSE 'partial' END WHERE id=?").run(pay, pay, inst.id);
    remaining -= pay;
  }
  return pid;
}
payFees(0, 1500, "cash", 40);
payFees(0, 1500, "upi", 10);
payFees(1, 1200, "cash", 25);
payFees(2, 800, "upi", 5);
payFees(3, 2000, "bank", 30);
payFees(6, 600, "cash", 15);
payFees(14, 3000, "bank", 20);
payFees(18, 500, "cash", 8);

/* ============================================================
 * 22. EXAMS + SCHEDULE + ROLL NOS + MARKS + PUBLISHED RESULT
 * ============================================================ */
const gradeScale = [
  [90, 100, "A+", 4.0], [80, 89.99, "A", 3.6], [70, 79.99, "B", 3.0],
  [60, 69.99, "C", 2.5], [50, 59.99, "D", 2.0], [40, 49.99, "E", 1.5], [0, 39.99, "F", 0],
];
for (const [mn, mx, g, p] of gradeScale) db.prepare("INSERT INTO grade_scale(min_pct, max_pct, grade, point) VALUES (?,?,?,?)").run(mn, mx, g, p);

function seedExam(name, type, status, classList) {
  const examId = db.prepare("INSERT INTO exams(session_id, name, type, start_date, end_date, status) VALUES (?,?,?,?,?,?)").run(
    curSess, name, type, "2026-08-10", "2026-08-20", status
  ).lastInsertRowid;
  const subjByClass = {
    "Class 1": ["Mathematics", "English", "Urdu", "Islamic Studies"],
    "Class 2": ["Mathematics", "English", "Urdu", "Islamic Studies"],
    "Hifz": ["Quran & Hifz", "Tajweed", "Arabic"],
    "Alimiyyah": ["Tafsir", "Hadith", "Arabic"],
    "Fazilat": ["Tafsir", "Hadith"],
    "Nazirah": ["Nazirah", "Tajweed"],
  };
  for (const cls of classList) {
    const subs = subjByClass[cls] || [];
    subs.forEach((sn, i) => {
      db.prepare(
        "INSERT INTO exam_subjects(exam_id, class_id, subject_id, exam_date, start_time, duration_min, max_marks, pass_marks) VALUES (?,?,?,?,?,?,?,?)"
      ).run(examId, classIds[cls], subjectIds[sn], `2026-08-${String(10 + i).padStart(2, "0")}`, "09:00", 120, 100, 35);
    });
    /* roll numbers */
    const students = db.prepare("SELECT id FROM students WHERE class_id=? AND status='active' ORDER BY roll_no").all(classIds[cls]);
    students.forEach((s, idx) => {
      db.prepare("INSERT OR IGNORE INTO exam_rollnos(exam_id, student_id, roll_no) VALUES (?,?,?)").run(examId, s.id, String(idx + 1).padStart(3, "0"));
    });
  }
  return examId;
}

/* published quarterly exam with full marks */
const qExam = seedExam("Quarterly Examination 2026-27", "quarterly", "published", ["Class 1", "Class 2", "Hifz", "Alimiyyah"]);
db.prepare("UPDATE exams SET published_on='2026-09-15' WHERE id=?").run(qExam);
const esRows = db.prepare("SELECT * FROM exam_subjects WHERE exam_id=?").all(qExam);
let markSeed = 0;
for (const es of esRows) {
  const students = db.prepare("SELECT id FROM students WHERE class_id=? AND status='active'").all(es.class_id);
  for (const s of students) {
    markSeed++;
    const base = 55 + ((markSeed * 17) % 40); // deterministic pseudo-random 55..94
    db.prepare("INSERT INTO marks(exam_subject_id, student_id, marks_obtained, status, entered_by, verified) VALUES (?,?,?,'appeared',?,1)").run(
      es.id, s.id, Math.min(base, es.max_marks), adminUser
    );
  }
}

/* scheduled half-yearly exam with partial marks (draft workflow) */
const hExam = seedExam("Half-Yearly Examination 2026-27", "half_yearly", "scheduled", ["Class 1", "Hifz"]);

/* upcoming annual (no schedule yet) */
db.prepare("INSERT INTO exams(session_id, name, type, start_date, end_date, status) VALUES (?,?,?,?,?, 'draft')").run(
  curSess, "Annual Examination 2026-27", "annual", "2027-02-15", "2027-03-05"
);

/* ============================================================
 * 23. ATTENDANCE (last 30 weekdays, mostly present)
 * ============================================================ */
const attStmt = db.prepare(
  "INSERT OR IGNORE INTO student_attendance(student_id, date, status, marked_by) VALUES (?,?,?,?)"
);
const presentStmt = attStmt;
for (let d = 30; d >= 1; d--) {
  const date = new Date(Date.now() - d * 86400000);
  const dow = date.getDay();
  if (dow === 0) continue; // no school Sunday
  const ds = date.toISOString().slice(0, 10);
  studentIds.forEach((sid, idx) => {
    let status = "present";
    if ((idx + d) % 11 === 0) status = "absent";
    else if ((idx + d) % 7 === 0) status = "late";
    presentStmt.run(sid, ds, status, adminUser);
  });
}
/* today's attendance */
const todayStr = new Date().toISOString().slice(0, 10);
studentIds.forEach((sid, idx) => {
  if (idx % 9 !== 0) attStmt.run(sid, todayStr, idx % 13 === 0 ? "late" : "present", adminUser);
});

/* staff attendance last 30 days */
const staffAtt = db.prepare("INSERT OR IGNORE INTO staff_attendance(staff_id, date, status, marked_by) VALUES (?,?,?,?)");
for (let d = 30; d >= 1; d--) {
  const date = new Date(Date.now() - d * 86400000);
  if (date.getDay() === 0) continue;
  const ds = date.toISOString().slice(0, 10);
  staffIds.forEach((st, idx) => {
    staffAtt.run(st, ds, (idx + d) % 15 === 0 ? "leave" : (idx + d) % 9 === 0 ? "late" : "present", adminUser);
  });
}

/* ============================================================
 * 24. TIMETABLE (Class 1 A + Hifz A)
 * ============================================================ */
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const periods = [
  ["08:00", "08:45"], ["08:45", "09:30"], ["09:30", "10:15"],
  ["10:30", "11:15"], ["11:15", "12:00"], ["12:00", "12:45"],
];
function seedTimetable(sectionId, classId, subjList, teacherId) {
  let p = 0;
  for (const day of days) {
    p = 0;
    for (const [start, end] of periods) {
      p++;
      const subj = subjList[(days.indexOf(day) + p) % subjList.length];
      db.prepare(
        "INSERT OR IGNORE INTO timetable(section_id, day, period_no, start_time, end_time, subject_id, teacher_id, room) VALUES (?,?,?,?,?,?,?,?)"
      ).run(sectionId, day, p, start, end, subjectIds[subj], teacherId, "Room " + (classId % 5 + 1));
    }
  }
}
seedTimetable(sectionIds["Class 1:A"], classIds["Class 1"], ["Mathematics", "English", "Urdu", "Science", "Islamic Studies", "Hindi"], staffIds[7]);
seedTimetable(sectionIds["Hifz:A"], classIds["Hifz"], ["Quran & Hifz", "Tajweed", "Arabic", "Nazirah"], staffIds[1]);

/* ============================================================
 * 25. HOMEWORK + STUDY MATERIALS
 * ============================================================ */
const hwDefs = [
  ["Class 1", "Mathematics", "Addition practice — worksheet 1", "Solve questions 1 to 20 from page 14.", "2026-12-28", staffIds[7]],
  ["Class 1", "Urdu", "خوشخطی مشق", "دو صفحہ مشق لکھ کر جمع کریں۔", "2026-12-29", staffIds[7]],
  ["Hifz", "Quran & Hifz", "Surah Luqman — memorize", "Memorize first 15 lines with Tajweed.", "2026-12-30", staffIds[1]],
  ["Hifz", "Tajweed", "Makharij practice", "Practice noon sakin & tanween rules.", "2027-01-02", staffIds[1]],
  ["Class 2", "Science", "Plant parts diagram", "Draw and label parts of a plant.", "2026-12-31", staffIds[6]],
];
hwDefs.forEach(([cls, subj, title, desc, due, teacher]) => {
  db.prepare("INSERT INTO homework(class_id, section_id, subject_id, teacher_id, title, description, due_date) VALUES (?,?,?,?,?,?,?)").run(
    classIds[cls], sectionIds[`${cls}:A`] || null, subjectIds[subj], teacher, title, desc, due
  );
});
const matDefs = [
  ["Class 1 Math Worksheet Pack", "Practice sheets for addition and subtraction.", "Class 1", "Mathematics"],
  ["Hifz Syllabus 2026-27", "Complete memorization schedule for the year.", "Hifz", "Quran & Hifz"],
  ["Arabic Grammar Notes", "Ism, Fi'il and Harf basics.", "Alimiyyah", "Arabic"],
  ["English Grammar Basics", "Parts of speech for primary students.", "Class 2", "English"],
];
matDefs.forEach(([title, desc, cls, subj]) => {
  db.prepare("INSERT INTO study_materials(title, description, class_id, subject_id, uploaded_by) VALUES (?,?,?,?,?)").run(
    title, desc, classIds[cls], subjectIds[subj], adminUser
  );
});

/* ============================================================
 * 26. LEAVES, PAYROLL, LIBRARY, TRANSPORT, HOSTEL, INVENTORY, FINANCE
 * ============================================================ */
db.prepare("INSERT INTO leaves(applicant_type, applicant_id, from_date, to_date, reason, status, decided_by, remarks) VALUES ('staff',?,?,?,?,'approved',?,'Approved')").run(
  staffIds[6], "2026-12-10", "2026-12-11", "Family function", adminUser
);
db.prepare("INSERT INTO leaves(applicant_type, applicant_id, from_date, to_date, reason) VALUES ('staff',?,?,?,?)").run(
  staffIds[7], "2027-01-05", "2027-01-06", "Medical check-up"
);

const periodId = db.prepare("INSERT OR IGNORE INTO payroll_periods(month, year) VALUES (?,?)").run(12, 2026).lastInsertRowid || db.prepare("SELECT id FROM payroll_periods WHERE month=12 AND year=2026").get().id;
staffIds.slice(0, 6).forEach((st) => {
  const sal = db.prepare("SELECT base_salary FROM staff WHERE id=?").get(st).base_salary;
  try {
    db.prepare(
      "INSERT INTO salary_payments(staff_id, period_id, basic, allowances, deductions, net, paid_on, method, receipt_no, paid_by) VALUES (?,?,?,?,?,?,?,?,?,?)"
    ).run(st, periodId, sal, 2000, 0, sal + 2000, "2026-12-01", "bank", "SAL-" + String(st).padStart(5, "0"), adminUser);
  } catch {}
});

const books = [
  ["Tafsir-e-Quran (Vol 1)", "Maulana Amin Ahsan Islahi", "Religion"],
  ["Sahih Bukhari (Urdu)", "Imam Bukhari", "Hadith"],
  ["Riyad-us-Saliheen", "Imam An-Nawawi", "Religion"],
  ["English Grammar in Use", "Raymond Murphy", "Language"],
  ["Mathematics — Class 5", "NCERT", "Academic"],
  ["Arabic Grammar (Madina)", "Dr. V. Abdur Rahim", "Language"],
  ["Urdu Digest", "Various", "Literature"],
  ["Computer Basics", "NCERT", "Technology"],
];
books.forEach(([title, author, category]) => {
  const id = db.prepare("INSERT INTO books(title, author, category, copies_total, copies_available) VALUES (?,?,?,?,?)").run(title, author, category, 3, 3).lastInsertRowid;
  return id;
});
const book1 = db.prepare("SELECT id FROM books LIMIT 1").get().id;
db.prepare("INSERT INTO book_issues(book_id, member_type, member_id, issued_on, due_on, status) VALUES (?, 'student', ?, date('now','-10 day'), date('now','+4 day'), 'issued')").run(book1, studentIds[0]);
const book2 = db.prepare("SELECT id FROM books LIMIT 1 OFFSET 1").get().id;
db.prepare("INSERT INTO book_issues(book_id, member_type, member_id, issued_on, due_on, status) VALUES (?, 'staff', ?, date('now','-5 day'), date('now','+9 day'), 'issued')").run(book2, staffIds[3]);

const route1 = db.prepare("INSERT INTO routes(name, vehicle_no, driver_name, driver_phone, stops, fare_monthly) VALUES (?,?,?,?,?,?)").run(
  "Muzaffarnagar City Route", "UP12-AB-4567", "Ramesh Kumar", "9876501111", "Hussainpur Kalan\nKankerkhera\nCivil Lines\nBus Stand", 300
).lastInsertRowid;
const route2 = db.prepare("INSERT INTO routes(name, vehicle_no, driver_name, driver_phone, stops, fare_monthly) VALUES (?,?,?,?,?,?)").run(
  "Shamli Road Route", "UP12-CD-8901", "Suresh Pal", "9876502222", "Hussainpur Kalan\nShamli Chungi\nJalalabad Road", 250
).lastInsertRowid;
db.prepare("INSERT INTO route_students(route_id, student_id, pickup_point) VALUES (?,?,?)").run(route1, studentIds[0], "Hussainpur Kalan");
db.prepare("INSERT INTO route_students(route_id, student_id, pickup_point) VALUES (?,?,?)").run(route1, studentIds[3], "Kankerkhera");
db.prepare("INSERT INTO route_students(route_id, student_id, pickup_point) VALUES (?,?,?)").run(route2, studentIds[14], "Hussainpur Kalan");

const room1 = db.prepare("INSERT INTO hostel_rooms(name, block, capacity) VALUES (?,?,?)").run("Room 101", "A", 4).lastInsertRowid;
const room2 = db.prepare("INSERT INTO hostel_rooms(name, block, capacity) VALUES (?,?,?)").run("Room 102", "A", 4).lastInsertRowid;
db.prepare("INSERT INTO hostel_allotments(room_id, student_id) VALUES (?,?)").run(room1, studentIds[14]);
db.prepare("INSERT INTO hostel_allotments(room_id, student_id) VALUES (?,?)").run(room1, studentIds[15]);
db.prepare("INSERT INTO hostel_allotments(room_id, student_id) VALUES (?,?)").run(room2, studentIds[20]);

const invDefs = [
  ["Whiteboard Markers", "Stationery", 60, "pcs", 15, 20],
  ["Projector", "Electronics", 3, "pcs", 1, 1],
  ["Cricket Bats", "Sports", 6, "pcs", 2, 2],
  ["Computers", "Electronics", 40, "pcs", 10, 8],
  ["Library Books (new)", "Library", 120, "pcs", 20, 15],
  ["Hostel Beds", "Furniture", 24, "pcs", 5, 4],
];
invDefs.forEach(([name, category, qty, unit, min, price]) => {
  db.prepare("INSERT INTO inventory_items(name, category, quantity, unit, unit_price, min_level) VALUES (?,?,?,?,?,?)").run(name, category, qty, unit, price, min);
});

db.prepare("INSERT INTO income_records(date, category, source, amount, mode) VALUES (date('now','-15 day'), 'Donation', 'Local Businessman', 25000, 'bank')").run();
db.prepare("INSERT INTO income_records(date, category, source, amount, mode) VALUES (date('now','-5 day'), 'Hostel Fee', 'Students', 8000, 'cash')").run();
db.prepare("INSERT INTO expense_records(date, category, vendor, amount, mode) VALUES (date('now','-10 day'), 'Electricity', 'UPPCL', 6500, 'upi')").run();
db.prepare("INSERT INTO expense_records(date, category, vendor, amount, mode) VALUES (date('now','-3 day'), 'Stationery', 'Local Market', 2200, 'cash')").run();
db.prepare("INSERT INTO expense_records(date, category, vendor, amount, mode) VALUES (date('now','-1 day'), 'Bus Fuel', 'Petrol Pump', 4000, 'cash')").run();

/* ============================================================
 * 27. ADMISSION APPLICATIONS (public apply flow demo)
 * ============================================================ */
const admSession = db.prepare("INSERT INTO admission_sessions(name, start_date, end_date, requirements, status) VALUES ('2026-27','2026-04-01','2027-03-31',?,'open')").run(settings.admission_requirements).lastInsertRowid;

function sampleDoc(appId, type) {
  const fname = crypto.randomBytes(8).toString("hex") + ".pdf";
  makePdf(path.join(UPLOAD_DIR, "docs", fname), type, [
    type + " (Sample Document)",
    "",
    "Application supporting document.",
    "Jamia Miftahul Qura'an Husainniya — Hussainpur Kalan, UP 251309",
  ]);
  db.prepare("INSERT INTO application_documents(application_id, doc_type, file_path) VALUES (?,?,?)").run(appId, type, `/uploads/docs/${fname}`);
}
function addApp(status, name, father, phone, cls, extra = {}) {
  const appNo = "APP-" + String(db.prepare("SELECT COUNT(*) AS c FROM admission_applications").get().c + 1).padStart(5, "0");
  const id = db
    .prepare(
      `INSERT INTO admission_applications(app_no, session_id, class_applied, student_name, gender, dob, father_name, mother_name,
         guardian_phone, phone, address, previous_school, status, review_notes, reviewed_by, reviewed_at, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))`
    )
    .run(
      appNo, admSession, classIds[cls], name, "Female", extra.dob || "2018-01-01", father, extra.mother || null,
      phone, phone, "Hussainpur Kalan, Muzaffarnagar", extra.prev || null, status,
      extra.notes || null, status === "submitted" ? null : adminUser, status === "submitted" ? null : "2026-12-20 10:00:00"
    ).lastInsertRowid;
  sampleDoc(id, "Birth Certificate");
  sampleDoc(id, "Previous Marksheet");
  db.prepare("INSERT INTO application_status_history(application_id, status, remarks, changed_by) VALUES (?,?,?,?)").run(id, "submitted", "Application submitted online", null);
  if (status !== "submitted") {
    db.prepare("INSERT INTO application_status_history(application_id, status, remarks, changed_by, created_at) VALUES (?,?,?,?,datetime('now','-1 day'))").run(id, status, extra.notes || status, adminUser);
  }
  return { id, appNo };
}
const app1 = addApp("approved", "Sana Parveen", "Ashfaq Ahmed", "9812345670", "Class 1", { dob: "2018-09-14", notes: "Documents verified — ready for enrolment", mother: "Nasreen Bano" });
addApp("submitted", "Rimsha Khan", "Nadeem Khan", "9812345671", "Class 2", { dob: "2017-11-02" });
addApp("under_review", "Alina Fatima", "Sarfaraz Ali", "9812345672", "Hifz", { dob: "2016-06-21" });
addApp("need_correction", "Jannat Maqsood", "Maqsood Hussain", "9812345673", "Class 3", { notes: "Please upload a clear scan of the Aadhaar card." });
addApp("rejected", "Fake Applicant", "Unknown", "9812345674", "Class 1", { notes: "Incomplete application — could not verify documents." });
addApp("enrolled", "Already Student One", "Test Father", "9812345675", "Class 4", { notes: "Converted to student JMH/0025 (demo)" });

/* ============================================================
 * 28. ID CARD TEMPLATES, CERTIFICATES, COMPLAINTS, MESSAGES, NOTIFICATIONS
 * ============================================================ */
db.prepare("INSERT INTO id_card_templates(card_type, name, header_color, accent_color, show_photo, is_default) VALUES ('student','Default Student Card','#1f5f3f','#c9a227',1,1)").run();
db.prepare("INSERT INTO id_card_templates(card_type, name, header_color, accent_color, show_photo, is_default) VALUES ('staff','Default Staff Card','#1f5f3f','#c9a227',1,1)").run();

const tcStudent = studentIds[0];
const content = JSON.stringify({
  title: "Transfer Certificate",
  body: [
    `This is to certify that ${studentDefs[0][0]} ${studentDefs[0][1]} Begum (Admission No. JMH/0001) was a student of this institution.`,
    "Date of Admission: 2026-04-05. Date of Birth: 2018-05-12.",
    "The student has borne a good moral character during the period of study.",
    "All dues have been cleared. We wish the student success in all future endeavors.",
  ].join("\n"),
});
db.prepare("INSERT INTO certificates(cert_no, student_id, type, content, issued_on, issued_by) VALUES (?,?,?,?,date('now'),?)").run(
  "CERT-00001", tcStudent, "TC", content, adminUser
);

db.prepare("INSERT INTO complaints(user_id, applicant, category, subject, body, status) VALUES (?,?,?,? ,?, 'in_progress')").run(
  adminUser, "Parent of JMH/0004", "Transport", "Bus timing complaint",
  "The city route bus arrives late in the morning. Please revise the timing.", 
);
db.prepare("INSERT INTO messages_internal(sender_id, receiver_id, subject, body) VALUES (?,?,?,?)").run(
  adminUser, db.prepare("SELECT id FROM users WHERE username='teacher'").get().id,
  "Welcome to the School Management System", "Please update your class timetable and enter the half-yearly marks when scheduled."
);
db.prepare("INSERT INTO messages_internal(sender_id, receiver_id, subject, body) VALUES (?,?,?,?)").run(
  adminUser, db.prepare("SELECT id FROM users WHERE username='parent'").get().id,
  "Fee receipt acknowledgement", "Your recent fee payment has been recorded. Receipt available in the dashboard."
);
notifyLocal(adminUser, "admin", "Welcome to the Admin Dashboard", "All website content, admissions, students, fees and exams are manageable from here.");
notifyLocal(null, "student", "Half-Yearly Exam Schedule", "Half-Yearly Examination 2026-27 schedule has been published.");
notifyLocal(null, "parent", "PTM Notice", "Parent-Teacher Meeting notification is available on the notice board.");

function notifyLocal(userId, role, title, body) {
  db.prepare(
    "INSERT INTO notifications(user_id, role, title, body, channel, status, sent_at) VALUES (?,?,?,?,'in_app','sent',datetime('now'))"
  ).run(userId, role, title, body);
}

/* ============================================================
 * 29. SAMPLE CONTACT MESSAGE
 * ============================================================ */
db.prepare("INSERT INTO contact_messages(name, phone, email, subject, message, status) VALUES (?,?,?,?,?, 'new')").run(
  "Abdul Rahman", "9820011223", "rahman@example.com", "Admission enquiry", "Assalamu Alaikum, I want to know about Hifz department admissions for my daughter."
);

ensureMenuDropdowns();
console.log("✔ Seed complete.");
console.log("  Users (username / password):");
console.log("    admin       / Admin@123       (Super Administrator)");
console.log("    teacher     / Teacher@123     (Teacher)");
console.log("    student     / Student@123     (Student)");
console.log("    parent      / Parent@123      (Parent/Guardian)");
console.log("    accountant  / Account@123     (Accountant)");
console.log("    admission   / Admission@123   (Admission Staff)");
console.log("    staff       / Staff@123       (Other Staff)");
console.log(`  Students: ${studentIds.length}, Staff: ${staffIds.length}, Applications: ${db.prepare("SELECT COUNT(*) AS c FROM admission_applications").get().c}`);
