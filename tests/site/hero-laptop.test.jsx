// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import {
  Color,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  ShaderLib,
  Vector2,
  Vector3,
} from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderInitialShellHtml } from "../../build/prerender-shell.js";
import { siteFileSchema } from "../../src/content/schemas.js";
import siteJson from "../../src/content/site.json";
import { CONTENT, DISCORD_PRESENCE, IDENTITY } from "../../src/content/publicContent.js";
import { HeroLaptop } from "../../src/site/components/HeroLaptop.jsx";
import { Certificates } from "../../src/site/sections/Certificates.jsx";
import { LangCtx } from "../../src/site/context/LangContext.jsx";
import { closingPose, fitScale, laptopPoses, lidZoom } from "../../src/site/laptop/fit.js";
import {
  BOOT_SECONDS,
  markStrips,
  polygons,
  progress,
  sevenStrips,
  tickerRow,
} from "../../src/site/laptop/glass.js";
import { createKeyboardLight, zoneColor, zoneMix } from "../../src/site/laptop/keyboardLight.js";
import { createQualityGovernor } from "../../src/site/laptop/quality.js";
import { ellipsize, fitFontSize, spreadAcross } from "../../src/site/laptop/screen.js";
import { WORDMARK, WORDMARK_ACCENT, WORDMARK_INK } from "../../src/site/laptop/wordmark.js";
import { BRAND_MARK_INNER, BRAND_MARK_OUTER } from "../../src/site/lib/brandMark.js";
import { HERO_SLOT_CLASS } from "../../src/site/lib/heroLayout.js";

const mountLaptop = vi.fn();
vi.mock("../../src/site/laptop/scene.js", () => ({
  mountLaptop: (...args) => mountLaptop(...args),
}));

const CARD = {
  name: "Samet Kaşmer",
  statusText: "Çevrimiçi",
  isOnline: true,
  activity: "VS Code · Websitem",
};

function tree(card = CARD, lang = "tr") {
  return (
    <LangCtx.Provider value={{ lang, setLang: () => {}, t: CONTENT[lang] }}>
      <HeroLaptop card={card}>
        <aside>Discord kartı</aside>
      </HeroLaptop>
    </LangCtx.Provider>
  );
}

