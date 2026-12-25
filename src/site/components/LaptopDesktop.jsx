import { lazy, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  Activity,
  Award,
  Code2,
  FileText,
  FolderGit2,
  Gamepad2,
  LogOut,
  Mail,
  SquareTerminal,
  UserRound,
} from "lucide-react";
import { BrandWordmark } from "../../components/BrandMark.jsx";
import { SUMMARY_TEXT, SummaryContent } from "../../components/SummaryContent.jsx";
import { IDENTITY } from "../../content/publicContent.js";
import { useLang } from "../context/LangContext.jsx";
import { useModalDialog } from "../hooks/useModalDialog.js";
import { WIDE_WRAP, WRAP } from "../lib/browser.js";
import { About } from "../sections/About.jsx";
import { Certificates } from "../sections/Certificates.jsx";
import { Contact, FaqSection } from "../sections/FaqAndContact.jsx";
import { LangSwitch } from "../sections/Navbar.jsx";
import { Projects } from "../sections/Projects.jsx";
import { Skills } from "../sections/Skills.jsx";
import { Terminal } from "../sections/Terminal.jsx";
import { LazyBoundary, LoadFailed } from "./LazyBoundary.jsx";
import { SpriteIcon } from "./UiPrimitives.jsx";

// Sitede karşılığı olmayan uygulamaların kodu ilk açıldıklarında iner
function lazyApp(load) {
  const App = lazy(load);
  return function LazyApp() {
    const { lang } = useLang();
    return (
      <LazyBoundary failed={<LoadFailed className="h-full" />}>
        <App lang={lang} />
      </LazyBoundary>
    );
  };
}
const Games = lazyApp(() => import("./LaptopGames.jsx"));
const TaskManager = lazyApp(() => import("./LaptopTaskManager.jsx"));

function Resume() {
  const { t, lang } = useLang();
  const text = SUMMARY_TEXT[lang] || SUMMARY_TEXT.tr;
  // Yazdırma düzeni özet penceresinde hazır: onu yazdırmaya açar
  const print = () => window.dispatchEvent(new CustomEvent("toggle-summary", { detail: { print: true } }));

  return (
    <section className={WRAP}>
      <div className="mx-auto max-w-4xl space-y-7 rounded-3xl border border-line bg-surface/50 p-6 md:p-10">
        <button
          type="button"
          onClick={print}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-canvas transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <SpriteIcon id="download" className="h-4 w-4" />
          {text.print}
        </button>
        <SummaryContent t={t} lang={lang} identity={IDENTITY} titleId="laptop-cv-title" />
      </div>
    </section>
  );
}

// Sayfadaki bölümler, sayfadaki sırayla; ardından menüdeki Özet'in karşılığı CV ve yalnızca burada olanlar.
// Yalnızca HTML kimlikleri farklı, sayfadakilerle çakışmasın
const APPS = [
  { id: "about", Icon: UserRound, View: () => <About id="laptop-hakkimda" /> },
  { id: "skills", Icon: Code2, View: () => <Skills id="laptop-yetenekler" /> },
  { id: "projects", Icon: FolderGit2, View: () => <Projects id="laptop-projeler" /> },
  { id: "certificates", Icon: Award, View: () => <Certificates id="laptop-sertifikalar" /> },
  {
    id: "terminal",
    label: "Terminal",
    Icon: SquareTerminal,
    View: () => <Terminal id="laptop-terminal" onLaptop={false} />,
  },
  {
    id: "contact",
    Icon: Mail,
    View: () => (
      <>
        <Contact id="laptop-iletisim" />
        <FaqSection id="laptop-sss" />
      </>
    ),
  },
  { id: "cv", label: "CV", Icon: FileText, View: Resume },
  { id: "games", label: { tr: "Oyunlar", en: "Games" }, Icon: Gamepad2, View: Games },
  { id: "tasks", label: { tr: "Görevler", en: "Tasks" }, Icon: Activity, View: TaskManager },
];

// Üst bardaki adı laptop ekranındaki yerine (`spot`, penceredeki px) taşıyan transform; ölçülemezse null
function flightTo(spot, title) {
  const bar = title.getBoundingClientRect();
  if (!title.animate || !bar.width) return null;
  return `translate(${spot.left - bar.left}px, ${spot.top - bar.top}px) scale(${spot.width / bar.width})`;
}

/**
 * Ad girişte laptop ekranındaki yerinden (`from`) üst bara küçülerek gelir, çıkışta (`to`) büyüyerek geri döner.
 * Pencere açılmadan ölçülemez; bu yüzden useModalDialog'dan sonra çağrılır.
 */
function useTitleFlight(from, to, onLeft) {
  const ref = useRef(null);
  const onLeftRef = useRef(onLeft);
  onLeftRef.current = onLeft;

  useEffect(() => {
    const spot = to ?? from;
    if (!spot) return undefined;
    const away = flightTo(spot, ref.current);
    if (!away) return to ? onLeftRef.current() : undefined;
    const easing = "cubic-bezier(0.6, 0, 0.15, 1)";
    const flight = to
      ? ref.current.animate({ transform: ["none", away] }, { duration: 650, easing, fill: "forwards" })
      : ref.current.animate({ transform: [away, "none"] }, { duration: 850, easing });
    if (to) flight.onfinish = () => onLeftRef.current();
    return () => flight.cancel(); // giriş bitmeden çıkılırsa ad üst bardaki yerinden ölçülür
  }, [from, to]);

  return ref;
}

