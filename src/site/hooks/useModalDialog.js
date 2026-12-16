import { useEffect, useRef } from "react";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isPointerOutsideDialog(event, dialog) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

/**
 * Yerel `<dialog>` öğesini modal olarak açar (`showModal()`),
 * `closedby="any"` desteklemeyen tarayıcılar (ör. Safari) için backdrop light-dismiss
 * yedeği sağlar ve `showModal` olmayan ortamlarda (jsdom testleri) focus trap +
 * Esc + kapanışta odağı tetikleyiciye iade etme davranışını uygular.
 */
export function useModalDialog(
  dialogRef,
  onClose,
  { lightDismiss = true, returnFocusRef = null } = {},
) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const active =
      typeof document !== "undefined" && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const capturedInvoker =
      returnFocusRef?.current instanceof HTMLElement
        ? returnFocusRef.current
        : active && !dialog.contains(active)
          ? active
          : null;

    let closingFromCleanup = false;
    const notifyClose = () => {
      if (!closingFromCleanup) onCloseRef.current?.();
    };
    // HTMLDialogElement.close() "close" olayını asenkron kuyruğa atar; React StrictMode
    // geliştirme yeniden bağlanmasında önceki cleanup'tan kalan gecikmiş olayı yok say.
    const onDialogClose = () => {
      if (!closingFromCleanup && !dialog.open) {
        onCloseRef.current?.();
      }
    };

    const hasShowModal = typeof dialog.showModal === "function";
    if (hasShowModal) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute("open", "");
        }
      }
    } else {
      dialog.setAttribute("open", "");
      const firstFocusable =
        dialog.querySelector("[autofocus]") || dialog.querySelector(FOCUSABLE_SELECTOR);
      if (firstFocusable instanceof HTMLElement) {
        firstFocusable.focus();
      } else {
        dialog.focus();
      }
    }

    dialog.addEventListener("close", onDialogClose);

    // Safari vb. `closedby` desteklemeyen tarayıcılarda dış tıklama (light dismiss) yedeği.
    const needsLightDismissFallback =
      lightDismiss &&
      (typeof HTMLDialogElement === "undefined" || !("closedBy" in HTMLDialogElement.prototype));

    let pressedOutside = false;
    const onPointerDown = (event) => {
      pressedOutside = isPointerOutsideDialog(event, dialog);
    };
    const onPointerUp = (event) => {
      if (!pressedOutside || !isPointerOutsideDialog(event, dialog)) return;
      pressedOutside = false;
      if (typeof dialog.close === "function" && dialog.open) {
        dialog.close();
      } else {
        notifyClose();
      }
    };

    if (needsLightDismissFallback) {
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
    }

    // `showModal()` olmayan test/eski tarayıcı ortamları için Esc + Tab focus trap yedeği.
    const onKeyDown = (event) => {
      if (hasShowModal) return;
      if (event.key === "Escape") {
        event.preventDefault();
        notifyClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusables = Array.from(dialog.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        (node) => node instanceof HTMLElement && node.offsetParent !== null,
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    if (!hasShowModal) {
      window.addEventListener("keydown", onKeyDown);
    }

    return () => {
      closingFromCleanup = true;
      dialog.removeEventListener("close", onDialogClose);
      if (needsLightDismissFallback) {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      }
      if (!hasShowModal) {
        window.removeEventListener("keydown", onKeyDown);
      }
      if (typeof dialog.close === "function" && dialog.open) {
        try {
          dialog.close();
        } catch {
          dialog.removeAttribute("open");
        }
      } else {
        dialog.removeAttribute("open");
      }
      const focusInsideDialog =
        document.activeElement === dialog || dialog.contains(document.activeElement);
      const restoreTarget =
        returnFocusRef?.current instanceof HTMLElement && returnFocusRef.current.isConnected
          ? returnFocusRef.current
          : capturedInvoker;
      if (
        restoreTarget &&
        restoreTarget.isConnected &&
        (focusInsideDialog ||
          document.activeElement === document.body ||
          document.activeElement === null)
      ) {
        restoreTarget.focus();
      }
    };
  }, [dialogRef, lightDismiss, returnFocusRef]);
}
