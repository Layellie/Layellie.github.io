import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { afterEach, describe, expect, it, vi } from "vitest";

const html = readFileSync("public/404.html", "utf8");

// Sayfa tek başına durur, kendi betiğini çalıştırır; canvas jsdom'da olmadığı için çizim taklit edilir.
function openPage({ url = "https://layellie.dev/yok?lang=tr", canvas = true, best } = {}) {
  let drawn = [];
  const page = new JSDOM(html, {
    url,
    runScripts: "dangerously",
    beforeParse(window) {
      const pen = { fillRect: () => {}, fillText: (text) => drawn.push(text) };
      window.HTMLCanvasElement.prototype.getContext = () => (canvas ? pen : null);
      window.setTimeout = setTimeout;
      window.clearTimeout = clearTimeout;
      window.Math.random = () => 0.5; // ilk yem yılanın satırında, önünde
      if (best) window.localStorage.setItem("layellie-snake-best", best);
    },
  });
  const { document, KeyboardEvent, localStorage } = page.window;
  const press = (key, options) => {
    const event = new KeyboardEvent("keydown", { key, cancelable: true, bubbles: true, ...options });
    document.body.dispatchEvent(event);
    return event.defaultPrevented;
  };
  return {
    document,
    localStorage,
    press,
    drawn,
    status: () => document.getElementById("t-score")?.textContent,
  };
}

afterEach(() => vi.useRealTimers());

describe("404 page", () => {
  it("waits for the visitor, then collects 4, 0, 4 and shares the best score with the terminal", () => {
    vi.useFakeTimers();
    const page = openPage();
    expect(page.status()).toMatch(/404'ü topla/);
    vi.advanceTimersByTime(2000);
    expect(page.status()).toMatch(/404'ü topla/);

    expect(page.press("ArrowRight")).toBe(true);
    expect(page.status()).toBe("Skor: 0 · Rekor: 0");
    for (let i = 0; i < 20 && !page.localStorage.getItem("layellie-snake-best"); i += 1)
      vi.advanceTimersByTime(150);
    expect(page.status()).toBe("Skor: 1 · Rekor: 1");
    expect(page.drawn).toContain("0");

    vi.advanceTimersByTime(10_000);
    expect(page.status()).toMatch(/^Skor: 1 · Çarptın/);
    page.press("w");
    expect(page.status()).toBe("Skor: 0 · Rekor: 1");
  });

  it("leaves other keys and browser shortcuts alone", () => {
    const page = openPage();
    expect(page.press("Tab")).toBe(false);
    expect(page.press("d", { ctrlKey: true })).toBe(false);
    expect(page.status()).toMatch(/404'ü topla/);
  });

  it("speaks English, and keeps its links when the canvas is missing", () => {
    expect(openPage({ url: "https://layellie.dev/x?lang=en" }).status()).toMatch(/Collect the lost 404/);
    const english = openPage({ url: "https://layellie.dev/en/yok" });
    expect(english.document.documentElement.lang).toBe("en");
    expect(english.document.getElementById("t-home").getAttribute("href")).toBe("/en/");
    expect(openPage({ url: "https://layellie.dev/tr/yok" }).document.documentElement.lang).toBe("tr");
    const plain = openPage({ canvas: false });
    expect(plain.document.getElementById("board")).toBeNull();
    expect(plain.document.getElementById("t-home").getAttribute("href")).toBe("/");
  });
});
