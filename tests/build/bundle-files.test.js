// @vitest-environment node
import { build } from "vite";
import { expect, it } from "vitest";

// CSS sayfanın içine gömülüp dosyası silinir. Sonradan inen bir parça o dosyayı yine de isterse indirme
// hata verir ve site kapkara kalır: laptoptaki Oyunlar böyle bozulmuştu. Geliştirme sunucusunda görünmez.
it("does not ask for a file the site build leaves out", { timeout: 60_000 }, async () => {
  const { output } = await build({ configFile: "vite.config.js", logLevel: "error", build: { write: false } });
  const built = new Set(output.map((file) => file.fileName));
  const wanted = output
    .filter((file) => file.type === "chunk")
    .flatMap((file) => file.code.match(/assets\/[\w-]+\.(?:js|css)/g) ?? []);

  expect(wanted.length).toBeGreaterThan(0);
  expect(wanted.filter((name) => !built.has(name))).toEqual([]);
});
