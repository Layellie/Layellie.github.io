import { useEffect, useId, useRef, useState } from "react";
import { WRAP } from "../lib/browser.js";
import { useLaptop } from "../lib/laptopRemote.js";
import {
  VITALS,
  cumulativeShift,
  formatBytes,
  frameSummary,
  gpuName,
  openingTimes,
  summarizeFiles,
} from "../lib/siteMetrics.js";

const SAMPLE_MS = 500;
const SAMPLES = 60; // grafikte 30 saniye
const TOP_FILES = 8;

const TEXT = {
  tr: {
    title: "Görev yöneticisi",
    note: "Sayılar bu sekmede, şu anda ölçülüyor.",
    tabs: { fps: "Kare hızı", memory: "Bellek", files: "Dosyalar", laptop: "3D laptop", opening: "Açılış" },
    unknown: "Tarayıcı söylemiyor",
    measuring: "Ölçülüyor",
    graph: { fps: "Son 30 saniyenin kare hızı", memory: "Son 30 saniyenin bellek kullanımı" },
    average: "30 saniyenin ortalaması",
    longest: "En uzun kare",
    longTasks: "50 ms'yi aşan işler, açılıştan beri",
    none: "Yok",
    heap: "JavaScript belleği",
    heapLimit: "Tarayıcının verdiği sınır",
    nodes: "Sayfadaki öğe sayısı",
    total: "Toplam, sıkıştırılmış",
    cached: "Önbellekten gelen",
    hidden: "Boyu gizli, başka siteden gelen",
    kinds: { js: "Kod", css: "Stil", font: "Yazı tipi", image: "Görsel", html: "Sayfa", other: "Veri" },
    biggest: "En büyük dosyalar",
    laptopNote: "Sen içerideyken laptop çizilmez. Değerler son çizilen kareden.",
    laptopMissing: "3D laptop bu sekmede çalışmıyor.",
    gpu: "Ekran kartı",
    resolution: "Çizim boyutu",
    draws: "Karedeki çizim sayısı",
    triangles: "Üçgen",
    textures: "Doku",
    programs: "Shader",
    planet: "ASCII gezegen",
    planetOn: "Yüklü",
    planetOff: "İnmedi, istenince iner",
    ttfb: "Sunucunun ilk cevabı",
    fcp: "İlk yazı",
    lcp: "Ana içerik",
    load: "Sayfanın tamamı",
    cls: "Açılırken kayma",
    good: "iyi sınırı",
  },
  en: {
    title: "Task manager",
    note: "The numbers are measured in this tab, right now.",
    tabs: { fps: "Frame rate", memory: "Memory", files: "Files", laptop: "3D laptop", opening: "Page load" },
    unknown: "The browser does not say",
    measuring: "Measuring",
    graph: { fps: "Frame rate over the last 30 seconds", memory: "Memory use over the last 30 seconds" },
    average: "30-second average",
    longest: "Longest frame",
    longTasks: "Tasks over 50 ms since page load",
    none: "None",
    heap: "JavaScript memory",
    heapLimit: "Limit set by the browser",
    nodes: "Elements on the page",
    total: "Total, compressed",
    cached: "Served from cache",
    hidden: "From other sites, size hidden",
    kinds: { js: "Code", css: "Styles", font: "Fonts", image: "Images", html: "Page", other: "Data" },
    biggest: "Largest files",
    laptopNote: "The laptop is not drawn while you are inside it. Values are from the last frame.",
    laptopMissing: "The 3D laptop is not running in this tab.",
    gpu: "Graphics card",
    resolution: "Drawing size",
    draws: "Draw calls per frame",
    triangles: "Triangles",
    textures: "Textures",
    programs: "Shaders",
    planet: "ASCII planet",
    planetOn: "Loaded",
    planetOff: "Not downloaded until asked for",
    ttfb: "First server response",
    fcp: "First text",
    lcp: "Main content",
    load: "Whole page",
    cls: "Layout shift",
    good: "good limit",
  },
};

