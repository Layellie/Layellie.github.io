import { lazy, useEffect, useMemo, useRef, useState } from "react";
import { Sparkles, Users } from "lucide-react";
import { githubRepositoryName, selectMoreGithubRepositories } from "../../content/githubUrls.js";
import { IDENTITY, portfolioFiles } from "../../content/publicContent.js";
import { syncStatusVersion } from "../../presence/systemStatus.js";
import { useLang } from "../context/LangContext.jsx";
import { useGithub } from "../hooks/useGithub.js";
import { useNearViewport } from "../hooks/useViewport.js";
import { WRAP, formatRelativePush, isAutomatedBrowser } from "../lib/browser.js";
import { prefersReducedMotion } from "../lib/mediaPreferences.js";
import { runViewTransition } from "../lib/viewTransition.js";
import { LazyBoundary, LoadFailed } from "../components/LazyBoundary.jsx";
import {
  MagneticButton,
  Reveal,
  ScrambleText,
  SectionHeader,
  SpotlightCard,
  SpriteIcon,
  TiltCard,
} from "../components/UiPrimitives.jsx";

const ProjectVisual = lazy(() => import("../../components/project-visuals/ProjectVisual.jsx"));
const LegacyProjectVisual = lazy(() => import("../../components/LegacyProjectVisuals.jsx"));

function DeferredProjectVisual(props) {
  const { reference, mock, lang } = props;
  const ref = useRef(null);
  const near = useNearViewport(ref, "900px 0px");

  const frame = "aspect-[4/3] w-full rounded-2xl border border-line bg-elevated/60";
  const placeholder = <div aria-hidden className={frame} />;
  const failed = <LoadFailed className={frame} />;

  // Dekoratif proje mockup'ları bölüm görüş alanına yaklaşırken (900px önce)
  // ayrı chunk'tan yüklenir; metin ve SEO bağlantıları ilk boyamada hazırdır.
  if (reference?.mode === "custom" && reference.componentId) {
    return (
      <div ref={ref}>
        {near ? (
          <LazyBoundary loading={placeholder} failed={failed}>
            <LegacyProjectVisual componentId={reference.componentId} mock={mock} lang={lang} />
          </LazyBoundary>
        ) : (
          placeholder
        )}
      </div>
    );
  }

  return (
    <div ref={ref}>
      {near ? (
        <LazyBoundary loading={placeholder} failed={failed}>
          <ProjectVisual {...props} />
        </LazyBoundary>
      ) : (
        placeholder
      )}
    </div>
  );
}

// Görünüme girince 0'dan hedef değere sayan çift yönlü animasyonlu sayaç.
function Counter({ value, duration = 2.4 }) {
  const ref = useRef(null);
  const [inView, setInView] = useState(
    () => typeof IntersectionObserver === "undefined" || prefersReducedMotion(),
  );
  const [display, setDisplay] = useState(() => (prefersReducedMotion() ? value : 0));

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: "-40px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setDisplay(value);
      return undefined;
    }
    if (!inView) {
      setDisplay(0);
      return undefined;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / (duration * 1000));
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      setDisplay(Math.round(value * eased));
      if (t < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [inView, value, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}
    </span>
  );
}

function GithubStats({ stats }) {
  const { t } = useLang();
  const labels = t.projects.stats;
  const cards = [
    { spriteId: "folder-git-2", value: stats.repos, label: labels.repos },
    { spriteId: "star", value: stats.stars, label: labels.stars },
    { icon: Users, value: stats.followers, label: labels.followers },
  ];
  return (
    <Reveal>
      <TiltCard maxTilt={4} className="mt-16 rounded-2xl">
        <div className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-line bg-line">
          {cards.map((c) => (
            <a
              key={c.label}
              href={IDENTITY.github}
              target="_blank"
              rel="noreferrer"
              className="group flex flex-col gap-1 bg-surface p-5 transition-colors hover:bg-elevated md:p-7"
            >
              {c.spriteId ? (
                <SpriteIcon id={c.spriteId} className="h-5 w-5 text-accent" />
              ) : (
                <c.icon className="h-5 w-5 text-accent" />
              )}
              <div className="mt-2 font-display text-3xl tracking-tight tabular-nums md:text-4xl">
                <Counter value={c.value} />
                {c.value > 0 && <span className="text-accent">+</span>}
              </div>
              <div className="text-xs uppercase tracking-wider text-faint">{c.label}</div>
            </a>
          ))}
        </div>
      </TiltCard>
    </Reveal>
  );
}

