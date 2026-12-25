// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LaptopTaskManager from "../../src/site/components/LaptopTaskManager.jsx";
import { publishLaptop } from "../../src/site/lib/laptopRemote.js";
import {
  cumulativeShift,
  formatBytes,
  frameSummary,
  gpuName,
  openingTimes,
  summarizeFiles,
} from "../../src/site/lib/siteMetrics.js";

const ORIGIN = "https://layellie.dev";

describe("site metrics", () => {
  it("adds up the files by kind and separates the cached ones", () => {
    const file = (name, encodedBodySize, transferSize) => ({ name, encodedBodySize, transferSize });
    const summary = summarizeFiles(
      [
        file(`${ORIGIN}/assets/index-abc.js?v=1`, 1000, 1300),
        file(`${ORIGIN}/assets/scene-def.js`, 3000, 0),
        file(`${ORIGIN}/fonts/clash.woff2`, 500, 800),
        file("https://api.example.com/data", 0, 0),
        file(`${ORIGIN}/empty`, 0, 300),
      ],
      file(`${ORIGIN}/en/`, 200, 500),
      ORIGIN,
    );
    expect(summary.files.map(({ name }) => name)).toEqual([
      "scene-def.js",
      "index-abc.js",
      "clash.woff2",
      "index.html",
    ]);
    expect(summary.kinds).toEqual([
      { kind: "js", size: 4000 },
      { kind: "font", size: 500 },
      { kind: "html", size: 200 },
    ]);
    expect(summary).toMatchObject({ total: 4700, cached: 3000, hidden: 1 });
  });

  it("reports the worst burst of layout shifts, not their total, and skips the visitor's own", () => {
    const shift = (startTime, value, hadRecentInput = false) => ({ startTime, value, hadRecentInput });
    expect(cumulativeShift([])).toBe(0);
    expect(
      cumulativeShift([shift(100, 0.02), shift(600, 0.03), shift(5000, 0.04), shift(5100, 0.5, true)]),
    ).toBeCloseTo(0.05);
  });

  it("turns frame times into a rate", () => {
    expect(frameSummary([])).toBeNull();
    expect(frameSummary([10, 10, 20])).toEqual({ fps: 75, longest: 20 });
  });

  it("leaves out what the browser did not measure", () => {
    expect(openingTimes(undefined, [], 0)).toEqual({ ttfb: null, fcp: null, lcp: null, load: null });
    const page = { responseStart: 40, loadEventEnd: 900 };
    expect(openingTimes(page, [{ name: "first-contentful-paint", startTime: 300 }], 500)).toEqual({
      ttfb: 40,
      fcp: 300,
      lcp: 500,
      load: 900,
    });
  });

  it("writes sizes and graphics cards readably", () => {
    expect(formatBytes(5573, "tr")).toBe("5,4 KB");
    expect(formatBytes(158118, "en")).toBe("154 KB");
    expect(formatBytes(1.5 * 1024 * 1024, "en")).toBe("1.5 MB");
    expect(gpuName("ANGLE (Intel, Intel(R) UHD Graphics (0x0000A788) Direct3D11 vs_5_0 ps_5_0, D3D11)")).toBe(
      "Intel UHD Graphics",
    );
    expect(gpuName("ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)")).toBe("Apple M2");
    expect(gpuName("Adreno (TM) 740")).toBe("Adreno 740");
  });
});

describe("task manager", () => {
  let show;
  let frames;
  beforeEach(() => {
    frames = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback) {
          show = (isIntersecting) => act(() => callback([{ isIntersecting }]));
        }
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal("requestAnimationFrame", (callback) => frames.push(callback));
    vi.stubGlobal("cancelAnimationFrame", () => {
      frames = [];
    });
  });
  afterEach(() => {
    cleanup();
    publishLaptop(null);
    vi.unstubAllGlobals();
  });
  const play = (count, ms) =>
    act(() => {
      for (let i = 1; i <= count; i++) frames.shift()?.(1000 + i * ms);
    });

  it("counts frames only while it is on screen", () => {
    render(<LaptopTaskManager lang="tr" />);
    expect(frames).toHaveLength(0);
    show(true);
    play(40, 20);
    expect(screen.getByRole("heading", { name: "Kare hızı" }).nextSibling.textContent).toBe("50 fps");
    show(false);
    expect(frames).toHaveLength(0);
  });

  it("shows the real values of the 3D laptop, and says so when there is none", () => {
    render(<LaptopTaskManager lang="en" />);
    fireEvent.click(screen.getByRole("tab", { name: /3D laptop/ }));
    expect(screen.getByText("The 3D laptop is not running in this tab.")).toBeTruthy();
    const stats = {
      draws: 53,
      triangles: 73054,
      textures: 19,
      programs: 14,
      width: 1574,
      height: 1524,
      gpu: "Test GPU",
      planet: false,
    };
    act(() => publishLaptop({ remote: { stats: () => stats } }));
    expect(screen.getByText("Test GPU")).toBeTruthy();
    expect(screen.getByText("1574 × 1524")).toBeTruthy();
    expect(screen.getByText("73,054")).toBeTruthy();
  });

  it("moves between its tabs with the arrow keys", () => {
    render(<LaptopTaskManager lang="tr" />);
    const [first, second] = screen.getAllByRole("tab");
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(document.activeElement).toBe(second);
    expect(second.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(second, { key: "End" });
    expect(screen.getAllByRole("tab").at(-1).getAttribute("aria-selected")).toBe("true");
  });
});
