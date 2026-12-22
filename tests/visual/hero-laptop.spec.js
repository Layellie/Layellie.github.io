// Hero ve 3D laptopun görünüşünü sabit pozlarda kayıtlı resimlerle karşılaştırır.
// Çalıştır:            npm run test:visual -- hero-laptop
// Görünüş bilerek değiştiyse resimleri yenile (sonra git diff'te gözle kontrol et):
//                      npm run test:visual -- hero-laptop --update-snapshots
// Ekran kartı ve yazı çizimi bilgisayara göre değişir, bu yüzden CI'da değil yerelde çalışır.
import { expect, test } from "@playwright/test";

const SITE_URL = "http://127.0.0.1:4173/";
const DRAG_TO_BACK = 349; // px: sürükleme piksel başına 0.009 radyan çevirir, bu yarım tur eder
// Aynı bilgisayarda çizim neredeyse birebir tekrarlanır (en çok birkaç piksel oynar), o yüzden sınır dardır
const SAME = { threshold: 0.02, maxDiffPixels: 100, timeout: 10_000 };

// Hareket kapalıyken laptop hep aynı açıda durur, meteorlar ve klavye geçişi yoktur
test.use({ viewport: { width: 1440, height: 900 }, contextOptions: { reducedMotion: "reduce" } });

test.beforeEach(async ({ page }) => {
  // Ekrandaki saat her çalıştırmada aynı olsun; dışarıdan gelen veri karışmasın
  await page.clock.setFixedTime(new Date("2026-01-15T09:00:00Z"));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
});

const canvas = (page) => page.locator(".hero-laptop-canvas");

async function openSite(page) {
  await page.goto(SITE_URL);
  await expect(page.locator("[data-hero-laptop]")).toHaveAttribute("data-hero-laptop", "ready", {
    timeout: 20_000,
  });
  await page.evaluate(() => document.fonts.ready);
  // Sayfanın üstündeki ince kumlanma resim dosyalarını iki kattan fazla büyütüyor
  await page.addStyleTag({ content: 'body [aria-hidden][style*="feTurbulence"] { display: none !important; }' });
}

async function openTerminal(page) {
  await openSite(page);
  await page.locator(".terminal-stage").evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(page.locator(".terminal-screen")).toHaveAttribute("data-shown", "true");
}

test("hero on desktop", async ({ page }) => {
  await openSite(page);
  await expect(page).toHaveScreenshot("hero-desktop.png", SAME);
});

test("hero on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 823 });
  await openSite(page);
  await expect(page).toHaveScreenshot("hero-phone.png", SAME);
});

test("laptop from behind", async ({ page }) => {
  await openSite(page);
  const box = await canvas(page).boundingBox();
  const [x, y] = [box.x + box.width / 2 - DRAG_TO_BACK / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + DRAG_TO_BACK, y, { steps: 10 });
  // Fare bırakılınca laptop yine öne döner, resim basılıyken çekilir
  await expect(canvas(page)).toHaveScreenshot("laptop-back.png", SAME);
  await page.mouse.up();
});

test("laptop in the terminal section, open and closed", async ({ page }) => {
  await openTerminal(page);
  await expect(page.locator(".terminal-stage")).toHaveScreenshot("terminal-open.png", SAME);

  const input = page.locator(".terminal-screen input");
  await input.fill("kapak kapat");
  await input.press("Enter");
  await expect(page.locator(".terminal-screen")).toHaveAttribute("data-shown", "false");
  await expect(page.locator(".terminal-stage")).toHaveScreenshot("terminal-closed.png", SAME);
});

test("inside the laptop", async ({ page }) => {
  await openSite(page);
  await page.getByRole("button", { name: "Laptopa gir" }).click();
  await expect(page.getByRole("tabpanel", { name: "Hakkımda" })).toBeVisible();
  await expect(page).toHaveScreenshot("laptop-inside.png", SAME);
});