const CONTRIB_CACHE_KEY = "layellie_github_contrib_v1";
const CONTRIB_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 saat
const HEATMAP_LEVELS = ["#15151a", "#2f3f12", "#5d7e1c", "#9ad429", "#d6ff3f"];

function readCachedContributions() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONTRIB_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Array.isArray(parsed.days) &&
      parsed.days.length > 0 &&
      typeof parsed.timestamp === "number"
    ) {
      return parsed;
    }
  } catch {
    /* localStorage kapalı */
  }
  return null;
}

function formatContributionDate(isoDate, lang) {
  if (!isoDate) return "";
  try {
    const [y, m, d] = isoDate.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  } catch {
    return isoDate;
  }
}

function groupContributionsIntoWeeks(days) {
  const weeks = [];
  let current = [];
  for (const day of days) {
    const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay();
    if (weeks.length === 0 && current.length === 0 && weekday > 0) {
      for (let pad = 0; pad < weekday; pad += 1) current.push(null);
    }
    current.push(day);
    if (current.length === 7) {
      weeks.push(current);
      current = [];
    }
  }
  if (current.length > 0) {
    while (current.length < 7) current.push(null);
    weeks.push(current);
  }
  return weeks;
}

function ContributionGraph({ latestPushedRepo = null }) {
  const { t, lang } = useLang();
  const containerRef = useRef(null);
  const near = useNearViewport(containerRef, "350px 0px");
  const [cached] = useState(() => readCachedContributions());
  const [days, setDays] = useState(() => cached?.days || null);
  const [total, setTotal] = useState(() => cached?.total || 0);
  const [fallbackImg, setFallbackImg] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    if (!near || isAutomatedBrowser()) return undefined;
    const freshCache = readCachedContributions();
    if (freshCache && Date.now() - freshCache.timestamp < CONTRIB_CACHE_TTL) {
      setDays(freshCache.days);
      setTotal(freshCache.total);
      return undefined;
    }

    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);

    fetch(`https://github-contributions-api.jogruber.de/v4/${IDENTITY.githubUser}?y=last`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active) return;
        const list = Array.isArray(payload?.contributions) ? payload.contributions : [];
        if (!list.length) {
          setFallbackImg(true);
          return;
        }
        const computedTotal =
          typeof payload?.total?.lastYear === "number"
            ? payload.total.lastYear
            : list.reduce((sum, item) => sum + (Number(item?.count) || 0), 0);
        const trimmed = list.map((item) => ({
          date: String(item.date || ""),
          count: Number(item.count) || 0,
          level: Math.max(0, Math.min(4, Number(item.level) || 0)),
        }));
        setDays(trimmed);
        setTotal(computedTotal);
        setFallbackImg(false);
        try {
          window.localStorage.setItem(
            CONTRIB_CACHE_KEY,
            JSON.stringify({ days: trimmed, total: computedTotal, timestamp: Date.now() }),
          );
        } catch {
          /* kota veya gizlilik kısıtı */
        }
      })
      .catch(() => {
        if (active && !days) setFallbackImg(true);
      })
      .finally(() => window.clearTimeout(timer));

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [near]);

  const weeks = useMemo(() => (days ? groupContributionsIntoWeeks(days) : []), [days]);
  const last7Days = useMemo(() => {
    if (!Array.isArray(days) || !days.length) return 0;
    return days.slice(-7).reduce((sum, item) => sum + (Number(item?.count) || 0), 0);
  }, [days]);
  const latestPushLabel = latestPushedRepo?.pushed_at
    ? formatRelativePush(latestPushedRepo.pushed_at, lang)
    : "";

  if (fallbackImg && !imgOk) return null;

  const cellSize = 11;
  const gap = 3;
  const step = cellSize + gap;
  const svgWidth = Math.max(1, weeks.length) * step - gap;
  const svgHeight = 7 * step - gap;
  const loadFallbackImg = fallbackImg && near && !isAutomatedBrowser();

  const tooltipLeftPct = hovered
    ? ((hovered.wIdx * step + cellSize / 2) / svgWidth) * 100
    : 0;
  const tooltipTopPct = hovered ? ((hovered.dIdx * step) / svgHeight) * 100 : 0;
  const tooltipAlignClass = !hovered
    ? ""
    : hovered.wIdx < 5
      ? "translate-x-0"
      : hovered.wIdx > weeks.length - 6
        ? "-translate-x-full"
        : "-translate-x-1/2";

  return (
    <Reveal>
      <SpotlightCard className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface/40 p-6 md:p-8">
        <div ref={containerRef} className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 uppercase tracking-wider text-faint">
                <SpriteIcon id="github" className="h-3.5 w-3.5" /> {t.projects.contributions}
              </div>
              {latestPushedRepo && latestPushLabel && (
                <a
                  href={latestPushedRepo.html_url || IDENTITY.github}
                  target="_blank"
                  rel="noreferrer"
                  data-latest-push=""
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas/55 px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-muted transition-colors hover:border-accent/45 hover:text-ink"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent shadow-[0_0_8px_rgba(214,255,63,0.75)]"
                  />
                  <span>{lang === "tr" ? "Son push:" : "Latest push:"}</span>
                  <span className="font-medium text-ink">{latestPushedRepo.name}</span>
                  <span className="text-faint">· {latestPushLabel}</span>
                </a>
              )}
            </div>
            {days && (
              <div className="font-mono text-[11px] tabular-nums text-muted" aria-live="polite">
                <span className="text-ink">
                  {total.toLocaleString(lang === "tr" ? "tr-TR" : "en-US")}
                </span>{" "}
                {lang === "tr" ? "katkı · son 1 yıl" : "contributions · last year"}
                <span className="mx-1.5 text-faint">·</span>
                <span>{lang === "tr" ? "son 7 gün:" : "last 7d:"}</span>{" "}
                <span className="text-accent">{last7Days}</span>
              </div>
            )}
          </div>

          <div
            className="mt-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            onMouseLeave={() => setHovered(null)}
          >
            {days ? (
              <div className="min-w-[680px] pt-11">
                <div className="relative">
                  {hovered && (
                    <div
                      role="tooltip"
                      data-heatmap-tooltip=""
                      style={{
                        left: `${tooltipLeftPct.toFixed(2)}%`,
                        top: `${tooltipTopPct.toFixed(2)}%`,
                      }}
                      className={`pointer-events-none absolute z-30 -mt-2 -translate-y-full whitespace-nowrap rounded-lg border border-accent/45 bg-[#0c0c0f]/95 px-2.5 py-1.5 font-mono text-[11px] tabular-nums text-ink shadow-[0_12px_28px_-8px_rgba(0,0,0,0.92)] backdrop-blur-sm ${tooltipAlignClass}`}
                    >
                      <span className="font-semibold text-accent">{hovered.day.count}</span>{" "}
                      <span className="text-ink">
                        {lang === "tr"
                          ? "katkı"
                          : hovered.day.count === 1
                            ? "contribution"
                            : "contributions"}
                      </span>
                      <span className="mx-1.5 text-faint">·</span>
                      <span className="text-muted">
                        {formatContributionDate(hovered.day.date, lang)}
                      </span>
                    </div>
                  )}

                  <svg
                    role="img"
                    aria-label={`${t.projects.contributions}: ${total}`}
                    viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                    className="block h-auto w-full"
                  >
                    {weeks.map((week, wIdx) =>
                      week.map((day, dIdx) => {
                        if (!day) return null;
                        const isActive = hovered?.day.date === day.date;
                        return (
                          <rect
                            key={day.date}
                            data-contrib-date={day.date}
                            x={wIdx * step}
                            y={dIdx * step}
                            width={cellSize}
                            height={cellSize}
                            rx="2.5"
                            fill={HEATMAP_LEVELS[day.level]}
                            stroke={isActive ? "#d6ff3f" : "transparent"}
                            strokeWidth={isActive ? 1.35 : 0}
                            className="cursor-pointer transition-[stroke,opacity] duration-150"
                            onMouseEnter={() => setHovered({ day, wIdx, dIdx })}
                            onClick={() => setHovered({ day, wIdx, dIdx })}
                          />
                        );
                      }),
                    )}
                  </svg>
                </div>
              </div>
            ) : loadFallbackImg ? (
              <div className="pt-4">
                <img
                  src={`https://ghchart.rshah.org/d6ff3f/${IDENTITY.githubUser}`}
                  alt={t.projects.contributions}
                  loading="lazy"
                  decoding="async"
                  width="720"
                  height="112"
                  onError={() => setImgOk(false)}
                  className="w-full min-w-[680px] opacity-90"
                />
              </div>
            ) : (
              <div className="pt-4">
                <div
                  aria-hidden="true"
                  className="h-[106px] w-full min-w-[680px] rounded-xl bg-canvas/35"
                />
              </div>
            )}
          </div>

          {days && (
            <div className="mt-3 flex items-center justify-end gap-1.5 font-mono text-[10px] text-faint">
              <span>{lang === "tr" ? "Az" : "Less"}</span>
              {HEATMAP_LEVELS.map((color) => (
                <span
                  key={color}
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-[2.5px]"
                  style={{ backgroundColor: color }}
                />
              ))}
              <span>{lang === "tr" ? "Çok" : "More"}</span>
            </div>
          )}
        </div>
      </SpotlightCard>
    </Reveal>
  );
}

