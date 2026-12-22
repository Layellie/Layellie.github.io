import { useState } from "react";
import { Keyboard, Worm } from "lucide-react";
import TerminalGames, { BEST_SCORE_KEYS, readStoredNumber } from "../../components/TerminalGames.jsx";
import { WRAP } from "../lib/browser.js";

const TEXT = {
  tr: {
    title: "Oyunlar",
    best: "Rekorun",
    none: "Henüz oynamadın",
    play: "Oyna",
    snake: ["Yılan", "Yemi topla, duvara ve kendine çarpma. Yedikçe hızlanırsın."],
    typing: ["Kod yazma hızı", "Projelerimden kısa bir kod satırını ne kadar hızlı yazabiliyorsun?"],
  },
  en: {
    title: "Games",
    best: "Your best",
    none: "Not played yet",
    play: "Play",
    snake: ["Snake", "Eat, and avoid the walls and yourself. You speed up as you grow."],
    typing: ["Code typing speed", "How fast can you type a short line of code from my projects?"],
  },
};

const GAMES = [
  { mode: "snake", Icon: Worm, unit: "" },
  { mode: "typing", Icon: Keyboard, unit: " WPM" },
];

/** Laptopun Oyunlar uygulaması: terminaldeki iki oyun, büyük boyda ve komut yazmadan. */
export default function LaptopGames({ lang }) {
  const text = TEXT[lang] ?? TEXT.tr;
  const [mode, setMode] = useState(null);

  if (mode) {
    return (
      <section className={`${WRAP} font-mono`}>
        <TerminalGames mode={mode} lang={lang} large onExit={() => setMode(null)} />
      </section>
    );
  }

  return (
    <section className={WRAP}>
      <h2 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">{text.title}</h2>
      <ul className="mt-8 grid gap-4 md:mt-10 md:grid-cols-2">
        {GAMES.map(({ mode: game, Icon, unit }) => {
          const [name, note] = text[game];
          const best = readStoredNumber(BEST_SCORE_KEYS[game]);
          return (
            <li key={game}>
              <button
                type="button"
                onClick={() => setMode(game)}
                aria-label={`${text.play}: ${name}`}
                className="group flex h-full w-full flex-col items-start gap-3 rounded-2xl border border-line bg-surface/50 p-6 text-left transition hover:border-accent/40 hover:bg-surface active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 md:p-8"
              >
                <Icon className="h-7 w-7 text-accent" aria-hidden />
                <span className="font-display text-2xl font-medium">{name}</span>
                <span className="text-muted">{note}</span>
                <span className="mt-auto pt-3 text-sm text-faint">
                  {best > 0 ? `${text.best}: ${best}${unit}` : text.none}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
