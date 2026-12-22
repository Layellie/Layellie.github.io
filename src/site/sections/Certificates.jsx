import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, X } from "lucide-react";
import { SafeIcon } from "../../components/project-visuals/iconRegistry.jsx";
import {
  filterCertificates,
  summarizeCertificateCategories,
} from "../../content/certificateCategories.js";
import { useLang } from "../context/LangContext.jsx";
import { useModalDialog } from "../hooks/useModalDialog.js";
import { WRAP } from "../lib/browser.js";
import { showToast } from "../lib/toast.js";
import { runViewTransition } from "../lib/viewTransition.js";
import { Reveal, SectionHeader, SpriteIcon, TiltCard } from "../components/UiPrimitives.jsx";

const CERT_SPRITE_ICONS = {
  Award: "award",
  Hash: "hash",
};

const CERT_MODAL_TEXT = {
  tr: {
    issuer: "Kurum",
    date: "Tarih",
    skill: "Doğruladığı yetenek",
    code: "Doğrulama kodu",
    copy: "Kopyala",
    copied: "Kopyalandı",
    openPdf: "PDF Aç",
    downloadPdf: "PDF İndir",
    close: "Önizlemeyi kapat",
  },
  en: {
    issuer: "Issuer",
    date: "Issued",
    skill: "Validates",
    code: "Credential ID",
    copy: "Copy",
    copied: "Copied",
    openPdf: "Open PDF",
    downloadPdf: "Download PDF",
    close: "Close preview",
  },
};

