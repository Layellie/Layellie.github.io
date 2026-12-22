// Laptopun canvas'a sığan en büyük ölçeği. Dönerken yakına gelen köşeler perspektifle büyüdüğü için
// sabit bir oran yetmez; gövdenin köşeleri bütün duruşlarda kameradan geçirilip ölçülür.
import { Matrix4, Vector3 } from "three";

const MARGIN = 0.97; // kenarda kalan pay: köşe canvas kenarına tam değmesin
const TURN_STEPS = 72;
const LID_STEPS = 20;
const LID_DIP = 0.15;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smooth = (v) => v * v * (3 - 2 * v);

export const BOOT_TURN_SECONDS = 1.7; // açılış dönüşünün süresi

/** Açılışın `clock` saniyesi: arkası dönük ve kapalı başlar, `rest` açısına dönerken kapağı açılır. */
export function bootPose(clock, rest) {
  return {
    yaw: -Math.PI + (rest + Math.PI) * smooth(clamp01((clock - 0.2) / (BOOT_TURN_SECONDS - 0.2))),
    open: smooth(clamp01((clock - 0.45) / 1.05)),
  };
}

/** Kapak kapandıkça laptop hafif kalkıp öne eğilir, kapaktaki logo görünür. `open`: kapağın açıklığı 0..1 */
export function closingPose(open) {
  return { tilt: 0.55 * (1 - open), lift: 0.4 * (1 - open) };
}

/** Kapak yarı açıkken en yüksek halini alır; laptop o sırada biraz geri çekilir ki üstü kesilmesin. */
export function lidZoom(open) {
  return 1 - LID_DIP * 4 * open * (1 - open);
}

/** Laptopun alabileceği duruşlar: açılış, açıkken tam tur ve `rest` açısından öne dönerek kapanma. */
export function laptopPoses(rest) {
  const steps = (count, pose) => Array.from({ length: count + 1 }, (_, i) => pose(i / count));
  return [
    ...steps(LID_STEPS, (k) => ({ ...bootPose(k * BOOT_TURN_SECONDS, rest), tilt: 0, lift: 0 })),
    ...steps(TURN_STEPS, (k) => ({ yaw: k * Math.PI * 2, open: 1, tilt: 0, lift: 0 })),
    ...steps(LID_STEPS, (open) => ({ yaw: rest * open, open, ...closingPose(open) })),
  ];
}

/**
 * @param {(open: number) => Vector3[]} corners Kapak `open` kadar açıkken gövdenin köşeleri
 * @param {import("three").PerspectiveCamera} camera Matrisleri güncel kamera
 * @returns {number} Bütün duruşların canvas içinde kaldığı en büyük ölçek, en çok `max`
 */
export function fitScale(corners, poses, camera, max) {
  const view = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const byOpen = new Map(); // duruşların çoğunda kapak aynı açıklıkta, köşeler bir kez hesaplanır
  const turned = poses.flatMap(({ yaw, open, tilt, lift }) => {
    const rotation = new Matrix4().makeRotationX(tilt).multiply(new Matrix4().makeRotationY(yaw));
    if (!byOpen.has(open)) byOpen.set(open, corners(open));
    return byOpen.get(open).map((corner) => ({
      at: corner.clone().applyMatrix4(rotation).multiplyScalar(lidZoom(open)),
      lift,
    }));
  });
  const point = new Vector3();
  const fits = (scale) =>
    turned.every(({ at, lift }) => {
      point.copy(at).multiplyScalar(scale);
      point.y += lift;
      point.applyMatrix4(view);
      return Math.abs(point.x) <= MARGIN && Math.abs(point.y) <= MARGIN;
    });
  if (fits(max)) return max;
  let low = 0;
  let high = max;
  for (let i = 0; i < 12; i++) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return low;
}
