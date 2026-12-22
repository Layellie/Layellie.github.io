import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { FAQ_CONTENT } from "../../src/content/faq.js";
import { buildContentView } from "../../src/content/contentView.js";
import {
  renderInitialShellHtml,
  renderLlmsTxt,
  renderPage,
  renderSitemapXml,
  renderStructuredData,
} from "../../build/prerender-shell.js";
import site from "../../src/content/site.json";
import projects from "../../src/content/projects.json";
import certificates from "../../src/content/certificates.json";
import skills from "../../src/content/skills.json";
import visuals from "../../src/content/visuals.json";

const view = buildContentView(
  { site, projects, certificates, skills, visuals },
  { includeVisual: false },
);

describe("FAQ content and structured data", () => {
  it("keeps Turkish and English FAQ entries aligned without private contact data", () => {
    expect(FAQ_CONTENT.tr.items.length).toBeGreaterThanOrEqual(3);
    expect(FAQ_CONTENT.en.items.length).toBe(FAQ_CONTENT.tr.items.length);

    for (const locale of ["tr", "en"]) {
      for (const item of FAQ_CONTENT[locale].items) {
        expect(item.q.trim().length).toBeGreaterThan(10);
        expect(item.a.trim().length).toBeGreaterThan(20);
        expect(item.a).not.toMatch(/\+90|05\d{2}/);
      }
    }
  });

  it("emits FAQPage JSON-LD matching the default rendered TR FAQ items", () => {
    const raw = renderStructuredData(
      { identity: view.identity, tr: view.content.tr, en: view.content.en },
      "2026-11-23",
    );
    const parsed = JSON.parse(raw);
    const faqNode = parsed["@graph"].find((node) => node["@type"] === "FAQPage");

    expect(faqNode).toBeDefined();
    expect(faqNode.mainEntity).toHaveLength(FAQ_CONTENT.tr.items.length);
    expect(faqNode.mainEntity[0]).toEqual({
      "@type": "Question",
      name: FAQ_CONTENT.tr.items[0].q,
      acceptedAnswer: {
        "@type": "Answer",
        text: FAQ_CONTENT.tr.items[0].a,
      },
    });
  });

  it("includes the FAQ section and enriched project descriptions in llms.txt", () => {
    const llms = renderLlmsTxt({
      identity: view.identity,
      tr: view.content.tr,
      en: view.content.en,
    });

    expect(llms).toContain("## Frequently Asked Questions");
    expect(llms).toContain(FAQ_CONTENT.en.items[0].q);
    expect(llms).toContain("NtSetTimerResolution");
    expect(llms).toContain("SHA-256");
  });

  it("prerenders the laptop's place without the Discord card, and synced mobile Hero spacing to prevent CLS", () => {
    const shell = renderInitialShellHtml({
      identity: view.identity,
      t: view.content.tr,
      discordPresence: view.discordPresence,
    });

    expect(shell).toContain('data-hero-laptop="waiting"');
    expect(shell).not.toContain("data-discord-presence");
    expect(shell).not.toContain("layellie-banner");
    expect(shell).toContain('mt-2.5 text-sm leading-relaxed text-muted sm:text-base md:mt-3 md:text-lg');
  });

  it("gives each language its own page, with matching head, first screen and structured data", () => {
    const template = readFileSync("index.html", "utf8");
    const open = (lang) => new JSDOM(renderPage(template, view, lang)).window.document;
    const read = (page) => {
      const attribute = (selector, name) => page.querySelector(selector)?.getAttribute(name);
      const graph = JSON.parse(page.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
      return {
        lang: page.documentElement.lang,
        title: page.title,
        canonical: attribute('link[rel="canonical"]', "href"),
        shared: attribute('meta[property="og:url"]', "content"),
        image: attribute('meta[property="og:image"]', "content"),
        role: page.querySelector("#root h2").textContent,
        switchTo: page.querySelector('button[aria-label^="Dil"]').textContent,
        profile: graph.find((node) => node["@type"] === "ProfilePage").url,
        question: graph.find((node) => node["@type"] === "FAQPage").mainEntity[0].name,
        alternates: [...page.querySelectorAll("link[hreflang]")].map((link) => [link.hreflang, link.href]),
      };
    };
    const alternates = [
      ["tr", "https://layellie.dev/"],
      ["en", "https://layellie.dev/en/"],
      ["x-default", "https://layellie.dev/"],
    ];
    const page = (lang, url, image, switchTo) => ({
      lang,
      title: `${view.identity.name} — ${view.content[lang].hero.role}`,
      canonical: url,
      shared: url,
      image: `https://layellie.dev/${image}`,
      role: view.content[lang].hero.role,
      switchTo,
      profile: url,
      question: FAQ_CONTENT[lang].items[0].q,
      alternates,
    });
    expect(read(open("tr"))).toEqual(page("tr", "https://layellie.dev/", "og.png?v=2", "EN"));
    expect(read(open("en"))).toEqual(page("en", "https://layellie.dev/en/", "og-en.png", "TR"));

    const english = open("en").head;
    english.querySelector('script[type="application/ld+json"]').remove(); // okul adları Türkçe kalır
    expect(english.innerHTML.replace(/<!--[\s\S]*?-->/g, "").replaceAll("Kaşmer", "")).not.toMatch(/[ığşçöüİĞŞÇÖÜ]/);
  });

  it("stops the build when a tag to translate is missing from index.html", () => {
    const template = readFileSync("index.html", "utf8").replace('property="og:url"', 'property="og:x"');
    expect(() => renderPage(template, view, "en")).toThrow(/og:url/);
  });

  it("lists both languages in the sitemap", () => {
    const urls = [...renderSitemapXml("2026-12-22").matchAll(/<loc>([^<]+)/g)].map((match) => match[1]);
    expect(urls).toEqual(["https://layellie.dev/", "https://layellie.dev/en/"]);
  });

  it("flows admin-edited site.json FAQ items into FAQPage JSON-LD and llms.txt", () => {
    const customTr = structuredClone(view.content.tr);
    const customEn = structuredClone(view.content.en);
    customTr.faq = { heading: "SSS", kicker: "Test", items: [{ q: "Özel soru?", a: "Özel yanıt." }] };
    customEn.faq = { heading: "FAQ", kicker: "Test", items: [{ q: "Custom question?", a: "Custom answer." }] };

    const parsed = JSON.parse(renderStructuredData({ identity: view.identity, tr: customTr, en: customEn }, "2026-11-26"));
    const faqNode = parsed["@graph"].find((node) => node["@type"] === "FAQPage");
    expect(faqNode.mainEntity).toEqual([
      { "@type": "Question", name: "Özel soru?", acceptedAnswer: { "@type": "Answer", text: "Özel yanıt." } },
    ]);

    const llms = renderLlmsTxt({ identity: view.identity, tr: customTr, en: customEn });
    expect(llms).toContain("**Custom question?** Custom answer.");
  });
});
