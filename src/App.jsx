import { lazy, startTransition, useEffect, useRef, useState } from "react";
import { recordPortfolioVisit } from "./analytics/visitor.js";
// Public site: içerik build sırasında doğrulanıp hazır JSON olarak gömülür (bkz. build/precomputed-content.js),
// bu yüzden Zod ve çalışma zamanı şema ayrıştırması ilk JS paketine girmez.
import { CONTENT, IDENTITY } from "./content/publicContent.js";
import { LangCtx, useLang } from "./site/context/LangContext.jsx";
import { showToast } from "./site/lib/toast.js";
import { runViewTransition } from "./site/lib/viewTransition.js";
import {
  LANG_PATHS,
  NAV_KEYS,
  NOISE,
  SKILL_WIDTH_CLASSES,
  formatRelativePush,
  isAutomatedBrowser,
  resolveInitialLang,
  skillWidthClass,
  whenIdle,
} from "./site/lib/browser.js";
import { LazyBoundary, loadFailedText } from "./site/components/LazyBoundary.jsx";
import { BackToTop, IconSprite, ScrollProgress, ToastHost } from "./site/components/UiPrimitives.jsx";
import { Navbar } from "./site/sections/Navbar.jsx";
import { DiscordProfileCard, Hero, HeroBackdrop } from "./site/sections/Hero.jsx";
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

// Pencere hiç açılmadığı için yerinde mesaj gösterilemez; düğme de bir sonraki basışta yeniden denemeli
function reportOverlayFailure(lang, setOpen) {
  setOpen(false);
  showToast(loadFailedText(lang), { duration: 6000, failed: true });
}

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
    <LazyBoundary onFail={() => reportOverlayFailure(lang, setOpen)}>
      <CommandPaletteOverlay
        t={t}
        lang={lang}
        setLang={setLang}
        navKeys={NAV_KEYS}
        identity={IDENTITY}
        returnFocusRef={invokerRef}
        onClose={() => setOpen(false)}
      />
    </LazyBoundary>
  );
}

function QuickSummaryModal() {
  const { t, lang } = useLang();
  const [open, setOpen] = useState(false);
  const [autoPrint, setAutoPrint] = useState(false);
  const invokerRef = useRef(null);

  useEffect(() => {
    const onToggle = (event) => {
      setAutoPrint(event.detail?.print === true);
      setOpen((v) => {
        if (!v && document.activeElement instanceof HTMLElement) {
          invokerRef.current = document.activeElement;
        }
        return !v;
      });
    };
    window.addEventListener("toggle-summary", onToggle);
    return () => {
      window.removeEventListener("toggle-summary", onToggle);
    };
  }, []);

  if (!open) return null;

  return (
    <LazyBoundary onFail={() => reportOverlayFailure(lang, setOpen)}>
      <QuickSummaryOverlay
        t={t}
        lang={lang}
        identity={IDENTITY}
        returnFocusRef={invokerRef}
        autoPrint={autoPrint}
        onClose={() => setOpen(false)}
      />
    </LazyBoundary>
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
    return resolveInitialLang(window.location.search, stored, window.location.pathname);
  });

  const t = CONTENT[lang];

  const switchLang = (next) => {
    // Yalnızca bilerek seçilen dil hatırlanır; /en/ linkine bir kez girmek ana adresi İngilizce yapmamalı
    try {
      window.localStorage.setItem("lang", next);
    } catch {
      /* erişim reddedilirse */
    }
    runViewTransition(() => setLang(next));
  };

  // Adres seçili dile uyar: Türkçe "/", İngilizce "/en/"
  useEffect(() => {
    const syncAddress = () => {
      try {
        const url = new URL(window.location.href);
        const before = url.href;
        url.pathname = LANG_PATHS[lang];
        url.searchParams.delete("lang");
        if (url.href !== before) {
          window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
        }
      } catch {
        /* history API desteklenmiyorsa geç */
      }
    };
    syncAddress();
    // Laptoptan çıkınca tarayıcı girişteki adrese döner; dil içeride değişmiş olabilir
    window.addEventListener("popstate", syncAddress);
    return () => window.removeEventListener("popstate", syncAddress);
  }, [lang]);

  useEffect(() => {
    // /tr/ linkiyle gelindiyse adres "/" olur; eski İngilizce seçimi kalırsa yenileyince dil geri dönerdi
    try {
      if (lang === "tr" && window.localStorage.getItem("lang") === "en") window.localStorage.removeItem("lang");
    } catch {
      /* erişim reddedilirse */
    }
    document.documentElement.lang = lang;
    document.title = `${IDENTITY.name} — ${CONTENT[lang].hero.role}`;
    // Telefonlarda "Paylaş" düğmesi adres çubuğunu değil bu adresi gönderir
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = new URL(LANG_PATHS[lang], canonical.href).href;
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
      <ToastHost />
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
        {/* Hero arka planı: ince mühendislik nokta ızgarası + imleç feneri + meteorlar */}
        <HeroBackdrop />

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
