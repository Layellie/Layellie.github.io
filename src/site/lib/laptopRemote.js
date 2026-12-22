import { useSyncExternalStore } from "react";

// Terminalin 3D laptopla tek bağı. HeroLaptop durumu yazar, terminal okur; böylece terminal
// Three.js'i ve hero'yu tanımadan hem komut verebilir hem de laptopun ekranına yerleşebilir.
let state = null;
const listeners = new Set();

/** @param next `null`: laptop yok, `{ remote: null }`: yükleniyor, `{ remote }`: hazır */
export function publishLaptop(next) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useLaptop = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => null,
  );
