// Zayıf ekran kartında akıcılığı korur: kareler sürekli gecikiyorsa çözünürlüğü kademe kademe düşürür.
// Düşürmek işe yaramadıysa yavaşlığın sebebi çözünürlük değildir; geri alır ve bir daha denemez.
const LEVELS = [1, 0.7, 0.5]; // tam çözünürlüğe göre piksel sayısı
const WINDOW = 40; // kaç karede bir karar verilir
const SLOW_MS = 20; // 50 kare/sn'nin altı

/** @returns {{ sample(ms: number): number | null }} Piksel oranı değişecekse yenisini, yoksa null döndürür */
export function createQualityGovernor() {
  let level = 0;
  let before = 0; // son düşürmeden önceki kare süresi
  let settled = false;
  let times = [];

  return {
    sample(ms) {
      if (settled) return null;
      times.push(ms);
      if (times.length < WINDOW) return null;
      const typical = times.sort((a, b) => a - b)[WINDOW / 2]; // tek tük takılma sonucu etkilemesin
      times = [];
      if (before && typical > before * 0.9) {
        settled = true;
        level -= 1;
        return LEVELS[level];
      }
      if (typical <= SLOW_MS || level === LEVELS.length - 1) {
        before = 0;
        return null;
      }
      before = typical;
      level += 1;
      return LEVELS[level];
    },
  };
}
