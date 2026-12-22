// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CONTENT } from "../../src/content/publicContent.js";
import { LangCtx } from "../../src/site/context/LangContext.jsx";
import { runLaptopCommand } from "../../src/site/lib/laptopCommands.js";
import { publishLaptop } from "../../src/site/lib/laptopRemote.js";
import { Terminal } from "../../src/site/sections/Terminal.jsx";

let remote;
const detach = vi.fn();
beforeEach(() => {
  detach.mockClear();
  remote = {
    isInside: vi.fn(() => false),
    light: vi.fn(),
    lid: vi.fn(),
    spin: vi.fn(),
    attachStage: vi.fn(() => detach),
  };
});
afterEach(() => {
  cleanup();
  publishLaptop(null);
});

describe("laptop commands", () => {
  const run = (line, lang = "tr", target = remote) => {
    const [name, ...args] = line.toLowerCase().split(" ");
    return runLaptopCommand(name, args, lang, target);
  };

  it("takes Turkish with or without its letters, and English", () => {
    for (const line of ["ışık kırmızı", "isik kirmizi", "IŞIK KIRMIZI", "light red"]) run(line);
    expect(remote.light.mock.calls).toEqual(Array(4).fill([["#ff2a3d"]]));
    run("ışık mavi mor #ff8800");
    expect(remote.light).toHaveBeenLastCalledWith(["#2f6bff", "#8a4dff", "#ff8800"]);
    run("light auto");
    expect(remote.light).toHaveBeenLastCalledWith(null);
    run("ışık kapat");
    expect(remote.light).toHaveBeenLastCalledWith(["#000000"]);

    run("kapak kapat");
    run("lid open");
    expect(remote.lid.mock.calls).toEqual([[true], [false]]);
    run("döndür");
    run("durdur");
    expect(remote.spin.mock.calls).toEqual([[true], [false]]);
  });

  it("explains a wrong use instead of changing the laptop", () => {
    expect(run("ışık morumsu")[0]).toEqual({ text: "bilinmeyen renk: morumsu", tone: "error" });
    for (const line of ["ışık", "ışık mavi mor mavi mor", "ışık #12", "kapak", "kapak belki"])
      expect(run(line).at(-1).text).toMatch(/^Kullanım/);
    expect(remote.light).not.toHaveBeenCalled();
    expect(remote.lid).not.toHaveBeenCalled();
    expect(run("help")).toBeNull();
  });

  it("says so when there is no laptop, or when the visitor is inside it", () => {
    expect(run("laptop", "en", null)[0].text).toMatch(/No 3D laptop/);
    remote.isInside.mockReturnValue(true);
    const inside = run("ışık mavi");
    expect(remote.light).toHaveBeenCalled();
    expect(inside.at(-1).text).toMatch(/çıkınca/);
  });
});

describe("Terminal", () => {
  const type = (value, key = "Enter") => {
    const input = screen.getByRole("textbox", { name: "terminal" });
    if (value) fireEvent.change(input, { target: { value } });
    fireEvent.keyDown(input, { key });
    return input.value;
  };
  const show = (terminal = <Terminal />) =>
    render(
      <LangCtx.Provider value={{ lang: "tr", setLang: () => {}, t: CONTENT.tr }}>
        {terminal}
      </LangCtx.Provider>,
    );

  const screenOf = (container) => container.querySelector(".terminal-screen");

  it("sits on the screen of the laptop, keeps its place while the laptop loads, and is a window without one", () => {
    const { container } = show();
    expect(screenOf(container)).toBeNull();
    act(() => publishLaptop({ remote: null }));
    expect(screenOf(container).contains(screen.getByRole("textbox"))).toBe(true);
    expect(remote.attachStage).not.toHaveBeenCalled();

    act(() => publishLaptop({ remote }));
    expect(remote.attachStage).toHaveBeenCalledTimes(1);
    const [box, laptopScreen] = remote.attachStage.mock.calls[0];
    expect(box).toBe(container.querySelector(".terminal-stage"));
    expect(laptopScreen).toBe(screenOf(container));

    act(() => publishLaptop(null));
    expect(detach).toHaveBeenCalledTimes(1);
    expect(screenOf(container)).toBeNull();
    expect(screen.getByRole("textbox")).toBeTruthy();
  });

  it("hides while the lid moves, and offers a button when the visitor shut the lid", () => {
    publishLaptop({ remote });
    const { container } = show();
    const onChange = remote.attachStage.mock.calls[0][2];
    act(() => onChange({ shown: false, shut: false }));
    expect(screenOf(container).dataset.shown).toBe("false");
    expect(screen.queryByRole("button", { name: "Kapağı aç" })).toBeNull();

    act(() => onChange({ shown: false, shut: true }));
    expect(screenOf(container).hasAttribute("inert")).toBe(true);
    remote.lid.mockImplementation(() => onChange({ shown: false, shut: false }));
    fireEvent.click(screen.getByRole("button", { name: "Kapağı aç" }));
    expect(remote.lid).toHaveBeenCalledWith(false);
    expect(screenOf(container).hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
  });

  it("stays a plain window inside the laptop, where its commands still work", () => {
    publishLaptop({ remote });
    const { container } = show(<Terminal id="laptop-terminal" onLaptop={false} />);
    expect(screenOf(container)).toBeNull();
    expect(remote.attachStage).not.toHaveBeenCalled();
    type("ışık mavi");
    expect(remote.light).toHaveBeenCalledWith(["#2f6bff"]);
  });

  it("completes the laptop commands and their colours with Tab", () => {
    show();
    expect(type("isi", "Tab")).toBe("ışık ");
    expect(type("ışık mavi tur", "Tab")).toBe("ışık mavi turuncu");
    expect(type("kapak k", "Tab")).toBe("kapak kapat");
    expect(type("cat stand", "Tab")).toBe("cat standby");
  });
});
