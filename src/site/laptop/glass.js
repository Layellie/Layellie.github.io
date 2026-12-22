// Ekranın hareketli katmanı: açılış animasyonu, LAYE77IE yazısı ve alt satır. Yazı tipi değil gerçek
// geometridir; her karede dokuyu yeniden yüklemek gerekmez, yakından bakınca da keskin kalır.
// Ölçüler screen.js'teki gibi piksel: sol üst (0,0), sağ alt (1600,900).
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
} from "three";
import { BRAND_MARK_INNER, BRAND_MARK_OUTER } from "../lib/brandMark.js";
import { H, INK, LIME, PAD, TICKER, W, isBrand } from "./screen.js";
import { WORDMARK } from "./wordmark.js";

const TITLE_Y = 96;
const TITLE_SCALE = (W - PAD * 2) / WORDMARK.width;
const TITLE_H = WORDMARK.height * TITLE_SCALE;

// Açılışın saniyeleri [başlangıç, bitiş]: logo birleşir, ters döner, bükülüp ikiye ayrılarak 77 olur ve yerine
// geçer; harfler onun iki yanından çıkar, en son alttaki bilgiler gelir.
const JOIN = [0, 0.45];
const TURN = [0.6, 1.1];
const SPLIT = [1.2, 1.7];
const LETTERS = [1.45, 1.8]; // 77'ye komşu harf; uzaktakiler sırayla LETTER_GAP kadar geç gelir
const LETTER_GAP = 0.06;
const DETAILS = [1.8, 2.2];
export const BOOT_SECONDS = DETAILS[1];

// Ekran koruyucuda ad küçülür, gezegenin üstünde durur
const SAVER_TITLE = { y: 58, scale: 1.1 };

const LINE_SECONDS = 5; // alt satırda her içeriğin durma süresi
const ROLL_SECONDS = 0.7; // birinden öbürüne kayma süresi

/** `t` anında [başlangıç, bitiş] aralığının neresindeyiz: 0..1, başı ve sonu yumuşak. */
export function progress(t, [from, to]) {
  const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
}

/** Alt satır `t` saniyede kaç satır kaymış: 0 ilk içerik, 1 ikinci, 2 yine ilk... */
export function tickerRow(t) {
  const step = Math.floor(t / LINE_SECONDS);
  return step + progress(t - step * LINE_SECONDS, [LINE_SECONDS - ROLL_SECONDS, LINE_SECONDS]);
}

/** SVG yolunu (yalnızca mutlak M, H, V, L, Z) köşe listelerine çevirir: her kapalı parça bir liste. */
export function polygons(path) {
  const list = [];
  let x = 0;
  let y = 0;
  for (const [, command, rest] of path.matchAll(/([MLHV])([^MLHVZ]*)/g)) {
    const values = rest
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (command === "H") [x] = values;
    else if (command === "V") [y] = values;
    else [x, y] = values;
    if (command === "M") list.push([]);
    list.at(-1).push(new Vector2(x, y));
  }
  return list;
}

/**
 * 77'nin bir çizgisi: üç parça (üst çizginin ucu, köşe, ayağın ucu), her parça [dış, iç] kenar noktası çiftleri.
 */
export function sevenStrips(path) {
  return polygons(path).map((p) => p.slice(0, p.length / 2).map((point, i) => [point, p.at(-1 - i)]));
}

/** Logonun bir çizgisi, ters dönünce `sevenStrips` ile aynı sırada ve aynı sayıda noktayla. */
export function markStrips(path) {
  const [stem, corner, foot] = polygons(path);
  const [turn, cut] = [
    [corner[5], corner[2]],
    [corner[0], corner[1]],
  ];
  // L'nin düz kenarındaki ara noktalar, 7'nin eğimli yerine bükülür
  const between = (k) => turn.map((point, side) => point.clone().lerp(cut[side], k));
  return [
    [
      [foot[2], foot[1]],
      [foot[3], foot[0]],
    ],
    [[corner[4], corner[3]], turn, between(1 / 3), between(2 / 3), cut],
    [
      [stem[3], stem[2]],
      [stem[0], stem[1]],
    ],
  ];
}

