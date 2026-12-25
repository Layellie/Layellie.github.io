// Ekran koruyucunun shader'ları yalnızca gerçek ekran kartında derlenir, bu yüzden yerelde çalışır:
//   npm run test:visual -- laptop-saver
import { expect, test } from "@playwright/test";

const SITE_URL = "http://127.0.0.1:4173/";

function collectProblems(page) {
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (/Ekran koruyucu|WebGL|Shader/.test(message.text())) problems.push(message.text());
  });
  return problems;
}

const laptopReady = (page) =>
  expect(page.locator("[data-hero-laptop]")).toHaveAttribute("data-hero-laptop", "ready", {
    timeout: 20_000,
  });

test("the ASCII planet is downloaded only for an idle visitor and draws without errors", async ({ page }) => {
  const problems = collectProblems(page);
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

  await page.goto(SITE_URL);
  await laptopReady(page);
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

const command = (page) => page.locator("#terminal").getByRole("button", { name: "gezegen" });
const planet = (page) => page.getByRole("group", { name: /ASCII gezegen/ });

test("the terminal command opens the planet at once, even when the lid is still closed", async ({ page }) => {
  const problems = collectProblems(page);
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  await page.goto(SITE_URL);
  await laptopReady(page);
  // Hızlı komutlar ekranın ortasındayken laptop aşağıda kalır ve kapağı kapalıdır
  await command(page).evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(page.locator(".terminal-screen")).toHaveAttribute("data-shown", "false");

  await command(page).click();
  await expect(planet(page)).toBeInViewport({ ratio: 1, timeout: 15_000 });
  await page.keyboard.press("Escape");
  await expect(page.locator(".terminal-screen")).toHaveAttribute("data-shown", "true");
  expect(problems).toEqual([]);
});

test("with reduced motion the planet stands still until it is dragged", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  await page.goto(SITE_URL);
  await laptopReady(page);
  await page.locator(".terminal-stage").evaluate((node) => node.scrollIntoView({ block: "center" }));
  await command(page).evaluate((node) => node.click()); // kaydırmadan
  await expect(planet(page)).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1500);

  const { x, y, width, height } = await planet(page).boundingBox();
  const clip = { x: x + width * 0.4, y: y + height * 0.3, width: width * 0.2, height: height * 0.4 };
  const shot = () => page.screenshot({ clip });
  const before = await shot();
  await page.waitForTimeout(500);
  expect(before.equals(await shot())).toBe(true);

  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + height * 0.35, y + height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect(before.equals(await shot())).toBe(false);
});
