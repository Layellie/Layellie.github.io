import { useEffect, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { SafeIcon } from "../../components/project-visuals/iconRegistry.jsx";
import { SKILL_RELATIONS } from "../../content/publicContent.js";
import { useLang } from "../context/LangContext.jsx";
import { WRAP, isBehindDialog, skillWidthClass } from "../lib/browser.js";
import {
  Reveal,
  SectionHeader,
  SpotlightCard,
  SpotlightGroup,
  SpriteIcon,
  TiltCard,
} from "../components/UiPrimitives.jsx";

const SKILL_CROSSLINK_TEXT = {
  tr: {
    projects: "Kullandığım projeler",
    certificates: "Doğrulayan sertifikalar",
    jump: "Karta git",
    close: "Paneli kapat",
    hint: "Detay için karta tıkla",
    pdf: "PDF aç",
    repo: "GitHub",
  },
  en: {
    projects: "Used in projects",
    certificates: "Verifying certificates",
    jump: "Jump to card",
    close: "Close panel",
    hint: "Click card to inspect",
    pdf: "Open PDF",
    repo: "GitHub",
  },
};

function highlightElement(el) {
  el.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
  el.classList.remove("crosslink-pulse");
  void el.offsetWidth;
  el.classList.add("crosslink-pulse");
  window.setTimeout(() => el.classList.remove("crosslink-pulse"), 2300);
}

function jumpToDataTarget(attr, value) {
  if (typeof document === "undefined") return;
  // Laptopun içindeyken hedef kart başka sekmede olabilir: önce o sekme açılır
  window.dispatchEvent(new CustomEvent("before-card-jump", { detail: { attr } }));
  // Laptop açıksa arkadaki sayfanın aynı kartı sayılmaz
  const root = document.querySelector(".laptop-desktop") ?? document;
  const findTarget = () =>
    Array.from(root.querySelectorAll(`[${attr}]`)).find(
      (node) => node.getAttribute(attr) === value,
    );
  const el = findTarget();
  if (el) {
    highlightElement(el);
    return;
  }
  if (attr === "data-cert-code" && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("reset-cert-filter"));
    window.requestAnimationFrame(() => {
      const revealed = findTarget();
      if (revealed) highlightElement(revealed);
    });
  }
}