describe("HeroLaptop", () => {
  let laptop;

  beforeEach(() => {
    laptop = {
      setCard: vi.fn(),
      setMotion: vi.fn(),
      dispose: vi.fn(),
      enter: vi.fn(() => true),
      prepareLeave: vi.fn(() => null),
      leave: vi.fn(),
    };
    window.history.replaceState(null, "", "/");
    mountLaptop.mockReset().mockResolvedValue(laptop);
    vi.stubGlobal("WebGL2RenderingContext", class {});
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("never flashes the card while the laptop loads, and keeps the status readable for screen readers", async () => {
    const { container } = render(tree());
    expect(container.querySelector("[data-hero-laptop]").dataset.heroLaptop).toBe("waiting");
    expect(screen.queryByText("Discord kartı")).toBeNull();
    expect(screen.getByText("Discord: Samet Kaşmer, Çevrimiçi, VS Code · Websitem")).toBeTruthy();

    await screen.findByRole("button", { name: "Dönmeyi durdur" });
    expect(screen.queryByText("Discord kartı")).toBeNull();
  });

  it("pushes only real card changes to the laptop screen", async () => {
    const { rerender } = render(tree());
    await screen.findByRole("button", { name: "Dönmeyi durdur" });
    laptop.setCard.mockClear();

    rerender(tree({ ...CARD }));
    expect(laptop.setCard).not.toHaveBeenCalled();

    rerender(tree({ ...CARD, isOnline: false, statusText: "Çevrimdışı" }));
    expect(laptop.setCard).toHaveBeenCalledTimes(1);
    expect(laptop.setCard.mock.calls[0][0].isOnline).toBe(false);
  });

  it("stops and restarts the rotation from the button", async () => {
    render(tree());
    fireEvent.click(await screen.findByRole("button", { name: "Dönmeyi durdur" }));
    expect(laptop.setMotion).toHaveBeenLastCalledWith(false);
    fireEvent.click(screen.getByRole("button", { name: "Döndür" }));
    expect(laptop.setMotion).toHaveBeenLastCalledWith(true);
  });

  const enterDesktop = async () => {
    render(tree());
    fireEvent.click(await screen.findByRole("button", { name: "Laptopa gir" }));
    act(() => laptop.enter.mock.calls[0][0]());
    return within(screen.getByRole("dialog", { name: "Laptopun içi" }));
  };

  it("opens the desktop once the camera is in, and leaves back to the page", async () => {
    render(tree());
    fireEvent.click(await screen.findByRole("button", { name: "Laptopa gir" }));
    expect(screen.queryByRole("dialog")).toBeNull(); // kamera henüz yolda

    act(() => laptop.enter.mock.calls[0][0]());
    fireEvent.click(screen.getByRole("button", { name: "Laptoptan çık" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(laptop.leave).toHaveBeenCalledTimes(1);
  });

  it("flies the name from the laptop screen into the top bar, and back when leaving", async () => {
    const animations = [];
    Element.prototype.animate = function (keyframes) {
      const animation = { target: this, keyframes, cancel: vi.fn() };
      animations.push(animation);
      return animation;
    };
    // Kapalı <dialog> yer kaplamaz: pencere açılmadan ölçülürse genişlik 0 çıkar
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function () {
      return { left: 40, top: 20, width: this.closest("dialog")?.hasAttribute("open") ? 100 : 0 };
    });
    try {
      render(tree());
      fireEvent.click(await screen.findByRole("button", { name: "Laptopa gir" }));
      act(() => laptop.enter.mock.calls[0][0]({ left: 140, top: 120, width: 800 }));

      const flight = animations.find((a) => a.keyframes.transform);
      expect(flight.keyframes.transform).toEqual(["translate(100px, 100px) scale(8)", "none"]);

      // Çıkış: ad önce laptop ekranındaki yerine döner, pencere ancak o zaman kapanır
      laptop.prepareLeave.mockReturnValue({ left: 90, top: 70, width: 500 });
      fireEvent.click(screen.getByRole("button", { name: "Laptoptan çık" }));
      const back = animations.filter((a) => a.keyframes.transform).at(-1);
      expect(back.keyframes.transform).toEqual(["none", "translate(50px, 50px) scale(5)"]);
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(laptop.leave).not.toHaveBeenCalled();
      act(() => back.onfinish());
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(laptop.leave).toHaveBeenCalledTimes(1);
    } finally {
      delete Element.prototype.animate;
    }
  });

  it("keeps the address in step, so the browser's back button leaves the laptop", async () => {
    await enterDesktop();
    expect(window.location.hash).toBe("#laptop");
    act(() => {
      window.history.replaceState(null, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(laptop.leave).toHaveBeenCalledTimes(1);
  });

  it("opens straight from the link, and downloads the 3D laptop only after leaving", async () => {
    window.history.replaceState(null, "", "/?lang=tr#laptop");
    render(tree());
    fireEvent.click(await screen.findByRole("button", { name: "Laptoptan çık" }));
    expect(mountLaptop).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("");
    expect(window.location.search).toBe("?lang=tr");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await screen.findByRole("button", { name: "Laptopa gir" })).toBeTruthy();
  });

  it("opens from the link also where the 3D laptop cannot run", async () => {
    vi.stubGlobal("WebGL2RenderingContext", undefined);
    window.history.replaceState(null, "", "/#laptop");
    render(tree());
    fireEvent.click(await screen.findByRole("button", { name: "Laptoptan çık" }));
    expect(screen.getByText("Discord kartı")).toBeTruthy();
  });

  it("ignores a second enter while the camera is on its way", async () => {
    render(tree());
    const enter = await screen.findByRole("button", { name: "Laptopa gir" });
    fireEvent.click(enter);
    fireEvent.click(enter);
    expect(laptop.enter).toHaveBeenCalledTimes(1);
  });

  it("opens the desktop directly when the camera cannot move, also from a click on the laptop", async () => {
    laptop.enter.mockReturnValue(false);
    render(tree());
    await screen.findByRole("button", { name: "Laptopa gir" });
    act(() => mountLaptop.mock.calls[0][1].onSelect());
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("has every part of the site as an app, in page order and with ids that do not clash with the page", async () => {
    const desktop = await enterDesktop();
    const expected = {
      Hakkımda: "#laptop-hakkimda",
      Yetenekler: "#laptop-yetenekler",
      Projeler: "#laptop-projeler",
      Sertifikalar: "#laptop-sertifikalar",
      Terminal: "#laptop-terminal",
      İletişim: "#laptop-iletisim",
      CV: "#laptop-cv-title",
    };
    expect(desktop.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      ...Object.keys(expected),
      "Oyunlar",
      "Görevler",
    ]);
    for (const [name, selector] of Object.entries(expected)) {
      fireEvent.click(desktop.getByRole("tab", { name }));
      expect(desktop.getAllByRole("tabpanel")).toHaveLength(1); // gerisi gizli
      expect(desktop.getByRole("tabpanel", { name }).querySelector(selector)).toBeTruthy();
    }
    const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain("projeler");
  });

  it("starts a game from the games app and comes back to its menu", async () => {
    const desktop = await enterDesktop();
    fireEvent.click(desktop.getByRole("tab", { name: "Oyunlar" }));
    fireEvent.click(await desktop.findByRole("button", { name: "Oyna: Yılan" }));
    expect(desktop.getByRole("img", { name: /Snake board/ })).toBeTruthy();
    fireEvent.keyDown(window, { key: "q" });
    expect(desktop.getByRole("button", { name: "Oyna: Kod yazma hızı" })).toBeTruthy();
  });

  it("moves between apps with the arrow keys and keeps the terminal history", async () => {
    const desktop = await enterDesktop();
    const tab = (name) => desktop.getByRole("tab", { name });
    fireEvent.keyDown(tab("Hakkımda"), { key: "ArrowLeft" }); // baştan sona sarar
    expect(document.activeElement).toBe(tab("Görevler"));
    fireEvent.keyDown(tab("Görevler"), { key: "ArrowLeft" });
    fireEvent.keyDown(tab("Oyunlar"), { key: "ArrowLeft" });
    fireEvent.keyDown(tab("CV"), { key: "ArrowLeft" });
    fireEvent.keyDown(tab("İletişim"), { key: "ArrowLeft" });
    expect(tab("Terminal").getAttribute("aria-selected")).toBe("true");

    const input = desktop.getByRole("textbox", { name: "terminal" });
    fireEvent.change(input, { target: { value: "echo merhaba" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.click(tab("CV"));
    fireEvent.click(tab("Terminal"));
    expect(desktop.getByText("merhaba")).toBeTruthy();
  });

  it("opens the projects app when a skill points to a project card, and blocks the page search", async () => {
    const desktop = await enterDesktop();
    const search = vi.fn();
    window.addEventListener("keydown", search);
    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true });
    window.removeEventListener("keydown", search);
    expect(search).not.toHaveBeenCalled();

    fireEvent.click(desktop.getByRole("tab", { name: "Yetenekler" }));
    act(() => {
      window.dispatchEvent(new CustomEvent("before-card-jump", { detail: { attr: "data-project-id" } }));
    });
    expect(desktop.getByRole("tab", { name: "Projeler" }).getAttribute("aria-selected")).toBe("true");
  });

  it("shows a certificate in its own app, also when a filter hides it there and the page behind has it", async () => {
    const desktop = await enterDesktop();
    render(
      <LangCtx.Provider value={{ lang: "tr", setLang: () => {}, t: CONTENT.tr }}>
        <Certificates />
      </LangCtx.Provider>,
    );
    const scrolled = [];
    Element.prototype.scrollIntoView = function () {
      scrolled.push(this);
    };
    fireEvent.click(desktop.getByRole("tab", { name: "Sertifikalar" }));
    const app = document.querySelector("#laptop-sertifikalar");
    const codes = () => [...app.querySelectorAll("[data-cert-code]")].map((node) => node.dataset.certCode);
    fireEvent.click([...app.querySelectorAll("[data-cert-filter]")].at(-1));
    const shown = codes();

    fireEvent.click(desktop.getByRole("tab", { name: "Yetenekler" }));
    const skills = document.querySelector("#laptop-yetenekler");
    // Süzgecin gizlediği bir sertifikaya giden ilk bağlantı
    const jump = [...skills.querySelectorAll("button[aria-pressed]")].reduce((found, tile) => {
      if (found) return found;
      fireEvent.click(tile);
      const links = [...skills.querySelectorAll("a[href*='/certificates/']")];
      const file = (code) => CONTENT.tr.certificates.items.find((item) => item.code === code).file;
      const hidden = links.find((link) => !shown.some((code) => file(code) === link.getAttribute("href")));
      return hidden?.previousElementSibling;
    }, undefined);
    scrolled.length = 0;
    fireEvent.click(jump);
    await waitFor(() => expect(scrolled.some((node) => node.matches("[data-cert-code]"))).toBe(true));
    const target = scrolled.find((node) => node.matches("[data-cert-code]"));
    expect(app.contains(target)).toBe(true);
    delete Element.prototype.scrollIntoView;
  });

  it("lets the keyboard reach and scroll an app without buttons", async () => {
    const desktop = await enterDesktop();
    expect(desktop.getByRole("tabpanel", { name: "Hakkımda" }).tabIndex).toBe(0);
  });

  it("prints the CV with the summary window's print layout", async () => {
    const desktop = await enterDesktop();
    const onSummary = vi.fn();
    window.addEventListener("toggle-summary", onSummary);
    fireEvent.click(desktop.getByRole("tab", { name: "CV" }));
    fireEvent.click(desktop.getByRole("button", { name: "Yazdır / PDF" }));
    window.removeEventListener("toggle-summary", onSummary);
    expect(onSummary.mock.calls[0][0].detail).toEqual({ print: true });
  });

  it("does not download the 3D code when WebGL2 is missing", async () => {
    vi.stubGlobal("WebGL2RenderingContext", undefined);
    render(tree());
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(mountLaptop).not.toHaveBeenCalled();
    expect(screen.getByText("Discord kartı")).toBeTruthy();
  });

  it("shows the card and logs the reason when the scene cannot start", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mountLaptop.mockRejectedValue(new Error("no gpu"));
    render(tree());
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(screen.getByText("Discord kartı")).toBeTruthy();
  });

  it("brings the card back when the GPU context is lost, and disposes on unmount", async () => {
    const { unmount } = render(tree());
    await screen.findByRole("button", { name: "Dönmeyi durdur" });
    act(() => mountLaptop.mock.calls[0][1].onLost());
    expect(screen.getByText("Discord kartı")).toBeTruthy();
    unmount();
    expect(laptop.dispose).not.toHaveBeenCalled(); // kaybolan sahne kendini zaten temizledi

    const second = render(tree());
    await screen.findByRole("button", { name: "Dönmeyi durdur" });
    second.unmount();
    expect(laptop.dispose).toHaveBeenCalledTimes(1);
  });
});

describe("hero slot", () => {
  it("has the same size classes in the prerendered shell and in React", () => {
    const html = renderInitialShellHtml({
      identity: IDENTITY,
      t: CONTENT.tr,
      discordPresence: DISCORD_PRESENCE,
    });
    expect(html).toContain(`<div data-hero-laptop="waiting" class="${HERO_SLOT_CLASS}"><div`);

    const { container } = render(tree());
    expect(container.querySelector("[data-hero-laptop]").className).toBe(HERO_SLOT_CLASS);
    cleanup();
  });
});

describe("fitFontSize", () => {
  it("shrinks long text to the available width and leaves short text alone", () => {
    const measure = (size) => size * 10;
    expect(fitFontSize(measure, 50, 600)).toBe(50);
    expect(fitFontSize(measure, 50, 300)).toBe(30);
  });
});

describe("ellipsize", () => {
  const measure = (text) => [...text].length * 10;

  it("cuts long commit messages with an ellipsis and leaves short ones alone", () => {
    expect(ellipsize("fix: menü", measure, 200)).toBe("fix: menü");
    expect(ellipsize("feat: uzun bir mesaj", measure, 110)).toBe("feat: uzun…");
    expect(ellipsize("👩🚀🚀🚀", measure, 30)).toBe("👩🚀…"); // emoji ortadan bölünmez
    expect(ellipsize("abc", measure, 0)).toBe("…");
  });
});

describe("spreadAcross", () => {
  it("fills the row edge to edge and never drops the text", () => {
    const { count, step } = spreadAcross(200, 1440, 60);
    expect(count).toBe(5);
    expect((count - 1) * step + 200).toBe(1440); // son öğe sağ kenarda biter
    expect(spreadAcross(2000, 1440, 60)).toEqual({ count: 1, step: 0 });
  });
});

describe("laptop screen texts", () => {
  const parse = (patch) => {
    const site = structuredClone(siteJson);
    Object.assign(site.shared.discordPresence, patch);
    return siteFileSchema.safeParse(site);
  };

  it("falls back to defaults for older content and rejects empty or too long texts", () => {
    const old = parse({ screenTitle: undefined, screenLine: undefined });
    expect(old.data.shared.discordPresence).toMatchObject({ screenTitle: "LAYE77IE", screenLine: "C 0 D 3" });
    expect(parse({ screenTitle: "  " }).success).toBe(false);
    expect(parse({ screenTitle: "x".repeat(17) }).success).toBe(false);
    expect(parse({ screenLine: "x".repeat(41) }).success).toBe(false);
  });
});

describe("laptop size", () => {
  // Gerçek gövdeye yakın iki kutu: kasa ve menteşe etrafında dönen kapak
  const corners = (open) => {
    const angle = (open * 110 * Math.PI) / 180;
    const points = [];
    for (const x of [-1.75, 1.75]) {
      for (const z of [-0.76, 1.66]) points.push(new Vector3(x, -0.6, z));
      points.push(new Vector3(x, -0.57 + 2.29 * Math.sin(angle), -0.7 + 2.29 * Math.cos(angle)));
    }
    return points;
  };
  const camera = (aspect) => {
    const c = new PerspectiveCamera(26, aspect, 0.1, 60);
    c.position.set(0, 2.3, 8.8);
    c.lookAt(0, 0, 0);
    c.updateMatrixWorld();
    return c;
  };
  const REST = -0.42;

  it.each([0.75, 1, 1.2, 1.45, 2.2])(
    "keeps every corner inside the canvas at every angle (aspect %s)",
    (aspect) => {
      const c = camera(aspect);
      const scale = fitScale(corners, laptopPoses(REST), c, 1.2);
      expect(scale).toBeGreaterThan(0.5);
      for (let step = 0; step < 200; step++) {
        const open = step / 199;
        const poses = [
          { yaw: open * Math.PI * 2, open: 1, tilt: 0, lift: 0 },
          { yaw: REST * open, open, ...closingPose(open) },
        ];
        for (const { yaw, tilt, lift, open: lid } of poses) {
          for (const p of corners(lid)) {
            p.applyAxisAngle(new Vector3(0, 1, 0), yaw).applyAxisAngle(new Vector3(1, 0, 0), tilt);
            p.multiplyScalar(scale * lidZoom(lid));
            p.y += lift;
            p.project(c);
            expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(1);
          }
        }
      }
    },
  );

  it("does not grow past the limit when there is room", () => {
    expect(fitScale(corners, laptopPoses(REST), camera(1.45), 0.5)).toBe(0.5);
  });
});

describe("last line of the screen", () => {
  it("rests on each row, then rolls to the next one without jumps", () => {
    expect([0, 3, 4].map(tickerRow)).toEqual([0, 0, 0]);
    expect([5, 8].map(tickerRow)).toEqual([1, 1]);
    for (let t = 0; t < 20; t += 1 / 60) {
      const step = tickerRow(t + 1 / 60) - tickerRow(t);
      expect(step).toBeGreaterThanOrEqual(0);
      expect(step).toBeLessThan(0.1);
    }
  });
});

describe("quality governor", () => {
  const run = (governor, ms, frames = 40) => {
    const changes = Array.from({ length: frames }, () => governor.sample(ms)).filter((c) => c !== null);
    return changes.at(-1) ?? null;
  };

  it("leaves a fast machine alone, also with a few dropped frames", () => {
    const governor = createQualityGovernor();
    expect(run(governor, 7)).toBeNull();
    for (let i = 0; i < 40; i++) expect(governor.sample(i % 8 ? 7 : 60)).toBeNull();
  });

  it("lowers the resolution step by step while that helps, and stops at the last step", () => {
    const governor = createQualityGovernor();
    expect(run(governor, 45)).toBe(0.7);
    expect(run(governor, 32)).toBe(0.5);
    expect(run(governor, 24)).toBeNull();
    expect(run(governor, 24)).toBeNull();
  });

  it("gives the sharpness back when lowering it did not help", () => {
    const governor = createQualityGovernor();
    expect(run(governor, 33)).toBe(0.7);
    expect(run(governor, 33)).toBe(1); // örneğin tarayıcı pil için 30 kareye sabitlemiş
    expect(run(governor, 33, 200)).toBeNull();
  });
});

describe("opening animation", () => {
  it("turns every logo path into closed shapes the graphics card can draw", () => {
    expect(polygons("M1 2 H5 V6 L1 6 Z M0 0 L1 1 L2 0 Z")).toEqual([
      [new Vector2(1, 2), new Vector2(5, 2), new Vector2(5, 6), new Vector2(1, 6)],
      [new Vector2(0, 0), new Vector2(1, 1), new Vector2(2, 0)],
    ]);
    for (const path of [BRAND_MARK_OUTER, BRAND_MARK_INNER, WORDMARK_INK, WORDMARK_ACCENT]) {
      expect(path).toMatch(/^[MLHVZ\d\s.,-]+$/); // eğri ya da göreli komut gelirse polygons() bunu çizemez
      for (const points of polygons(path)) {
        expect(points.length).toBeGreaterThan(2);
        expect(points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
      }
    }
  });

  it("has one drawing per letter, with only the 77 in lime and nothing outside the box", () => {
    expect(WORDMARK.letters).toHaveLength(WORDMARK.text.length);
    expect(WORDMARK.letters.map((l) => (l.accent ? "7" : "-")).join("")).toBe("----77--");
    const xs = WORDMARK.letters.flatMap((l) =>
      [...l.path.matchAll(/[ML]([\d.]+) /g)].map((m) => Number(m[1])),
    );
    expect(Math.min(...xs)).toBe(0);
    expect(Math.max(...xs)).toBe(WORDMARK.width);
  });

  it("bends the logo into the 77 point by point, so both must have matching points in the same order", () => {
    const sevens = WORDMARK.letters.filter((l) => l.accent);
    for (const { path, accent } of sevens) {
      for (const [mark, seven] of [
        [markStrips(BRAND_MARK_OUTER), sevenStrips(path)],
        [markStrips(BRAND_MARK_INNER), sevenStrips(accent)],
      ]) {
        expect(mark.map((strip) => strip.length)).toEqual([2, 5, 2]);
        expect(seven.map((strip) => strip.length)).toEqual([2, 5, 2]);
        // Logo ters dönünce üst çizginin ucu solda, ayağın ucu altta kalır; 7'de de öyle olmalı
        const [[[tipMark]], , [, [footMark]]] = mark;
        const [[[tipSeven]], , [, [footSeven]]] = seven;
        expect(-tipMark.x).toBeLessThan(-footMark.x);
        expect(tipSeven.x).toBeLessThan(footSeven.x);
        expect(-footMark.y).toBeGreaterThan(-tipMark.y);
        expect(footSeven.y).toBeGreaterThan(tipSeven.y);
      }
    }
  });

  it("starts and ends each step exactly, also outside its time", () => {
    expect([-1, 1, 1.5, 2, 9].map((t) => progress(t, [1, 2]))).toEqual([0, 0, 0.5, 1, 1]);
    expect(BOOT_SECONDS).toBeLessThan(2.5); // ziyaretçi ada kavuşmak için uzun beklemesin
  });
});

describe("keyboard light", () => {
  it("puts its code into the shader, and shares every corner's colour fully between the zones", () => {
    const light = createKeyboardLight({ width: 3, depth: 1, z: 0 });
    const [geometry, material] = [new PlaneGeometry(3.4, 1, 24, 1), new MeshBasicMaterial()];
    light.attach(geometry, material);
    const weights = geometry.attributes.color.array;
    for (let i = 0; i < weights.length; i += 3)
      expect(weights[i] + weights[i + 1] + weights[i + 2]).toBeCloseTo(1);

    // Tuş kapakları kendi programını kullanır, onun eklendiği yerler de durmalı
    const caps = new MeshStandardMaterial();
    light.lightCaps(caps);
    const standard = { ...ShaderLib.standard, uniforms: {} };
    caps.onBeforeCompile(standard);
    expect(standard.vertexShader).toContain("vGlow = keyLight(");
    expect(standard.fragmentShader).toContain("float top = smoothstep(");
    expect(standard.fragmentShader).toContain("totalEmissiveRadiance += vGlow");

    // three güncellenip bu yerler değişirse klavye sessizce beyaz kalırdı
    const shader = { uniforms: {}, vertexShader: ShaderLib.basic.vertexShader };
    material.onBeforeCompile(shader);
    expect(shader.vertexShader).toContain("vec3 keyLight(vec3 at");
    expect(shader.vertexShader).toContain("vColor.rgb = keyLight(position, color);");
    light.set(7, 0.5);
    expect(shader.uniforms.uPower.value).toBe(0.5);
    expect(shader.uniforms.uTime.value).toBe(1); // dalga 6 sn'de bir başa döner
  });

  it("still finds the three.js part that lets the reflection shaders compile in the background", () => {
    // scene.js bunu bulamazsa laptop yine açılır ama kurulum sayfayı 170-290 ms dondurur
    expect(new PMREMGenerator({})._cubeMapGenerator.render).toBeTypeOf("function");
  });

  it("paints one, two or three chosen colours from left to right, and returns to the flow", () => {
    const light = createKeyboardLight({ width: 3, depth: 1, z: 0 });
    const material = new MeshBasicMaterial();
    light.attach(new PlaneGeometry(3, 1), material);
    const shader = { uniforms: {}, vertexShader: ShaderLib.basic.vertexShader };
    material.onBeforeCompile(shader);
    const shown = () => shader.uniforms.uZones.value.map((color) => `#${color.getHexString()}`);
    const paint = (hexes, follow) => {
      light.paint(hexes);
      light.set(0, 1, follow);
      return shown();
    };
    const flowing = paint(null);
    expect(paint(["#ff0000"])).toEqual(["#ff0000", "#ff0000", "#ff0000"]);
    expect(paint(["#ff0000", "#00ff00", "#0000ff"])).toEqual(["#ff0000", "#00ff00", "#0000ff"]);
    const [left, middle, right] = paint(["#ff0000", "#0000ff"]);
    expect([left, right]).toEqual(["#ff0000", "#0000ff"]);
    expect([left, right]).not.toContain(middle);
    expect(paint(["#ffffff"], 0.5)[0]).not.toBe("#ffffff"); // yumuşak geçiş
    expect(paint(null)).toEqual(flowing);
  });

  it("splits the keyboard into three zones that blend only at their borders", () => {
    expect([0.1, 0.5, 0.9].map((u) => zoneMix(u).from)).toEqual([0, 1, 2]);
    expect([0, 0.1, 0.5, 0.9, 1].every((u) => zoneMix(u).k === 0)).toBe(true);
    const border = zoneMix(1 / 3);
    expect([border.from, border.to]).toEqual([0, 1]);
    expect(border.k).toBeCloseTo(0.5);
  });

  it("gives each zone a different colour and fades without jumps, including the loop point", () => {
    const at = (zone, t) => zoneColor(zone, t, new Color()).toArray();
    expect(at(0, 0)).not.toEqual(at(1, 0));
    expect(at(1, 0)).not.toEqual(at(2, 0));
    for (let t = 0; t < 40; t += 0.05) {
      const [a, b] = [at(0, t), at(0, t + 0.05)];
      expect(Math.max(...a.map((v, i) => Math.abs(v - b[i])))).toBeLessThan(0.05);
    }
  });
});
