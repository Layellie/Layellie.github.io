// Görev yöneticisinin hesapları. Hepsi tarayıcının kendi ölçümünden gelir; tahmin ya da uydurma sayı yoktur.
// Tarayıcının vermediği değer null kalır, ekranda "bilinmiyor" diye görünür.

const KINDS = [
  ["js", /\.(m?js|jsx)$/],
  ["css", /\.css$/],
  ["font", /\.(woff2?|ttf|otf)$/],
  ["image", /\.(png|jpe?g|webp|avif|svg|gif|ico)$/],
];

const kindOf = (path) => KINDS.find(([, test]) => test.test(path))?.[0] ?? "other";

/**
 * İnen dosyalar.
 * @param {PerformanceResourceTiming[]} entries
 * @param {PerformanceNavigationTiming | undefined} page Sayfanın kendisi
 */
export function summarizeFiles(entries, page, origin) {
  const files = [];
  let hidden = 0; // başka siteden gelen dosyanın boyunu tarayıcı söylemez
  for (const entry of page ? [page, ...entries] : entries) {
    const url = new URL(entry.name, origin);
    const size = entry.encodedBodySize || 0;
    if (!size) {
      if (url.origin !== origin) hidden += 1;
      continue;
    }
    files.push({
      name: entry === page ? "index.html" : url.pathname.split("/").pop(),
      kind: entry === page ? "html" : kindOf(url.pathname),
      size,
      cached: entry.transferSize === 0,
    });
  }
  files.sort((a, b) => b.size - a.size);
  const sum = (list) => list.reduce((total, file) => total + file.size, 0);
  const kinds = [...new Set(files.map((file) => file.kind))]
    .map((kind) => ({ kind, size: sum(files.filter((file) => file.kind === kind)) }))
    .sort((a, b) => b.size - a.size);
  return {
    files,
    kinds,
    hidden,
    total: sum(files),
    cached: sum(files.filter((file) => file.cached)),
  };
}

/** Google'ın CLS tanımı: aralarında 1 sn'den az olan, en çok 5 sn süren kaymaların en büyük toplamı. */
export function cumulativeShift(shifts) {
  let worst = 0;
  let sum = 0;
  let first = 0;
  let last = -Infinity;
  for (const { value, startTime, hadRecentInput } of shifts) {
    if (hadRecentInput) continue;
    if (startTime - last >= 1000 || startTime - first >= 5000) {
      sum = 0;
      first = startTime;
    }
    sum += value;
    last = startTime;
    worst = Math.max(worst, sum);
  }
  return worst;
}

/** Bir aralıkta çizilen karelerin özeti. @param {number[]} times Kareler arası süreler (ms) */
export function frameSummary(times) {
  if (!times.length) return null;
  const total = times.reduce((sum, ms) => sum + ms, 0);
  return { fps: (times.length * 1000) / total, longest: Math.max(...times) };
}

/** `limit` geçilmezse iyi sayılır (Core Web Vitals sınırları). */
export const VITALS = { ttfb: 800, fcp: 1800, lcp: 2500, cls: 0.1 };

/** Açılışın adımları, sayfa istendiği andan itibaren ms. */
export function openingTimes(page, paints, lcp) {
  const at = (value) => (value > 0 ? value : null);
  return {
    ttfb: at(page?.responseStart),
    fcp: at(paints.find((paint) => paint.name === "first-contentful-paint")?.startTime),
    lcp: at(lcp),
    load: at(page?.loadEventEnd),
  };
}

export function formatBytes(bytes, lang) {
  const [value, unit] = bytes >= 1024 * 1024 ? [bytes / 1024 / 1024, "MB"] : [bytes / 1024, "KB"];
  const digits = unit === "MB" || value < 10 ? 1 : 0;
  return `${value.toLocaleString(lang === "en" ? "en-US" : "tr-TR", { maximumFractionDigits: digits })} ${unit}`;
}

/** Tarayıcının verdiği uzun addan ekran kartının adını ayıklar: "ANGLE (Intel, Intel(R) UHD Graphics (0x…) …)" */
export function gpuName(raw) {
  const inner = /^ANGLE \([^,]+, (.+?)(?: Direct3D|, |\)$)/.exec(raw)?.[1] ?? raw;
  return inner
    .replace(/\(R\)|\(TM\)/g, "")
    .replace(/\s*\(0x[0-9a-f]+\)/i, "")
    .replace(/^ANGLE Metal Renderer: /, "")
    .replace(/\s+/g, " ")
    .trim();
}
