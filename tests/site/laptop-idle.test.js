// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PREPARE_SECONDS, SAVER_SECONDS, createIdleClock } from "../../src/site/laptop/idle.js";

describe("laptop screensaver clock", () => {
  let idle;
  let onInput;
  beforeEach(() => {
    onInput = vi.fn();
    idle = createIdleClock(onInput);
  });
  afterEach(() => idle.dispose());

  const pointerMove = (screenX, screenY) =>
    window.dispatchEvent(new MouseEvent("pointermove", { screenX, screenY }));

  it("asks for the code first and shows the screensaver later", () => {
    expect(idle.step(PREPARE_SECONDS - 1)).toEqual({ prepare: false, show: false });
    expect(idle.step(1)).toEqual({ prepare: true, show: false });
    expect(idle.step(SAVER_SECONDS - PREPARE_SECONDS)).toEqual({ prepare: true, show: true });
  });

  it.each(["pointerdown", "keydown", "wheel", "touchstart", "scroll"])("starts over on %s", (type) => {
    idle.step(SAVER_SECONDS);
    window.dispatchEvent(new Event(type));
    expect(onInput).toHaveBeenCalledOnce();
    expect(idle.step(1)).toEqual({ prepare: false, show: false });
  });

  it("ignores a pointermove that did not move the pointer", () => {
    pointerMove(10, 10);
    idle.step(SAVER_SECONDS);
    pointerMove(10, 10);
    expect(onInput).toHaveBeenCalledOnce();
    expect(idle.step(0).show).toBe(true);
    pointerMove(11, 10);
    expect(idle.step(0).show).toBe(false);
  });

  it("stops listening when the laptop is removed", () => {
    idle.dispose();
    window.dispatchEvent(new Event("keydown"));
    expect(onInput).not.toHaveBeenCalled();
  });
});
