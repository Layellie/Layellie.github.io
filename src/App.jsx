import { Suspense, lazy, startTransition, useEffect, useRef, useState } from "react";
import { recordPortfolioVisit } from "./analytics/visitor.js";
// Public site: içerik build sırasında doğrulanıp hazır JSON olarak gömülür (bkz. build/precomputed-content.js),
// bu yüzden Zod ve çalışma zamanı şema ayrıştırması ilk JS paketine girmez.
import { CONTENT, IDENTITY } from "./content/publicContent.js";
import { LangCtx, useLang } from "./site/context/LangContext.jsx";
import { runViewTransition } from "./site/lib/viewTransition.js";
import {
  NAV_KEYS,
  NOISE,
  SKILL_WIDTH_CLASSES,
  formatRelativePush,
  isAutomatedBrowser,
  resolveInitialLang,
  skillWidthClass,
  whenIdle,
} from "./site/lib/browser.js";
import { BackToTop, IconSprite, Meteors, ScrollProgress } from "./site/components/UiPrimitives.jsx";
import { Navbar } from "./site/sections/Navbar.jsx";
import { DiscordProfileCard, Hero } from "./site/sections/Hero.jsx";
import { Marquee } from "./site/sections/Marquee.jsx";
import { About } from "./site/sections/About.jsx";
import { Skills } from "./site/sections/Skills.jsx";
import { Projects } from "./site/sections/Projects.jsx";
import { CertificateCard, Certificates } from "./site/sections/Certificates.jsx";
import { Terminal } from "./site/sections/Terminal.jsx";
import { Contact, FaqSection } from "./site/sections/FaqAndContact.jsx";
import { Footer } from "./site/sections/Footer.jsx";

export {
  SKILL_WIDTH_CLASSES,
  skillWidthClass,
  isAutomatedBrowser,
  resolveInitialLang,
  formatRelativePush,
  DiscordProfileCard,
  CertificateCard,
  Certificates,
};

// Yalnızca tetiklendiğinde açılan overlay bileşenleri ayrı chunk'ta yüklenir.
const CommandPaletteOverlay = lazy(() =>
  import("./components/PortfolioOverlays.jsx").then((m) => ({ default: m.CommandPaletteOverlay })),
);
const QuickSummaryOverlay = lazy(() =>
  import("./components/PortfolioOverlays.jsx").then((m) => ({ default: m.QuickSummaryOverlay })),
);

function CommandPalette() {
  const { t, lang, setLang } = useLang();
  const [open, setOpen] = useState(false);
  const invokerRef = useRef(null);

  useEffect(() => {
    const captureInvoker = () => {
      if (document.activeElement instanceof HTMLElement) {
        invokerRef.current = document.activeElement;
      }
    };
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => {
          if (!o) captureInvoker();
          return !o;
        });
      }
    };
    const onToggle = () =>
      setOpen((o) => {
        if (!o) captureInvoker();
        return !o;
      });
    window.addEventListener("keydown", onKey);
    window.addEventListener("toggle-cmdk", onToggle);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("toggle-cmdk", onToggle);
    };
  }, []);

  if (!open) return null;

  return (
    <Suspense fallback={null}>
      <CommandPaletteOverlay
        t={t}
        lang={lang}
        setLang={setLang}
        navKeys={NAV_KEYS}
        identity={IDENTITY}
        returnFocusRef={invokerRef}
        onClose={() => setOpen(false)}
      />
    </Suspense>
  );
}

function QuickSummaryModal() {
  const { t, lang } = useLang();
  const [open, setOpen] = useState(false);
  const invokerRef = useRef(null);

  useEffect(() => {
    const onToggle = () =>
      setOpen((v) => {
        if (!v && document.activeElement instanceof HTMLElement) {
          invokerRef.current = document.activeElement;
        }
        return !v;
      });
    window.addEventListener("toggle-summary", onToggle);
    return () => {
      window.removeEventListener("toggle-summary", onToggle);
    };
  }, []);

  if (!open) return null;

  return (
    <Suspense fallback={null}>
      <QuickSummaryOverlay
        t={t}
        lang={lang}
        identity={IDENTITY}
        returnFocusRef={invokerRef}
        onClose={() => setOpen(false)}
      />
    </Suspense>
  );
}

export default function App() {
  const [lang, setLang] = useState(() => {
    if (typeof window === "undefined") return "tr";
    let stored = null;
    try {
      stored = window.localStorage.getItem("lang");
    } catch {
      /* erişim reddedilirse */
    }
    return resolveInitialLang(window.location.search, stored);
  });

  const t = CONTENT[lang];

  const switchLang = (next) => {
    runViewTransition(() => setLang(next));
  };

  useEffect(() => {
    try {
      window.localStorage.setItem("lang", lang);
    } catch {
      /* erişim reddedilirse */
    }
    document.documentElement.lang = lang;
    document.title = `${IDENTITY.name} — ${CONTENT[lang].hero.role}`;
    try {
      const url = new URL(window.location.href);
      const currentParam = url.searchParams.get("lang")?.toLowerCase();
      if (lang === "en") {
        if (currentParam !== "en") {
          url.searchParams.set("lang", "en");
          window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
        }
      } else if (currentParam === "en" || currentParam === "tr") {
        url.searchParams.delete("lang");
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      /* history API desteklenmiyorsa geç */
    }
  }, [lang]);

  // Statik kabuktan sonra ekran dışı bölümleri ayrı macrotask'lere bölerek mount et (0 Long Task, TBT = 0 ms).
  const [mountStage, setMountStage] = useState(() => {
    if (typeof window === "undefined") return 6;
    if (window.__PRERENDERED_SHELL__ && !window.location.hash) return 0;
    return 6;
  });

  useEffect(() => {
    if (mountStage >= 6) return undefined;
    const cancel = whenIdle(
      () => {
        startTransition(() => setMountStage((s) => Math.min(6, s + 1)));
      },
      mountStage === 0 ? 120 : 220,
    );
    return cancel;
  }, [mountStage]);

  // Analitik kaydı, ilk boyamadan sonra boş zamanda başlar (otomasyon botları atlanır).
  useEffect(() => {
    if (isAutomatedBrowser()) return undefined;
    return whenIdle(() => {
      void recordPortfolioVisit({ lang });
    }, 3000);
  }, []);

  return (
    <LangCtx.Provider value={{ lang, setLang: switchLang, t }}>
      <IconSprite />
      <ScrollProgress />
      <BackToTop />
      <QuickSummaryModal />
      {mountStage >= 6 && <CommandPalette />}

      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(70% 55% at 50% -10%, rgba(214,255,63,0.07), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[60] hidden opacity-[0.035] md:block"
        style={{ backgroundImage: NOISE }}
      />

      <Navbar mountStage={mountStage} />

      <main id="main-content" tabIndex={-1} className="relative z-10 overflow-x-clip focus:outline-none">
        {/* Hero arka planı: ince mühendislik nokta ızgarası + yumuşak meteorlar */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-screen min-h-[640px] overflow-hidden -z-10"
        >
          <div className="hero-grid absolute inset-0 opacity-75" />
          <Meteors />
        </div>

        <Hero />
        {mountStage >= 1 && (
          <>
            <Marquee />
            <About />
          </>
        )}
        {mountStage >= 2 && <Skills />}
        {mountStage >= 3 && <Projects />}
        {mountStage >= 4 && <Certificates />}
        {mountStage >= 5 && <Terminal />}
        {mountStage >= 6 && (
          <>
            <FaqSection />
            <Contact />
          </>
        )}
      </main>

      {mountStage >= 6 && <Footer />}
    </LangCtx.Provider>
  );
}