function CertificatePreviewDialog({ cert, labels, lang, onClose, returnFocusRef }) {
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef(null);
  const text = CERT_MODAL_TEXT[lang] || CERT_MODAL_TEXT.tr;
  const spriteId = CERT_SPRITE_ICONS[cert.icon];

  useModalDialog(dialogRef, onClose, { lightDismiss: true, returnFocusRef });

  const copyCode = async () => {
    try {
      await navigator.clipboard?.writeText(cert.code);
      setCopied(true);
      showToast(lang === "tr" ? "Doğrulama kodu kopyalandı" : "Credential ID copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* pano erişimi reddedilirse geç */
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      data-cert-preview-modal=""
      aria-labelledby="cert-preview-title"
      className="site-dialog m-auto w-[calc(100%-2rem)] max-w-lg flex-col overflow-hidden rounded-3xl border border-line bg-surface p-0 text-ink shadow-2xl shadow-black/80 open:flex"
    >
      <div className="flex items-center justify-between gap-3 border-b border-line bg-elevated/60 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-canvas/70 text-accent">
            {spriteId ? (
              <SpriteIcon id={spriteId} className="h-5 w-5" />
            ) : (
              <SafeIcon name={cert.icon} fallback="Award" className="h-5 w-5" />
            )}
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
            <SpriteIcon id="badge-check" className="h-3.5 w-3.5" />
            {labels.verified}
          </span>
        </div>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          aria-label={text.close}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-accent/50 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-5 p-6">
        <div>
          <h1
            id="cert-preview-title"
            className="font-display text-2xl font-semibold leading-snug tracking-tight text-ink"
          >
            {cert.title}
          </h1>
          <p className="mt-1.5 inline-flex items-center gap-2 text-sm text-muted">
            <SpriteIcon id="award" className="h-4 w-4 text-accent" />
            {cert.issuer}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-line bg-canvas/50 p-3.5">
            <div className="text-[10px] uppercase tracking-wider text-faint">{text.date}</div>
            <div className="mt-1 inline-flex items-center gap-1.5 font-mono text-sm tabular-nums text-ink">
              <SpriteIcon id="calendar" className="h-3.5 w-3.5 text-accent" />
              {cert.date}
            </div>
          </div>
          <div className="rounded-xl border border-line bg-canvas/50 p-3.5">
            <div className="text-[10px] uppercase tracking-wider text-faint">{text.skill}</div>
            <div className="mt-1 truncate text-sm font-medium text-ink">{cert.skill}</div>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-canvas/55 p-3.5">
          <div className="text-[10px] uppercase tracking-wider text-faint">{text.code}</div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <code className="truncate font-mono text-xs text-ink/90">{cert.code}</code>
            <button
              type="button"
              onClick={copyCode}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted transition-colors hover:border-accent/45 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-accent" />
                  <span className="text-accent">{text.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>{text.copy}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line bg-elevated/50 px-6 py-4">
        <a
          href={cert.file}
          download
          className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas/60 px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-accent/45 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <SpriteIcon id="download" className="h-3.5 w-3.5" />
          {text.downloadPdf}
        </a>
        <a
          href={cert.file}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-medium text-canvas transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <SpriteIcon id="file-text" className="h-3.5 w-3.5" />
          {text.openPdf}
          <SpriteIcon id="arrow-up-right" className="h-3.5 w-3.5" />
        </a>
      </div>
    </dialog>
  );
}

export function CertificateCard({ cert, labels, onSelect }) {
  const spriteId = CERT_SPRITE_ICONS[cert.icon];
  const cardClass =
    "group flex h-full w-full flex-1 flex-col rounded-2xl border border-line bg-surface/40 p-7 text-left transition-all duration-500 hover:-translate-y-1 hover:border-[#34343c] hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60";

  const content = (
    <>
      <div className="flex items-start justify-between">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-elevated text-accent">
          {spriteId ? (
            <SpriteIcon id={spriteId} className="h-6 w-6" />
          ) : (
            <SafeIcon name={cert.icon} fallback="Award" className="h-6 w-6" />
          )}
        </div>
        <span
          className="ui-label inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent"
          data-label={labels.verified}
        >
          <SpriteIcon id="badge-check" className="h-3.5 w-3.5" />
        </span>
      </div>

      <h3 className="mt-7 font-display text-xl leading-snug tracking-tight">{cert.title}</h3>

      <div className="mt-2 flex items-center gap-2 text-sm text-muted">
        <SpriteIcon id="award" className="h-4 w-4 text-faint" /> {cert.issuer}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs tabular-nums text-faint">
        <span className="inline-flex items-center gap-1.5">
          <SpriteIcon id="calendar" className="h-3.5 w-3.5" /> {cert.date}
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono">
          <SpriteIcon id="hash" className="h-3.5 w-3.5" /> {cert.code}
        </span>
      </div>

      <div className="mt-auto w-full border-t border-line pt-5">
        <div
          className="ui-label text-[10px] uppercase tracking-wider text-faint"
          data-label={labels.validates}
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="inline-flex items-center rounded-full bg-ink px-3 py-1 text-sm font-medium text-canvas">
            {cert.skill}
          </span>
          <span className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors group-hover:text-ink">
            <span className="ui-label" data-label={labels.view} />
            <SpriteIcon
              id="arrow-up-right"
              className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </span>
        </div>
      </div>
    </>
  );

  if (typeof onSelect === "function") {
    return (
      <button
        type="button"
        onClick={(e) => onSelect(cert, e.currentTarget)}
        data-cert-code={cert.code}
        className={`${cardClass} cursor-pointer`}
      >
        {content}
      </button>
    );
  }

  return (
    <a href={cert.file} target="_blank" rel="noreferrer" data-cert-code={cert.code} className={cardClass}>
      {content}
    </a>
  );
}

export function Certificates({ id = "sertifikalar" }) {
  const { t, lang } = useLang();
  const c = t.certificates;
  const scrollerRef = useRef(null);
  const invokerRef = useRef(null);
  const dragRef = useRef({ active: false, moved: false, startX: 0, startLeft: 0, pointerId: null });
  const [category, setCategory] = useState("all");
  const [selectedCert, setSelectedCert] = useState(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [scrollTrack, setScrollTrack] = useState({ hasOverflow: false, thumbPct: 100, progress: 0 });
  const labels = { verified: c.verified, validates: c.validates, view: c.view };
  const categories = useMemo(() => summarizeCertificateCategories(c.items), [c.items]);
  const visibleItems = useMemo(() => filterCertificates(c.items, category), [c.items, category]);

  const updateArrows = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const hasOverflow = maxScroll > 4;
    setAtStart(!hasOverflow || el.scrollLeft <= 4);
    setAtEnd(!hasOverflow || el.scrollLeft >= maxScroll - 4);
    const thumbPct = hasOverflow
      ? Math.max(12, Math.min(100, (el.clientWidth / el.scrollWidth) * 100))
      : 100;
    const progress = hasOverflow ? Math.max(0, Math.min(1, el.scrollLeft / maxScroll)) : 0;
    setScrollTrack({ hasOverflow, thumbPct, progress });
  }, []);

  const selectCategory = useCallback((nextCategory) => {
    const scroller = scrollerRef.current;
    const cards = scroller ? Array.from(scroller.querySelectorAll("[data-card]")) : [];
    const applyNames = (assign) => {
      cards.forEach((card) => {
        const code = card.querySelector("[data-cert-code]")?.getAttribute("data-cert-code") || "";
        const safe = code.replace(/[^a-zA-Z0-9_-]/g, "");
        if (safe) card.style.viewTransitionName = assign ? `cert-${safe}` : "";
      });
    };
    runViewTransition(() => setCategory(nextCategory), {
      prepare: () => applyNames(true),
      cleanup: () => applyNames(false),
    });
  }, []);

  useEffect(() => {
    const onReset = () => setCategory("all");
    const onOpenPreview = (event) => {
      const code = event?.detail?.code;
      if (!code) return;
      const found = c.items.find((item) => item.code === code);
      if (found) {
        invokerRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setSelectedCert(found);
      }
    };
    window.addEventListener("reset-cert-filter", onReset);
    window.addEventListener("open-cert-preview", onOpenPreview);
    return () => {
      window.removeEventListener("reset-cert-filter", onReset);
      window.removeEventListener("open-cert-preview", onOpenPreview);
    };
  }, [c.items]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollLeft = 0;
    const frame = window.requestAnimationFrame(updateArrows);
    return () => window.cancelAnimationFrame(frame);
  }, [category, visibleItems.length, updateArrows]);

  useEffect(() => {
    let frame = 0;
    const onResize = () => {
      if (!frame) {
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          updateArrows();
        });
      }
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener("resize", onResize);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [updateArrows]);

  const scrollByCard = (dir) => {
    const el = scrollerRef.current;
    if (!el) return;
    const card = el.querySelector("[data-card]");
    const step = card ? card.offsetWidth + 20 : el.clientWidth * 0.9;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  const openCertPreview = useCallback((cert, triggerEl) => {
    invokerRef.current = triggerEl || document.activeElement;
    setSelectedCert(cert);
  }, []);

  const onDragStart = (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 4) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startLeft: el.scrollLeft,
      pointerId: e.pointerId,
    };
  };

  const onDragMove = (e) => {
    const d = dragRef.current;
    const el = scrollerRef.current;
    if (!d.active || !el) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      setIsDragging(true);
      try {
        el.setPointerCapture?.(e.pointerId);
      } catch {
        /* pointer capture desteklenmiyorsa geç */
      }
    }
    if (d.moved) {
      el.scrollLeft = d.startLeft - dx;
      updateArrows();
    }
  };

  const onDragEnd = (e) => {
    const d = dragRef.current;
    const el = scrollerRef.current;
    if (!d.active) return;
    d.active = false;
    setIsDragging(false);
    if (el && d.pointerId !== null) {
      try {
        if (el.hasPointerCapture?.(d.pointerId)) el.releasePointerCapture(d.pointerId);
      } catch {
        /* yakalama zaten bırakılmışsa geç */
      }
    }
    d.pointerId = null;
    if (d.moved) {
      window.setTimeout(() => {
        dragRef.current.moved = false;
      }, 0);
    }
    if (e?.type === "pointercancel") {
      d.moved = false;
    }
  };

  const onScrollerClickCapture = (e) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const maskClass =
    !atStart && !atEnd
      ? "cert-mask-both"
      : atStart && !atEnd
        ? "cert-mask-right"
        : !atStart && atEnd
          ? "cert-mask-left"
          : "";

  const Arrow = ({ dir, disabled, side }) => (
    <button
      type="button"
      onClick={() => scrollByCard(dir)}
      disabled={disabled}
      aria-label={dir < 0 ? c.prev : c.next}
      className={`absolute top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface/80 text-ink backdrop-blur transition hover:border-accent hover:bg-elevated disabled:pointer-events-none disabled:opacity-0 md:flex ${
        side === "left" ? "-left-2 lg:-left-5" : "-right-2 lg:-right-5"
      }`}
    >
      {dir < 0 ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
    </button>
  );

  return (
    <section id={id} className={`${WRAP} scroll-mt-28 py-28 md:py-40`}>
      <Reveal>
        <SectionHeader index={c.index} title={c.title} kicker={c.kicker} />
      </Reveal>

      {categories.length > 2 && (
        <div
          role="group"
          aria-label={lang === "tr" ? "Sertifika kategorileri" : "Certificate categories"}
          data-cert-filters=""
          className="mt-8 flex flex-wrap gap-2"
        >
          {categories.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                data-cert-filter={cat.id}
                onClick={() => selectCategory(cat.id)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium tabular-nums transition-colors ${
                  active
                    ? "border-accent bg-accent text-canvas"
                    : "border-line bg-surface/50 text-muted hover:border-accent/40 hover:text-ink"
                }`}
              >
                {`${cat.label[lang]} (${cat.count})`}
              </button>
            );
          })}
        </div>
      )}

      <Reveal delay={0.05}>
        <div className="relative mt-10 md:mt-12">
          <Arrow dir={-1} disabled={atStart} side="left" />
          <Arrow dir={1} disabled={atEnd} side="right" />

          <div
            ref={scrollerRef}
            data-cert-scroller=""
            onScroll={updateArrows}
            onPointerDown={onDragStart}
            onPointerMove={onDragMove}
            onPointerUp={onDragEnd}
            onPointerCancel={onDragEnd}
            onClickCapture={onScrollerClickCapture}
            className={`flex gap-5 overflow-x-auto py-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${maskClass} ${
              isDragging
                ? "select-none md:cursor-grabbing"
                : "snap-x snap-mandatory scroll-smooth md:cursor-grab"
            }`}
          >
            {visibleItems.map((cert) => (
              <TiltCard
                key={cert.code}
                data-card=""
                maxTilt={6}
                className="flex shrink-0 snap-start basis-[85%] flex-col rounded-2xl sm:basis-[47%] lg:basis-[31.5%]"
              >
                <CertificateCard cert={cert} labels={labels} onSelect={openCertPreview} />
              </TiltCard>
            ))}
          </div>

          {scrollTrack.hasOverflow && (
            <div
              aria-hidden="true"
              data-cert-progress=""
              className="relative mt-4 h-[2px] w-full overflow-hidden rounded-full bg-line/70"
            >
              <span
                className="absolute top-0 h-full rounded-full bg-accent shadow-[0_0_8px_rgba(214,255,63,0.45)] transition-[left,width] duration-150"
                style={{
                  width: `${scrollTrack.thumbPct.toFixed(2)}%`,
                  left: `${(scrollTrack.progress * (100 - scrollTrack.thumbPct)).toFixed(2)}%`,
                }}
              />
            </div>
          )}

          <div className="mt-7 flex items-center justify-center gap-4 md:hidden">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              disabled={atStart}
              aria-label={c.prev}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface/80 text-ink transition hover:border-accent disabled:opacity-40"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              disabled={atEnd}
              aria-label={c.next}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface/80 text-ink transition hover:border-accent disabled:opacity-40"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </Reveal>

      {selectedCert && (
        <CertificatePreviewDialog
          cert={selectedCert}
          labels={labels}
          lang={lang}
          returnFocusRef={invokerRef}
          onClose={() => setSelectedCert(null)}
        />
      )}
    </section>
  );
}
