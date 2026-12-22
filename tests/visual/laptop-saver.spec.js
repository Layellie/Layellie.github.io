// Ekran koruyucunun shader'ları yalnızca gerçek ekran kartında derlenir, bu yüzden yerelde çalışır:
//   npm run test:visual -- laptop-saver
import { expect, test } from "@playwright/test";

test("the ASCII planet is downloaded only for an idle visitor and draws without errors", async ({ page }) => {
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (/Ekran koruyucu|WebGL|Shader/.test(message.text())) problems.push(message.text());
  });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  let planetRequested = false;
  page.on("request", (request) => {
    if (request.url().includes("/laptop/planet.js")) planetRequested = true;
  });
  // Beklemeyi kısalt
  await page.route(/laptop\/idle\.js/, async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace("PREPARE_SECONDS = 10", "PREPARE_SECONDS = 2")
      .replace("SAVER_SECONDS = 20", "SAVER_SECONDS = 3");
    await route.fulfill({ response, body });
  });

  await page.goto("http://127.0.0.1:4173/");
  await expect(page.locator("[data-hero-laptop]")).toHaveAttribute("data-hero-laptop", "ready", {
    timeout: 20_000,
  });
  // Ziyaretçi fareyi oynattıkça kod inmez
  for (let i = 0; i < 8; i++) {
    await page.mouse.move(40 + i * 5, 300);
    await page.waitForTimeout(700);
  }
  expect(planetRequested).toBe(false);

  await expect.poll(() => planetRequested, { timeout: 10_000 }).toBe(true);
  await page.waitForTimeout(6000); // derlenir ve ekranda açılır
  expect(problems).toEqual([]);
});
