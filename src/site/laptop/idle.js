// Ziyaretçi ne kadardır hiçbir şeye dokunmuyor? Ekran koruyucu buna göre hazırlanır ve açılır.
export const PREPARE_SECONDS = 10; // kodu bu kadar sonra iner, böylece hiç beklemeyenler onu indirmez
export const SAVER_SECONDS = 20;

const INPUTS = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"];

/**
 * @param {() => void} onInput Ziyaretçi dokununca çağrılır
 */
export function createIdleClock(onInput) {
  let seconds = 0;
  let spot = "";
  const onEvent = (e) => {
    if (e.type === "pointermove") {
      // Fare dururken altındaki öğe değişince de tarayıcı bu olayı gönderebilir
      const next = `${e.screenX},${e.screenY}`;
      if (next === spot) return;
      spot = next;
    }
    seconds = 0;
    onInput();
  };
  for (const type of INPUTS) window.addEventListener(type, onEvent, { passive: true, capture: true });

  return {
    /** Çizilen her karede çağrılır: sayfa gizliyken veya laptop görünmezken süre işlemez. */
    step(dt) {
      seconds += dt;
      return { prepare: seconds >= PREPARE_SECONDS, show: seconds >= SAVER_SECONDS };
    },
    reset() {
      seconds = 0;
    },
    dispose() {
      for (const type of INPUTS) window.removeEventListener(type, onEvent, { capture: true });
    },
  };
}
