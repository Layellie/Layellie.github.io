import { useCallback, useEffect, useRef, useState } from "react";
import { isCoarsePointer, prefersReducedMotion } from "../lib/mediaPreferences.js";

const SCRAMBLE_GLYPHS = "01#<>[]/\\_*^!~{}=";

export function useScrambleText(originalText) {
  const [displayText, setDisplayText] = useState(originalText);
  const animatingRef = useRef(false);
  const timerRef = useRef(null);

  useEffect(() => {
    setDisplayText(originalText);
    animatingRef.current = false;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, [originalText]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const trigger = useCallback(() => {
    if (animatingRef.current || !originalText || prefersReducedMotion()) return;
    animatingRef.current = true;

    let frame = 0;
    const leadFrames = 8;
    const resolveFrames = Math.max(16, Math.min(24, Math.round(originalText.length * 1.2)));
    const totalFrames = leadFrames + resolveFrames;

    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      frame += 1;

      const progress = frame <= leadFrames ? 0 : (frame - leadFrames) / resolveFrames;
      const resolvedCount = Math.floor(progress * originalText.length);

      const nextText = originalText
        .split("")
        .map((char, index) => {
          if (
            char === " " ||
            char === "\n" ||
            char === "-" ||
            char === "_" ||
            char === "." ||
            char === "(" ||
            char === ")" ||
            char === "/"
          ) {
            return char;
          }
          if (index < resolvedCount) {
            return originalText[index];
          }
          return SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];
        })
        .join("");

      setDisplayText(nextText);

      if (frame >= totalFrames) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        setDisplayText(originalText);
        animatingRef.current = false;
      }
    }, 35);
  }, [originalText]);

  return { displayText, trigger };
}

export function useTilt(maxTilt = 6) {
  const ref = useRef(null);

  const onPointerMove = useCallback(
    (e) => {
      const el = ref.current;
      if (!el || isCoarsePointer() || prefersReducedMotion()) {
        return;
      }
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      el.style.setProperty("--tilt-x", `${(-y * maxTilt).toFixed(2)}deg`);
      el.style.setProperty("--tilt-y", `${(x * maxTilt).toFixed(2)}deg`);
      el.style.setProperty("--glare-x", `${((x + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty("--glare-y", `${((y + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty("--glare-opacity", "1");
    },
    [maxTilt],
  );

  const onPointerLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
    el.style.setProperty("--glare-opacity", "0");
  }, []);

  return { ref, onPointerMove, onPointerLeave };
}

export function useMagnetic(strength = 0.32) {
  const ref = useRef(null);

  const onPointerMove = useCallback(
    (e) => {
      const el = ref.current;
      if (!el || isCoarsePointer() || prefersReducedMotion()) {
        return;
      }
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = e.clientX - centerX;
      const dy = e.clientY - centerY;

      const maxPull = 15;
      const pullX = Math.max(-maxPull, Math.min(maxPull, dx * strength));
      const pullY = Math.max(-maxPull, Math.min(maxPull, dy * strength));
      el.style.transform = `translate3d(${pullX.toFixed(1)}px, ${pullY.toFixed(1)}px, 0)`;
    },
    [strength],
  );

  const onPointerLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = "translate3d(0, 0, 0)";
  }, []);

  return { ref, onPointerMove, onPointerLeave };
}

export function useSpotlight() {
  const ref = useRef(null);
  const frameRef = useRef(0);

  useEffect(
    () => () => {
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  const onPointerMove = useCallback((e) => {
    const el = ref.current;
    if (!el || isCoarsePointer() || prefersReducedMotion()) return;
    const { clientX, clientY } = e;
    if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = 0;
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--spot-x", `${(clientX - rect.left).toFixed(1)}px`);
      el.style.setProperty("--spot-y", `${(clientY - rect.top).toFixed(1)}px`);
      el.style.setProperty("--spot-opacity", "1");
    });
  }, []);

  const onPointerLeave = useCallback(() => {
    if (frameRef.current) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    }
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--spot-opacity", "0");
  }, []);

  return { ref, onPointerMove, onPointerLeave };
}

/**
 * Çoklu bento/ızgara kartlarında tek pointer dinleyicisiyle komşu kenarlara
 * yaklaşırken bile 1px specular border ışığını senkronize günceller.
 */
export function useSpotlightGroup() {
  const ref = useRef(null);
  const frameRef = useRef(0);

  useEffect(
    () => () => {
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  const onPointerMove = useCallback((e) => {
    const root = ref.current;
    if (!root || isCoarsePointer() || prefersReducedMotion()) return;
    const { clientX, clientY } = e;
    if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = 0;
      const items = root.querySelectorAll("[data-spotlight-item]");
      for (const item of items) {
        const rect = item.getBoundingClientRect();
        item.style.setProperty("--spot-x", `${(clientX - rect.left).toFixed(1)}px`);
        item.style.setProperty("--spot-y", `${(clientY - rect.top).toFixed(1)}px`);
        item.style.setProperty("--spot-opacity", "1");
      }
    });
  }, []);

  const onPointerLeave = useCallback(() => {
    if (frameRef.current) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    }
    const root = ref.current;
    if (!root) return;
    const items = root.querySelectorAll("[data-spotlight-item]");
    for (const item of items) {
      item.style.setProperty("--spot-opacity", "0");
    }
  }, []);

  return { ref, onPointerMove, onPointerLeave };
}