/**
 * Ölçümler. Uygulama görünmezken (başka uygulama ya da sekme açıkken) durur: kare saymak da iş yükü.
 * @returns {{ frames: object[], longTasks: number[], shifts: object[], lcp: number }}
 */
function useMeasurements(rootRef) {
  const [frames, setFrames] = useState([]);
  const [page, setPage] = useState({ longTasks: [], shifts: [], lcp: 0 });

  // Sayfa açıldığından beri olanlar: tarayıcı biriktirir, `buffered` ile geriye dönük gelir
  useEffect(() => {
    const observers = [];
    const watch = (type, add) => {
      if (!globalThis.PerformanceObserver?.supportedEntryTypes?.includes(type)) return;
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        setPage((now) => add(now, entries));
      });
      observer.observe({ type, buffered: true });
      observers.push(observer);
    };
    watch("longtask", (now, entries) => ({
      ...now,
      longTasks: [...now.longTasks, ...entries.map((entry) => entry.duration)],
    }));
    watch("layout-shift", (now, entries) => ({ ...now, shifts: [...now.shifts, ...entries] }));
    watch("largest-contentful-paint", (now, entries) => ({ ...now, lcp: entries.at(-1).startTime }));
    return () => observers.forEach((observer) => observer.disconnect());
  }, []);

  useEffect(() => {
    let frame = 0;
    let last = 0;
    let since = 0;
    let times = [];
    let inView = false;

    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      if (last) times.push(now - last);
      last = now;
      since ||= now;
      if (now - since < SAMPLE_MS) return;
      const sample = {
        ...frameSummary(times),
        heap: performance.memory?.usedJSHeapSize ?? null,
        heapLimit: performance.memory?.jsHeapSizeLimit ?? null,
        nodes: document.getElementsByTagName("*").length,
      };
      times = [];
      since = now;
      setFrames((all) => [...all.slice(1 - SAMPLES), sample]);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      last = 0;
      since = 0;
      times = [];
      if (inView && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer.observe(rootRef.current);
    document.addEventListener("visibilitychange", update);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [rootRef]);

  return { frames, ...page };
}

/** Sağdan sola akan çizgi. Kare hızında tavan 60'ın altına inmez, yoksa ufak oynamalar büyük görünür. */
function Graph({ values, floor, label, small = false }) {
  const [w, h] = [SAMPLES - 1, 100];
  const top = Math.max(floor, ...values) * 1.1;
  const from = SAMPLES - values.length;
  const points = values.map((value, i) => `${from + i},${(h - (value / top) * h).toFixed(1)}`);
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={small ? "h-9 w-16 flex-none" : "h-44 w-full border-y border-line md:h-60"}
    >
      {!small &&
        [25, 50, 75].map((y) => (
          <line
            key={y}
            x1="0"
            x2={w}
            y1={y}
            y2={y}
            vectorEffect="non-scaling-stroke"
            className="stroke-line"
          />
        ))}
      {points.length > 1 && (
        <>
          <polygon points={`${from},${h} ${points.join(" ")} ${w},${h}`} className="fill-accent/10" />
          <polyline
            points={points.join(" ")}
            fill="none"
            vectorEffect="non-scaling-stroke"
            strokeWidth={small ? 1.25 : 2}
            className="stroke-accent"
          />
        </>
      )}
    </svg>
  );
}