function FeatureCard({ item, interactive, active, onSelect }) {
  const Tag = interactive ? "button" : "div";
  return (
    <Tag
      type={interactive ? "button" : undefined}
      onClick={interactive ? onSelect : undefined}
      aria-pressed={interactive ? active : undefined}
      data-skill-name={item.title}
      className={`group relative block h-full w-full overflow-hidden rounded-2xl border bg-surface/50 p-8 text-left transition-colors duration-500 ${
        active
          ? "border-accent/60 bg-surface"
          : interactive
            ? "cursor-pointer border-line hover:border-accent/40"
            : "border-line hover:border-[#34343c]"
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-elevated text-accent transition-transform duration-500 group-hover:-rotate-6">
          <SafeIcon name={item.icon} className="h-6 w-6" />
        </div>
        <SpriteIcon
          id="arrow-up-right"
          className="h-5 w-5 text-faint transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink"
        />
      </div>
      <h3 className="mt-8 font-display text-2xl tracking-tight">{item.title}</h3>
      <p className="mt-3 leading-relaxed text-muted">{item.desc}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {item.tags.map((tag) => (
          <span key={tag} className="rounded-full border border-line px-3 py-1 text-xs text-muted">
            {tag}
          </span>
        ))}
      </div>
    </Tag>
  );
}

function SkillTile({ item, certifiedLabel, interactive, active, onSelect }) {
  const Tag = interactive ? "button" : "div";
  return (
    <Tag
      type={interactive ? "button" : undefined}
      onClick={interactive ? onSelect : undefined}
      aria-pressed={interactive ? active : undefined}
      data-spotlight-item=""
      data-skill-name={item.name}
      className={`spotlight-card group flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-[#0c0c0f] p-6 text-left transition-all duration-500 hover:-translate-y-1 ${
        interactive ? "cursor-pointer" : ""
      } ${
        active
          ? "border-accent/60 bg-surface ring-1 ring-accent/50"
          : "border-line"
      }`}
    >
      <div className="relative z-10 flex h-full flex-col">
        <div className="flex items-start justify-between">
          <SafeIcon
            name={item.icon}
            className={`h-7 w-7 transition-colors ${active ? "text-accent" : "text-muted group-hover:text-accent"}`}
          />
          {item.certified && (
            <span
              className="ui-label inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[10px] font-medium text-accent"
              data-label={certifiedLabel}
            >
              <SpriteIcon id="badge-check" className="h-3 w-3" />
            </span>
          )}
        </div>
        <div className="mt-8 font-display text-2xl tracking-tight md:text-3xl">{item.name}</div>
        <div className="mt-1.5 text-sm text-faint">{item.note}</div>
      </div>
    </Tag>
  );
}

function SkillRelationsPanel({ relations, lang, onClose }) {
  const text = SKILL_CROSSLINK_TEXT[lang] || SKILL_CROSSLINK_TEXT.tr;
  const panelRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape" || isBehindDialog(panelRef.current)) return;
      e.preventDefault(); // laptopun içindeyken yalnızca bu panel kapansın
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const { skill, projects, certificates } = relations;
  return (
    <div
      ref={panelRef}
      role="region"
      aria-label={`${skill.name} — ${text.projects}`}
      className="modal-pop fixed bottom-4 left-1/2 z-[75] w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 overflow-hidden rounded-2xl border border-accent/35 bg-surface/95 shadow-[0_24px_70px_-18px_rgba(0,0,0,0.9)] backdrop-blur-xl"
    >
      <div className="flex items-center justify-between gap-3 border-b border-line bg-elevated/60 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-accent shadow-[0_0_10px_rgba(214,255,63,0.85)]" />
          <span className="truncate font-display text-lg font-medium text-ink">{skill.name}</span>
          <span className="hidden rounded-full border border-line px-2 py-0.5 font-mono text-[10px] text-faint sm:inline-block">
            {projects.length > 0 && `${projects.length} ${lang === "tr" ? "proje" : "project"}`}
            {projects.length > 0 && certificates.length > 0 ? " · " : ""}
            {certificates.length > 0 &&
              `${certificates.length} ${lang === "tr" ? "sertifika" : "cert"}`}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={text.close}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-accent/50 hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="max-h-[55vh] space-y-4 overflow-y-auto p-5">
        {projects.length > 0 && (
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-accent">
              {text.projects}
            </div>
            <div className="mt-2 grid gap-2">
              {projects.map((proj) => (
                <div
                  key={proj.id}
                  className="flex items-center gap-2 rounded-xl border border-line bg-canvas/55 p-3 transition-colors hover:border-accent/35"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      jumpToDataTarget("data-project-id", proj.id);
                    }}
                    className="group flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-display text-sm font-medium text-ink group-hover:text-accent">
                        {proj.name}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-faint">
                        {proj.status} · {proj.stack.slice(0, 4).join(" · ")}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted group-hover:text-accent">
                      {text.jump} →
                    </span>
                  </button>
                  <a
                    href={proj.github}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${proj.name} ${text.repo}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-faint transition-colors hover:border-accent/40 hover:text-ink"
                  >
                    <SpriteIcon id="github" className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {certificates.length > 0 && (
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-accent">
              {text.certificates}
            </div>
            <div className="mt-2 grid gap-2">
              {certificates.map((cert) => (
                <div
                  key={cert.code}
                  className="flex items-center gap-2 rounded-xl border border-line bg-canvas/55 p-3 transition-colors hover:border-accent/35"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      jumpToDataTarget("data-cert-code", cert.code);
                    }}
                    className="group flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-ink group-hover:text-accent">
                        {cert.title}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-faint">
                        {cert.issuer} · {cert.date}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted group-hover:text-accent">
                      {text.jump} →
                    </span>
                  </button>
                  <a
                    href={cert.file}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${cert.title} ${text.pdf}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-faint transition-colors hover:border-accent/40 hover:text-ink"
                  >
                    <SpriteIcon id="file-text" className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function Skills({ id = "yetenekler" }) {
  const { t, lang } = useLang();
  const s = t.skills;
  const certifiedLabel = t.certificates.verified;
  const [selectedSkillName, setSelectedSkillName] = useState(null);
  const relationMap = SKILL_RELATIONS[lang] || SKILL_RELATIONS.tr || {};
  const activeRelations = selectedSkillName ? relationMap[selectedSkillName] || null : null;
  const toggleSkill = (name) =>
    setSelectedSkillName((current) => (current === name ? null : name));

  return (
    <section id={id} className={`${WRAP} scroll-mt-28 py-28 md:py-40`}>
      <Reveal>
        <SectionHeader index={s.index} title={s.title} kicker={s.kicker} />
      </Reveal>

      <div className="mt-16 grid grid-cols-1 gap-5 md:grid-cols-2">
        {s.focus.map((f, i) => {
          const interactive = Boolean(relationMap[f.title]);
          return (
            <Reveal
              key={f.title}
              delay={i * 0.09}
              duration={1.65}
              ease="cubic-bezier(0.22, 0.88, 0.28, 1)"
              y={0}
              x={i % 2 === 0 ? -120 : 120}
              rootMargin="-40px"
              threshold={0.12}
            >
              <TiltCard maxTilt={5} className="h-full rounded-2xl">
                <FeatureCard
                  item={f}
                  interactive={interactive}
                  active={selectedSkillName === f.title}
                  onSelect={() => toggleSkill(f.title)}
                />
              </TiltCard>
            </Reveal>
          );
        })}
      </div>

      <SpotlightGroup className="mt-5 grid grid-cols-2 gap-5 lg:grid-cols-4">
        {(() => {
          let cursorCol = 0;
          return s.languages.map((l) => {
            const span = l.width === "wide" ? 2 : 1;
            if (cursorCol + span > 4) cursorCol = 0;
            const colStart = cursorCol;
            cursorCol = (cursorCol + span) % 4;
            const isLeftSide = colStart < 2;
            const slideX = isLeftSide
              ? colStart === 0
                ? -120
                : -84
              : colStart + span >= 4
                ? 120
                : 84;
            const waveDelay = colStart * 0.055;
            const interactive = Boolean(relationMap[l.name]);
            return (
              <Reveal
                key={l.name}
                delay={waveDelay}
                duration={1.6}
                ease="cubic-bezier(0.22, 0.88, 0.28, 1)"
                y={0}
                x={slideX}
                rootMargin="-40px"
                threshold={0.1}
                className={skillWidthClass(l.width)}
              >
                <SkillTile
                  item={l}
                  certifiedLabel={certifiedLabel}
                  interactive={interactive}
                  active={selectedSkillName === l.name}
                  onSelect={() => toggleSkill(l.name)}
                />
              </Reveal>
            );
          });
        })()}
      </SpotlightGroup>

      <Reveal delay={0.1}>
        <SpotlightCard className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface/40 p-6 md:p-8">
          <div className="relative z-10">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-faint">
              <Sparkles className="h-3.5 w-3.5" /> {s.moreLabel}
            </div>
            <div className="mt-6 divide-y divide-line">
              {s.more.map((g) => (
                <div
                  key={g.group}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:gap-6"
                >
                  <div className="flex items-center gap-2.5 md:w-56 md:shrink-0">
                    <SafeIcon name={g.icon} className="h-4 w-4 text-accent" />
                    <span className="text-sm font-medium">{g.group}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {g.items.map((it) => {
                      const interactive = Boolean(relationMap[it.name]);
                      const isActive = selectedSkillName === it.name;
                      if (!interactive) {
                        return (
                          <span
                            key={it.name}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas/40 px-3 py-1.5 text-sm text-muted"
                          >
                            {it.name}
                            {it.certified && (
                              <SpriteIcon id="badge-check" className="h-3.5 w-3.5 text-accent" />
                            )}
                          </span>
                        );
                      }
                      return (
                        <button
                          key={it.name}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => toggleSkill(it.name)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                            isActive
                              ? "border-accent/60 bg-accent/12 text-ink"
                              : "border-line bg-canvas/40 text-muted hover:border-accent/40 hover:text-ink"
                          }`}
                        >
                          {it.name}
                          {it.certified && (
                            <SpriteIcon id="badge-check" className="h-3.5 w-3.5 text-accent" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </SpotlightCard>
      </Reveal>

      {activeRelations && (
        <SkillRelationsPanel
          relations={activeRelations}
          lang={lang}
          onClose={() => setSelectedSkillName(null)}
        />
      )}
    </section>
  );
}
