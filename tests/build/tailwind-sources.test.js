import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file) => readFileSync(file, "utf8");
const siteFiles = readdirSync("src/site", { recursive: true })
  .filter((file) => file.endsWith(".jsx"))
  .map((file) => join("src/site", file));

describe("Tailwind source list", () => {
  // Stil taraması yalnızca listedeki dosyalara bakar. Listede olmayan bir bileşen hata vermeden
  // stilsiz kalır: yılan oyununun tahtası böyle görünmez olmuştu.
  it("covers every shared component the site uses", () => {
    const used = new Set(
      ["src/App.jsx", ...siteFiles].flatMap((file) =>
        [...read(file).matchAll(/["'](?:\.\.?\/)+components\/([\w-]+\.jsx)["']/g)].map(([, name]) => name),
      ),
    );
    const shared = readdirSync("src/components").filter((name) => used.has(name));
    expect(shared).toContain("TerminalGames.jsx");
    const config = read("vite.config.js");
    for (const name of shared) expect(config).toContain(`"./components/${name}"`);
  });
});
