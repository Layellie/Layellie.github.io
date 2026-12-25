import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { isBehindDialog } from "../lib/browser.js";

const TEXT = {
  tr: { label: "ASCII gezegen: sürükleyerek veya ok tuşlarıyla çevir", back: "Terminale dön" },
  en: { label: "ASCII planet: drag it or use the arrow keys to turn it", back: "Back to terminal" },
};

const KEY_TURN = 0.3; // radyan
const TURNS = {
  ArrowLeft: [-KEY_TURN, 0],
  ArrowRight: [KEY_TURN, 0],
  ArrowUp: [0, -KEY_TURN],
  ArrowDown: [0, KEY_TURN],
};
const PLANET_RADIUS = 0.35; // ekranın yüksekliğine oranı: yüzey parmağın altından kaymasın

/** Terminal bölümünde laptopun ekranındaki gezegenin üstüne oturur: sürükleme, ok tuşları ve çıkış. */
export function PlanetControls({ lang, remote, onClose }) {
  const text = TEXT[lang] ?? TEXT.tr;
  const boxRef = useRef(null);
  const dragRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Ok tuşları hemen çalışsın; sayfa yerinden oynamasın
  useEffect(() => {
    boxRef.current.focus({ preventScroll: true });
    return () => remote.holdPlanet(false);
  }, [remote]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !isBehindDialog(boxRef.current)) onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const onPointerDown = (event) => {
    if (event.button !== 0 || dragRef.current || event.target.closest("button")) return;
    dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    remote.holdPlanet(true);
  };
  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (drag?.id !== event.pointerId) return;
    const radius = event.currentTarget.clientHeight * PLANET_RADIUS;
    remote.turnPlanet((event.clientX - drag.x) / radius, (event.clientY - drag.y) / radius);
    Object.assign(drag, { x: event.clientX, y: event.clientY });
  };
  const onPointerEnd = (event) => {
    if (dragRef.current?.id !== event.pointerId) return;
    dragRef.current = null;
    remote.holdPlanet(false);
  };
  const onKeyDown = (event) => {
    const turn = TURNS[event.key];
    if (!turn) return;
    event.preventDefault();
    remote.turnPlanet(...turn);
  };

  return (
    <div
      ref={boxRef}
      role="group"
      aria-label={text.label}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
      className="terminal-planet @container"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-2 top-2 inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-full border border-line bg-surface/80 px-2.5 text-xs font-medium text-muted transition-colors hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
        {/* Telefonda ekran küçük: yazı gezegeni örtmesin, ekran okuyucuda kalsın */}
        <span className="@max-lg:sr-only">{text.back}</span>
      </button>
    </div>
  );
}
