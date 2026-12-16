import { useEffect, useMemo, useRef, useState } from "react";
import {
  BellRing,
  Check,
  ClipboardList,
  Code2,
  Cpu,
  Eye,
  Gamepad2,
  Gauge,
  Image as ImageIcon,
  Link2,
  Lock,
  MemoryStick,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  ScanText,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { prefersReducedMotion } from "../site/lib/mediaPreferences.js";

function WindowDots() {
  return (
    <div className="flex gap-1.5" aria-hidden="true">
      <span className="h-3 w-3 rounded-full bg-[#3a3a40]" />
      <span className="h-3 w-3 rounded-full bg-[#3a3a40]" />
      <span className="h-3 w-3 rounded-full bg-[#3a3a40]" />
    </div>
  );
}

const CLIPBOARD_ENTRIES = [
  {
    id: "1",
    hotkey: "ALT+1",
    kind: "code",
    text: 'git commit -m "perf: 0.5ms timer"',
    searchText: 'git commit -m "perf: 0.5ms timer" code',
  },
  {
    id: "2",
    hotkey: "ALT+2",
    kind: "ocr",
    text: "Fatura No: 2026-0192",
    searchText: "fatura no 2026-0192 ocr gorsel image invoice",
  },
  {
    id: "3",
    hotkey: "ALT+3",
    kind: "link",
    text: "github.com/Layellie",
    searchText: "github.com/layellie link url",
  },
];

function ClipboardMock({ m, lang = "tr" }) {
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState(null);
  const timerRef = useRef(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const visibleEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CLIPBOARD_ENTRIES;
    return CLIPBOARD_ENTRIES.filter(
      (entry) => entry.text.toLowerCase().includes(q) || entry.searchText.includes(q),
    );
  }, [query]);

  const triggerPaste = (id) => {
    setActiveId(id);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setActiveId(null), 1100);
  };

  return (
    <div className="surface-card relative w-full rounded-2xl border border-line bg-elevated/90 shadow-2xl shadow-black/40">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <WindowDots />
        <div className="ml-2 inline-flex items-center gap-2 text-xs text-muted">
          <ClipboardList className="h-3.5 w-3.5 text-accent" /> AIO Hybrid Clipboard
        </div>
        <span className="ml-auto rounded-md border border-line px-2 py-1 font-mono text-[10px] text-faint">
          ALT + SPACE
        </span>
      </div>

      <div className="px-5 pt-5">
        <label className="flex items-center gap-2 rounded-lg border border-line bg-canvas/70 px-3 py-2 text-sm text-faint transition-colors focus-within:border-accent/50">
          <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={m.search}
            aria-label={m.search}
            className="w-full bg-transparent text-xs text-ink outline-none placeholder:text-faint"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={lang === "tr" ? "Aramayı temizle" : "Clear search"}
              className="rounded p-0.5 text-faint transition-colors hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
      </div>

      <div className="space-y-2 p-5">
        {visibleEntries.length === 0 ? (
          <div className="rounded-lg border border-dashed border-line bg-canvas/30 px-3 py-5 text-center text-xs text-faint">
            {lang === "tr" ? "Eşleşen pano kaydı yok" : "No matching clipboard entries"}
          </div>
        ) : (
          visibleEntries.map((entry) => {
            const pasted = activeId === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => triggerPaste(entry.id)}
                className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  pasted
                    ? "border-accent/50 bg-accent/10"
                    : "border-line bg-canvas/45 hover:border-[#34343c] hover:bg-canvas/75"
                }`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-line font-mono text-[10px] tabular-nums text-faint">
                  {entry.id}
                </span>
                {entry.kind === "ocr" ? (
                  <>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-gradient-to-br from-[#26262c] to-[#16161a] text-faint">
                      <ImageIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-accent px-1.5 py-0.5 text-[9px] font-semibold text-canvas">
                          OCR
                        </span>
                        <span className="truncate text-xs text-ink/90">{entry.text}</span>
                      </div>
                      <div className="truncate text-[10px] text-faint">{m.ocrCaption}</div>
                    </div>
                  </>
                ) : (
                  <>
                    {entry.kind === "code" ? (
                      <Code2 className="h-4 w-4 shrink-0 text-muted" />
                    ) : (
                      <Link2 className="h-4 w-4 shrink-0 text-muted" />
                    )}
                    <span className="truncate font-mono text-xs text-ink/90">{entry.text}</span>
                  </>
                )}
                <span
                  className={`ml-auto inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                    pasted
                      ? "border-accent/40 bg-accent/15 text-accent"
                      : "border-line text-faint"
                  }`}
                >
                  {pasted ? (
                    <>
                      <Check className="h-3 w-3" />
                      {lang === "tr" ? "Kopyalandı" : "Copied"}
                    </>
                  ) : (
                    entry.hotkey
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between border-t border-line px-5 py-3 text-[11px] text-faint">
        <span className="inline-flex items-center gap-1.5">
          <ScanText className="h-3.5 w-3.5" /> {m.ocrEngine}
        </span>
        <span className="rounded-full border border-line px-2 py-0.5">{m.reverse}</span>
      </div>
    </div>
  );
}

function TimerMock({ m, lang = "tr" }) {
  const [purged, setPurged] = useState(false);
  const [gameMode, setGameMode] = useState(true);

  const standbyGb = purged ? "0.18 GB" : "3.4 GB";
  const barWidth = purged ? "9%" : "82%";
  const purgeLabel = purged
    ? lang === "tr"
      ? "Sıfırla"
      : "Reset"
    : lang === "tr"
      ? "Temizle"
      : "Purge";

  return (
    <div className="surface-card relative w-full rounded-2xl border border-line bg-elevated/90 shadow-2xl shadow-black/40">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <WindowDots />
        <div className="ml-2 inline-flex items-center gap-2 text-xs text-muted">
          <Gauge className="h-3.5 w-3.5 text-accent" /> StandbyAndTimer
        </div>
        <span className="ml-auto inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[10px] text-faint">
          <Lock className="h-3 w-3" /> {m.admin}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 p-5">
        <div className="col-span-2 rounded-xl border border-line bg-canvas/45 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-faint">{m.timerRes}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] text-accent">
              <Lock className="h-3 w-3" /> {m.locked}
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-4">
            <div className="flex items-end gap-1.5">
              <span className="font-display text-5xl leading-none tracking-tight tabular-nums md:text-6xl">
                0.50
              </span>
              <span className="mb-1 text-lg text-muted">ms</span>
            </div>
            {/* 15.6 ms dalgalı taban çizgisi → 0.50 ms kilitli sabit hat görselleştirmesi */}
            <svg
              viewBox="0 0 112 34"
              aria-hidden="true"
              className="hidden h-8 w-28 shrink-0 sm:block"
            >
              <path
                d="M2 18 L14 8 L26 24 L38 11 L50 22 L58 17"
                fill="none"
                stroke="#3a3a44"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M58 17 L110 17"
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="110" cy="17" r="2.5" fill="var(--color-accent)" />
            </svg>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-canvas/45 p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-faint">
            <span className="inline-flex items-center gap-1.5">
              <MemoryStick className="h-4 w-4" /> {m.standbyMem}
            </span>
          </div>
          <div className="mt-3 font-display text-2xl tabular-nums">{standbyGb}</div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-[11px] text-faint">
              {purged ? (lang === "tr" ? "temizlendi" : "purged") : m.cleared}
            </span>
            <button
              type="button"
              onClick={() => setPurged((p) => !p)}
              className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/10 px-2 py-0.5 font-mono text-[10px] font-medium text-accent transition-colors hover:bg-accent/20"
            >
              {purged ? <RotateCcw className="h-2.5 w-2.5" /> : <Sparkles className="h-2.5 w-2.5" />}
              {purgeLabel}
            </button>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
              style={{ width: barWidth }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-line bg-canvas/45 p-5">
          <div className="flex items-center gap-2 text-xs text-faint">
            <Gamepad2 className="h-4 w-4" /> {m.gameMode}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={gameMode}
              aria-label={m.gameMode}
              onClick={() => setGameMode((v) => !v)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full px-0.5 transition-colors ${
                gameMode ? "bg-accent" : "bg-line"
              }`}
            >
              <span
                className={`h-4 w-4 rounded-full bg-canvas transition-transform duration-200 ${
                  gameMode ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
            <span className="text-sm text-ink">
              {gameMode ? m.on : lang === "tr" ? "Kapalı" : "Off"}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-faint">
            {gameMode ? m.affinity : lang === "tr" ? "Normal öncelik" : "Normal priority"}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-line px-5 py-3 text-[11px] text-faint">
        <span className="inline-flex items-center gap-1.5">
          <Cpu className="h-3.5 w-3.5" /> NtSetTimerResolution · Win32 P/Invoke
        </span>
        <span className="rounded-full border border-line px-2 py-0.5">MVVM</span>
      </div>
    </div>
  );
}

const EYE_TOTAL_SECONDS = 20 * 60;
const EYE_INITIAL_REMAINING = 19 * 60 + 42;

function formatClock(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function EyeHealthMock({ m, lang = "tr" }) {
  const [remaining, setRemaining] = useState(EYE_INITIAL_REMAINING);
  const [running, setRunning] = useState(true);
  const [postpone, setPostpone] = useState(true);

  useEffect(() => {
    if (!running || prefersReducedMotion()) return undefined;
    const id = window.setInterval(() => {
      setRemaining((prev) => (prev <= 1 ? EYE_TOTAL_SECONDS : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const progressDeg = Math.round((remaining / EYE_TOTAL_SECONDS) * 360);

  return (
    <div className="surface-card relative w-full overflow-hidden rounded-2xl border border-line bg-elevated/90 shadow-2xl shadow-black/40">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-70"
        style={{
          background:
            "radial-gradient(circle at 50% 0%, rgba(214,255,63,0.13), transparent 68%)",
        }}
      />

      <div className="relative flex items-center gap-3 border-b border-line px-5 py-4">
        <WindowDots />
        <div className="ml-2 inline-flex items-center gap-2 text-xs text-muted">
          <Eye className="h-4 w-4 text-accent" /> EyeHealth
        </div>
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          aria-pressed={!running}
          className={`ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] transition-colors ${
            running
              ? "border-accent/25 bg-accent/10 text-accent hover:bg-accent/20"
              : "border-line bg-canvas/60 text-muted hover:text-ink"
          }`}
        >
          {running ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
          {running ? m.eyeRunning : lang === "tr" ? "Duraklatıldı" : "Paused"}
        </button>
      </div>

      <div className="relative grid gap-4 p-5 sm:grid-cols-[1.15fr_0.85fr]">
        <div className="flex min-h-52 flex-col items-center justify-center rounded-xl border border-line bg-canvas/45 p-5 text-center">
          <div
            className="relative flex h-36 w-36 items-center justify-center rounded-full p-[7px] transition-[background] duration-300"
            style={{
              background: `conic-gradient(var(--color-accent) 0deg ${progressDeg}deg, var(--color-line) ${progressDeg}deg 360deg)`,
            }}
          >
            <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-[#111114]">
              <span className="text-[10px] uppercase tracking-[0.18em] text-faint">
                {m.eyeNext}
              </span>
              <span className="mt-1 font-display text-4xl font-semibold tracking-tight tabular-nums text-ink">
                {formatClock(remaining)}
              </span>
            </div>
          </div>
          <div className="mt-4 inline-flex items-center gap-2 text-xs text-muted">
            <BellRing className="h-3.5 w-3.5 text-accent" /> {m.eyeRule}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
          <div className="rounded-xl border border-line bg-canvas/45 p-4">
            <div className="text-[10px] uppercase tracking-wider text-faint">{m.eyeWork}</div>
            <div className="mt-1 font-display text-2xl tabular-nums text-ink">20 min</div>
          </div>
          <div className="rounded-xl border border-line bg-canvas/45 p-4">
            <div className="text-[10px] uppercase tracking-wider text-faint">{m.eyeBreak}</div>
            <div className="mt-1 font-display text-2xl tabular-nums text-ink">20 sec</div>
          </div>
          <div className="col-span-2 rounded-xl border border-line bg-canvas/45 p-4 sm:col-span-1">
            <div className="flex items-center gap-2 text-xs text-faint">
              <Monitor className="h-4 w-4" /> {m.eyeFullscreen}
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-xs text-ink/90">{m.eyePostpone}</span>
              <button
                type="button"
                role="switch"
                aria-checked={postpone}
                aria-label={m.eyeFullscreen}
                onClick={() => setPostpone((v) => !v)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full px-0.5 transition-colors ${
                  postpone ? "bg-accent" : "bg-line"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full bg-canvas transition-transform duration-200 ${
                    postpone ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="relative flex items-center justify-between border-t border-line px-5 py-3 text-[11px] text-faint">
        <span className="inline-flex items-center gap-1.5">
          <Eye className="h-3.5 w-3.5" /> {m.eyeNative}
        </span>
        <span className="rounded-full border border-line px-2 py-0.5">TR / EN</span>
      </div>
    </div>
  );
}

const LEGACY_MAP = {
  "legacy-clipboard": ClipboardMock,
  "legacy-standby": TimerMock,
  "legacy-eyehealth": EyeHealthMock,
};

export default function LegacyProjectVisual({ componentId, mock, lang = "tr" }) {
  const Comp = LEGACY_MAP[componentId];
  return Comp ? <Comp m={mock} lang={lang} /> : null;
}
