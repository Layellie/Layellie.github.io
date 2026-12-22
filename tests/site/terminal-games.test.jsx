// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TerminalGames from "../../src/components/TerminalGames.jsx";

afterEach(() => {
  cleanup();
  window.localStorage?.clear?.();
});

describe("TerminalGames", () => {
  it("renders snake mode, supports pause, and exits with summary on Escape", () => {
    const onExit = vi.fn();
    render(<TerminalGames mode="snake" lang="tr" onExit={onExit} />);
    expect(screen.getByText(/snake\.exe/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Duraklat" }));
    expect(screen.getByText("DURAKLATILDI")).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onExit).toHaveBeenCalledOnce();
    expect(onExit.mock.calls[0][0]).toMatch(/skor: 0/i);
  });

  it("counts each bite once, also when React runs the component twice in strict mode", () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.548); // yem yılanın önüne düşer
    render(
      <React.StrictMode>
        <TerminalGames mode="snake" lang="tr" onExit={() => {}} />
      </React.StrictMode>,
    );
    const score = () => screen.getByRole("img").getAttribute("aria-label");
    for (let i = 0; i < 14 && score().endsWith(" 0"); i += 1) act(() => vi.advanceTimersByTime(120));
    expect(score()).toBe("Snake board score 1");
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("pauses and leaves the keys alone while its app is hidden", () => {
    vi.useFakeTimers();
    const onExit = vi.fn();
    const { container } = render(<TerminalGames mode="snake" lang="tr" onExit={onExit} />);
    container.hidden = true;
    act(() => vi.advanceTimersByTime(130));
    expect(screen.getByText("DURAKLATILDI")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onExit).not.toHaveBeenCalled();
    container.hidden = false;
    container.dataset.shown = "false"; // laptopun kapağı kapalı
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onExit).not.toHaveBeenCalled();
    delete container.dataset.shown;
    expect(fireEvent.keyDown(window, { key: "r", ctrlKey: true })).toBe(true); // sayfa yenilenebilir
    vi.useRealTimers();
  });

  it("pauses and leaves the keys to a window opened above it, but plays inside that window", () => {
    vi.useFakeTimers();
    const [behind, inside] = [vi.fn(), vi.fn()];
    render(<TerminalGames mode="snake" lang="tr" onExit={behind} />);
    render(
      <dialog open>
        <TerminalGames mode="snake" lang="tr" onExit={inside} />
      </dialog>,
    );
    act(() => vi.advanceTimersByTime(130));
    expect(screen.getAllByText("DURAKLATILDI")).toHaveLength(1);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(behind).not.toHaveBeenCalled();
    expect(inside).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it("completes a typing snippet and reports accuracy and WPM on exit", () => {
    const onExit = vi.fn();
    render(<TerminalGames mode="typing" lang="tr" onExit={onExit} />);
    expect(screen.getByText(/typing-bench/i)).toBeTruthy();

    const input = screen.getByPlaceholderText("Yazmaya başla…");
    const snippet = "NtSetTimerResolution(5000, true, out uint currentResolution);";
    fireEvent.change(input, { target: { value: snippet } });

    expect(screen.getByText(/Tamamlandı/i)).toBeTruthy();
    expect(screen.getAllByText(/%100/).length).toBeGreaterThan(0);

    fireEvent.keyDown(input, { key: "Escape" });
    expect(onExit).toHaveBeenCalledOnce();
    expect(onExit.mock.calls[0][0]).toMatch(/WPM/);
  });
});