const LANG_COLORS = {
  "C#": "#178600",
  "C++": "#f34b7d",
  C: "#555555",
  Dart: "#00B4AB",
  QML: "#44a51c",
  CMake: "#da3434",
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  HTML: "#e34c26",
  CSS: "#563d7c",
  SCSS: "#c6538c",
  PHP: "#4F5D95",
  Python: "#3572A5",
  Shell: "#89e051",
  Batchfile: "#C1F12E",
  PowerShell: "#012456",
  Dockerfile: "#384d54",
};

export function summarizeRepoLanguages(repos) {
  const counts = new Map();
  let taggedTotal = 0;
  for (const repo of repos || []) {
    const langName = typeof repo?.language === "string" ? repo.language.trim() : "";
    if (!langName) continue;
    counts.set(langName, (counts.get(langName) || 0) + 1);
    taggedTotal += 1;
  }
  if (!taggedTotal) return [];
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({
      name,
      count,
      exactPct: (count / taggedTotal) * 100,
      pct: Math.max(1, Math.round((count / taggedTotal) * 100)),
      color: LANG_COLORS[name] || "#8b8b94",
    }));
}

function RepoCard({ repo, noDesc }) {
  const license =
    repo.license?.spdx_id && repo.license.spdx_id !== "NOASSERTION" ? repo.license.spdx_id : null;
  return (
    <a
      href={repo.html_url}
      target="_blank"
      rel="noreferrer"
      className="group flex h-full flex-col rounded-2xl border border-line bg-surface/40 p-5 transition-all duration-500 hover:-translate-y-1 hover:border-[#34343c] hover:bg-surface"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 font-medium">
          <SpriteIcon id="folder-git-2" className="h-4 w-4 shrink-0 text-accent" />
          <span className="truncate">{repo.name}</span>
        </div>
        <SpriteIcon
          id="arrow-up-right"
          className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
        />
      </div>

      <p className="mt-3 line-clamp-2 flex-1 text-sm text-muted">{repo.description || noDesc}</p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs tabular-nums text-faint">
        {repo.language && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: LANG_COLORS[repo.language] || "#8b8b94" }}
            />
            {repo.language}
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <SpriteIcon id="star" className="h-3.5 w-3.5" /> {repo.stargazers_count}
        </span>
        {license && (
          <span className="ml-auto rounded-full border border-line px-2 py-0.5">{license}</span>
        )}
      </div>
    </a>
  );
}

