export const SECTION_IDS = ["hakkimda", "yetenekler", "projeler", "sertifikalar", "iletisim"];

export const NAV_KEYS = [
  { key: "about", href: "#hakkimda" },
  { key: "skills", href: "#yetenekler" },
  { key: "projects", href: "#projeler" },
  { key: "certificates", href: "#sertifikalar" },
  { key: "contact", href: "#iletisim" },
];

export const SKILL_WIDTH_CLASSES = Object.freeze({ normal: "", wide: "lg:col-span-2" });
export const skillWidthClass = (width) => SKILL_WIDTH_CLASSES[width] || "";

export const WRAP = "mx-auto w-full max-w-[1380px] px-6 md:px-10";
// İlk ekran (üst bar + hero) geniş monitörde kenarlara kadar açılır; diğer bölümler WRAP'te kalır.
export const WIDE_WRAP = "mx-auto w-full max-w-[2400px] px-6 md:px-10 2xl:px-16";

// Shared lime hover + keyboard-focus indicator for the primary nav actions
// (language, email, login). Tailwind v4 only applies `hover:` on devices that
// truly support hover, so touch devices never get a stuck highlight.
export const NAV_ACTION_INDICATOR =
  "hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

// About statement highlight tones → Tailwind colour classes. Mirrors the
// canonical `statement[].tone` model so the admin editor and the public site
// stay in sync. `normal` inherits the paragraph's ink colour.
export const STATEMENT_TONE_CLASS = { normal: "", muted: "text-muted", accent: "text-accent" };

export const NOISE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

export const IS_MAC =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad|iPod/.test(navigator.platform || "");
export const META_LABEL = IS_MAC ? "⌘" : "Ctrl";

export const SITE_BUILD =
  typeof __SITE_BUILD__ !== "undefined" ? __SITE_BUILD__ : { commit: "local", builtAt: "" };

// Tarayıcı boştayken çalıştır (ilk boyama / etkileşimi bloklamasın).
export function whenIdle(callback, timeout = 2500) {
  if (typeof window === "undefined") return () => {};
  if ("requestIdleCallback" in window) {
    const id = window.requestIdleCallback(callback, { timeout });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(callback, 200);
  return () => window.clearTimeout(id);
}

// Otomatik tarayıcı / denetim botlarında isteğe bağlı üçüncü parti API yoklamalarını
// (GitHub rate-limit 403, Lanyard, analitik POST) atla; sayfa içeriği değişmez.
const AUTOMATED_UA_RE =
  /HeadlessChrome|Lighthouse|Chrome-Lighthouse|PageSpeed|PTST|Googlebot|Bingbot|Slurp|DuckDuckBot|Baiduspider|YandexBot|SEOSiteCheckup|AhrefsBot|SemrushBot|GTmetrix/i;

export function isAutomatedBrowser(nav = typeof navigator !== "undefined" ? navigator : null) {
  if (!nav) return false;
  if (nav.webdriver === true) return true;
  return AUTOMATED_UA_RE.test(String(nav.userAgent || ""));
}

/** Öğenin üstünde, onu içermeyen açık bir pencere (laptopun içi, arama, özet) var mı? */
export const isBehindDialog = (node) =>
  Array.from(document.querySelectorAll("dialog[open]")).some((dialog) => !dialog.contains(node));

// Spam botlarına karşı e-postayı DOM'da plaintext (@) bırakmadan aç.
export function openMailto(email) {
  if (typeof window === "undefined" || !email) return;
  window.location.href = ["mail", "to:", email].join("");
}

// Her dilin kendi adresi. /tr/ de açılır ama Türkçenin asıl adresi köktür.
export const LANG_PATHS = { tr: "/", en: "/en/" };

/** Sıra: ?lang= (eski linkler), adresteki dil, düğmeyle seçilip kaydedilen dil, Türkçe */
export function resolveInitialLang(search = "", stored = null, pathname = "/") {
  try {
    const param = new URLSearchParams(search).get("lang")?.toLowerCase();
    if (param === "en" || param === "tr") return param;
  } catch {
    /* geçersiz query parametresi → adrese düş */
  }
  const inPath = /^\/(en|tr)(?:\/|$)/i.exec(pathname)?.[1].toLowerCase();
  if (inPath) return inPath;
  return stored === "en" || stored === "tr" ? stored : "tr";
}

function istanbulDayNumber(ms) {
  // Türkiye (UTC+3, sabit) takvim gününe göre gün farkı hesapla (23 saat önce = dün).
  return Math.floor((ms + 3 * 3_600_000) / 86_400_000);
}

export function formatRelativePush(isoDate, lang = "tr", now = Date.now()) {
  if (!isoDate) return "";
  const time = new Date(isoDate).getTime();
  if (Number.isNaN(time)) return "";
  const days = Math.max(0, istanbulDayNumber(now) - istanbulDayNumber(time));
  if (days === 0) return lang === "tr" ? "bugün" : "today";
  if (days === 1) return lang === "tr" ? "dün" : "yesterday";
  if (days < 30) return lang === "tr" ? `${days} gün önce` : `${days}d ago`;
  if (days < 365) {
    const months = Math.floor(days / 30);
    return lang === "tr" ? `${months} ay önce` : `${months}mo ago`;
  }
  const years = Math.floor(days / 365);
  return lang === "tr" ? `${years} yıl önce` : `${years}y ago`;
}
