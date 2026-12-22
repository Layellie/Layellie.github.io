// LAYE77IE yazısı, logonun çift çizgisi ve çapraz kesikleriyle. Sol üstü (0,0) olan 305.5x53 kutuda.
// Laptopun gövdesindeki minik baskıda çizgiler birbirine karışır; orada brandMark.js'teki dolu hali kullanılır.
// Harfler ayrı durur, çünkü açılışta tek tek gelirler. `center`: harfin yatay ortası.
// 77 logonun iki çizgisidir: dıştaki (`path`) açık renk, içteki (`accent`) lime. Her parçasında önce dış, sonra
// ters sırayla iç kenarın köşeleri yazılıdır; glass.js açılışta logoyu bu köşelere bükerek 7'ye çevirir.
export const WORDMARK = {
  text: "LAYE77IE",
  width: 305.5,
  height: 53,
  letters: [
    {
      center: 16.75,
      path: "M5.2 0L5.2 33.6L0 38.8L0 0ZM5.2 38L5.2 47.8L16 47.8L10.8 53L0 53L0 43.2ZM13 0L13 25.8L7.8 31L7.8 0ZM13 30.2L13 40L23.8 40L18.6 45.2L7.8 45.2L7.8 35.4ZM20.4 47.8L33.5 47.8L33.5 53L15.2 53ZM28.2 40L33.5 40L33.5 45.2L23 45.2Z",
    },
    {
      center: 58.5,
      path: "M39 53L39 12.8L51.8 0L65.2 0L78 12.8L78 53L72.8 53L72.8 15L63 5.2L54 5.2L44.2 15L44.2 53ZM46.8 53L46.8 16L55 7.8L62 7.8L70.2 16L70.2 53L65 53L65 18.2L59.8 13L57.2 13L52 18.2L52 53ZM51 26L66 26L66 31.2L51 31.2ZM51 33.8L66 33.8L66 39L51 39Z",
    },
    {
      center: 103,
      path: "M88.7 0L88.7 19L101.7 32L101.7 53L96.5 53L96.5 34.2L83.5 21.2L83.5 0ZM96.5 0L96.5 15.8L103 22.3L109.5 15.8L109.5 0L114.7 0L114.7 18L103 29.7L91.3 18L91.3 0ZM122.5 0L122.5 21.2L109.5 34.2L109.5 53L104.3 53L104.3 32L117.3 19L117.3 0Z",
    },
    {
      center: 144.75,
      path: "M161.5 5.2L133.2 5.2L133.2 47.8L161.5 47.8L161.5 53L128 53L128 0L161.5 0ZM161.5 13L141 13L141 40L161.5 40L161.5 45.2L135.8 45.2L135.8 7.8L161.5 7.8ZM140 20L157.5 20L157.5 25.2L140 25.2ZM140 27.8L157.5 27.8L157.5 33L140 33Z",
    },
    {
      center: 186.5,
      path: "M167 0L186 0L180.8 5.2L167 5.2ZM190.4 0L206 0L206 18.4L190 34.4L190 36.5L184.8 41.7L184.8 32.2L200.8 16.2L200.8 5.2L185.2 5.2ZM190 40.9L190 53L184.8 53L184.8 46.1Z",
      accent:
        "M167 7.8L178.2 7.8L173 13L167 13ZM182.6 7.8L198.2 7.8L198.2 15.2L182.2 31.2L182.2 44.3L177 49.5L177 29L193 13L193 13L177.4 13ZM182.2 48.7L182.2 53L177 53L177.9 53Z",
    },
    {
      center: 228.5,
      path: "M209 0L228 0L222.8 5.2L209 5.2ZM232.4 0L248 0L248 18.4L232 34.4L232 36.5L226.8 41.7L226.8 32.2L242.8 16.2L242.8 5.2L227.2 5.2ZM232 40.9L232 53L226.8 53L226.8 46.1Z",
      accent:
        "M209 7.8L220.2 7.8L215 13L209 13ZM224.6 7.8L240.2 7.8L240.2 15.2L224.2 31.2L224.2 44.3L219 49.5L219 29L235 13L235 13L219.4 13ZM224.2 48.7L224.2 53L219 53L219.9 53Z",
    },
    {
      center: 260,
      path: "M258.7 0L258.7 53L253.5 53L253.5 0ZM266.5 0L266.5 53L261.3 53L261.3 0Z",
    },
    {
      center: 288.75,
      path: "M305.5 5.2L277.2 5.2L277.2 47.8L305.5 47.8L305.5 53L272 53L272 0L305.5 0ZM305.5 13L285 13L285 40L305.5 40L305.5 45.2L279.8 45.2L279.8 7.8L305.5 7.8ZM284 20L301.5 20L301.5 25.2L284 25.2ZM284 27.8L301.5 27.8L301.5 33L284 33Z",
    },
  ],
};

// Yazının tamamı iki yolda: açık renk çizgiler ve 77'nin lime çizgisi (menü ve üst bar)
export const WORDMARK_INK = WORDMARK.letters.map((l) => l.path).join("");
export const WORDMARK_ACCENT = WORDMARK.letters.map((l) => l.accent ?? "").join("");
