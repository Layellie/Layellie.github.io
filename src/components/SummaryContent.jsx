import { SpriteIcon } from "../site/components/UiPrimitives.jsx";

export const SUMMARY_TEXT = {
  tr: {
    badge: "30 sn Özet · TL;DR",
    print: "Yazdır / PDF",
    close: "Kapat",
    stackTitle: "Ana Teknoloji Yığını",
    projectsTitle: "Öne Çıkan Açık Kaynak Projeler",
    timelineTitle: "Deneyim & Eğitim",
    certsNote: "doğrulanmış sertifika (BTK Akademi, Kodluyoruz & IBM SkillsBuild)",
    copied: "Kopyalandı",
    copyEmail: "E-posta kopyala",
    mailBtn: "Mail gönder",
  },
  en: {
    badge: "30s Overview · TL;DR",
    print: "Print / PDF",
    close: "Close",
    stackTitle: "Core Tech Stack",
    projectsTitle: "Featured Open-Source Projects",
    timelineTitle: "Experience & Education",
    certsNote: "verified certificates (BTK Akademi, Kodluyoruz & IBM SkillsBuild)",
    copied: "Copied",
    copyEmail: "Copy email",
    mailBtn: "Send email",
  },
};

/** 30 saniyelik özetin gövdesi: hem özet penceresinde hem laptopun içindeki CV'de. */
export function SummaryContent({ t, lang, identity, titleId }) {
  const s = SUMMARY_TEXT[lang] || SUMMARY_TEXT.tr;
  const timeline = Array.isArray(t.about.timeline) ? [...t.about.timeline].reverse() : [];

  return (
    <>
      <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            id={titleId}
            className="font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl"
          >
            {identity.name}
            <span className="text-accent">.</span>
          </h1>
          <p className="mt-1 text-sm font-medium text-ink/90">{t.hero.role}</p>
          <p className="mt-1 text-xs text-muted">
            {t.hero.location} · {t.hero.available}
          </p>
        </div>
        <div className="font-mono text-xs text-muted">
          {t.certificates.items.length} {s.certsNote}
        </div>
      </div>

      <div>
        <h2 className="font-mono text-[11px] uppercase tracking-wider text-faint">{s.stackTitle}</h2>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {t.skills.languages.map((l) => (
            <span
              key={l.name}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas/50 px-3 py-1 text-xs text-ink"
            >
              <span className="font-medium">{l.name}</span>
              <span className="text-faint">· {l.note}</span>
            </span>
          ))}
        </div>
      </div>

      <div>
        <h2 className="font-mono text-[11px] uppercase tracking-wider text-faint">{s.projectsTitle}</h2>
        <div className="mt-2.5 grid gap-3">
          {t.projects.items.map((p) => (
            <a
              key={p.id}
              href={p.github}
              target="_blank"
              rel="noreferrer"
              className="group block rounded-2xl border border-line bg-canvas/40 p-4 transition-colors hover:border-accent/40 hover:bg-canvas/70"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-medium text-ink group-hover:text-accent">
                    {p.name}
                  </span>
                  {p.status?.[0] && (
                    <span className="rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[10px] text-accent">
                      {p.status[0]}
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted group-hover:text-ink">
                  {p.stack.slice(0, 4).join(" · ")}
                  <SpriteIcon id="arrow-up-right" className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{p.description}</p>
            </a>
          ))}
        </div>
      </div>

      {timeline.length > 0 && (
        <div>
          <h2 className="font-mono text-[11px] uppercase tracking-wider text-faint">{s.timelineTitle}</h2>
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
            {timeline.map((item, i) => (
              <div
                key={`${item.period}-${i}`}
                className={`rounded-xl border p-3.5 ${
                  item.active ? "border-accent/35 bg-accent/[0.06]" : "border-line bg-canvas/35"
                }`}
              >
                <div className="font-mono text-[10px] uppercase tracking-wider text-accent">
                  {item.period} · {item.tag}
                </div>
                <div className="mt-1 font-display text-sm font-medium text-ink">{item.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-muted">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
