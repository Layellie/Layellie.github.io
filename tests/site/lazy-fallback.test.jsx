// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../../src/App.jsx";
import { LaptopDesktop } from "../../src/site/components/LaptopDesktop.jsx";
import { CONTENT } from "../../src/content/publicContent.js";
import { LangCtx } from "../../src/site/context/LangContext.jsx";

// Yeni sürüm yayınlanınca parça adları değişir. Sekmesi açık kalan ziyaretçi eski adı ister, 404 alır.
const missing = vi.hoisted(() => () => {
  throw new Error("Failed to fetch dynamically imported module");
});
vi.mock("../../src/components/TerminalGames.jsx", missing);
vi.mock("../../src/components/PortfolioOverlays.jsx", missing);
vi.mock("../../src/components/LegacyProjectVisuals.jsx", missing);
vi.mock("../../src/components/project-visuals/ProjectVisual.jsx", missing);

let logged;
beforeEach(() => {
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.history.replaceState(null, "", "/");
  // Hiçbir şey görünüme girmez: proje görselleri istenmesin, her test tek bir parçayı denesin
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  // Hata sayfayı kapatmaz ama sessizce de geçmez
  expect(logged).toHaveBeenCalled();
  logged.mockRestore();
  cleanup();
  vi.unstubAllGlobals();
});

const siteIsUp = () => expect(document.querySelector("#main-content #anasayfa")).toBeTruthy();

it("keeps the site up and offers a reload when project previews cannot be downloaded", async () => {
  vi.stubGlobal("IntersectionObserver", undefined); // hepsi hemen görünür sayılır
  const reload = vi.fn();
  vi.stubGlobal("location", { ...window.location, href: window.location.href, reload });
  render(<App />);
  const buttons = await screen.findAllByRole("button", { name: "Sayfayı yenile" }, { timeout: 4000 });
  siteIsUp();
  expect(screen.getAllByText("StandbyAndTimer").length).toBeGreaterThan(0);
  fireEvent.click(buttons[0]);
  expect(reload).toHaveBeenCalledOnce();
});

it.each([
  ["quick summary", () => window.dispatchEvent(new CustomEvent("toggle-summary"))],
  ["search", () => window.dispatchEvent(new CustomEvent("toggle-cmdk"))],
])("says so and stays usable when the %s cannot be downloaded", async (_name, open) => {
  render(<App />);
  for (let turn = 0; turn < 2; turn += 1) {
    logged.mockClear();
    React.act(open); // ikinci deneme de açık kalmış bir pencereyi kapatmak yerine yeniden denemeli
    await waitFor(() => expect(document.querySelector("[data-site-toast]").textContent).toMatch(/yüklenemedi/));
    await waitFor(() => expect(logged).toHaveBeenCalled());
    siteIsUp();
    expect(screen.queryByRole("dialog")).toBeNull();
  }
});

it("gives the terminal prompt back when a game cannot be downloaded", async () => {
  render(<App />);
  const input = document.querySelector("#terminal input");
  fireEvent.change(input, { target: { value: "snake" } });
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() => expect(document.querySelector("#terminal").textContent).toMatch(/yüklenemedi/));
  expect(document.querySelector("#terminal input")).toBeTruthy();
  siteIsUp();
});

it("keeps the laptop open when Games cannot be downloaded, in the chosen language", async () => {
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
  const card = { isOnline: false, statusText: "", clock: "" };
  render(
    <LangCtx.Provider value={{ lang: "en", setLang() {}, t: CONTENT.en }}>
      <LaptopDesktop card={card} onClose={() => {}} />
    </LangCtx.Provider>,
  );
  fireEvent.click(screen.getByRole("tab", { name: "Games" }));
  await screen.findByRole("button", { name: "Reload page" });
  fireEvent.click(screen.getByRole("tab", { name: "CV" }));
  expect(screen.getByRole("tab", { name: "CV" }).getAttribute("aria-selected")).toBe("true");
});
