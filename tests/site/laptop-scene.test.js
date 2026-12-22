// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { mountLaptop } from "../../src/site/laptop/scene.js";

afterEach(() => {
  vi.restoreAllMocks();
  delete document.fonts;
});

it("reports a missing graphics card to the caller without writing an error to the console", async () => {
  document.fonts = { load: () => Promise.resolve([]) }; // jsdom'da yok
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  const error = vi.spyOn(console, "error").mockImplementation(() => {});

  const host = document.createElement("div");
  await expect(mountLaptop(host, { avatarPath: "", signal: new AbortController().signal })).rejects.toThrow();
  expect(error).not.toHaveBeenCalled();
  expect(host.childElementCount).toBe(0);
});