// Yetenekler'deki "Karta git" hangi uygulamayı açar
const APP_OF_CARD = { "data-project-id": "projects", "data-cert-code": "certificates" };

/**
 * Laptopun içi: kamera ekrana girince pencereyi kaplayan masaüstü. Üstte durum çubuğu, altta
 * uygulama çubuğu, ortada sitenin bölümleri. Bir kez açılan uygulama gizlenir ama kapanmaz;
 * terminalin geçmişi ve oyun, sekme değişince kaybolmaz.
 *
 * `onClose` çıkma isteğidir. Üst bileşen `titleTo` verirse ad oraya uçar, varınca `onLeft` çağrılır.
 */
export function LaptopDesktop({ card, titleFrom = null, titleTo = null, onClose, onLeft }) {
  const { t, lang } = useLang();
  const dialogRef = useRef(null);
  const tabsRef = useRef(null);
  const [active, setActive] = useState(APPS[0].id);
  const [opened, setOpened] = useState([APPS[0].id]);
  useModalDialog(dialogRef, onClose, { lightDismiss: false });
  const titleRef = useTitleFlight(titleFrom, titleTo, onLeft);

  const open = (id) => {
    setActive(id);
    setOpened((ids) => (ids.includes(id) ? ids : [...ids, id]));
  };

  useEffect(() => {
    const onCardJump = (event) => {
      const id = APP_OF_CARD[event.detail.attr];
      if (id) flushSync(() => open(id)); // kart, olayın hemen ardından aranıyor
    };
    // Sitenin araması arkadaki sayfada gezdirir; laptopun içindeyken kapalı
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("before-card-jump", onCardJump);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("before-card-jump", onCardJump);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  // Açılınca odak uygulama çubuğunda başlar, ok tuşları hemen çalışır
  useEffect(() => tabsRef.current.children[0].focus(), []);

  // Dar ekranda seçilen uygulama çubuğun dışında kalmışsa görünür yere gelir
  useEffect(() => {
    tabsRef.current
      .querySelector('[aria-selected="true"]')
      .scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [active]);

  // Ok tuşları seçimi de taşır; Tab tuşu çubuktan içeriğe geçer
  const onTabsKeyDown = (event) => {
    const index = APPS.findIndex((app) => app.id === active);
    const next = {
      ArrowRight: (index + 1) % APPS.length,
      ArrowLeft: (index - 1 + APPS.length) % APPS.length,
      Home: 0,
      End: APPS.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    open(APPS[next].id);
    tabsRef.current.children[next].focus();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label={lang === "en" ? "Inside the laptop" : "Laptopun içi"}
      data-title-flight={titleFrom ? "" : undefined}
      data-leaving={titleTo ? "" : undefined}
      onCancel={(event) => {
        // Esc ve telefondaki geri hareketi pencereyi hemen kapatmasın, çıkış geçişi oynasın
        event.preventDefault();
        onClose();
      }}
      className="laptop-desktop fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 text-ink"
    >
      <header className={`${WIDE_WRAP} flex h-16 items-center justify-between gap-4`}>
        <span ref={titleRef} className="relative z-[1] inline-flex origin-top-left">
          <BrandWordmark />
        </span>
        <div className="laptop-fade flex items-center gap-2 md:gap-3">
          <span className="mr-2 hidden items-center gap-2 text-sm text-muted md:inline-flex">
            <span className={`h-2 w-2 rounded-full ${card.isOnline ? "bg-emerald-400" : "bg-faint"}`} />
            <span className="text-ink">{card.statusText}</span>
            <span className="tabular-nums">{card.clock}</span>
          </span>
          <LangSwitch />
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === "en" ? "Leave laptop" : "Laptoptan çık"}
            className="inline-flex min-h-9 items-center gap-2 rounded-full border border-line px-3.5 text-sm font-medium transition-colors hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden />
            <span className="sm:hidden">{lang === "en" ? "Leave" : "Çık"}</span>
            <span className="hidden sm:inline">{lang === "en" ? "Leave laptop" : "Laptoptan çık"}</span>
          </button>
        </div>
      </header>

      <div className="laptop-fade relative min-h-0">
        {APPS.filter((app) => opened.includes(app.id)).map(({ id, View }) => (
          <div
            key={id}
            role="tabpanel"
            aria-labelledby={`laptop-tab-${id}`}
            hidden={id !== active}
            tabIndex={0} // içinde düğme olmayan uygulama da klavyeyle kaydırılabilsin
            className="laptop-app absolute inset-0 overflow-y-auto overflow-x-clip overscroll-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
          >
            <View />
          </div>
        ))}
      </div>

      <div className="laptop-dock-row laptop-fade flex justify-center px-3 pb-3 pt-2 md:pb-4">
        <div
          ref={tabsRef}
          role="tablist"
          aria-label={lang === "en" ? "Apps" : "Uygulamalar"}
          onKeyDown={onTabsKeyDown}
          className="laptop-dock flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5"
        >
          {APPS.map(({ id, label, Icon }) => (
            <button
              key={id}
              id={`laptop-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={id === active}
              tabIndex={id === active ? 0 : -1}
              onClick={() => open(id)}
              className="laptop-tab relative flex min-w-[4.75rem] flex-none flex-col items-center gap-1.5 rounded-xl px-2.5 pb-2.5 pt-2 text-[11px] font-medium text-muted transition-colors hover:bg-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60 md:min-w-[5.75rem] md:text-xs"
            >
              <Icon className="h-5 w-5" aria-hidden />
              {label?.[lang] ?? label ?? t.nav[id]}
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}
