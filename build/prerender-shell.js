import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { resolveAvailabilityConfig } from "../src/content/availability.js";
import { resolveFaqContent } from "../src/content/faq.js";
import { LANG_PATHS, WIDE_WRAP } from "../src/site/lib/browser.js";
import { WORDMARK, WORDMARK_ACCENT, WORDMARK_INK } from "../src/site/laptop/wordmark.js";
import { HERO_GRID_CLASS, HERO_INTRO_CLASS, HERO_SLOT_CLASS } from "../src/site/lib/heroLayout.js";

const CONTENT_KEYS = ["site", "projects", "certificates", "skills", "visuals"];
const SITE_URL = "https://layellie.dev";
const OG_IMAGE = { tr: "og.png?v=2", en: "og-en.png" };

// Panelden girilmeyen kısa metinler; arayüzdeki karşılıkları Navbar.jsx'te
const SHELL_TEXT = {
  tr: { skip: "İçeriğe atla", summary: "Özet", otherLang: "EN", certificates: "doğrulanmış sertifika", projects: "Projeler" },
  en: { skip: "Skip to main content", summary: "TL;DR", otherLang: "TR", certificates: "verified certificates", projects: "Projects" },
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderAnimatedWord(text, offset = 0) {
  return [...text]
    .map(
      (ch, i) =>
        `<span class="hero-char inline-block" style="--i:${offset + i}">${escapeHtml(ch)}</span>`,
    )
    .join("");
}

const GLOBE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>';

function isValidDiscordUserId(value) {
  return /^\d{17,20}$/.test(String(value ?? "").trim());
}

// Laptop gelene kadar yerini tutar. Discord kartı buraya konmaz: açılışta bir an görünüp kayboluyordu.
const LAPTOP_SLOT_HTML = `<div data-hero-laptop="waiting" class="${HERO_SLOT_CLASS}"><div aria-hidden="true" class="hero-laptop-layer hero-laptop-glow"></div></div>`;

/**
 * Hero + üst bar için statik başlangıç HTML'i üretir.
 * Tarayıcı JS'i indirmeden ilk boyamada (FCP + LCP) başlığı, alt metinleri
 * ve laptopun yerini çizer; React yüklendiğinde #root'u devralır.
 */
export function renderInitialShellHtml({ identity, t, lang = "tr", discordPresence = null, availability = null, availabilityTone = "available" }) {
  const { hero, nav } = t;
  const text = SHELL_TEXT[lang];
  const showDiscordCard =
    Boolean(discordPresence?.enabled) && isValidDiscordUserId(discordPresence?.userId);
  const av = resolveAvailabilityConfig(availability || { tone: availabilityTone });
  const pingStyleAttr = av.pingStyle ? ` style="background-color:${escapeHtml(av.color)}"` : "";
  const dotStyleAttr = av.dotStyle
    ? ` style="background-color:${escapeHtml(av.color)};box-shadow:0 0 8px ${escapeHtml(av.color)}99"`
    : "";
  const availabilityHtml = av.visible
    ? `<span class="relative flex h-2.5 w-2.5">${av.pulse ? `<span class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${av.pingClass}"${pingStyleAttr}></span>` : ""}<span class="relative inline-flex h-2.5 w-2.5 rounded-full ${av.dotClass}"${dotStyleAttr}></span></span><span class="text-muted">${escapeHtml(hero.available)}</span><span class="text-faint">/</span>`
    : "";

  return [
    '<div aria-hidden="true" class="pointer-events-none fixed inset-0 z-0" style="background:radial-gradient(70% 55% at 50% -10%, rgba(214,255,63,0.07), transparent 70%)"></div>',
    `<a href="#main-content" class="skip-link">${text.skip}</a>`,
    '<header class="fixed inset-x-0 top-0 z-50 border-b border-transparent transition-all duration-500">',
    `<nav class="${WIDE_WRAP} flex h-16 items-center justify-between max-[359px]:px-3 md:h-20">`,
    `<a href="#anasayfa" class="inline-flex items-center"><svg viewBox="0 0 ${WORDMARK.width} ${WORDMARK.height}" role="img" aria-label="LAYE77IE" class="h-4 w-auto min-[360px]:h-5 sm:h-6"><path d="${WORDMARK_INK}" fill="currentColor"></path><path d="${WORDMARK_ACCENT}" class="fill-accent"></path></svg></a>`,
    '<div data-header-controls class="hidden min-w-0 items-center gap-3 xl:flex 2xl:gap-6">',
    `<a href="#hakkimda" class="relative whitespace-nowrap text-xs transition-colors 2xl:text-sm text-ink">${escapeHtml(nav.about)}<span class="absolute -bottom-1.5 left-0 right-0 mx-auto h-1 w-1 rounded-full bg-accent"></span></a>`,
    `<a href="#yetenekler" class="relative whitespace-nowrap text-xs transition-colors 2xl:text-sm text-muted hover:text-ink">${escapeHtml(nav.skills)}</a>`,
    `<a href="#projeler" class="relative whitespace-nowrap text-xs transition-colors 2xl:text-sm text-muted hover:text-ink">${escapeHtml(nav.projects)}</a>`,
    `<a href="#sertifikalar" class="relative whitespace-nowrap text-xs transition-colors 2xl:text-sm text-muted hover:text-ink">${escapeHtml(nav.certificates)}</a>`,
    `<a href="#iletisim" class="relative whitespace-nowrap text-xs transition-colors 2xl:text-sm text-muted hover:text-ink">${escapeHtml(nav.contact)}</a>`,
    `<button type="button" data-summary-trigger="desktop" class="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3 text-xs font-medium text-accent transition-colors">${text.summary}</button>`,
    `<button type="button" aria-label="Dil değiştir / Switch language" class="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm font-medium transition-colors">${GLOBE_SVG}${text.otherLang}</button>`,
    `<a href="#iletisim" data-nav-mail="desktop" class="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-line px-3 text-xs transition-colors xl:px-4 xl:text-sm">${escapeHtml(nav.mail)}</a>`,
    "</div>",
    '<div class="flex items-center gap-2 xl:hidden">',
    `<button type="button" data-summary-trigger="mobile" class="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent transition-colors">${text.summary}</button>`,
    `<button type="button" aria-label="Dil değiştir / Switch language" class="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm font-medium transition-colors">${GLOBE_SVG}${text.otherLang}</button>`,
    '<button type="button" aria-label="Menü" class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5" aria-hidden="true"><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg></button>',
    "</div>",
    "</nav></header>",
    '<main id="main-content" tabindex="-1" class="relative z-10 overflow-x-clip focus:outline-none">',
    '<div aria-hidden="true" class="pointer-events-none absolute inset-x-0 top-0 h-screen min-h-[640px] overflow-hidden -z-10"><div class="hero-grid absolute inset-0 opacity-75"></div></div>',
    `<section id="anasayfa" class="${WIDE_WRAP} relative flex flex-col justify-center pb-14 pt-20 lg:min-h-screen lg:pb-16 lg:pt-28">`,
    showDiscordCard ? `<div class="${HERO_GRID_CLASS}">` : "<div>",
    '<div class="hero-rise mb-5 flex flex-wrap items-center gap-2.5 text-xs sm:text-sm lg:mb-8 lg:gap-3" style="--hero-dur:0.7s">',
    availabilityHtml,
    `<span class="inline-flex items-center gap-1 text-muted"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg> ${escapeHtml(hero.location)}</span>`,
    "</div>",
    '<div class="relative min-w-0 lg:col-start-1">',
    '<div aria-hidden="true" class="hero-glow pointer-events-none absolute -left-[6%] top-1/2 -z-10 h-[130%] w-[55%] -translate-y-1/2 rounded-full blur-[60px] md:blur-[100px]" style="background:radial-gradient(circle, var(--color-accent) 0%, transparent 70%)"></div>',
    `<h1 aria-label="${escapeHtml(identity.name)}." class="relative font-display font-semibold tracking-[-0.03em] leading-[0.9] lg:leading-[0.82] ${showDiscordCard ? "text-[clamp(3rem,13.5vw,4.5rem)] lg:text-[clamp(3.25rem,min(10.5vw,19vh),max(10.5rem,8.75vw))]" : "text-[clamp(3.25rem,14vw,12.5rem)]"}">`,
    `<span aria-hidden="true" class="block overflow-hidden pb-[0.08em]"><span class="block">${renderAnimatedWord("Samet", 0)}</span></span><span class="sr-only"> </span>`,
    `<span aria-hidden="true" class="-mb-[0.1em] block overflow-hidden pb-[0.18em]"><span class="block">${renderAnimatedWord("Kaşmer", 5)}<span class="hero-char inline-block text-accent" style="--i:11"><span class="hero-dot inline-block">.</span></span></span></span>`,
    "</h1>",
    "</div>",
    showDiscordCard ? LAPTOP_SLOT_HTML : "",
    `<div class="${HERO_INTRO_CLASS}" style="--hero-delay:0.1s;--hero-dur:0.75s">`,
    '<div class="max-w-xl">',
    `<h2 class="font-display text-lg tracking-tight sm:text-xl md:text-2xl">${escapeHtml(hero.role)}</h2>`,
    `<p class="mt-2.5 text-sm leading-relaxed text-muted sm:text-base md:mt-3 md:text-lg">${escapeHtml(hero.tagline)}</p>`,
    "</div>",
    '<div class="flex flex-wrap items-center gap-3 sm:gap-4">',
    `<a href="#projeler" class="group inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-medium text-canvas transition hover:opacity-90">${escapeHtml(hero.ctaProjects)}<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 transition-transform group-hover:translate-y-0.5" aria-hidden="true"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg></a>`,
    `<a href="#iletisim" class="inline-flex items-center gap-2 rounded-full border border-line px-6 py-3 text-sm font-medium transition hover:bg-surface">${escapeHtml(hero.ctaContact)}</a>`,
    "</div></div></div></section></main>",
  ].join("");
}

/**
 * Yapay zeka arama motorları ve LLM tarayıcıları için standart `llms.txt` üretir.
 * İçerik doğrudan `src/content/*.json` dosyalarından geldiği için admin paneli
 * güncellemelerinde otomatik olarak taze kalır.
 */
export function renderLlmsTxt({ identity, tr, en }) {
  const siteUrl = "https://layellie.dev";
  const lines = [
    `# ${identity.name} (${identity.handle})`,
    "",
    `> ${en.hero.role} (${tr.hero.role}) — ${en.hero.location}. ${en.hero.tagline}`,
    "",
    "## About",
    "",
    ...en.about.paragraphs,
    "",
    "### Key Facts",
    ...en.about.facts.map((f) => `- **${f.label}:** ${f.value}`),
    "",
    "## Skills",
    "",
    "### Focus Areas",
    ...en.skills.focus.map((f) => `- **${f.title}:** ${f.desc} (${f.tags.join(", ")})`),
    "",
    "### Core Technologies",
    ...en.skills.languages.map((l) => `- **${l.name}:** ${l.note}`),
    "",
    "### Additional Tools & Stack",
    ...en.skills.more.map((g) => `- **${g.group}:** ${g.items.map((it) => it.name).join(", ")}`),
    "",
    "## Open-Source Projects",
    "",
    ...en.projects.items.map(
      (p) =>
        `- [${p.name}](${p.github}): ${p.description} (Stack: ${p.stack.join(", ")}; License: ${p.license}; Year: ${p.year})`,
    ),
    "",
    "## Verified Certificates",
    "",
    ...tr.certificates.items.map(
      (c) => `- ${c.title} — ${c.issuer} (${c.skill}, ${c.date})`,
    ),
    "",
    "## Frequently Asked Questions",
    "",
    ...resolveFaqContent(en, "en").items.map((item) => `- **${item.q}** ${item.a}`),
    "",
    "## Links",
    "",
    `- [Portfolio](${siteUrl}${LANG_PATHS.en}): Main portfolio website in English`,
    `- [Portfolio (Turkish)](${siteUrl}${LANG_PATHS.tr}): The same website in Turkish`,
    `- [GitHub](${identity.github}): Open-source repositories and contributions`,
    `- [LinkedIn](${identity.linkedin}): Professional profile`,
    `- [Sitemap](${siteUrl}/sitemap.xml): XML sitemap`,
    "",
  ];
  return `${lines.join("\n")}`;
}

/**
 * Güncel portfolyo içeriğinden Schema.org `@graph` JSON-LD üretir
 * (ProfilePage + Person + Credentials + WebSite + yayınlı açık kaynak projeler).
 */
export function renderStructuredData(
  { identity, tr, en },
  modifiedAt = new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  lang = "tr",
) {
  const t = lang === "en" ? en : tr;
  const isoModified = /^\d{4}-\d{2}-\d{2}$/.test(String(modifiedAt))
    ? `${modifiedAt}T00:00:00Z`
    : String(modifiedAt);
  const siteUrl = `${SITE_URL}/`;
  const pageUrl = `${SITE_URL}${LANG_PATHS[lang]}`;
  const personId = `${siteUrl}#person`;
  const websiteId = `${siteUrl}#website`;
  const knowsAbout = [
    ...new Set([
      ...t.skills.languages.map((l) => l.name),
      ...t.skills.focus.map((f) => f.title),
    ]),
  ];

  const certsByIssuer = new Map();
  for (const cert of t.certificates?.items || []) {
    certsByIssuer.set(cert.issuer, (certsByIssuer.get(cert.issuer) || 0) + 1);
  }
  const credentials = [...certsByIssuer.entries()].map(([issuer, count]) => ({
    "@type": "EducationalOccupationalCredential",
    name: `${issuer} (${count} ${SHELL_TEXT[lang].certificates})`,
    credentialCategory: "certificate",
    recognizedBy: { "@type": "Organization", name: issuer },
  }));

  const graph = [
    {
      "@type": "ProfilePage",
      "@id": `${pageUrl}#profilepage`,
      url: pageUrl,
      inLanguage: lang,
      name: `${identity.name} — ${t.hero.role}`,
      dateModified: isoModified,
      mainEntity: { "@id": personId },
      isPartOf: { "@id": websiteId },
    },
    {
      "@type": "Person",
      "@id": personId,
      name: identity.name,
      alternateName: [identity.handle, "Laye77ie", "Samet Kasmer"],
      url: siteUrl,
      image: `${siteUrl}${OG_IMAGE[lang]}`,
      jobTitle: t.hero.role,
      description: t.hero.tagline,
      homeLocation: {
        "@type": "Place",
        name: t.hero.location || "Bursa, Türkiye",
      },
      knowsLanguage: ["tr", "en"],
      alumniOf: [
        { "@type": "CollegeOrUniversity", name: "Kütahya Dumlupınar Üniversitesi" },
        { "@type": "CollegeOrUniversity", name: "Anadolu Üniversitesi" },
      ],
      sameAs: [
        identity.github,
        identity.linkedin,
      ].filter(Boolean),
      knowsAbout,
      ...(credentials.length ? { hasCredential: credentials } : {}),
    },
    {
      "@type": "WebSite",
      "@id": websiteId,
      url: siteUrl,
      name: `${identity.name} — ${t.hero.role}`,
      inLanguage: ["tr", "en"],
      author: { "@id": personId },
    },
    ...t.projects.items.map((p) => ({
      "@type": "SoftwareSourceCode",
      name: p.name,
      description: p.description,
      codeRepository: p.github,
      programmingLanguage: p.stack,
      ...(p.license === "MIT"
        ? { license: "https://opensource.org/licenses/MIT" }
        : p.license
          ? { license: p.license }
          : {}),
      ...(p.year ? { datePublished: String(p.year) } : {}),
      author: { "@id": personId },
    })),
    ...(resolveFaqContent(t, lang).items.length
      ? [
          {
            "@type": "FAQPage",
            "@id": `${pageUrl}#faq`,
            mainEntity: resolveFaqContent(t, lang).items.map((item) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: {
                "@type": "Answer",
                text: item.a,
              },
            })),
          },
        ]
      : []),
  ];

  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll(
    "</script",
    "<\\/script",
  );
}

