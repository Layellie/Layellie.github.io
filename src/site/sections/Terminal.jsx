import { lazy, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { IDENTITY } from "../../content/publicContent.js";
import { fetchWorkerHealth } from "../../presence/systemStatus.js";
import { useLang } from "../context/LangContext.jsx";
import { SITE_BUILD, WRAP } from "../lib/browser.js";
import { laptopArguments, laptopHelp, plain, runLaptopCommand } from "../lib/laptopCommands.js";
import { useLaptop } from "../lib/laptopRemote.js";
import { isCoarsePointer, prefersReducedMotion } from "../lib/mediaPreferences.js";
import { LazyBoundary, loadFailedText } from "../components/LazyBoundary.jsx";
import { PlanetControls } from "../components/PlanetControls.jsx";
import { Reveal, SectionHeader } from "../components/UiPrimitives.jsx";

// Terminal mini oyunları (snake / typing) yalnızca kullanıcı komut girdiğinde yüklenir.
const TerminalGames = lazy(() => import("../../components/TerminalGames.jsx"));

const TERMINAL_CMDS = [
  "help",
  "neofetch",
  "whoami",
  "about",
  "timeline",
  "skills",
  "projects",
  "cat",
  "certs",
  "open",
  "contact",
  "social",
  "status",
  "admin",
  "snake",
  "typing",
  "date",
  "clear",
];

const QUICK_COMMANDS = [
  { cmd: "neofetch", label: "neofetch" },
  { cmd: "cat standby", label: "cat standby" },
  { cmd: "status", label: "status" },
  { cmd: "laptop", label: "laptop" },
  { cmd: "planet", label: { tr: "gezegen", en: "planet" } },
  { cmd: "snake", label: "snake" },
  { cmd: "typing", label: "typing" },
  { cmd: "help", label: "help" },
];

const URL_SPLIT_RE = /(https?:\/\/[^\s]+)/g;
const URL_EXACT_RE = /^https?:\/\/[^\s]+$/;

function renderTerminalLineText(text) {
  if (!text) return "\u00a0";
  if (!text.includes("http://") && !text.includes("https://")) return text;
  const parts = text.split(URL_SPLIT_RE);
  return parts.map((part, idx) =>
    URL_EXACT_RE.test(part) ? (
      <a
        key={idx}
        href={part}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="underline decoration-accent/45 underline-offset-2 transition-colors hover:text-accent hover:decoration-accent"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

const TERMINAL_EXTRA_TEXT = {
  tr: {
    cmds: {
      neofetch: "sistem kartı & özet bilgi (ASCII)",
      timeline: "eğitim & sertifika zaman çizelgesi",
      cat: "proje detayı (ör: cat standby)",
      open: "link aç (github, linkedin, standby...)",
      status: "canlı altyapı, Worker gecikmesi & sürüm",
      admin: "yönetim paneline git (/admin/)",
      snake: "mini yılan oyunu (easter egg)",
      typing: "kod yazma hız testi — WPM (easter egg)",
    },
    catUsage: "Kullanım: cat <proje>  — mevcut:",
    catNotFound: "proje bulunamadı:",
    openUsage: "Kullanım: open <hedef>  — mevcut:",
    opening: "Açılıyor:",
    openNotFound: "hedef bulunamadı:",
    stackLabel: "Yığın:",
    featuresLabel: "Öne çıkanlar:",
    gamesMenu: "Mini oyunlar: 'snake' (yılan) veya 'typing' (kod WPM testi) yaz.",
    loadingGame: "Modül yükleniyor…",
  },
  en: {
    cmds: {
      neofetch: "system summary card (ASCII)",
      timeline: "education & certification timeline",
      cat: "project details (e.g. cat standby)",
      open: "open link (github, linkedin, standby...)",
      status: "live infrastructure, Worker latency & build",
      admin: "open admin panel (/admin/)",
      snake: "mini snake game (easter egg)",
      typing: "code typing speed test — WPM (easter egg)",
    },
    catUsage: "Usage: cat <project>  — available:",
    catNotFound: "project not found:",
    openUsage: "Usage: open <target>  — available:",
    opening: "Opening:",
    openNotFound: "target not found:",
    stackLabel: "Stack:",
    featuresLabel: "Highlights:",
    gamesMenu: "Mini games: type 'snake' or 'typing' (code WPM test).",
    loadingGame: "Loading module…",
  },
};

const SCREEN_READY = { shown: true, shut: false, planet: false };

/** `onLaptop`: 3D laptop varsa terminal onun ekranında durur; laptopun içindeki uygulama bunu kapatır. */
export function Terminal({ id = "terminal", onLaptop = true }) {
  const { t, lang } = useLang();
  const tt = t.terminal;
  const extra = TERMINAL_EXTRA_TEXT[lang] || TERMINAL_EXTRA_TEXT.tr;
  const tl = {
    heading: t.about.timelineHeading || (lang === "tr" ? "Zaman Çizelgesi" : "Timeline"),
    items: Array.isArray(t.about.timeline) ? t.about.timeline : [],
  };
  const prompt = `${tt.user}@${tt.host}:~$`;

  const bootLines = useMemo(
    () => [
      { tone: "accent", text: tt.welcome },
      { tone: "muted", text: tt.hint },
    ],
    [tt.welcome, tt.hint],
  );

  const [lines, setLines] = useState(bootLines);
  const [input, setInput] = useState("");
  const [hist, setHist] = useState([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [activeGame, setActiveGame] = useState(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const laptop = useLaptop();
  const staged = onLaptop && Boolean(laptop); // terminal 3D laptopun ekranında mı
  const remote = laptop?.remote ?? null;
  // Laptop ekranı düz ve açık mı, kapağı ziyaretçi mi kapattı, terminalin yerinde gezegen mi var
  const [screenState, setScreenState] = useState(SCREEN_READY);

  const stageRef = useRef(null);
  const screenRef = useRef(null);
  const bodyRef = useRef(null);
  const inputRef = useRef(null);
  const streamTimerRef = useRef(null);
  const pendingStreamRef = useRef([]);

  const stopStream = () => {
    if (streamTimerRef.current) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    pendingStreamRef.current = [];
    setIsStreaming(false);
  };

  // Dil değişince terminali baştan başlat.
  useEffect(() => {
    stopStream();
    setLines(bootLines);
    setInput("");
    setHist([]);
    setHistIdx(-1);
    setActiveGame(null);
  }, [bootLines]);

  useEffect(() => () => stopStream(), []);

  // Laptop bu bölüme yaklaşılınca kendisi gelir, hero'ya dönülünce geri gider
  useEffect(() => {
    if (!staged || !remote) return undefined;
    const detach = remote.attachStage(stageRef.current, screenRef.current, setScreenState);
    return () => {
      detach();
      setScreenState(SCREEN_READY);
    };
  }, [staged, remote]);

  // Her yeni kullanıcı çıktısında en alta kaydır (ilk mount'ta forced reflow yaratma).
  useEffect(() => {
    if (lines === bootLines) return;
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, bootLines]);

  const out = (text, tone = "out") => ({ text, tone });

  function findProject(query) {
    const q = (query || "").toLowerCase();
    if (!q) return null;
    return t.projects.items.find(
      (p) => p.id.toLowerCase() === q || p.name.toLowerCase().includes(q),
    );
  }

  function runCommand(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    const [name, ...rest] = trimmed.toLowerCase().split(/\s+/);
    const arg = rest.join(" ");

    const laptopLines = runLaptopCommand(name, rest, lang, remote, (line) =>
      setLines((prev) => [...prev, line]),
    );
    if (laptopLines) return laptopLines;

    switch (name) {
      case "help":
        return [
          out(tt.helpTitle, "accent"),
          ...TERMINAL_CMDS.map((c) =>
            out(`  ${c.padEnd(11)} ${tt.cmds[c] || extra.cmds[c] || ""}`),
          ),
          ...laptopHelp(lang).map(([word, note]) => out(`  ${word.padEnd(11)} ${note}`)),
        ];
      case "neofetch": {
        const stackSummary = t.skills.languages.slice(0, 6).map((l) => l.name).join(", ");
        return [
          out(`  ███████╗██╗  ██╗    ${IDENTITY.handle}@portfolio`, "accent"),
          out(`  ██╔════╝██║ ██╔╝    ─────────────────────────────`, "accent"),
          out(`  ███████╗█████╔╝     Role:     ${t.hero.role}`),
          out(`  ╚════██║██╔═██╗     Location: ${t.hero.location}`),
          out(`  ███████║██║  ██╗    Stack:    ${stackSummary}`),
          out(
            `  ╚══════╝╚═╝  ╚═╝    Stats:    ${t.projects.items.length} flagship · ${t.certificates.items.length} certs`,
          ),
          out(`                      GitHub:   ${IDENTITY.github}`, "link"),
        ];
      }
      case "whoami":
        return [out(`${IDENTITY.name} · @${IDENTITY.handle}`, "accent"), out(t.hero.role)];
      case "about":
        return t.about.facts.map((f) => out(`${(f.label + ":").padEnd(18)}${f.value}`));
      case "timeline":
        return [
          out(tl.heading, "accent"),
          ...tl.items.flatMap((item) => [
            out(`  [${item.period}] ${item.title}`, item.active ? "accent" : "out"),
            out(`      ${item.detail}`, "muted"),
          ]),
        ];
      case "skills":
        return [
          out(`${tt.labels.langs}:`, "accent"),
          ...t.skills.languages.map((l) => out(`  ▸ ${l.name.padEnd(18)}${l.note}`)),
          out(""),
          out(`${tt.labels.focus}:`, "accent"),
          ...t.skills.focus.map((f) => out(`  ▸ ${f.title}`)),
        ];
      case "projects":
        return t.projects.items.flatMap((p) => [
          out(`  ▸ ${p.name} (${p.year}) — ${p.status?.[0] || p.type}`, "accent"),
          out(`    ${p.github}`, "link"),
        ]);
      case "cat": {
        if (!arg) {
          const ids = t.projects.items.map((p) => p.id).join(", ");
          return [out(`${extra.catUsage} ${ids}`, "muted")];
        }
        const project = findProject(arg);
        if (!project) {
          return [
            out(`${extra.catNotFound} ${arg}`, "error"),
            out(`${extra.catUsage} ${t.projects.items.map((p) => p.id).join(", ")}`, "muted"),
          ];
        }
        return [
          out(`${project.name} · ${project.status?.join(" · ") || project.year}`, "accent"),
          out(project.description),
          out(""),
          out(`${extra.stackLabel} ${project.stack.join(" · ")}`, "link"),
          out(extra.featuresLabel, "accent"),
          ...project.features.map((f) => out(`  ✓ ${f}`)),
          out(`  → ${project.github}`, "link"),
        ];
      }
      case "open": {
        const targets = {
          github: IDENTITY.github,
          linkedin: IDENTITY.linkedin,
          ...Object.fromEntries(t.projects.items.map((p) => [p.id.toLowerCase(), p.github])),
        };
        if (!arg) {
          return [out(`${extra.openUsage} ${Object.keys(targets).join(", ")}`, "muted")];
        }
        const url = targets[arg];
        if (!url) {
          return [
            out(`${extra.openNotFound} ${arg}`, "error"),
            out(`${extra.openUsage} ${Object.keys(targets).join(", ")}`, "muted"),
          ];
        }
        window.open(url, "_blank", "noopener,noreferrer");
        return [out(`${extra.opening} ${url}`, "accent")];
      }
      case "certs":
        return [
          out(`${t.certificates.items.length} ${tt.labels.certCount}:`, "accent"),
          ...t.certificates.items.map((c) => out(`  ✓ ${c.title}  ·  ${c.date}`)),
        ];
      case "contact":
        return [
          out(`email     ${IDENTITY.email}`),
          out(`github    ${IDENTITY.github}`, "link"),
          out(`linkedin  ${IDENTITY.linkedin}`, "link"),
        ];
      case "social":
        return [
          out(`github    ${IDENTITY.github}`, "link"),
          out(`linkedin  ${IDENTITY.linkedin}`, "link"),
        ];
      case "status": {
        const originLabel =
          typeof window !== "undefined" ? window.location.origin : "https://layellie.dev";
        const buildLabel = SITE_BUILD.builtAt
          ? `#${SITE_BUILD.commit} (${SITE_BUILD.builtAt})`
          : `#${SITE_BUILD.commit}`;
        void fetchWorkerHealth().then((res) => {
          const line = res.ok
            ? out(`  edge      OK · ${res.latencyMs} ms · POP ${res.edge}`, "accent")
            : res.configured
              ? out(
                  lang === "tr"
                    ? "  edge      yanıt alınamadı (çevrimdışı veya engellendi)"
                    : "  edge      unreachable (offline or blocked)",
                  "error",
                )
              : out(
                  lang === "tr"
                    ? "  edge      yerel geliştirme modu (Worker yapılandırılmadı)"
                    : "  edge      local dev mode (Worker origin not configured)",
                  "muted",
                );
          if (pendingStreamRef.current.length > 0) {
            pendingStreamRef.current.push(line);
          } else {
            setLines((prev) => [...prev, line]);
          }
        });
        return [
          out(
            lang === "tr" ? "Sistem & Altyapı Durumu:" : "System & Infrastructure Status:",
            "accent",
          ),
          out(`  site      ${originLabel} · OK`),
          out(`  build     ${buildLabel}`),
          out(
            lang === "tr"
              ? "  edge      Cloudflare Worker kontrol ediliyor…"
              : "  edge      probing Cloudflare Worker…",
            "muted",
          ),
        ];
      }
      case "admin":
        if (typeof window !== "undefined") {
          window.location.assign("/admin/");
        }
        return [
          out(
            lang === "tr" ? "Yönetim paneline yönlendiriliyor (/admin/)…" : "Opening admin panel (/admin/)…",
            "accent",
          ),
        ];
      case "date":
        return [
          out(
            new Date().toLocaleDateString(lang === "tr" ? "tr-TR" : "en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            }),
          ),
        ];
      case "echo":
        return [out(rest.join(" "))];
      case "sudo":
        return [out(tt.labels.sudo, "error")];
      case "summary":
      case "cv":
        window.dispatchEvent(new CustomEvent("toggle-summary"));
        return [
          out(
            lang === "tr" ? "30 saniyelik özet açılıyor…" : "Opening 30-second overview…",
            "accent",
          ),
        ];
      case "snake":
        setActiveGame("snake");
        return [out(lang === "tr" ? "snake.exe başlatıldı…" : "Launching snake.exe…", "accent")];
      case "typing":
      case "type":
      case "wpm":
        setActiveGame("typing");
        return [
          out(lang === "tr" ? "typing-bench başlatıldı…" : "Launching typing-bench…", "accent"),
        ];
      case "games":
      case "play":
        return [out(extra.gamesMenu, "accent")];
      case "clear":
        return "CLEAR";
      default:
        return [out(`${tt.notFound}: ${name}`, "error"), out(tt.tryHelp, "muted")];
    }
  }

  function executeCommand(raw) {
    if (screenState.planet) remote.planet(false); // hızlı komutun çıktısı gezegenin arkasında kalmasın
    const result = runCommand(raw);
    if (result === "CLEAR") {
      stopStream();
      setLines([]);
      setInput("");
      setHistIdx(-1);
      return;
    }

    // Önceki komutun akışı bitmeden yeni komut gelirse kalan satırları kaybetmeden tamamla.
    const leftover = pendingStreamRef.current.length ? [...pendingStreamRef.current] : [];
    stopStream();

    const shouldStream = result.length > 1 && !prefersReducedMotion();
    if (!shouldStream) {
      setLines((prev) => [...prev, ...leftover, { tone: "cmd", text: raw }, ...result]);
    } else {
      const [firstLine, ...restLines] = result;
      setLines((prev) => [...prev, ...leftover, { tone: "cmd", text: raw }, firstLine]);
      pendingStreamRef.current = restLines;
      setIsStreaming(true);
      streamTimerRef.current = window.setInterval(() => {
        const nextLine = pendingStreamRef.current.shift();
        if (!nextLine) {
          stopStream();
          return;
        }
        setLines((prev) => [...prev, nextLine]);
        if (pendingStreamRef.current.length === 0) {
          stopStream();
        }
      }, 30);
    }

    if (raw.trim()) setHist((h) => [...h, raw]);
    setHistIdx(-1);
    setInput("");
  }

  function submit() {
    executeCommand(input);
  }

  function onKeyDown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    } else if (e.key === "Tab") {
      e.preventDefault();
      const parts = input.trimStart().split(/\s+/);
      if (parts.length === 1 && parts[0]) {
        const commands = [...TERMINAL_CMDS, ...laptopHelp(lang).map(([word]) => word)];
        const match = commands.find((c) => plain(c).startsWith(plain(parts[0])));
        const takesArgument = match === "cat" || match === "open" || laptopArguments(match ?? "", lang).length;
        if (match) setInput(takesArgument ? `${match} ` : match);
      } else if (parts.at(-1) && laptopArguments(parts[0], lang).length) {
        const word = plain(parts.pop());
        const match = laptopArguments(parts[0], lang).find((item) => plain(item).startsWith(word));
        if (match) setInput([...parts, match].join(" "));
      } else if (
        parts.length === 2 &&
        (parts[0].toLowerCase() === "cat" || parts[0].toLowerCase() === "open")
      ) {
        const pool =
          parts[0].toLowerCase() === "open"
            ? ["github", "linkedin", ...t.projects.items.map((p) => p.id)]
            : t.projects.items.map((p) => p.id);
        const match = pool.find((item) => item.toLowerCase().startsWith(parts[1].toLowerCase()));
        if (match) setInput(`${parts[0].toLowerCase()} ${match}`);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!hist.length) return;
      const idx = histIdx === -1 ? hist.length - 1 : Math.max(0, histIdx - 1);
      setHistIdx(idx);
      setInput(hist[idx]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (histIdx === -1) return;
      const idx = histIdx + 1;
      if (idx >= hist.length) {
        setHistIdx(-1);
        setInput("");
      } else {
        setHistIdx(idx);
        setInput(hist[idx]);
      }
    }
  }

  const toneClass = {
    out: "text-muted",
    accent: "text-accent",
    muted: "text-faint",
    error: "text-red-400",
    link: "text-ink/70",
  };

  const titleBar = (
    <div data-terminal-title=""
      className="flex items-center gap-3 border-b border-line bg-surface/80 px-4 py-3">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
        <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
        <span className="h-3 w-3 rounded-full bg-[#28c840]" />
      </div>
      <span className="mx-auto select-none font-mono text-xs text-faint">
        {tt.user}@{tt.host}: ~
      </span>
    </div>
  );

  const quickCommands = (
    <div
      role="group"
      aria-label={lang === "tr" ? "Hızlı terminal komutları" : "Quick terminal commands"}
      className={`flex flex-wrap items-center gap-2 ${
        staged ? "mt-10 justify-center" : "border-b border-line/70 bg-canvas/55 px-4 py-2.5"
      }`}
    >
      <span className="font-mono text-[10px] uppercase tracking-wider text-faint">
        {lang === "tr" ? "Hızlı:" : "Quick:"}
      </span>
      {QUICK_COMMANDS.map((item) => (
        <button
          key={item.cmd}
          type="button"
          onClick={() => {
            if (activeGame) setActiveGame(null);
            executeCommand(item.label[lang] ?? item.cmd);
          }}
          className="rounded-full border border-line bg-surface/70 px-2.5 py-1 font-mono text-[11px] text-muted transition-colors hover:border-accent/45 hover:bg-elevated hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          {item.label[lang] ?? item.label}
        </button>
      ))}
    </div>
  );

  const closeGame = (line) => {
    setActiveGame(null);
    if (line) setLines((prev) => [...prev, line]);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const closePlanet = () => {
    flushSync(() => remote.planet(false)); // terminal yeniden odaklanabilir olsun
    if (!isCoarsePointer()) inputRef.current?.focus({ preventScroll: true }); // telefonda klavye açılmasın
  };

  const body = (
    <div
      ref={bodyRef}
      data-terminal-body=""
      onClick={() => {
        if (!activeGame) inputRef.current?.focus();
      }}
      className="h-[340px] cursor-text overflow-y-auto p-4 font-mono text-[13px] leading-relaxed md:h-[400px] md:p-5"
    >
      {activeGame ? (
        <LazyBoundary
          onFail={() => closeGame(out(loadFailedText(lang), "error"))}
          loading={
            <div className="flex h-full items-center justify-center text-xs text-accent">
              {extra.loadingGame}
            </div>
          }
        >
          <TerminalGames
            mode={activeGame}
            lang={lang}
            onExit={(summary) => closeGame(summary && out(summary, "muted"))}
          />
        </LazyBoundary>
      ) : (
        <>
          {lines.map((l, i) =>
            l.tone === "cmd" ? (
              <div key={i} className="flex gap-2 break-all">
                <span className="shrink-0 text-accent">{prompt}</span>
                <span className="text-ink">{l.text}</span>
              </div>
            ) : (
              <div
                key={i}
                className={`whitespace-pre-wrap break-words ${
                  toneClass[l.tone] || "text-muted"
                }`}
              >
                {renderTerminalLineText(l.text)}
              </div>
            ),
          )}

          <div className="flex items-center gap-2">
            <span className="shrink-0 text-accent">{prompt}</span>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              aria-label="terminal"
              className="flex-1 bg-transparent text-ink caret-accent outline-none"
            />
            {isStreaming && (
              <span
                aria-hidden="true"
                className="h-3.5 w-1.5 shrink-0 animate-pulse rounded-[1px] bg-accent/80"
              />
            )}
          </div>
        </>
      )}
    </div>
  );

  return (
    <section id={id} className={`${WRAP} scroll-mt-28 py-28 md:py-40`}>
      <Reveal>
        <SectionHeader index={tt.index} title={tt.title} kicker={tt.kicker} />
      </Reveal>

      {staged ? (
        <>
          <Reveal y={36} delay={0.05}>
            {quickCommands}
          </Reveal>
          <div ref={stageRef} className="terminal-stage">
            <div aria-hidden className="hero-laptop-glow terminal-stage-glow" />
            <div
              ref={screenRef}
              className="terminal-screen"
              data-shown={screenState.shown && !screenState.planet}
              inert={screenState.shut || screenState.planet ? "" : undefined}
            >
              {titleBar}
              {body}
            </div>
            {screenState.planet && <PlanetControls lang={lang} remote={remote} onClose={closePlanet} />}
            {screenState.shut && (
              <button
                type="button"
                autoFocus
                onClick={() => {
                  flushSync(() => remote.lid(false)); // terminal yeniden odaklanabilir olsun
                  inputRef.current?.focus({ preventScroll: true });
                }}
                className="terminal-stage-open"
              >
                {lang === "tr" ? "Kapağı aç" : "Open the lid"}
              </button>
            )}
          </div>
        </>
      ) : (
        <Reveal y={36} delay={0.05}>
          <div className="mt-10 overflow-hidden rounded-2xl border border-line bg-[#0b0b0e] shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)]">
            {titleBar}
            {quickCommands}
            {body}
          </div>
        </Reveal>
      )}
    </section>
  );
}