function MoreRepos({ repos, labels }) {
  const { lang } = useLang();
  const [activeLang, setActiveLang] = useState("all");
  const langSummary = useMemo(() => summarizeRepoLanguages(repos), [repos]);

  useEffect(() => {
    if (activeLang !== "all" && !langSummary.some((item) => item.name === activeLang)) {
      setActiveLang("all");
    }
  }, [activeLang, langSummary]);

  const selectLang = (next) => {
    const target = next === activeLang && next !== "all" ? "all" : next;
    runViewTransition(() => setActiveLang(target));
  };

  const visibleRepos = useMemo(
    () => (activeLang === "all" ? repos : repos.filter((r) => r.language === activeLang)),
    [repos, activeLang],
  );

  if (!repos.length) return null;

  const showFilter = langSummary.length >= 2;
  const allLabel = lang === "tr" ? "Tümü" : "All";

  return (
    <Reveal delay={0.1}>
      <div className="mt-12 md:mt-16">
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-faint">
          <Sparkles className="h-3.5 w-3.5" /> {labels.title}
        </div>
        <p className="mt-2 text-sm text-muted">{labels.subtitle}</p>

        {showFilter && (
          <div className="mt-5 space-y-3 rounded-2xl border border-line bg-surface/35 p-4 md:p-5">
            <div
              data-repo-lang-bar=""
              aria-label={lang === "tr" ? "Depo dil dağılımı" : "Repository language distribution"}
              className="flex h-2 w-full gap-[2px] overflow-hidden rounded-full bg-canvas/70"
            >
              {langSummary.map((item) => {
                const isSelected = activeLang === item.name;
                const dimmed = activeLang !== "all" && !isSelected;
                return (
                  <button
                    key={item.name}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`${item.name} (${item.pct}%)`}
                    title={`${item.name} · ${item.pct}% (${item.count})`}
                    onClick={() => selectLang(item.name)}
                    style={{
                      width: `${item.exactPct.toFixed(2)}%`,
                      backgroundColor: item.color,
                    }}
                    className={`h-full cursor-pointer transition-opacity duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent ${
                      dimmed ? "opacity-25 hover:opacity-65" : "opacity-95 hover:opacity-100"
                    }`}
                  />
                );
              })}
            </div>

            <div
              role="group"
              data-repo-lang-filters=""
              aria-label={lang === "tr" ? "Depo dil filtresi" : "Repository language filter"}
              className="flex flex-wrap gap-2"
            >
              <button
                type="button"
                aria-pressed={activeLang === "all"}
                data-repo-lang="all"
                onClick={() => selectLang("all")}
                className={`rounded-full border px-3 py-1 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                  activeLang === "all"
                    ? "border-accent bg-accent text-canvas"
                    : "border-line bg-surface/50 text-muted hover:border-accent/40 hover:text-ink"
                }`}
              >
                {`${allLabel} (${repos.length})`}
              </button>
              {langSummary.map((item) => {
                const isActive = activeLang === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    aria-pressed={isActive}
                    data-repo-lang={item.name}
                    onClick={() => selectLang(item.name)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                      isActive
                        ? "border-accent bg-accent text-canvas"
                        : "border-line bg-surface/50 text-muted hover:border-accent/40 hover:text-ink"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: isActive ? "#08080a" : item.color,
                      }}
                    />
                    <span>{item.name}</span>
                    <span className={isActive ? "text-canvas/75" : "text-faint"}>
                      {item.pct}% ({item.count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div
          data-more-repos-grid=""
          className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
        >
          {visibleRepos.map((r) => (
            <TiltCard key={r.id} maxTilt={5} className="h-full rounded-2xl">
              <RepoCard repo={r} noDesc={labels.noDesc} />
            </TiltCard>
          ))}
        </div>

        <div className="mt-6">
          <a
            href={IDENTITY.github}
            target="_blank"
            rel="noreferrer"
            className="group/btn inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-ink"
          >
            <SpriteIcon id="github" className="h-4 w-4" /> {labels.viewAll}
            <SpriteIcon
              id="arrow-up-right"
              className="h-4 w-4 transition-transform group-hover/btn:-translate-y-0.5 group-hover/btn:translate-x-0.5"
            />
          </a>
        </div>
      </div>
    </Reveal>
  );
}

function ProjectCard({
  project,
  num,
  reverse,
  viewLabel,
  statusLabel,
  liveRepo,
  releaseDownloads = 0,
  latestTag = "",
}) {
  const { t, lang } = useLang();
  const updatedLabel = liveRepo?.pushed_at ? formatRelativePush(liveRepo.pushed_at, lang) : "";
  const updatedPrefix = lang === "tr" ? "Son güncelleme:" : "Last updated:";
  const statusItems = useMemo(
    () => syncStatusVersion(project.status, latestTag),
    [project.status, latestTag],
  );
  return (
    <Reveal
      y={0}
      x={reverse ? 180 : -180}
      duration={1.85}
      ease="cubic-bezier(0.22, 0.88, 0.28, 1)"
      rootMargin="-40px"
      threshold={0.12}
    >
      <TiltCard maxTilt={3} className="rounded-3xl">
        <article
          data-project-id={project.id}
          className="group grid grid-cols-1 items-center gap-8 overflow-hidden rounded-3xl border border-line bg-surface/30 p-6 transition-colors duration-500 hover:border-[#33333a] md:p-8 lg:grid-cols-12 lg:gap-12 lg:p-10"
        >
          <div
            style={{ "--plx": `${reverse ? 52 : -52}px` }}
            className={`project-layer project-layer-visual lg:col-span-6 ${reverse ? "lg:order-2" : ""}`}
          >
            <DeferredProjectVisual
              reference={project.visual}
              presets={portfolioFiles.visuals.presets}
              lang={lang}
              mock={t.mock}
            />
          </div>

          <div
            style={{ "--plx": `${reverse ? 32 : -32}px` }}
            className={`project-layer project-layer-copy lg:col-span-6 ${reverse ? "lg:order-1" : ""}`}
          >
            <div className="flex items-start justify-between gap-3 text-xs text-faint">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-mono text-accent">({num})</span>
                <span className="h-px w-8 bg-line" />
                <span className="text-muted">{project.type}</span>
                <span>·</span>
                <span className="tabular-nums">{project.year}</span>
              </div>
              <span className="shrink-0 rounded-full border border-line px-2 py-0.5">
                {project.license}
              </span>
            </div>

            {liveRepo && (
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs tabular-nums text-muted">
                <span className="inline-flex items-center gap-1">
                  <SpriteIcon id="star" className="h-3.5 w-3.5 text-accent" />
                  {liveRepo.stargazers_count ?? 0}
                </span>
                {releaseDownloads > 0 && (
                  <>
                    <span className="text-faint">·</span>
                    <span className="inline-flex items-center gap-1">
                      <SpriteIcon id="download" className="h-3.5 w-3.5 text-accent" />
                      {releaseDownloads.toLocaleString(lang === "tr" ? "tr-TR" : "en-US")}
                    </span>
                  </>
                )}
                {updatedLabel && (
                  <>
                    <span className="text-faint">·</span>
                    <span>
                      {updatedPrefix} {updatedLabel}
                    </span>
                  </>
                )}
              </div>
            )}

            <h3 className="mt-4 font-display text-[clamp(2rem,4.5vw,3.25rem)] font-semibold leading-[0.95] tracking-tight">
              <ScrambleText text={project.name} />
            </h3>

            <div role="group" className="mt-4 flex flex-wrap gap-2" aria-label={statusLabel}>
              {statusItems.map((status, i) => (
                <span
                  key={status}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium before:inline-block before:h-1.5 before:w-1.5 before:rounded-full before:content-[''] ${
                    i === 0
                      ? "border-accent/25 bg-accent/10 text-accent before:bg-accent"
                      : "border-line bg-canvas/40 text-muted before:bg-faint"
                  }`}
                >
                  {status}
                </span>
              ))}
            </div>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">
              {project.description}
            </p>

            <ul className="mt-5 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
              {project.features.map((f) => (
                <li
                  key={f}
                  className="flex items-start gap-2 text-xs leading-relaxed text-ink/85 md:text-sm"
                >
                  <SpriteIcon id="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                  {f}
                </li>
              ))}
            </ul>

            <div className="mt-5 flex flex-wrap gap-2">
              {project.stack.map((stk) => (
                <span
                  key={stk}
                  className="rounded-full border border-line bg-canvas/40 px-3 py-1 font-mono text-xs text-muted"
                >
                  {stk}
                </span>
              ))}
            </div>

            <MagneticButton
              href={project.github}
              target="_blank"
              rel="noreferrer"
              aria-label={`${project.name} — ${viewLabel}`}
              className="group/btn mt-6 items-center gap-2 rounded-full border border-line px-5 py-3 text-sm font-medium transition-colors hover:bg-ink hover:text-canvas"
            >
              <SpriteIcon id="github" className="h-4 w-4" />
              <span className="ui-label" data-label={viewLabel} />
              <SpriteIcon
                id="arrow-up-right"
                className="h-4 w-4 transition-transform group-hover/btn:-translate-y-0.5 group-hover/btn:translate-x-0.5"
              />
            </MagneticButton>
          </div>
        </article>
      </TiltCard>
    </Reveal>
  );
}

export function Projects({ id = "projeler" }) {
  const { t } = useLang();
  const p = t.projects;
  const sectionRef = useRef(null);
  const near = useNearViewport(sectionRef, "400px 0px");
  const flagshipRepos = useMemo(
    () => p.items.map((proj) => githubRepositoryName(proj.github)).filter(Boolean),
    [p.items],
  );
  const { stats, repos, downloadsByRepo, latestTagByRepo } = useGithub(
    IDENTITY.githubUser,
    IDENTITY.statsFallback,
    near,
    flagshipRepos,
  );

  // Flagship projeler elde küratörlü; geri kalan repolar otomatik listelenir.
  const moreRepos = useMemo(() => selectMoreGithubRepositories(repos, p.items), [repos, p.items]);
  const repoByName = useMemo(
    () => new Map(repos.map((r) => [String(r.name || "").toLowerCase(), r])),
    [repos],
  );
  const latestPushedRepo = useMemo(() => {
    if (!Array.isArray(repos) || !repos.length) return null;
    let latest = null;
    let latestMs = -Infinity;
    for (const repo of repos) {
      if (!repo?.pushed_at) continue;
      const ms = new Date(repo.pushed_at).getTime();
      if (!Number.isNaN(ms) && ms > latestMs) {
        latestMs = ms;
        latest = repo;
      }
    }
    return latest;
  }, [repos]);

  return (
    <section ref={sectionRef} id={id} className={`${WRAP} scroll-mt-28 py-28 md:py-40`}>
      <Reveal>
        <SectionHeader index={p.index} title={p.title} kicker={p.kicker} />
      </Reveal>

      <GithubStats stats={stats} />

      <ContributionGraph latestPushedRepo={latestPushedRepo} />

      <div className="mt-8 space-y-8 md:mt-12 md:space-y-12">
        {p.items.map((proj, i) => {
          const repoName = githubRepositoryName(proj.github)?.toLowerCase();
          return (
            <ProjectCard
              key={proj.id}
              project={proj}
              num={String(i + 1).padStart(2, "0")}
              reverse={i % 2 === 1}
              viewLabel={p.view}
              statusLabel={p.statusLabel}
              liveRepo={repoName ? repoByName.get(repoName) || null : null}
              releaseDownloads={repoName ? downloadsByRepo?.[repoName] || 0 : 0}
              latestTag={repoName ? latestTagByRepo?.[repoName] || "" : ""}
            />
          );
        })}
      </div>

      <MoreRepos repos={moreRepos} labels={p.more} />
    </section>
  );
}