/**
 * JavaScript çalıştırmayan arama motoru ve AI tarayıcıları (OAI-SearchBot, PerplexityBot vb.)
 * için biyografi, zaman çizelgesi, projeler ve sertifikaları saf HTML olarak sunar.
 */
export function renderNoScriptSummary({ identity, t, lang = "tr" }) {
  const text = SHELL_TEXT[lang];
  const projects = (t.projects?.items || [])
    .map((p) => `<a href="${escapeHtml(p.github)}">${escapeHtml(p.name)}</a>`)
    .join(" · ");
  const certCount = (t.certificates?.items || []).length;
  const activeRoles = (t.about?.timeline || [])
    .filter((item) => item?.active && item?.title)
    .map((item) => item.title)
    .join(" · ");
  const roleSuffix = activeRoles ? ` ${escapeHtml(activeRoles)}.` : "";
  return `<noscript><article><h2>${escapeHtml(identity.name)} (${escapeHtml(identity.handle)})</h2><p>${escapeHtml(t.hero.role)} — ${escapeHtml(t.hero.location)}.${roleSuffix} ${certCount} ${text.certificates}.</p><p>${text.projects}: ${projects}</p><p><a href="${escapeHtml(identity.github)}">GitHub</a> · <a href="${escapeHtml(identity.linkedin)}">LinkedIn</a> · <a href="https://layellie.dev/llms.txt">llms.txt</a></p></article></noscript>`;
}

