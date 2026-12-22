// Laptop ekranının yazıları: 2D canvas'a çizilir, Three.js bunu doku olarak ekrana giydirir.
// Hareketli olan her şey (açılış, ad, alt satırın kayması) glass.js'tedir; burası yalnızca içerik değişince çizilir.
import { WORDMARK } from "./wordmark.js";

export const W = 1600;
export const H = 900;
export const PAD = 80;
// Alt satırın bandı: iki satır alt alta çizilir, ekranda biri görünür
export const TICKER = { y: 732, width: W - PAD * 2, height: 128 };

export const INK = "#f3f1ec";
export const LIME = "#d6ff3f";
const DIM = "#9a9aa2";
const GREEN = "#34d399";
const SANS = '"General Sans", system-ui, sans-serif';
const DISPLAY = '"Clash Display"';

/** Metni verilen genişliğe sığdıran en büyük punto. `measure(size)` genişliği döndürür. */
export function fitFontSize(measure, size, maxWidth) {
  const width = measure(size);
  return width > maxWidth ? Math.floor((size * maxWidth) / width) : size;
}

/** `itemWidth` genişliğinde kaç öğe, en az `minGap` boşlukla `width` içine sığar ve kaç birim arayla durur? */
export function spreadAcross(itemWidth, width, minGap) {
  const count = Math.max(1, Math.floor((width + minGap) / (itemWidth + minGap)));
  return { count, step: count > 1 ? (width - itemWidth) / (count - 1) : 0 };
}

/** Sığmayan metnin sonunu "…" ile keser. `measure(metin)` genişliği döndürür. */
export function ellipsize(value, measure, maxWidth) {
  if (measure(value) <= maxWidth) return value;
  const chars = [...value];
  while (chars.length && measure(`${chars.join("").trimEnd()}…`) > maxWidth) chars.pop();
  return `${chars.join("").trimEnd()}…`;
}

/** Ad logonun yazısıysa glass.js çizer; panelden başka bir ad yazılırsa yazı tipiyle basılır. */
export const isBrand = (card) => card.title === WORDMARK.text;

function createCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  // CPU'da tutulan canvas: GPU'dakini dokuya geri okumak ölçümde ~2 kat yavaştı.
  const c = canvas.getContext("2d", { willReadFrequently: true });
  const text = (value, x, y, size, color, { font = SANS, weight = 400, align = "left", maxWidth } = {}) => {
    const setFont = (s) => {
      c.font = `${weight} ${s}px ${font}`;
    };
    const measure = (s) => {
      setFont(s);
      return c.measureText(value).width;
    };
    setFont(maxWidth ? fitFontSize(measure, size, maxWidth) : size);
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(value, x, y);
  };
  return { canvas, c, text };
}

export function createScreen({ avatar }) {
  const { canvas, c, text } = createCanvas(W, H);
  const circle = (x, y, r, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  // CSS `object-fit: cover` karşılığı
  const cover = (img, x, y, w, h) => {
    const k = Math.max(w / img.width, h / img.height);
    const sw = w / k;
    const sh = h / k;
    c.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  };

  // Zemin: grafit, sağ üstten gelen yumuşak ışıkla. Açılışta kartın üstünü de bu örter.
  const { canvas: backdrop, c: b } = createCanvas(W, H);
  b.fillStyle = "#0c0d0f";
  b.fillRect(0, 0, W, H);
  const light = b.createRadialGradient(1500, -120, 0, 1500, -120, 1500);
  light.addColorStop(0, "#3b4148");
  light.addColorStop(0.5, "#1a1d21");
  light.addColorStop(1, "#0c0d0f00");
  b.fillStyle = light;
  b.fillRect(0, 0, W, H);

  const ticker = createCanvas(TICKER.width, TICKER.height * 2);
  const BASELINE = 80; // yazının satırın üstünden uzaklığı

  // Üst satır: Discord etkinliği, yoksa panelde yazan metin; metin iki kenara oturacak şekilde tekrarlanır
  const drawLine = (card) => {
    const { width } = TICKER;
    if (card.activity) {
      ticker.text(card.activity, 0, BASELINE, 64, INK, { weight: 500, maxWidth: width });
      return;
    }
    ticker.c.font = `500 64px ${SANS}`;
    const { count, step } = spreadAcross(ticker.c.measureText(card.line).width, width, 64);
    for (let i = 0; i < count; i++)
      ticker.text(card.line, i * step, BASELINE, 64, INK, { weight: 500, maxWidth: width });
  };

  // Alt satır: commit işareti, mesaj; sağda depo ve zaman
  const drawCommit = ({ message, where }) => {
    const y = TICKER.height + BASELINE;
    const t = ticker.c;
    t.strokeStyle = LIME;
    t.lineWidth = 7;
    t.beginPath();
    t.arc(36, y - 20, 15, 0, Math.PI * 2);
    t.moveTo(0, y - 20);
    t.lineTo(21, y - 20);
    t.moveTo(51, y - 20);
    t.lineTo(72, y - 20);
    t.stroke();
    ticker.text(where, TICKER.width, y, 40, DIM, { align: "right", maxWidth: 500 });
    const room = TICKER.width - t.measureText(where).width - 100 - 56;
    t.font = `500 50px ${SANS}`;
    const fitted = ellipsize(message, (value) => t.measureText(value).width, room);
    ticker.text(fitted, 100, y, 50, INK, { weight: 500 });
  };

  return {
    canvas,
    backdrop,
    tickerCanvas: ticker.canvas,

    /** Hero'daki Discord kartının bilgisi, sade bir masaüstü gibi. */
    drawCard(card) {
      const right = W - PAD;
      c.drawImage(backdrop, 0, 0);
      if (!isBrand(card))
        text(card.title, PAD, 340, 420, INK, { font: DISPLAY, weight: 600, maxWidth: W - PAD * 2 });

      if (avatar) {
        c.save();
        c.beginPath();
        c.roundRect(PAD, 465, 180, 180, 50);
        c.clip();
        cover(avatar, PAD, 465, 180, 180);
        c.restore();
      }
      const nameX = avatar ? PAD + 224 : PAD;
      text(card.name, nameX, 545, 92, INK, { font: DISPLAY, weight: 600, maxWidth: 740 });
      text(card.handle, nameX, 619, 56, DIM);

      text(card.statusText, right, 545, 72, card.isOnline ? "#6ee7b7" : INK, { weight: 500, align: "right" });
      circle(right - c.measureText(card.statusText).width - 38, 521, 16, card.isOnline ? GREEN : "#6b6b74");
      text(card.clock, right, 619, 56, DIM, { align: "right" });

      c.fillStyle = "#ffffff1f";
      c.fillRect(PAD, 706, W - PAD * 2, 3);
    },

    drawTicker(card) {
      ticker.c.clearRect(0, 0, TICKER.width, TICKER.height * 2);
      drawLine(card);
      if (card.commit) drawCommit(card.commit);
    },
  };
}