/** @param {{ backdrop: HTMLCanvasElement, tickerCanvas: HTMLCanvasElement }} screen */
export function createGlass({ backdrop, tickerCanvas }) {
  const group = new Group(); // birimi piksel, y aşağı; model.js ekranın boyuna ölçekler
  let order = 1;
  const add = (geometry, options) => {
    const material = new MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      ...options,
    });
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = order++; // hepsi aynı düzlemde: sonra eklenen üstte
    group.add(mesh);
    return mesh;
  };
  const texture = (canvas) => {
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  };
  // `group` y'de ters olduğu için düzlemin dokusu da ters çevrilir
  const plane = (x, y, width, height, map) => {
    const geometry = new PlaneGeometry(width, height)
      .rotateX(Math.PI)
      .translate(x + width / 2, y + height / 2, 0);
    geometry.index.array.reverse();
    return add(geometry, { map });
  };
  // (cx, cy) çevresinde dönüp büyüyebilen düz renkli şekil
  const shape = (path, color, cx, cy) => {
    const shapes = polygons(path).map((points) => new Shape(points));
    return add(new ShapeGeometry(shapes).translate(-cx, -cy, 0), { color });
  };
  const place = (mesh, x, y, scale, alpha, angle = 0) => {
    mesh.visible = alpha > 0;
    mesh.position.set(x, y, 0);
    mesh.scale.set(scale, scale, 1);
    mesh.rotation.z = angle;
    mesh.material.opacity = alpha;
  };

  const tickerMap = texture(tickerCanvas);
  tickerMap.wrapT = RepeatWrapping;
  tickerMap.repeat.y = 0.5;
  tickerMap.offset.y = 0.5;
  plane(PAD, TICKER.y, TICKER.width, TICKER.height, tickerMap);
  const cover = plane(0, 0, W, H, texture(backdrop)); // açılışta kartı örter, sonunda açılır

  const middle = WORDMARK.height / 2;
  const letters = WORDMARK.letters.map(({ path, accent, center }, i) => ({
    meshes: [shape(path, INK, center, middle), ...(accent ? [shape(accent, LIME, center, middle)] : [])],
    x: PAD + center * TITLE_SCALE,
    seven: Boolean(accent),
    // 77'ye uzaklık: E Y A L solda, I E sağda
    steps: i < 4 ? 3 - i : i - 6,
    side: i < 4 ? 1 : -1,
  }));
  const titleY = TITLE_Y + TITLE_H / 2;
  let brand = true;

  const placeLetter = ({ meshes }, x, alpha) => {
    for (const mesh of meshes) place(mesh, x, titleY, TITLE_SCALE, alpha);
  };
  function showTitle(visible) {
    for (const l of letters) placeLetter(l, l.x, visible && brand ? 1 : 0);
  }

  // Logonun çizgileri, iki 7 için ikişer kopya. Köşeleri her karede logo ile 7 arasında bir yerdedir.
  const stripes = WORDMARK.letters
    .filter((l) => l.accent)
    .flatMap((l) => [
      { mark: markStrips(BRAND_MARK_OUTER), seven: sevenStrips(l.path), color: INK, side: -1 },
      { mark: markStrips(BRAND_MARK_INNER), seven: sevenStrips(l.accent), color: LIME, side: 1 },
    ])
    .map(({ mark, seven, color, side }) => {
      const index = [];
      let first = 0;
      for (const strip of mark) {
        for (let i = 0; i < strip.length - 1; i++) {
          const a = first + i * 2;
          index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
        }
        first += strip.length * 2;
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(first * 3), 3));
      geometry.setIndex(index);
      const mesh = add(geometry, { color, side: DoubleSide });
      mesh.frustumCulled = false; // köşeler oynadıkça sınırlarını yeniden hesaplamamak için
      return { mesh, side, from: mark.flat(2), to: seven.flat(2) };
    });

  // Logo ekranın ortasında birleşir ve ters döner, sonra üst üste duran iki kopyası ayrılıp 77'ye bükülür
  function poseMark(t) {
    const SCALE = 10;
    const join = progress(t, JOIN);
    // Başka bir adda 77 olmayabilir: logo dönmeden söner
    const angle = brand ? Math.PI * progress(t, TURN) : 0;
    const split = brand ? progress(t, SPLIT) : 0;
    const alpha = join * (brand ? 1 : 1 - progress(t, TURN));
    const slide = 110 * (1 - join);
    const [cos, sin] = [Math.cos(angle) * SCALE, Math.sin(angle) * SCALE];
    stripes.forEach(({ mesh, side, from, to }, i) => {
      mesh.visible = alpha > 0 && (i < 2 || split > 0);
      if (!mesh.visible) return;
      mesh.material.opacity = alpha;
      const { position } = mesh.geometry.attributes;
      from.forEach((p, n) => {
        const [dx, dy] = [p.x - 31.5, p.y - 32];
        const x = W / 2 + dx * cos - dy * sin + side * slide;
        const y = H / 2 + dx * sin + dy * cos - side * slide;
        const goalX = PAD + to[n].x * TITLE_SCALE;
        const goalY = TITLE_Y + to[n].y * TITLE_SCALE;
        position.setXY(n, x + (goalX - x) * split, y + (goalY - y) * split);
      });
      position.needsUpdate = true;
    });
  }

  return {
    group,

    setCard(card) {
      brand = isBrand(card);
    },

    /** Dokusu değişen parça: alt satırın canvas'ı yeniden çizildikten sonra çağrılır. */
    refreshTicker() {
      tickerMap.needsUpdate = true;
    },

    /** Alt satır: 0 üstteki, 1 alttaki satır; aradaki değerlerde yukarı kayar. */
    rollTicker(row) {
      tickerMap.offset.y = 0.5 - (row % 2) * 0.5;
    },

    /** Açılışın `t` saniyesi. */
    poseBoot(t) {
      poseMark(t);
      for (const letter of letters) {
        const { x, seven, steps, side } = letter;
        if (seven) {
          placeLetter(letter, x, 0);
          continue;
        }
        const k = brand ? progress(t, [LETTERS[0] + steps * LETTER_GAP, LETTERS[1] + steps * LETTER_GAP]) : 0;
        placeLetter(letter, x + side * 90 * (1 - k), k);
      }
      cover.visible = true;
      cover.material.opacity = 1 - progress(t, DETAILS);
    },

    /** Açılış bitti: yalnızca ad ve alt satır kalır. */
    finishBoot() {
      cover.visible = false;
      for (const { mesh } of stripes) mesh.visible = false;
      showTitle(true);
    },

    /**
     * Ekran koruyucuyu her şeyin üstüne ekler.
     * @returns {(alpha: number) => void} Görünürlüğü ayarlar: 0 kapalı, 1 tam açık
     */
    addSaver(map) {
      const picture = plane(0, 0, W, H, map);
      const title = WORDMARK.letters.flatMap(({ path, accent, center }) =>
        [shape(path, INK, center, middle), accent && shape(accent, LIME, center, middle)]
          .filter(Boolean)
          .map((mesh) => ({ mesh, x: W / 2 + (center - WORDMARK.width / 2) * SAVER_TITLE.scale })),
      );
      return (alpha) => {
        picture.visible = alpha > 0;
        picture.material.opacity = alpha;
        for (const { mesh, x } of title) place(mesh, x, SAVER_TITLE.y, SAVER_TITLE.scale, brand ? alpha : 0);
      };
    },

    /** Ekrana girilince ad sayfadaki yazıya devredilir, çıkınca geri gelir. */
    showTitle,

    /** Adın penceredeki yeri (px); ad logonun yazısı değilse null. */
    titleRect(camera, width, height) {
      if (!brand) return null;
      const corner = (x, y) => {
        const p = group.localToWorld(new Vector3(x, y, 0)).project(camera);
        return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
      };
      const from = corner(PAD, TITLE_Y);
      const to = corner(W - PAD, TITLE_Y + TITLE_H);
      return { left: from.x, top: from.y, width: to.x - from.x };
    },
  };
}
