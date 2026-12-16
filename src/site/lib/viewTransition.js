import { flushSync } from "react-dom";
import { isAutomatedBrowser } from "./browser.js";
import { prefersReducedMotion } from "./mediaPreferences.js";

/**
 * Aynı belge içi durum geçişlerini (dil değişimi, kategori filtresi)
 * destekleyen tarayıcılarda View Transitions API ile yumuşatır;
 * reduced-motion veya desteksiz ortamlarda doğrudan günceller.
 */
export function runViewTransition(update, { prepare, cleanup } = {}) {
  if (
    typeof document === "undefined" ||
    typeof document.startViewTransition !== "function" ||
    prefersReducedMotion() ||
    isAutomatedBrowser()
  ) {
    update();
    return null;
  }

  prepare?.();
  try {
    const transition = document.startViewTransition(() => {
      flushSync(update);
    });
    transition.finished.finally(() => {
      cleanup?.();
    });
    return transition;
  } catch {
    cleanup?.();
    update();
    return null;
  }
}
