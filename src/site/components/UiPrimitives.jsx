import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, RotateCw } from "lucide-react";
import { useLang } from "../context/LangContext.jsx";
import {
  useMagnetic,
  useScrambleText,
  useSpotlight,
  useSpotlightGroup,
  useTilt,
} from "../hooks/useInteractiveEffects.js";
import { prefersReducedMotion } from "../lib/mediaPreferences.js";
import { TOAST_EVENT } from "../lib/toast.js";

/* ================================================================== */
/*  Tekrarlayan SVG ikonları için tek sprite (DOM node tasarrufu)      */
/* ================================================================== */
export function IconSprite() {
  return (
    <svg aria-hidden="true" style={{ display: "none" }}>
      <symbol id="ic-badge-check" viewBox="0 0 24 24">
        <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76ZM9 12l2 2 4-4" />
      </symbol>
      <symbol id="ic-award" viewBox="0 0 24 24">
        <path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526" />
        <circle cx="12" cy="8" r="6" />
      </symbol>
      <symbol id="ic-calendar" viewBox="0 0 24 24">
        <path d="M8 2v4M16 2v4M3 10h18" />
        <rect width="18" height="18" x="3" y="4" rx="2" />
      </symbol>
      <symbol id="ic-hash" viewBox="0 0 24 24">
        <path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18" />
      </symbol>
      <symbol id="ic-file-text" viewBox="0 0 24 24">
        <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7ZM14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8" />
      </symbol>
      <symbol id="ic-arrow-up-right" viewBox="0 0 24 24">
        <path d="M7 7h10v10M7 17 17 7" />
      </symbol>
      <symbol id="ic-check" viewBox="0 0 24 24">
        <path d="M20 6 9 17l-5-5" />
      </symbol>
      <symbol id="ic-github" viewBox="0 0 24 24">
        <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4M9 18c-4.51 2-5-2-7-2" />
      </symbol>
      <symbol id="ic-star" viewBox="0 0 24 24">
        <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
      </symbol>
      <symbol id="ic-folder-git-2" viewBox="0 0 24 24">
        <path d="M9 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v5M18 19c-2.8 0-5-2.2-5-5v8" />
        <circle cx="13" cy="12" r="2" />
        <circle cx="20" cy="19" r="2" />
      </symbol>
      <symbol id="ic-linkedin" viewBox="0 0 24 24">
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z" />
        <circle cx="4" cy="4" r="2" />
      </symbol>
      <symbol id="ic-download" viewBox="0 0 24 24">
        <path d="M12 15V3M7 10l5 5 5-5M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      </symbol>
    </svg>
  );
}

export function SpriteIcon({ id, className = "h-4 w-4" }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`ic ${className}`}>
      <use href={`#ic-${id}`} />
    </svg>
  );
}

export function ObfuscatedEmail({ email, className = "" }) {
  const [user, domain] = String(email || "").split("@");
  if (!domain) return <span className={className}>{email}</span>;
  return (
    <span className={className}>
      {user}
      <span className="email-at" aria-hidden="true" />
      {domain}
    </span>
  );
}

/**
 * Ekrana girince kayarak belirir. `rootMargin` ne kadarı girince başlayacağıdır: dikey piksel ver, yanları 0 bırak.
 * Yandan gelen kart dar ekranda beklerken büyük ölçüde dışarıdadır; yan pay ya da alan oranı istenirse hiç belirmez.
 */
export function Reveal({
  children,
  className = "",
  delay = 0,
  duration,
  ease,
  y = 28,
  x = 0,
  once = false,
  rootMargin = "-80px 0px",
}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [once, rootMargin]);

  return (
    <div
      ref={ref}
      className={`reveal ${inView ? "is-inview " : ""}${className}`}
      style={{
        "--rx": `${x}px`,
        "--ry": `${y}px`,
        "--rdelay": `${delay}s`,
        ...(duration !== undefined ? { "--rdur": `${duration}s` } : null),
        ...(ease ? { "--rease": ease } : null),
      }}
    >
      {children}
    </div>
  );
}

