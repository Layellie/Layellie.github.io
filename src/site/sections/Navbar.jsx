import { useEffect, useRef, useState } from "react";
import { Globe, Mail, Menu, Search, X } from "lucide-react";
import { IDENTITY } from "../../content/publicContent.js";
import { useLang } from "../context/LangContext.jsx";
import { useModalDialog } from "../hooks/useModalDialog.js";
import { useScrollSpy } from "../hooks/useViewport.js";
import {
  META_LABEL,
  NAV_ACTION_INDICATOR,
  NAV_KEYS,
  SECTION_IDS,
  WRAP,
  openMailto,
} from "../lib/browser.js";
import { ObfuscatedEmail, SpriteIcon } from "../components/UiPrimitives.jsx";

export function LangSwitch({ className = "" }) {
  const { lang, setLang } = useLang();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === "tr" ? "en" : "tr")}
      aria-label="Dil değiştir / Switch language"
      className={`inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm font-medium transition-colors ${NAV_ACTION_INDICATOR} ${className}`}
    >
      <Globe className="h-3.5 w-3.5" />
      {lang === "tr" ? "EN" : "TR"}
    </button>
  );
}

function MobileMenuDialog({ onClose, returnFocusRef }) {
  const { t, lang } = useLang();
  const dialogRef = useRef(null);
  useModalDialog(dialogRef, onClose, { lightDismiss: false, returnFocusRef });

  return (
    <dialog
      ref={dialogRef}
      data-mobile-menu=""
      aria-label={lang === "tr" ? "Gezinme menüsü" : "Navigation menu"}
      className="overlay-fade fixed inset-0 z-[70] m-0 h-dvh max-h-none w-screen max-w-none flex-col border-0 bg-canvas p-0 text-ink open:flex xl:hidden"
    >
      <div className={`${WRAP} flex h-16 items-center justify-between`}>
        <span className="font-brand text-xl leading-none tracking-[0.04em]">Laye77ie</span>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          aria-label={lang === "tr" ? "Menüyü kapat" : "Close menu"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className={`${WRAP} flex flex-1 flex-col justify-center gap-2`}>
        {NAV_KEYS.map((n, i) => (
          <a
            key={n.href}
            href={n.href}
            onClick={onClose}
            style={{ "--nav-delay": `${0.1 + i * 0.06}s` }}
            className="mobile-nav-item font-display text-4xl tracking-tight text-ink/90 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            {t.nav[n.key]}
          </a>
        ))}
        <a
          href="#iletisim"
          onClick={(e) => {
            e.preventDefault();
            onClose();
            openMailto(IDENTITY.email);
          }}
          style={{ "--nav-delay": `${0.1 + NAV_KEYS.length * 0.06}s` }}
          className="mobile-nav-item mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3 text-base text-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-inset"
        >
          <Mail className="h-4 w-4" /> <ObfuscatedEmail email={IDENTITY.email} />
        </a>
      </div>
    </dialog>
  );
}

export function Navbar({ mountStage = 6 }) {
  const { t, lang } = useLang();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const active = useScrollSpy(SECTION_IDS, mountStage);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <a href="#main-content" className="skip-link">
        {lang === "tr" ? "İçeriğe atla" : "Skip to main content"}
      </a>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
          scrolled
            ? "border-b border-line/90 bg-canvas/85 shadow-[0_14px_38px_-26px_rgba(0,0,0,0.95)] backdrop-blur-md"
            : "border-b border-transparent"
        }`}
      >
        <nav
          aria-label={lang === "tr" ? "Ana gezinme" : "Primary"}
          className={`${WRAP} flex items-center justify-between transition-[height] duration-300 ${
            scrolled ? "h-16" : "h-16 md:h-20"
          }`}
        >
          <a href="#anasayfa" className="inline-flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" />
            <span className="font-brand text-xl leading-none tracking-[0.04em]">Laye77ie</span>
          </a>

          <div data-header-controls className="hidden min-w-0 items-center gap-3 xl:flex 2xl:gap-6">
            {NAV_KEYS.map((n) => {
              const isActive = active === n.href.slice(1);
              return (
                <a
                  key={n.href}
                  href={n.href}
                  className={`relative whitespace-nowrap text-xs transition-colors 2xl:text-sm ${
                    isActive ? "text-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  {t.nav[n.key]}
                  {isActive && (
                    <span className="absolute -bottom-1.5 left-0 right-0 mx-auto h-1 w-1 rounded-full bg-accent" />
                  )}
                </a>
              );
            })}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("toggle-cmdk"))}
              aria-label={t.cmd.placeholder}
              className="hidden items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:bg-surface 2xl:inline-flex"
            >
              <Search className="h-3.5 w-3.5" />
              <kbd className="font-mono text-[10px] tracking-wide">{META_LABEL} K</kbd>
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("toggle-summary"))}
              data-summary-trigger="desktop"
              aria-label={lang === "tr" ? "30 saniyelik özet" : "30-second overview"}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3 text-xs font-medium text-accent transition-colors hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <SpriteIcon id="file-text" className="h-3.5 w-3.5" />
              {lang === "tr" ? "Özet" : "TL;DR"}
            </button>
            <LangSwitch />
            <a
              href="#iletisim"
              onClick={(e) => {
                e.preventDefault();
                openMailto(IDENTITY.email);
              }}
              data-nav-mail="desktop"
              className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-line px-3 text-xs transition-colors ${NAV_ACTION_INDICATOR} xl:px-4 xl:text-sm`}
            >
              <Mail className="h-3.5 w-3.5" /> {t.nav.mail}
            </a>
          </div>

          <div className="flex items-center gap-2 xl:hidden">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("toggle-summary"))}
              data-summary-trigger="mobile"
              aria-label={lang === "tr" ? "30 saniyelik özet" : "30-second overview"}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3 text-xs font-medium text-accent transition-colors hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <SpriteIcon id="file-text" className="h-3.5 w-3.5" />
              {lang === "tr" ? "Özet" : "TL;DR"}
            </button>
            <LangSwitch />
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Menü"
              aria-expanded={open}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </nav>
      </header>

      {open && <MobileMenuDialog onClose={() => setOpen(false)} returnFocusRef={menuButtonRef} />}
    </>
  );
}
