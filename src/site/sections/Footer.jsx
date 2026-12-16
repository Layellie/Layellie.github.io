import { useCallback, useEffect, useRef, useState } from "react";
import { LogIn } from "lucide-react";
import {
  analyticsOptedOut,
  recordPortfolioVisit,
  setAnalyticsOptOut,
} from "../../analytics/visitor.js";
import { IDENTITY } from "../../content/publicContent.js";
import { fetchWorkerHealth } from "../../presence/systemStatus.js";
import { useLang } from "../context/LangContext.jsx";
import { useNearViewport } from "../hooks/useViewport.js";
import { NAV_ACTION_INDICATOR, SITE_BUILD, WRAP, isAutomatedBrowser } from "../lib/browser.js";
import { showToast } from "../lib/toast.js";
import { SpriteIcon } from "../components/UiPrimitives.jsx";

const ANALYTICS_TOGGLE_TEXT = {
  tr: {
    label: "Anonim analitik",
    on: "Açık",
    off: "Kapalı",
    aria: "Anonim analitik ölçümünü aç veya kapat",
  },
  en: {
    label: "Anonymous analytics",
    on: "On",
    off: "Off",
    aria: "Turn anonymous analytics on or off",
  },
};

function AnalyticsToggle() {
  const { lang } = useLang();
  const text = ANALYTICS_TOGGLE_TEXT[lang] || ANALYTICS_TOGGLE_TEXT.tr;
  const [enabled, setEnabled] = useState(() => !analyticsOptedOut());
  const toggle = () => {
    const next = !enabled;
    setAnalyticsOptOut(!next);
    setEnabled(next);
    showToast(
      next
        ? lang === "tr"
          ? "Anonim analitik açıldı"
          : "Anonymous analytics enabled"
        : lang === "tr"
          ? "Anonim analitik kapatıldı"
          : "Anonymous analytics disabled",
    );
    // Opting back in mints a fresh daily identity and counts today's visit.
    if (next) void recordPortfolioVisit();
  };
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={text.aria}
      onClick={toggle}
      className={`inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs transition-colors ${NAV_ACTION_INDICATOR}`}
    >
      <span className={`h-2 w-2 rounded-full ${enabled ? "bg-accent" : "bg-muted"}`} />
      <span>
        {text.label}: {enabled ? text.on : text.off}
      </span>
    </button>
  );
}

function SystemStatusPill() {
  const { lang } = useLang();
  const ref = useRef(null);
  const near = useNearViewport(ref, "250px 0px");
  const [health, setHealth] = useState(null);

  const probe = useCallback(async (signal) => {
    const res = await fetchWorkerHealth({ signal });
    if (!signal?.aborted) setHealth(res);
  }, []);

  useEffect(() => {
    if (!near || isAutomatedBrowser() || !import.meta.env.VITE_ADMIN_ORIGIN) return undefined;
    const controller = new AbortController();
    void probe(controller.signal);
    return () => controller.abort();
  }, [near, probe]);

  const isDegraded = health?.configured && health.ok === false;
  const label = health?.ok
    ? `Edge · ${health.latencyMs} ms`
    : isDegraded
      ? lang === "en"
        ? "Edge offline"
        : "Edge yanıt yok"
      : lang === "en"
        ? "Systems operational"
        : "Sistemler aktif";

  const title = health?.ok
    ? `Cloudflare Edge (${health.edge}) · #${SITE_BUILD.commit}`
    : `Build #${SITE_BUILD.commit}`;

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => void probe()}
      title={title}
      className={`inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 font-mono text-xs tabular-nums transition-colors ${NAV_ACTION_INDICATOR}`}
    >
      <span className={`h-2 w-2 rounded-full ${isDegraded ? "bg-muted" : "bg-emerald-400"}`} />
      <span>{label}</span>
    </button>
  );
}

export function Footer() {
  const { t } = useLang();
  return (
    <footer className="relative z-10 border-t border-line">
      <div
        className={`${WRAP} flex flex-col items-center justify-between gap-4 py-8 text-sm text-muted md:flex-row`}
      >
        <span>
          © 2026 Samet Kaşmer —{" "}
          <span className="font-brand text-base tracking-[0.04em] text-ink/80">
            @{IDENTITY.handle}
          </span>
        </span>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <SystemStatusPill />
          <AnalyticsToggle />
          <a
            href="/admin/"
            aria-label={t.nav.login}
            data-admin-login="footer"
            className={`inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs text-muted transition-colors ${NAV_ACTION_INDICATOR}`}
          >
            <LogIn className="h-3.5 w-3.5" /> {t.nav.login}
          </a>
          <a
            href={IDENTITY.github}
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub"
            className="transition-colors hover:text-ink"
          >
            <SpriteIcon id="github" className="h-4 w-4" />
          </a>
          <a
            href={IDENTITY.linkedin}
            target="_blank"
            rel="noreferrer"
            aria-label="LinkedIn"
            className="transition-colors hover:text-ink"
          >
            <SpriteIcon id="linkedin" className="h-4 w-4" />
          </a>
          <a href="#anasayfa" className="transition-colors hover:text-ink">
            {t.footer.backToTop}
          </a>
        </div>
      </div>
    </footer>
  );
}
