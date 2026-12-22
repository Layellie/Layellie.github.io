import { expect, test } from "@playwright/test";

// Kart yandan kayarak gelir. Eşik kartın alanına oranlıydı: dar ekranda hem uzun hem yarısı dışarıda kalan
// kart o orana hiç varamıyor, projelerin yerinde boşluk kalıyordu.
test("everything that slides in does appear on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 520 });
  await page.goto("http://127.0.0.1:4173/");
  await page.locator("footer").waitFor({ state: "attached" });
  await page.addStyleTag({ content: "html { scroll-behavior: auto !important; }" });
  const cards = page.locator("main .reveal");
  expect(await cards.count()).toBeGreaterThan(10);
  const hidden = [];
  for (const card of await cards.all()) {
    await card.evaluate((element) => element.scrollIntoView({ block: "center" }));
    const shown = expect(card).toHaveClass(/is-inview/, { timeout: 1000 });
    await shown.catch(async () => hidden.push((await card.innerText()).slice(0, 40)));
  }
  expect(hidden).toEqual([]);
});