/**
 * Her build'de güncel `<lastmod>` tarihiyle `sitemap.xml` üretir.
 */
export function renderSitemapXml(today = new Date().toISOString().slice(0, 10)) {
  const languages = Object.entries(LANG_PATHS);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...languages.flatMap(([, page]) => [
      "  <url>",
      `    <loc>${SITE_URL}${page}</loc>`,
      // Her sayfa, kendisi dahil bütün dilleri listelemeli; yoksa Google eşleşmeyi saymaz
      ...languages.map(
        ([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${SITE_URL}${href}"/>`,
      ),
      `    <lastmod>${today}</lastmod>`,
      "    <changefreq>monthly</changefreq>",
      "    <priority>1.0</priority>",
      "  </url>",
    ]),
    "</urlset>",
    "",
  ].join("\n");
}

/** Türkçe `index.html`'in <head>'ini İngilizceye çevirir. Metinler içerikten gelir, panelden değişince uyar. */
function translateHead(html, { identity, t }) {
  const title = escapeHtml(`${identity.name} — ${t.hero.role}`);
  const description = escapeHtml(`${identity.name} (${identity.handle}): ${t.hero.tagline}`);
  const url = `${SITE_URL}${LANG_PATHS.en}`;
  const image = `${SITE_URL}/${OG_IMAGE.en}`;
  const attribute = (tag, value) => [
    new RegExp(`(<${tag.replace(" ", "\\s+")}\\s+(?:content|href)=")[^"]*`),
    (_, start) => start + value,
  ];
  const changes = [
    [/<html lang="tr"/, () => '<html lang="en"'],
    [/<title>[^<]*/, () => `<title>${title}`],
    [/<meta\s+name="keywords"[^>]*>\s*/, () => ""], // Türkçe arama sözcükleri; Google bu etiketi zaten okumaz
    attribute('meta name="description"', description),
    attribute('link rel="canonical"', url),
    attribute('meta property="og:title"', title),
    attribute('meta property="og:description"', description),
    attribute('meta property="og:url"', url),
    attribute('meta property="og:image"', image),
    attribute('meta property="og:locale"', "en_US"),
    attribute('meta property="og:locale:alternate"', "tr_TR"),
    attribute('meta name="twitter:title"', title),
    attribute('meta name="twitter:description"', description),
    attribute('meta name="twitter:image"', image),
  ];
  return changes.reduce((page, [pattern, replacement]) => {
    if (!pattern.test(page)) throw new Error(`İngilizce sayfa üretilemedi, index.html'de bulunamadı: ${pattern}`);
    return page.replace(pattern, replacement);
  }, html);
}

/** Sayfanın bir dildeki hâli: <head>, yapısal veri, ilk ekran ve JS'siz özet. */
export function renderPage(html, view, lang) {
  const { identity, content } = view;
  const t = content[lang];
  const shell = renderInitialShellHtml({
    identity,
    t,
    lang,
    discordPresence: view.discordPresence,
    availability: view.availability,
  });
  const structuredData = renderStructuredData({ identity, tr: content.tr, en: content.en }, undefined, lang);
  return (lang === "en" ? translateHead(html, { identity, t }) : html)
    .replace(
      /<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i,
      () => `<script type="application/ld+json">${structuredData}</script>`,
    )
    .replace(
      '<div id="root"></div>',
      () => `<div id="root">${shell}</div>\n    ${renderNoScriptSummary({ identity, t, lang })}`,
    );
}

/**
 * Public site build'inde:
 * 1) `index.html` içindeki harici `.css` dosyasını `<style>` olarak inline eder (0 render-blocking CSS isteği).
 * 2) İlk ekranın (Navbar + Hero) statik HTML'ini `<div id="root">` içine gömer; böylece FCP ve LCP
 *    JavaScript indirilmesini/çalışmasını beklemeden ilk HTML paketiyle anında boyanır.
 * 3) Güncel portfolyo içeriğinden JSON-LD (`@graph`), `llms.txt` ve `sitemap.xml` dosyalarını otomatik üretir.
 * 4) İngilizce sayfayı `/en/` adresine ayrı HTML olarak yazar; `/tr/` Türkçe sayfanın kopyasıdır.
 */
export function inlineAndPrerenderShellPlugin() {
  let root = process.cwd();

  return {
    name: "inline-css-and-prerender-shell",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      root = config.root;
    },
    async generateBundle(_options, bundle) {
      const htmlAsset = bundle["index.html"];
      if (!htmlAsset || htmlAsset.type !== "asset") return;

      const contentDir = path.resolve(root, "src", "content");
      const files = {};
      for (const key of CONTENT_KEYS) {
        files[key] = JSON.parse(await readFile(path.join(contentDir, `${key}.json`), "utf8"));
      }
      const { buildContentView } = await import(
        pathToFileURL(path.join(contentDir, "contentView.js")).href
      );
      const view = buildContentView(files, { includeVisual: false });

      let html = String(htmlAsset.source);

      // Harici stylesheet bağlantısını bulup CSS içeriğini inline <style> olarak göm
      // ve index.html'deki küçük başlangıç <style> bloğunu tek etikette birleştir.
      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === "asset" && fileName.endsWith(".css")) {
          const cssHref = `/${fileName.replaceAll("\\", "/")}`;
          const linkRegex = new RegExp(
            `<link\\s+[^>]*rel=["']stylesheet["'][^>]*href=["']${cssHref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'][^>]*>`,
            "i",
          );
          if (linkRegex.test(html)) {
            const cssText = String(item.source).replaceAll("</style", "<\\/style");
            html = html.replace("<style>html{background:#08080a;color-scheme:dark}</style>", "");
            html = html.replace(linkRegex, `<style>html{background:#08080a;color-scheme:dark}${cssText}</style>`);
            delete bundle[fileName];
            // Sonradan inen parçalar silinen dosyayı istemesin; Vite indirme listesini bundan sonra yazar
            for (const chunk of Object.values(bundle)) chunk.viteMetadata?.importedCss.delete(fileName);
          }
        }
      }

      // Vite'ın <head>'e eklediği module script etiketini </body> öncesine taşı
      // ve açık `defer` ekleyerek statik render-blocking denetleyicilerini de memnun et.
      const movedScripts = [];
      html = html.replace(
        /\s*<script\s+type=["']module["'][^>]*src=["'][^"']+["'][^>]*><\/script>/gi,
        (match) => {
          const normalized = /\b(?:defer|async)\b/i.test(match)
            ? match.trim()
            : match.trim().replace("<script ", "<script defer ");
          movedScripts.push(normalized);
          return "";
        },
      );
      if (movedScripts.length) {
        html = html.replace(
          "</body>",
          `    ${movedScripts.join("\n    ")}\n  </body>`,
        );
      }

      // Üretim HTML'indeki yorum satırlarını ve etiketler arası gereksiz girintileri temizle.
      const pageFor = (lang) =>
        renderPage(html, view, lang)
          .replace(/<!--[\s\S]*?-->/g, "")
          .replace(/>\r?\n\s+</g, "><");

      htmlAsset.source = pageFor("tr");
      this.emitFile({ type: "asset", fileName: "en/index.html", source: pageFor("en") });
      this.emitFile({ type: "asset", fileName: "tr/index.html", source: htmlAsset.source });

      this.emitFile({
        type: "asset",
        fileName: "llms.txt",
        source: renderLlmsTxt({
          identity: view.identity,
          tr: view.content.tr,
          en: view.content.en,
        }),
      });

      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: renderSitemapXml(),
      });
    },
  };
}