function Details({ rows }) {
  return (
    <dl className="grid gap-x-10 sm:grid-cols-2">
      {rows.map(([name, value]) => (
        <div key={name} className="flex items-baseline justify-between gap-4 border-b border-line/60 py-2.5">
          <dt className="text-sm text-muted">{name}</dt>
          <dd className="text-right font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Adı, değeri ve uzunluğu orantılı çizgisi olan satırlar */
function Bars({ rows }) {
  const longest = Math.max(...rows.map((row) => row.size));
  return (
    <ul className="space-y-3">
      {rows.map(({ name, size, value, note }) => (
        <li key={name}>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="min-w-0 truncate">{name}</span>
            <span className="flex-none tabular-nums">
              {note && <span className="mr-3 text-faint">{note}</span>}
              {value}
            </span>
          </div>
          <div className="mt-1.5 h-1 bg-elevated">
            <div className="h-full bg-accent" style={{ width: `${(size / longest) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Laptopun Görevler uygulaması: sitenin bu sekmedeki gerçek hızı, belleği ve indirdiği dosyalar. */
export default function LaptopTaskManager({ lang }) {
  const text = TEXT[lang] ?? TEXT.tr;
  const id = useId();
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const [tab, setTab] = useState("fps");
  const { frames, longTasks, shifts, lcp } = useMeasurements(rootRef);
  const remote = useLaptop()?.remote;

  const number = (value, digits = 0) =>
    value.toLocaleString(lang === "en" ? "en-US" : "tr-TR", { maximumFractionDigits: digits });
  const ms = (value) =>
    value === null ? text.unknown : value < 1000 ? `${number(value)} ms` : `${number(value / 1000, 2)} s`;
  const bytes = (value) => (value === null ? text.unknown : formatBytes(value, lang));

  const now = frames.at(-1);
  const timed = frames.filter((sample) => sample.fps);
  const average = timed.reduce((sum, sample) => sum + sample.fps, 0) / timed.length;
  const page = performance.getEntriesByType?.("navigation")[0];
  const files = summarizeFiles(
    performance.getEntriesByType?.("resource") ?? [],
    page,
    window.location.origin,
  );
  const laptop = remote?.stats() ?? null;
  const opening = openingTimes(page, performance.getEntriesByType?.("paint") ?? [], lcp);

  const tabs = {
    fps: {
      value: now?.fps ? `${number(now.fps)} fps` : text.measuring,
      graph: timed.map((sample) => sample.fps),
      floor: 60,
      body: now && (
        <Details
          rows={[
            [text.average, timed.length ? `${number(average)} fps` : text.measuring],
            [
              text.longest,
              timed.length ? ms(Math.max(...timed.map((sample) => sample.longest))) : text.measuring,
            ],
            [
              text.longTasks,
              !globalThis.PerformanceObserver?.supportedEntryTypes?.includes("longtask")
                ? text.unknown
                : longTasks.length
                  ? `${longTasks.length} (${ms(Math.max(...longTasks))})`
                  : text.none,
            ],
          ]}
        />
      ),
    },
    memory: {
      value: !now ? text.measuring : now.heap === null ? `${number(now.nodes)}` : bytes(now.heap),
      graph: now?.heap ? frames.map((sample) => sample.heap) : null,
      floor: 0,
      body: now && (
        <Details
          rows={[
            [text.heap, bytes(now.heap)],
            [text.heapLimit, bytes(now.heapLimit)],
            [text.nodes, number(now.nodes)],
          ]}
        />
      ),
    },
    files: {
      value: files.total ? bytes(files.total) : text.unknown,
      body: files.total > 0 && (
        <div className="space-y-9">
          <Details
            rows={[
              [text.total, bytes(files.total)],
              [text.cached, files.cached ? bytes(files.cached) : text.none],
              ...(files.hidden ? [[text.hidden, number(files.hidden)]] : []),
            ]}
          />
          <Bars
            rows={files.kinds.map(({ kind, size }) => ({ name: text.kinds[kind], size, value: bytes(size) }))}
          />
          <div>
            <h4 className="mb-4 font-display text-xl font-medium">{text.biggest}</h4>
            <ol className="text-sm">
              {files.files.slice(0, TOP_FILES).map(({ name, size }, i) => (
                <li key={`${name}-${i}`} className="flex justify-between gap-4 border-b border-line/60 py-2">
                  <span className="min-w-0 truncate font-mono text-xs leading-5 text-muted">{name}</span>
                  <span className="flex-none tabular-nums">{bytes(size)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      ),
    },
    laptop: {
      value: laptop ? `${number(laptop.triangles)} ${text.triangles.toLocaleLowerCase(lang)}` : text.none,
      body: laptop ? (
        <>
          <p className="mb-5 text-sm text-muted">{text.laptopNote}</p>
          <Details
            rows={[
              [text.gpu, gpuName(laptop.gpu) || text.unknown],
              [text.resolution, `${laptop.width} × ${laptop.height}`],
              [text.triangles, number(laptop.triangles)],
              [text.draws, number(laptop.draws)],
              [text.textures, number(laptop.textures)],
              [text.programs, number(laptop.programs)],
              [text.planet, laptop.planet ? text.planetOn : text.planetOff],
            ]}
          />
        </>
      ) : (
        <p className="text-muted">{text.laptopMissing}</p>
      ),
    },
    opening: {
      value: ms(opening.lcp ?? opening.load),
      body: (
        <div className="space-y-9">
          {Object.values(opening).some(Boolean) && (
            <Bars
              rows={Object.entries(opening)
                .filter(([, value]) => value !== null)
                .map(([key, value]) => ({
                  name: text[key],
                  size: value,
                  value: ms(value),
                  note: VITALS[key] && `${text.good} ${ms(VITALS[key])}`,
                }))}
            />
          )}
          <Details
            rows={[
              [
                text.cls,
                globalThis.PerformanceObserver?.supportedEntryTypes?.includes("layout-shift")
                  ? `${number(cumulativeShift(shifts), 3)} (${text.good} ${number(VITALS.cls, 1)})`
                  : text.unknown,
              ],
            ]}
          />
        </div>
      ),
    },
  };
  const ids = Object.keys(tabs);

  const onKeyDown = (event) => {
    const index = ids.indexOf(tab);
    const next = {
      ArrowDown: (index + 1) % ids.length,
      ArrowRight: (index + 1) % ids.length,
      ArrowUp: (index - 1 + ids.length) % ids.length,
      ArrowLeft: (index - 1 + ids.length) % ids.length,
      Home: 0,
      End: ids.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setTab(ids[next]);
    listRef.current.children[next].focus();
  };

  // Dar ekranda seçilen sekme satırın dışında kalmışsa görünür yere gelir
  useEffect(() => {
    listRef.current
      .querySelector('[aria-selected="true"]')
      .scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [tab]);

  const { value, graph, floor, body } = tabs[tab];
  return (
    <section ref={rootRef} className={WRAP}>
      <h2 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">{text.title}</h2>
      <p className="mt-3 text-muted">{text.note}</p>

      <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-14">
        <div
          ref={listRef}
          role="tablist"
          aria-label={text.title}
          onKeyDown={onKeyDown}
          className="-mx-6 flex gap-1 overflow-x-auto px-6 [scrollbar-width:none] md:mx-0 md:px-0 lg:flex-col"
        >
          {ids.map((key) => (
            <button
              key={key}
              id={`${id}-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={key === tab}
              aria-controls={`${id}-panel`}
              tabIndex={key === tab ? 0 : -1}
              onClick={() => setTab(key)}
              className="flex min-h-14 flex-none items-center justify-between gap-4 rounded-xl px-4 py-2 text-left transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60 aria-selected:bg-elevated"
            >
              <span>
                <span className="block text-sm font-medium">{text.tabs[key]}</span>
                <span className="block text-xs tabular-nums text-muted">{tabs[key].value}</span>
              </span>
              {tabs[key].graph && (
                <span className="hidden lg:block">
                  <Graph values={tabs[key].graph} floor={tabs[key].floor} small />
                </span>
              )}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`} className="min-w-0">
          <div className="mb-5 flex items-baseline justify-between gap-4">
            <h3 className="font-display text-2xl font-medium">{text.tabs[tab]}</h3>
            <span className="font-display text-2xl font-medium tabular-nums text-accent">{value}</span>
          </div>
          {graph && (
            <div className="mb-6">
              <Graph values={graph} floor={floor} label={text.graph[tab]} />
            </div>
          )}
          {body}
        </div>
      </div>
    </section>
  );
}
