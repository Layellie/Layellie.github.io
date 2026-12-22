// @vitest-environment jsdom
import { access } from "node:fs/promises";
import path from "node:path";
import { StrictMode, useRef } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../../src/App.jsx";
import LegacyProjectVisual from "../../src/components/LegacyProjectVisuals.jsx";
import { portfolioFiles } from "../../src/content/loadContent.js";
import { buildContentView } from "../../src/content/contentView.js";
import { renderNoScriptSummary } from "../../build/prerender-shell.js";
import { runViewTransition } from "../../src/site/lib/viewTransition.js";
import { useModalDialog } from "../../src/site/hooks/useModalDialog.js";
import { Reveal } from "../../src/site/components/UiPrimitives.jsx";
import { usePauseOffscreen } from "../../src/site/hooks/useViewport.js";
import { summarizeRepoLanguages } from "../../src/site/sections/Projects.jsx";

let reducedMotionMatches = false;

beforeAll(() => {
  window.matchMedia = (query) => ({
    get matches() {
      return query === "(prefers-reduced-motion: reduce)" ? reducedMotionMatches : false;
    },
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });

  if (typeof window.localStorage?.setItem !== "function") {
    const store = new Map();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (k) => (store.has(String(k)) ? store.get(String(k)) : null),
        setItem: (k, v) => store.set(String(k), String(v)),
        removeItem: (k) => store.delete(String(k)),
        clear: () => store.clear(),
      },
    });
  }

  if (typeof globalThis.IntersectionObserver === "undefined") {
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

afterEach(() => {
  reducedMotionMatches = false;
  cleanup();
  window.localStorage?.clear?.();
  window.history.replaceState(null, "", "/");
});

describe("portfolio content hygiene", () => {
  it("keeps about.facts balanced (even count) and aligned across locales", () => {
    const trFacts = portfolioFiles.site.tr.about.facts;
    const enFacts = portfolioFiles.site.en.about.facts;
    expect(trFacts.length).toBe(enFacts.length);
    expect(trFacts.length % 2).toBe(0);
  });

  it("avoids duplicate skill names across cards and additional groups and includes core web stack", () => {
    const cardNamesTr = portfolioFiles.skills.skillCards.map((item) =>
      item.tr.name.trim().toLocaleLowerCase("tr-TR"),
    );
    const extraNamesTr = portfolioFiles.skills.additionalGroups.flatMap((group) =>
      group.items.map((item) => item.tr.name.trim().toLocaleLowerCase("tr-TR")),
    );
    const allTr = [...cardNamesTr, ...extraNamesTr];
    expect(new Set(allTr).size).toBe(allTr.length);

    const names = portfolioFiles.skills.skillCards.map((item) => item.tr.name);
    expect(names).toEqual(
      expect.arrayContaining(["React", "Tailwind CSS", "Cloudflare Workers", "Docker"]),
    );
  });

  it("links every certificate to an existing skill ID and an existing public PDF file", async () => {
    const skillIds = new Set([
      ...portfolioFiles.skills.skillCards.map((item) => item.id),
      ...portfolioFiles.skills.additionalGroups.flatMap((group) =>
        group.items.map((item) => item.id),
      ),
    ]);

    for (const cert of portfolioFiles.certificates.items) {
      expect(cert.shared.relatedSkillId).toBeTruthy();
      expect(skillIds.has(cert.shared.relatedSkillId)).toBe(true);
      const diskPath = path.join(process.cwd(), "public", cert.shared.file.replace(/^\//, ""));
      await expect(access(diskPath)).resolves.toBeUndefined();
    }
  });

  it("derives active roles dynamically in noscript summary", () => {
    const view = buildContentView(portfolioFiles, { includeVisual: false });
    const html = renderNoScriptSummary({ identity: view.identity, t: view.content.tr });
    expect(html).toContain("Admongrel");
    expect(html).toContain("14 doğrulanmış sertifika");
  });
});

describe("public site accessibility and language behavior", () => {
  it("renders skip link, main landmark, sequential FAQ/Contact numbering, and syncs document.title with language", () => {
    const { container } = render(<App />);

    const skipLink = screen.getByRole("link", { name: "İçeriğe atla" });
    expect(skipLink.getAttribute("href")).toBe("#main-content");
    expect(container.querySelector("main#main-content")).toBeTruthy();

    expect(container.querySelector("#sss")?.textContent).toContain("(06)");
    expect(container.querySelector("#iletisim")?.textContent).toContain("(07)");

    expect(document.title).toBe("Samet Kaşmer — Full-Stack Developer & Sistem Geliştirici");

    const langButton = screen.getAllByRole("button", { name: "Dil değiştir / Switch language" })[0];
    fireEvent.click(langButton);
    expect(document.documentElement.lang).toBe("en");
    expect(document.title).toBe("Samet Kaşmer — Full-Stack Developer & Systems Engineer");
    expect(screen.getByRole("link", { name: "Skip to main content" })).toBeTruthy();
  });

  it("puts the chosen language back in the address when the browser returns to an older one", () => {
    window.history.replaceState(null, "", "/en/");
    render(<App />);
    fireEvent.click(screen.getAllByRole("button", { name: "Dil değiştir / Switch language" })[0]);
    expect(window.location.pathname).toBe("/");

    window.history.replaceState(null, "", "/en/"); // laptoptan çıkınca girişteki adres
    fireEvent.popState(window);
    expect(document.documentElement.lang).toBe("tr");
    expect(window.location.pathname).toBe("/");
  });

  it("moves old language links to the new address and remembers only a language chosen with the button", () => {
    const canonical = document.createElement("link");
    canonical.rel = "canonical";
    canonical.href = "https://layellie.dev/";
    document.head.append(canonical);
    window.localStorage.removeItem("lang");
    window.history.replaceState(null, "", "/?lang=en&utm_source=x#projeler");
    render(<App />);
    const address = () => window.location.pathname + window.location.search + window.location.hash;
    expect(address()).toBe("/en/?utm_source=x#projeler");
    expect(canonical.href).toBe("https://layellie.dev/en/");
    expect(window.localStorage.getItem("lang")).toBeNull();

    const button = () => screen.getAllByRole("button", { name: "Dil değiştir / Switch language" })[0];
    fireEvent.click(button());
    expect(address()).toBe("/?utm_source=x#projeler");
    expect(canonical.href).toBe("https://layellie.dev/");
    expect(window.localStorage.getItem("lang")).toBe("tr");

    fireEvent.click(button());
    expect(address()).toBe("/en/?utm_source=x#projeler");
    expect(window.localStorage.getItem("lang")).toBe("en");

    canonical.remove();
    window.localStorage.removeItem("lang");
    window.history.replaceState(null, "", "/");
  });

  it("stays Turkish after a reload when a Turkish link was opened by someone who had chosen English", () => {
    window.localStorage.setItem("lang", "en");
    window.history.replaceState(null, "", "/tr/");
    render(<App />);
    expect(window.location.pathname).toBe("/");
    cleanup();
    render(<App />); // aynı adresle yeniden yükleme
    expect(document.documentElement.lang).toBe("tr");
    expect(window.location.pathname).toBe("/");
  });

  it("leaves Escape to a window opened above the skill panel", () => {
    const { container } = render(<App />);
    fireEvent.click(container.querySelector("#yetenekler button[aria-pressed]"));
    const panel = () => screen.queryByRole("button", { name: "Paneli kapat" });
    expect(panel()).toBeTruthy();

    const above = document.createElement("dialog");
    above.setAttribute("open", "");
    document.body.append(above);
    expect(fireEvent.keyDown(window, { key: "Escape" })).toBe(true); // engellenmedi
    expect(panel()).toBeTruthy();
    above.remove();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(panel()).toBeNull();
  });

  it("opens 30s Quick Summary in a native dialog and restores focus on Escape", async () => {
    render(<App />);
    const trigger = screen.getAllByRole("button", { name: "30 saniyelik özet" })[0];
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = await screen.findByRole("dialog");
    expect(dialog.tagName).toBe("DIALOG");

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(document.activeElement).toBe(trigger);
  });

  it("skips ScrambleText interval when prefers-reduced-motion is active", () => {
    reducedMotionMatches = true;
    const setIntervalSpy = vi.spyOn(window, "setInterval");
    render(<App />);
    const beforeCalls = setIntervalSpy.mock.calls.length;

    const heading = screen.getByRole("heading", { level: 2, name: /Hakkımda/ });
    const scrambleSpan = heading.querySelector(".scramble-lock");
    expect(scrambleSpan).toBeTruthy();
    fireEvent.mouseEnter(scrambleSpan);
    expect(setIntervalSpy.mock.calls.length).toBe(beforeCalls);
    setIntervalSpy.mockRestore();
  });
});

describe("interactive project visuals and view transitions", () => {
  const trMock = portfolioFiles.site.tr.mock;

  it("supports interactive Standby purge and Game Mode toggle in TimerMock", () => {
    render(<LegacyProjectVisual componentId="legacy-standby" mock={trMock} lang="tr" />);
    expect(screen.getByText("3.4 GB")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Temizle" }));
    expect(screen.getByText("0.18 GB")).toBeTruthy();

    const toggle = screen.getByRole("switch", { name: trMock.gameMode });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
  });

  it("filters clipboard entries live and highlights clicked item in ClipboardMock", () => {
    render(<LegacyProjectVisual componentId="legacy-clipboard" mock={trMock} lang="tr" />);
    const search = screen.getByLabelText(trMock.search);
    fireEvent.change(search, { target: { value: "Fatura" } });
    expect(screen.getByText("Fatura No: 2026-0192")).toBeTruthy();
    expect(screen.queryByText("github.com/Layellie")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Fatura No: 2026-0192/ }));
    expect(screen.getByText("Kopyalandı")).toBeTruthy();
  });

  it("toggles EyeHealthMock countdown state and fullscreen postpone switch", () => {
    render(<LegacyProjectVisual componentId="legacy-eyehealth" mock={trMock} lang="tr" />);
    const pauseBtn = screen.getByRole("button", { name: trMock.eyeRunning });
    fireEvent.click(pauseBtn);
    expect(screen.getByRole("button", { name: "Duraklatıldı" })).toBeTruthy();

    const postpone = screen.getByRole("switch", { name: trMock.eyeFullscreen });
    expect(postpone.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(postpone);
    expect(postpone.getAttribute("aria-checked")).toBe("false");
  });

  it("runs view transitions with cleanup when supported and skips under reduced motion", async () => {
    const prepare = vi.fn();
    const cleanupFn = vi.fn();
    const update = vi.fn();
    const original = document.startViewTransition;

    document.startViewTransition = vi.fn((cb) => {
      cb();
      return { finished: Promise.resolve() };
    });

    runViewTransition(update, { prepare, cleanup: cleanupFn });
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(cleanupFn).toHaveBeenCalledTimes(1));

    reducedMotionMatches = true;
    runViewTransition(update, { prepare, cleanup: cleanupFn });
    expect(document.startViewTransition).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(2);

    document.startViewTransition = original;
  });

  it("applies hybrid 50/50 Cursor Specular Spotlight and 3D Tilt split and tracks pointer coordinates", async () => {
    const { container } = render(<App />);

    // Spotlight alanları: Hakkımda bilgi kutusu + Yetenekler bento kartları + Daha Fazla + Katkı grafiği
    const aboutSpotlightItems = container.querySelectorAll("#hakkimda [data-spotlight-item]");
    const skillSpotlightItems = container.querySelectorAll("#yetenekler [data-spotlight-item]");
    expect(aboutSpotlightItems.length).toBe(portfolioFiles.site.tr.about.facts.length);
    expect(skillSpotlightItems.length).toBe(portfolioFiles.skills.skillCards.length);
    expect(container.querySelectorAll("#projeler .spotlight-card").length).toBeGreaterThanOrEqual(1);

    // 3D Tilt korunan alanlar: Odak kartları + GitHub istatistik + Proje kartları + Sertifikalar
    expect(container.querySelectorAll("#yetenekler .tilt-card").length).toBe(
      portfolioFiles.skills.focusAreas.length,
    );
    expect(container.querySelectorAll("#projeler .tilt-card").length).toBeGreaterThanOrEqual(
      1 + portfolioFiles.projects.items.length,
    );
    expect(container.querySelectorAll("#sertifikalar .tilt-card").length).toBe(
      portfolioFiles.certificates.items.length,
    );

    // SpotlightGroup pointermove koordinatlarını CSS değişkenlerine yazar, pointerleave'de kapatır
    const skillGroup = skillSpotlightItems[0].closest("div.grid");
    expect(skillGroup).toBeTruthy();
    fireEvent.pointerMove(skillGroup, { clientX: 120, clientY: 80 });
    await waitFor(() => {
      expect(skillSpotlightItems[0].style.getPropertyValue("--spot-opacity")).toBe("1");
      expect(skillSpotlightItems[0].style.getPropertyValue("--spot-x")).toMatch(/px$/);
    });

    fireEvent.pointerLeave(skillGroup);
    expect(skillSpotlightItems[0].style.getPropertyValue("--spot-opacity")).toBe("0");
  });

  it("moves admin login from navbar to footer and provides quick clickable terminal chips and links", async () => {
    const { container } = render(<App />);

    expect(container.querySelector("header [data-admin-login]")).toBeNull();
    const footerAdmin = container.querySelector('footer [data-admin-login="footer"]');
    expect(footerAdmin).toBeTruthy();
    expect(footerAdmin.getAttribute("href")).toBe("/admin/");

    const chip = screen.getByRole("button", { name: "neofetch" });
    fireEvent.click(chip);

    const terminalSection = container.querySelector("#terminal");
    await waitFor(() => {
      const ghLink = terminalSection.querySelector('a[href="https://github.com/Layellie"]');
      expect(ghLink).toBeTruthy();
      expect(ghLink.getAttribute("target")).toBe("_blank");
    });
  });

  it("opens certificate preview modal with copyable code and PDF open/download actions and restores focus", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const { container } = render(<App />);
    const firstCard = container.querySelector("[data-cert-code]");
    expect(firstCard.tagName).toBe("BUTTON");
    const expectedCode = firstCard.getAttribute("data-cert-code");

    firstCard.focus();
    fireEvent.click(firstCard);

    const dialog = await screen.findByRole("dialog");
    expect(dialog.tagName).toBe("DIALOG");
    expect(dialog.textContent).toContain(expectedCode);

    fireEvent.click(screen.getByRole("button", { name: "Kopyala" }));
    expect(writeText).toHaveBeenCalledWith(expectedCode);

    const openPdf = screen.getByRole("link", { name: "PDF Aç" });
    const downloadPdf = screen.getByRole("link", { name: "PDF İndir" });
    expect(openPdf.getAttribute("target")).toBe("_blank");
    expect(downloadPdf.hasAttribute("download")).toBe(true);

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(document.activeElement).toBe(firstCard);
  });

  it("ignores stale async close events queued by React StrictMode remounts", async () => {
    const origShowModal = HTMLDialogElement.prototype.showModal;
    const origClose = HTMLDialogElement.prototype.close;
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      setTimeout(() => this.dispatchEvent(new Event("close")), 0);
    };

    const onClose = vi.fn();
    function StrictDialogHarness() {
      const ref = useRef(null);
      useModalDialog(ref, onClose, { lightDismiss: false });
      return <dialog ref={ref} data-testid="strict-dialog">Open</dialog>;
    }

    try {
      render(
        <StrictMode>
          <StrictDialogHarness />
        </StrictMode>,
      );

      await new Promise((resolve) => setTimeout(resolve, 25));
      expect(onClose).not.toHaveBeenCalled();

      const dialog = screen.getByTestId("strict-dialog");
      expect(dialog.open).toBe(true);
      dialog.close();
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    } finally {
      HTMLDialogElement.prototype.showModal = origShowModal;
      HTMLDialogElement.prototype.close = origClose;
    }
  });

  it("toggles Reveal is-inview bidirectionally on scroll enter and leave by default", () => {
    let observerCallback = null;
    const OrigIO = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver = class {
      constructor(cb) {
        observerCallback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    };

    try {
      const { container } = render(
        <Reveal x={-80} y={0}>
          <span>Animasyon</span>
        </Reveal>,
      );
      const box = container.firstChild;
      expect(box.classList.contains("is-inview")).toBe(false);
      expect(box.style.getPropertyValue("--rx")).toBe("-80px");

      act(() => observerCallback([{ isIntersecting: true }]));
      expect(box.classList.contains("is-inview")).toBe(true);

      act(() => observerCallback([{ isIntersecting: false }]));
      expect(box.classList.contains("is-inview")).toBe(false);

      act(() => observerCallback([{ isIntersecting: true }]));
      expect(box.classList.contains("is-inview")).toBe(true);
    } finally {
      globalThis.IntersectionObserver = OrigIO;
    }
  });

  it("marks a block as off screen only while it is out of view, and stops watching on unmount", () => {
    let notify;
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback) {
          notify = callback;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const Block = () => {
      const ref = useRef(null);
      usePauseOffscreen(ref);
      return <div ref={ref} />;
    };
    const { container, unmount } = render(<Block />);
    const paused = () => container.firstChild.hasAttribute("data-offscreen");
    expect(paused()).toBe(false);
    notify([{ isIntersecting: false }]);
    expect(paused()).toBe(true);
    // Hızlı kaydırmada iki değişiklik birlikte gelir, sonuncusu geçerlidir
    notify([{ isIntersecting: false }, { isIntersecting: true }]);
    expect(paused()).toBe(false);
    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });

  it("renders section header draw lines, hero lantern, contact parallax lines, and dual-layer project parallax", async () => {
    const { container } = render(<App />);

    expect(container.querySelectorAll(".section-header-line").length).toBeGreaterThanOrEqual(4);
    expect(container.querySelector(".contact-line-left")).toBeTruthy();
    expect(container.querySelector(".contact-line-right")).toBeTruthy();

    const projectArticles = container.querySelectorAll("#projeler article[data-project-id]");
    expect(projectArticles.length).toBeGreaterThanOrEqual(3);
    expect(projectArticles[0].querySelector(".project-layer-visual")?.style.getPropertyValue("--plx")).toBe("-52px");
    expect(projectArticles[1].querySelector(".project-layer-visual")?.style.getPropertyValue("--plx")).toBe("52px");
    expect(projectArticles[0].querySelector(".project-layer-copy")?.style.getPropertyValue("--plx")).toBe("-32px");

    const lantern = container.querySelector("[data-hero-lantern]");
    expect(lantern).toBeTruthy();
    const wrap = lantern.parentElement;
    wrap.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1200, height: 800, right: 1200, bottom: 800 });

    fireEvent.pointerMove(window, { clientX: 300, clientY: 220 });
    await waitFor(() => {
      expect(lantern.style.getPropertyValue("--ho")).toBe("1");
      expect(lantern.style.getPropertyValue("--hx")).toBe("300.0px");
    });

    fireEvent.pointerLeave(document);
    expect(lantern.style.getPropertyValue("--ho")).toBe("0");
  });

  it("renders GitHub heatmap floating tooltip, 7-day summary, and live latest-push badge", () => {
    window.localStorage.setItem(
      "layellie_github_stats_cache_v4",
      JSON.stringify({
        stats: { repos: 12, stars: 25, followers: 8 },
        repos: [
          {
            id: 1,
            name: "EyeHealth",
            html_url: "https://github.com/Layellie/EyeHealth",
            pushed_at: "2026-12-10T10:00:00Z",
          },
          {
            id: 2,
            name: "StandbyAndTimer",
            html_url: "https://github.com/Layellie/StandbyAndTimer",
            pushed_at: new Date().toISOString(),
          },
        ],
        downloadsByRepo: {},
        latestTagByRepo: {},
        timestamp: Date.now(),
      }),
    );
    window.localStorage.setItem(
      "layellie_github_contrib_v1",
      JSON.stringify({
        days: [
          { date: "2026-12-10", count: 2, level: 1 },
          { date: "2026-12-11", count: 0, level: 0 },
          { date: "2026-12-12", count: 5, level: 3 },
          { date: "2026-12-13", count: 3, level: 2 },
          { date: "2026-12-14", count: 1, level: 1 },
          { date: "2026-12-15", count: 4, level: 3 },
          { date: "2026-12-16", count: 6, level: 4 },
        ],
        total: 320,
        timestamp: Date.now(),
      }),
    );

    const { container } = render(<App />);
    const pushBadge = container.querySelector("[data-latest-push]");
    expect(pushBadge).toBeTruthy();
    expect(pushBadge.textContent).toContain("StandbyAndTimer");
    expect(pushBadge.getAttribute("href")).toBe("https://github.com/Layellie/StandbyAndTimer");

    const cell = container.querySelector('[data-contrib-date="2026-12-16"]');
    expect(cell).toBeTruthy();
    expect(container.querySelector("[data-heatmap-tooltip]")).toBeNull();

    fireEvent.mouseEnter(cell);
    const tooltip = container.querySelector("[data-heatmap-tooltip]");
    expect(tooltip).toBeTruthy();
    expect(tooltip.textContent).toContain("6");
    expect(tooltip.textContent).toContain("2026");

    fireEvent.mouseLeave(cell.closest(".overflow-x-auto"));
    expect(container.querySelector("[data-heatmap-tooltip]")).toBeNull();
  });

  it("outputs terminal lines immediately under prefers-reduced-motion without timer delay", () => {
    reducedMotionMatches = true;
    const { container } = render(<App />);
    const chip = screen.getByRole("button", { name: "neofetch" });
    fireEvent.click(chip);

    const terminalSection = container.querySelector("#terminal");
    expect(terminalSection.querySelector('a[href="https://github.com/Layellie"]')).toBeTruthy();
  });

  it("searches projects, skills, and certificates in Cmd+K and opens certificate modal or shows toast on email copy", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const { container } = render(<App />);

    // Open Cmd+K palette via Ctrl+K
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const searchInput = await screen.findByPlaceholderText(/Komut ara/i);

    // Search for a skill ("C++")
    fireEvent.change(searchInput, { target: { value: "C++" } });
    expect(screen.getAllByText(/Yetenek/i).length).toBeGreaterThanOrEqual(1);

    // Search for an IBM certificate and click it -> opens certificate preview dialog
    const cmdDialog = searchInput.closest("dialog");
    fireEvent.change(searchInput, { target: { value: "AI4Future" } });
    const certHit = within(cmdDialog).getByRole("button", { name: /AI4Future/i });
    fireEvent.click(certHit);

    const certDialog = await screen.findByRole("dialog");
    expect(certDialog.getAttribute("data-cert-preview-modal")).toBe("");

    // Copy credential ID inside modal -> shows live toast
    fireEvent.click(screen.getByRole("button", { name: "Kopyala" }));
    await waitFor(() => {
      const toast = container.querySelector("[data-site-toast]");
      expect(toast).toBeTruthy();
      expect(toast.textContent).toContain("Doğrulama kodu kopyalandı");
    });

    // Close cert modal, reopen Cmd+K, copy email -> shows email toast
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(container.querySelector("[data-cert-preview-modal]")).toBeNull());

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const input2 = await screen.findByPlaceholderText(/Komut ara/i);
    const cmdDialog2 = input2.closest("dialog");
    fireEvent.change(input2, { target: { value: "sametkasmer16" } });
    fireEvent.click(within(cmdDialog2).getByRole("button", { name: /sametkasmer16@gmail\.com/i }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("sametkasmer16@gmail.com");
      const toast = container.querySelector("[data-site-toast]");
      expect(toast).toBeTruthy();
      expect(toast.textContent).toContain("kopyalandı");
    });

    // Toggle footer analytics switch -> shows analytics toast
    const toggle = screen.getByRole("switch", { name: /Anonim analitik/i });
    fireEvent.click(toggle);
    await waitFor(() => {
      const toast = container.querySelector("[data-site-toast]");
      expect(toast?.textContent).toContain("Anonim analitik kapatıldı");
    });
  });

  it("updates certificate edge mask and progress bar on horizontal scroll and suppresses click after mouse drag", () => {
    const { container } = render(<App />);
    const scroller = container.querySelector("[data-cert-scroller]");
    expect(scroller).toBeTruthy();

    Object.defineProperty(scroller, "scrollWidth", { value: 2400, configurable: true });
    Object.defineProperty(scroller, "clientWidth", { value: 800, configurable: true });
    scroller.scrollLeft = 0;

    fireEvent.scroll(scroller);
    expect(scroller.className).toContain("cert-mask-right");
    expect(container.querySelector("[data-cert-progress]")).toBeTruthy();

    scroller.scrollLeft = 600;
    fireEvent.scroll(scroller);
    expect(scroller.className).toContain("cert-mask-both");

    scroller.scrollLeft = 1600;
    fireEvent.scroll(scroller);
    expect(scroller.className).toContain("cert-mask-left");

    // Drag with mouse > 6px should scroll and prevent trailing card click from opening modal
    fireEvent.pointerDown(scroller, { pointerType: "mouse", button: 0, clientX: 500, pointerId: 1 });
    fireEvent.pointerMove(scroller, { pointerType: "mouse", clientX: 380, pointerId: 1 });
    expect(scroller.scrollLeft).toBe(1720);
    fireEvent.pointerUp(scroller, { pointerType: "mouse", pointerId: 1 });

    const firstCard = container.querySelector("[data-cert-code]");
    fireEvent.click(firstCard);
    expect(container.querySelector("[data-cert-preview-modal]")).toBeNull();
  });

  it("summarizes repository languages and filters MoreRepos via bar segments and filter pills", () => {
    const sampleRepos = [
      { id: 101, name: "DesktopCat", language: "C#", stargazers_count: 5, html_url: "https://github.com/Layellie/DesktopCat", description: "Cat pet" },
      { id: 102, name: "WhichGPU", language: "C#", stargazers_count: 3, html_url: "https://github.com/Layellie/WhichGPU", description: "GPU picker" },
      { id: 103, name: "CppMaster", language: "C++", stargazers_count: 4, html_url: "https://github.com/Layellie/CppMaster", description: "C++ console" },
      { id: 104, name: "DailyWell", language: "Dart", stargazers_count: 2, html_url: "https://github.com/Layellie/DailyWell", description: "Flutter tracker" },
      { id: 105, name: "DocsOnly", language: null, stargazers_count: 1, html_url: "https://github.com/Layellie/DocsOnly", description: "Notes" },
    ];

    const summary = summarizeRepoLanguages(sampleRepos);
    expect(summary.map((s) => [s.name, s.count, s.pct])).toEqual([
      ["C#", 2, 50],
      ["C++", 1, 25],
      ["Dart", 1, 25],
    ]);

    window.localStorage.setItem(
      "layellie_github_stats_cache_v4",
      JSON.stringify({
        stats: { repos: 10, stars: 30, followers: 8 },
        repos: sampleRepos,
        downloadsByRepo: {},
        latestTagByRepo: {},
        timestamp: Date.now(),
      }),
    );

    const { container } = render(<App />);
    const bar = container.querySelector("[data-repo-lang-bar]");
    const filters = container.querySelector("[data-repo-lang-filters]");
    const grid = container.querySelector("[data-more-repos-grid]");
    expect(bar).toBeTruthy();
    expect(filters).toBeTruthy();
    expect(grid.querySelectorAll("a").length).toBe(5);

    // Filter to C# via filter pill -> shows 2 cards
    const csharpPill = filters.querySelector('[data-repo-lang="C#"]');
    fireEvent.click(csharpPill);
    expect(csharpPill.getAttribute("aria-pressed")).toBe("true");
    expect(grid.querySelectorAll("a").length).toBe(2);

    // Click C# pill again -> toggles back to all 5 cards
    fireEvent.click(csharpPill);
    expect(grid.querySelectorAll("a").length).toBe(5);

    // Click Dart segment directly on the distribution bar -> shows 1 card
    const dartSegment = within(bar).getByRole("button", { name: /Dart/i });
    fireEvent.click(dartSegment);
    expect(grid.querySelectorAll("a").length).toBe(1);
    expect(grid.textContent).toContain("DailyWell");
  });
});
