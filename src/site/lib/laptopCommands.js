// Terminalin laptop komutları. Türkçe harfsiz ve İngilizce yazılışlar iki dilde de çalışır.

const COLORS = [
  { tr: "lime", en: "lime", hex: "#d6ff3f" },
  { tr: "kırmızı", en: "red", hex: "#ff2a3d" },
  { tr: "turuncu", en: "orange", hex: "#ff8a1f" },
  { tr: "sarı", en: "yellow", hex: "#ffd21f" },
  { tr: "yeşil", en: "green", hex: "#2ee66b" },
  { tr: "turkuaz", en: "cyan", hex: "#1fd8e0" },
  { tr: "mavi", en: "blue", hex: "#2f6bff" },
  { tr: "mor", en: "purple", hex: "#8a4dff" },
  { tr: "pembe", en: "pink", hex: "#ff3d8b" },
  { tr: "beyaz", en: "white", hex: "#ffffff" },
];

const COMMANDS = [
  { id: "laptop", tr: "laptop", en: "laptop" },
  { id: "light", tr: "ışık", en: "light" },
  { id: "lid", tr: "kapak", en: "lid" },
  { id: "spin", tr: "döndür", en: "spin" },
  { id: "stop", tr: "durdur", en: "stop" },
];

const AUTO = { tr: "otomatik", en: "auto" };
const OFF = { tr: "kapat", en: "off" };
const OPEN = { tr: "aç", en: "open" };
const CLOSE = { tr: "kapat", en: "close" };

const TEXT = {
  tr: {
    help: {
      laptop: "laptop komutlarını göster",
      light: "klavye ışığı (ör: ışık kırmızı · ışık mavi mor pembe)",
      lid: "kapağı aç veya kapat (kapak kapat)",
      spin: "laptopu döndür",
      stop: "dönmeyi durdur",
    },
    missing: "3D laptop şu an yok: henüz yükleniyor ya da bu tarayıcı desteklemiyor.",
    here: "Laptopu buradan yönetebilirsin:",
    light: "Klavye ışığı:",
    lightUsage: "Kullanım: ışık <renk> [renk] [renk]. Renkler:",
    unknown: "bilinmeyen renk:",
    opened: "Kapak açılıyor…",
    closed: "Kapak kapanıyor…",
    lidUsage: "Kullanım: kapak aç | kapak kapat",
    spin: "Dönüyor…",
    stop: "Durdu.",
    later: "Laptopun içindesin, çıkınca göreceksin.",
  },
  en: {
    help: {
      laptop: "show the laptop commands",
      light: "keyboard light (e.g. light red · light blue purple pink)",
      lid: "open or close the lid (lid close)",
      spin: "spin the laptop",
      stop: "stop spinning",
    },
    missing: "No 3D laptop right now: it is still loading, or this browser does not support it.",
    here: "You can control the laptop from here:",
    light: "Keyboard light:",
    lightUsage: "Usage: light <color> [color] [color]. Colors:",
    unknown: "unknown color:",
    opened: "Opening the lid…",
    closed: "Closing the lid…",
    lidUsage: "Usage: lid open | lid close",
    spin: "Spinning…",
    stop: "Stopped.",
    later: "You are inside the laptop; you will see it when you leave.",
  },
};

/** "IŞIK", "ışık" ve "isik" aynı komuttur. */
export const plain = (text) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("ı", "i");

const same = (word, names) => word === plain(names.tr) || word === names.en;
const copy = (lang) => TEXT[lang] ?? TEXT.tr;

/** Yardım listesi: [komut, açıklama] */
export const laptopHelp = (lang) =>
  COMMANDS.map((command) => [command[lang] ?? command.tr, copy(lang).help[command.id]]);

/** Tab tuşu için: komutun alabileceği sözcükler */
export function laptopArguments(name, lang) {
  const id = COMMANDS.find((command) => same(plain(name), command))?.id;
  const pick = (names) => names[lang] ?? names.tr;
  if (id === "light") return [...COLORS, AUTO, OFF].map(pick);
  if (id === "lid") return [OPEN, CLOSE].map(pick);
  return [];
}

// Renk adı veya #rrggbb; tanınmıyorsa null
const toHex = (word) =>
  /^#[0-9a-f]{6}$/.test(word) ? word : (COLORS.find((color) => same(word, color))?.hex ?? null);

/**
 * Komutu laptopa uygular.
 * @returns {{ text: string, tone: string }[] | null} Terminale yazılacak satırlar; laptop komutu değilse null
 */
export function runLaptopCommand(name, args, lang, remote) {
  const command = COMMANDS.find((c) => same(plain(name), c));
  if (!command) return null;
  const text = copy(lang);
  const words = args.map(plain);
  const line = (value, tone = "out") => ({ text: value, tone });
  if (!remote) return [line(text.missing, "error")];

  const done = (...lines) => (remote.isInside() ? [...lines, line(text.later, "muted")] : lines);

  switch (command.id) {
    case "light": {
      const usage = line(`${text.lightUsage} ${laptopArguments(name, lang).join(", ")}, #ff8800`, "muted");
      if (!words.length) return [usage];
      if (same(words[0], AUTO)) remote.light(null);
      else if (same(words[0], OFF)) remote.light(["#000000"]);
      else {
        const wrong = words.findIndex((word) => !toHex(word));
        if (wrong >= 0) return [line(`${text.unknown} ${args[wrong]}`, "error"), usage];
        if (words.length > 3) return [usage];
        remote.light(words.map(toHex));
      }
      return done(line(`${text.light} ${args.join(" · ")}`, "accent"));
    }
    case "lid": {
      const close = words[0] === "kapa" || same(words[0] ?? "", CLOSE);
      if (!close && !same(words[0] ?? "", OPEN)) return [line(text.lidUsage, "muted")];
      remote.lid(close);
      return done(line(close ? text.closed : text.opened, "accent"));
    }
    case "spin":
    case "stop":
      remote.spin(command.id === "spin");
      return done(line(text[command.id], "accent"));
    default:
      return done(
        line(text.here, "accent"),
        ...laptopHelp(lang)
          .slice(1)
          .map(([word, note]) => line(`  ${word.padEnd(11)} ${note}`)),
      );
  }
}
