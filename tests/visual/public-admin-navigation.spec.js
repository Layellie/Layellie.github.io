import { expect, test } from "@playwright/test";

const SITE_URL = "http://127.0.0.1:4173/";

test.beforeEach(async ({ page }) => {
  await page.route("https://api.github.com/**", (route) => route.fulfill({ status: 403, json: {} }));
});

test("footer anonymous-analytics control toggles opt-out, localizes and is keyboard accessible", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(SITE_URL);
  const toggle = page.getByRole("switch", { name: /Anonim analitik|Anonymous analytics/i });
  await toggle.scrollIntoViewIfNeeded();
  // Default: opted in, TR.
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(toggle).toContainText("Anonim analitik: Açık");

  // Keyboard toggles opt-out and persists the flag.
  await toggle.focus();
  await expect(toggle).toBeFocused();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(toggle).toContainText("Anonim analitik: Kapalı");
  expect(await page.evaluate(() => localStorage.getItem("layellie.analytics.optout.v1"))).toBe("1");

  // Localizes to English while keeping the current state.
  await page.locator('[data-header-controls] button[aria-label="Dil değiştir / Switch language"]').click();
  await expect(toggle).toContainText("Anonymous analytics: Off");

  // Opting back in clears the opt-out flag so a fresh daily identity can form.
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(toggle).toContainText("Anonymous analytics: On");
  expect(await page.evaluate(() => localStorage.getItem("layellie.analytics.optout.v1"))).toBeNull();
});

test("header stays uncluttered while footer exposes localized, keyboard-accessible admin access", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(SITE_URL);

  const controls = page.locator("[data-header-controls]");
  await expect(controls).toBeVisible();
  await expect(controls.locator('[data-admin-login]')).toHaveCount(0);

  const footerLogin = page.locator('[data-admin-login="footer"]');
  await footerLogin.scrollIntoViewIfNeeded();
  await expect(footerLogin).toBeVisible();
  await expect(footerLogin).toHaveText(/Giriş Yap/);
  await expect(footerLogin).toHaveAttribute("href", "/admin/");
  await expect(footerLogin).toHaveAttribute("aria-label", "Giriş Yap");

  await footerLogin.focus();
  await expect(footerLogin).toBeFocused();
  expect(await footerLogin.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe("none");

  await controls.locator('button[aria-label="Dil değiştir / Switch language"]').click();
  await expect(footerLogin).toHaveText(/Log in/);
  await expect(footerLogin).toHaveAttribute("aria-label", "Log in");

  for (const width of [1280, 1440, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await page.locator("header nav").evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return {
        left: bounds.left,
        right: bounds.right,
        viewport: window.innerWidth,
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
      };
    });
    expect(layout.left).toBeGreaterThanOrEqual(0);
    expect(layout.right).toBeLessThanOrEqual(layout.viewport);
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth);
  }

  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(page.getByRole("button", { name: "Menü" })).toBeVisible();
  const tabletHeader = await page.locator("header nav").evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(tabletHeader.scrollWidth).toBeLessThanOrEqual(tabletHeader.clientWidth);
});

test("language, email and footer login actions share the lime hover/focus indicator on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(SITE_URL);

  const controls = page.locator("[data-header-controls]");
  const lang = controls.locator('button[aria-label="Dil değiştir / Switch language"]');
  const mail = page.locator('[data-nav-mail="desktop"]');
  const footerLogin = page.locator('[data-admin-login="footer"]');
  await expect(controls).toBeVisible();

  const hoverColor = async (control) => {
    await control.scrollIntoViewIfNeeded();
    await control.hover();
    let last = null;
    await expect
      .poll(async () => {
        const color = await control.evaluate((element) => getComputedStyle(element).color);
        const settled = color === last;
        last = color;
        return settled;
      }, { timeout: 3000, intervals: [80, 80, 80, 120] })
      .toBe(true);
    await page.mouse.move(0, 0);
    return last;
  };

  const focusViaKeyboard = async (control) => {
    await control.scrollIntoViewIfNeeded();
    await control.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    return control.evaluate((element) => element === document.activeElement);
  };

  for (const control of [lang, mail, footerLogin]) {
    expect(await focusViaKeyboard(control)).toBe(true);
    await expect(control).toBeFocused();
    expect(await control.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe("none");
  }
  const accent = await hoverColor(footerLogin);
  expect(await hoverColor(lang)).toBe(accent);
  expect(await hoverColor(mail)).toBe(accent);
});

test("mobile menu opens as an accessible dialog without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(SITE_URL);
  await page.evaluate(() => localStorage.setItem("lang", "tr"));
  await page.reload();

  await page.getByRole("button", { name: "Menü" }).click();
  const menuEl = page.locator("[data-mobile-menu]");
  await expect(menuEl).toBeVisible();

  const menu = await menuEl.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return {
      left: bounds.left,
      right: bounds.right,
      viewport: window.innerWidth,
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    };
  });
  expect(menu.left).toBeGreaterThanOrEqual(0);
  expect(menu.right).toBeLessThanOrEqual(menu.viewport);
  expect(menu.scrollWidth).toBeLessThanOrEqual(menu.clientWidth);

  await page.keyboard.press("Escape");
  await expect(menuEl).toBeHidden();
});
