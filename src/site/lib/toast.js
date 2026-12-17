export const TOAST_EVENT = "layellie-toast";

export function showToast(message, { duration = 2400 } = {}) {
  if (typeof window === "undefined" || !message) return;
  window.dispatchEvent(
    new CustomEvent(TOAST_EVENT, {
      detail: { message: String(message), duration },
    }),
  );
}
