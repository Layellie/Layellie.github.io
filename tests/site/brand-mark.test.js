import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { renderInitialShellHtml } from "../../build/prerender-shell.js";
import { BrandWordmark } from "../../src/components/BrandMark.jsx";
import { CONTENT, IDENTITY } from "../../src/content/publicContent.js";
import { BRAND_MARK_INNER, BRAND_MARK_OUTER } from "../../src/site/lib/brandMark.js";

describe("brand mark", () => {
  it.each(["public/favicon.svg", "admin/public/favicon.svg"])("is the same drawing in %s", (file) => {
    const svg = readFileSync(file, "utf8");
    expect(svg).toContain(BRAND_MARK_OUTER);
    expect(svg).toContain(BRAND_MARK_INNER);
  });
});

describe("wordmark", () => {
  it("is the same drawing in the prerendered navbar and in React", () => {
    const shell = renderInitialShellHtml({ identity: IDENTITY, t: CONTENT.tr });
    expect(shell).toContain(renderToStaticMarkup(createElement(BrandWordmark)));
  });

  // Tailwind yalnızca listedeki dosyaları tarar; listede olmayan bileşenin sınıfları CSS'e hiç girmez
  it.each([
    ["vite.config.js", ["BrandMark", "SummaryContent"]],
    ["vite.admin.config.js", ["BrandMark"]],
  ])("has its component in the class scan of %s", (config, components) => {
    const source = readFileSync(config, "utf8");
    for (const name of components) expect(source).toContain(`"./components/${name}.jsx"`);
  });
});