export function ScrambleText({ text, className = "", triggerOnView = false }) {
  const { displayText, trigger } = useScrambleText(text);
  const spanRef = useRef(null);
  const wasInViewRef = useRef(false);

  useEffect(() => {
    if (!triggerOnView || typeof IntersectionObserver === "undefined") return undefined;
    const el = spanRef.current;
    if (!el) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!wasInViewRef.current) {
            wasInViewRef.current = true;
            trigger();
          }
        } else {
          wasInViewRef.current = false;
        }
      },
      { rootMargin: "-60px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [triggerOnView, trigger]);

  return (
    <span
      ref={spanRef}
      onMouseEnter={trigger}
      onPointerEnter={trigger}
      className={`scramble-lock cursor-default select-none ${className}`}
    >
      <span className="scramble-base" aria-hidden="true" data-text={text} />
      <span className="scramble-text">{displayText}</span>
    </span>
  );
}

export function TiltCard({ children, className = "", maxTilt = 6, ...rest }) {
  const { ref, onPointerMove, onPointerLeave } = useTilt(maxTilt);
  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={`tilt-card ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function SpotlightCard({ children, className = "", compact = false, ...rest }) {
  const { ref, onPointerMove, onPointerLeave } = useSpotlight();
  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={`spotlight-card ${compact ? "spotlight-card--compact " : ""}${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function SpotlightGroup({ children, className = "", ...rest }) {
  const { ref, onPointerMove, onPointerLeave } = useSpotlightGroup();
  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={className}
      {...rest}
    >
      {children}
    </div>
  );
}

export function MagneticButton({ children, className = "", href, onClick, ...rest }) {
  const { ref, onPointerMove, onPointerLeave } = useMagnetic(0.32);
  const Tag = href ? "a" : "button";

  return (
    <Tag
      ref={ref}
      href={href}
      onClick={onClick}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={`magnetic-item inline-flex ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function SectionHeader({ index, title, kicker }) {
  return (
    <div className="relative flex items-end justify-between gap-6 pb-6">
      <div className="flex items-baseline gap-4">
        <span data-section-index="" className="font-mono text-sm text-accent">({index})</span>
        <h2 className="font-display text-[clamp(2rem,5.5vw,3.75rem)] font-semibold leading-none tracking-tight">
          <ScrambleText text={title} triggerOnView />
        </h2>
      </div>
      {kicker && (
        <span className="hidden max-w-[22ch] text-right text-sm leading-snug text-muted sm:block">
          {kicker}
        </span>
      )}
      <span aria-hidden="true" className="section-header-line" />
    </div>
  );
}

// Kaydırma ilerleme çubuğu: modern tarayıcılarda saf CSS `animation-timeline: scroll()`,
// eski tarayıcılarda rAF ile throttle edilmiş hafif fallback.
export function ScrollProgress() {
  const ref = useRef(null);
  const supportsCssTimeline =
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("animation-timeline", "scroll()") &&
    !prefersReducedMotion();

  useEffect(() => {
    if (supportsCssTimeline) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const y = window.scrollY;
      if (y <= 0) {
        el.style.transform = "scaleX(0)";
        return;
      }
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      el.style.transform = `scaleX(${progress})`;
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [supportsCssTimeline]);

  return (
    <div
      ref={ref}
      aria-hidden
      style={supportsCssTimeline ? undefined : { transform: "scaleX(0)" }}
      className="scroll-progress-bar fixed inset-x-0 top-0 z-[80] h-[2px] origin-left bg-accent will-change-transform"
    />
  );
}

const BACK_TO_TOP_CIRCUMFERENCE = 2 * Math.PI * 19;

export function BackToTop() {
  const { lang } = useLang();
  const [visible, setVisible] = useState(false);
  const ringRef = useRef(null);
  const progressRef = useRef(0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      if (y <= 0) {
        progressRef.current = 0;
        setVisible(false);
        return;
      }
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progressRef.current = progress;
      setVisible((prev) => {
        const next = y > 420;
        return prev === next ? prev : next;
      });
      if (ringRef.current) {
        ringRef.current.style.strokeDashoffset = String(BACK_TO_TOP_CIRCUMFERENCE * (1 - progress));
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (visible && ringRef.current) {
      ringRef.current.style.strokeDashoffset = String(
        BACK_TO_TOP_CIRCUMFERENCE * (1 - progressRef.current),
      );
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <button
      type="button"
      data-print-hide=""
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label={lang === "tr" ? "Yukarı çık" : "Back to top"}
      className="modal-pop fixed bottom-6 right-5 z-[65] flex h-11 w-11 items-center justify-center rounded-full bg-surface/90 text-ink shadow-[0_12px_32px_-10px_rgba(0,0,0,0.85)] backdrop-blur-md transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
    >
      <svg
        viewBox="0 0 44 44"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
      >
        <circle
          cx="22"
          cy="22"
          r="19"
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="2"
        />
        <circle
          ref={ringRef}
          cx="22"
          cy="22"
          r="19"
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={BACK_TO_TOP_CIRCUMFERENCE}
          strokeDashoffset={BACK_TO_TOP_CIRCUMFERENCE}
        />
      </svg>
      <ArrowDown className="relative h-4 w-4 rotate-180" />
    </button>
  );
}

export function ToastHost() {
  const [toast, setToast] = useState(null);
  const hostRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    const onToast = (event) => {
      const message = event?.detail?.message;
      if (!message) return;
      const duration = Number(event?.detail?.duration) || 2400;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setToast({ id: Date.now(), message, failed: event.detail.failed === true });
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        const el = hostRef.current;
        if (el && typeof el.hidePopover === "function") {
          try {
            if (el.matches(":popover-open")) el.hidePopover();
          } catch {
            /* popover zaten kapalıysa geç */
          }
        }
        setToast(null);
      }, duration);
    };

    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!toast || !el || typeof el.showPopover !== "function") return;
    // Açık <dialog> modallarının üstünde görünmek için Top Layer'ın en üstüne çıkar.
    try {
      if (el.matches(":popover-open")) el.hidePopover();
      el.showPopover();
    } catch {
      /* tarayıcı popover API kısıtı */
    }
  }, [toast]);

  if (!toast) return null;

  return (
    <div
      ref={hostRef}
      popover="manual"
      role="status"
      aria-live="polite"
      data-site-toast=""
      className="site-toast pointer-events-none"
    >
      <div className="inline-flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-full border border-accent/45 bg-[#0c0c0f]/95 px-4 py-2.5 text-xs font-medium text-ink shadow-[0_18px_40px_-14px_rgba(0,0,0,0.92)] backdrop-blur-md">
        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
          {toast.failed ? <RotateCw className="h-3 w-3" aria-hidden /> : <SpriteIcon id="check" className="h-3 w-3" />}
        </span>
        <span className={toast.failed ? "text-balance" : "truncate"}>{toast.message}</span>
      </div>
    </div>
  );
}

export function Meteors({ count: countProp }) {
  const count = countProp ?? 6;
  const meteors = useMemo(
    () =>
      Array.from({ length: count }, () => {
        const duration = 3.8 + Math.random() * 4.2;
        return {
          left: Math.random() * 100,
          top: -5 - Math.random() * 25,
          delay: -(Math.random() * duration),
          duration,
          tail: 110 + Math.random() * 140,
        };
      }),
    [count],
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {meteors.map((m, i) => (
        <span
          key={i}
          className="meteor"
          style={{
            left: `${m.left}%`,
            top: `${m.top}%`,
            height: `${m.tail}px`,
            animationDelay: `${m.delay.toFixed(2)}s`,
            animationDuration: `${m.duration.toFixed(2)}s`,
          }}
        />
      ))}
    </div>
  );
}
