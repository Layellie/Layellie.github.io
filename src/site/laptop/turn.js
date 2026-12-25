// Gezegenin bir eksende dönüşü: kendi kendine döner, tutulunca parmağı izler, bırakılınca savrulup eski hızına yavaşlar.
const EASE = 2.5; // büyüdükçe daha çabuk eski hızına döner
const FASTEST = 8; // radyan/sn
const SETTLED = 0.05; // eski hızına bu kadar yaklaşınca durmuş sayılır

/**
 * @param {number} start Başlangıç açısı (radyan)
 * @param {{ drift?: number, limit?: number }} [options] `drift`: kendi hızı (radyan/sn), `limit`: en büyük açı
 */
export function createTurn(start, { drift = 0, limit = Infinity } = {}) {
  let angle = start;
  let speed = drift;
  let asked = 0;

  return {
    get angle() {
      return angle;
    },

    add(radians) {
      asked += radians;
    },

    /**
     * @param {boolean} held Ziyaretçi tutuyor mu
     * @param {boolean} still Hareket kapalı mı: yalnızca istenen kadar döner, savrulmaz
     * @returns {boolean} Kendi dönüşünün dışında oynuyor mu
     */
    step(dt, held, still) {
      const goal = still ? 0 : drift;
      const by = asked;
      asked = 0;
      if (held || still) {
        angle += by;
        speed = still ? 0 : speed + (by / dt - speed) * 0.4;
      } else {
        speed += by * EASE; // tuşla verilen açı bir anda atlamaz, toplamı yine o kadar döner
        speed += (goal - speed) * (1 - Math.exp(-dt * EASE));
        angle += speed * dt;
      }
      speed = Math.min(FASTEST, Math.max(-FASTEST, speed));
      if (Math.abs(angle) > limit) {
        angle = Math.sign(angle) * limit;
        speed = 0;
      }
      return held || by !== 0 || Math.abs(speed - goal) > SETTLED;
    },
  };
}
