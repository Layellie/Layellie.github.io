// HP Victus 16 çizgisinde oyuncu laptopu: arkadan öne incelen grafit kasa, menteşeye dudak gibi
// inen kapak, iki arka köşede kasayla aynı hizada pahlı menteşe blokları, bunların altında boydan
// boya açık ve petekleri görünen hava çıkışı, numpad'li klavye ve sola kayık touchpad. Marka işaretleri sitenin kendisine aittir.
// Dışarıdan .glb yüklenmez, bütün geometri burada üretilir.
// Eksenler: klavye yüzeyi y=0, kullanıcı +z tarafında oturur.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  Shape,
  Vector3,
} from "three";
import {
  BRAND_MARK_INNER,
  BRAND_MARK_OUTER,
  BRAND_WORDMARK_ACCENT,
  BRAND_WORDMARK_INK,
} from "../lib/brandMark.js";
import { WORDMARK } from "./wordmark.js";
import { createKeyboardLight } from "./keyboardLight.js";
import { W as GLASS_W } from "./screen.js";

export const OPEN_ANGLE = MathUtils.degToRad(110);

const SCREEN_W = 3.3;
const SCREEN_H = (SCREEN_W * 9) / 16;
const W = 3.5; // kasa eni
const D = 2.42; // kasa derinliği
const CORNER = 0.06; // kasanın ön köşe yarıçapı
const LID_CORNER = 0.045;
const REAR_H = 0.135; // kasa arkada kalın...
const FRONT_H = 0.07; // ...önde ince
const REAR = 0.15; // arkadaki açık hava çıkışı bölmesinin derinliği
const HINGE_Z = -D / 2 + 0.06;
const HINGE_Y = 0.03;
const HINGE_W = 0.4; // köşedeki menteşe bloğunun eni
const TONGUE = 0.1; // kapağın menteşeye inen dudağının boyu
const LID_H = 0.042;
const LID_W = W - 0.03;
const CHIN = 0.27; // ekranın altındaki kalın çerçeve
const BROW = 0.06; // ekranın üstündeki ince çerçeve

const U = 0.158; // 1 birimlik tuşun eni
const ROW = 0.17; // satır aralığı
const KEY_GAP = 0.024;
const KEY_H = 0.034;
const KEY_TAPER = 0.007; // tuşun tepesi tabanından her kenarda bu kadar dar
const KEYS_W = (15 + 4) * U; // ana blok + numpad; aralarındaki boşluk diğer tuşlarla aynı
const KEYS_D = 6 * ROW;
const KEYS_Z = -0.32; // klavyenin orta çizgisi

const one = (s) => [...s].map((ch) => [ch, 1]);
// Türkçe Q klavye. [etiket, genişlik]; ana blokta her satırın toplamı 15, numpad'de 4 birim.
// Etiket dizi ise aynı yerde üst üste iki yarım tuş vardır (yukarı/aşağı ok).
const ROWS = [
  [
    [["esc", 1.5], ...Array.from({ length: 12 }, (_, i) => [`f${i + 1}`, 1]), ["prt", 1.5]],
    [
      ["del", 1],
      ["home", 1],
      ["end", 1],
      ["pg", 1],
    ],
  ],
  [
    [['"', 1], ...one("1234567890*-"), ["sil", 2]],
    [["num", 1], ...one("/*-")],
  ],
  [[["tab", 1.5], ...one("QWERTYUIOPĞÜ"), [",", 1.5]], one("789+")],
  [[["caps", 1.75], ...one("ASDFGHJKLŞİ"), ["enter", 2.25]], one("456+")],
  [[["shift", 2.25], ...one("ZXCVBNMÖÇ."), ["shift", 2.75]], one("123=")],
  [
    [
      ["ctrl", 1.25],
      ["fn", 1],
      ["win", 1],
      ["alt", 1],
      ["", 5.75],
      ["alt", 1],
      ["ctrl", 1],
      ["‹", 1],
      [["ˆ", "ˇ"], 1],
      ["›", 1],
    ],
    [
      ["0", 2],
      [",", 1],
      ["ent", 1],
    ],
  ],
];

// Kasanın `z` noktasındaki kalınlığı
const baseHeight = (z) => MathUtils.lerp(REAR_H, FRONT_H, MathUtils.clamp(z / D + 0.5, 0, 1));

// Köşeleri yuvarlatılmış, kenarı pahlı plaka. Alt yüzü y=0'da durur.
function slab(w, d, h, radius, bevel, curveSegments = 16, bevelSegments = 4, rearRadius = radius) {
  const x = w / 2 - bevel;
  const y = d / 2 - bevel;
  const r = Math.max(radius - bevel, 0.001);
  const q = Math.max(rearRadius - bevel, 0.001);
  const s = new Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - q).absarc(x - q, y - q, q, 0, Math.PI / 2);
  s.lineTo(-x + q, y).absarc(-x + q, y - q, q, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const geometry = new ExtrudeGeometry(s, {
    depth: h - bevel * 2,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments,
    curveSegments,
  });
  return geometry.rotateX(-Math.PI / 2).translate(0, bevel, 0);
}

// Tuş kapağı: tabanı geniş, tepesi dar; yan yüzleri görünür
function keycap(w, d) {
  const geometry = slab(w, d, KEY_H, 0.016, 0.004, 4, 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const inset = (KEY_TAPER * 2 * position.getY(i)) / KEY_H;
    position.setX(i, position.getX(i) * (1 - inset / w));
    position.setZ(i, position.getZ(i) * (1 - inset / d));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Kasa: üstü y=0'da düz, altı öne doğru yükselir. Arkası REAR kadar kısa kalır, orayı rearFrame kapatır.
function chassis() {
  const depth = D - REAR + 0.01;
  const geometry = slab(W, depth, REAR_H, CORNER, 0.012, 16, 4, 0.013).translate(0, 0, (D - depth) / 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const up = position.getY(i) / REAR_H; // 0 alt, 1 üst
    position.setY(i, (up - 1) * baseHeight(position.getZ(i)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Kesiti verilen, kenarı pahlı çubuk. Pah kesitin içinde kalır, ölçüler büyümez.
function bar(points, length, bevel) {
  const s = new Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return new ExtrudeGeometry(s, {
    depth: length - bevel * 2,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  }).translate(0, 0, bevel);
}

// Yandan görünüşü [z, y] ile verilen çubuk; x ekseninde ortalanır
const sideBar = (points, width, bevel) =>
  bar(
    points.map(([z, y]) => [-z, y]),
    width,
    bevel,
  )
    .rotateY(Math.PI / 2)
    .translate(-width / 2, 0, 0);

// Hava çıkışının çerçevesi: tabanı ve iki yanı olan, alt köşeleri çapraz kesik tekne. Üstünü köşelerde
// menteşe blokları, ortada kapağın dudağı kapatır. Çapraz kesik öne doğru kasanın köşesine karışır.
function rearFrame() {
  const x = W / 2;
  const cutX = 0.1;
  const cutY = 0.062;
  const right = [
    [x - cutX, -REAR_H],
    [x, -REAR_H + cutY],
    [x, 0],
    [x - 0.034, 0],
    [x - 0.034, -REAR_H + cutY + 0.006],
    [x - cutX - 0.012, -REAR_H + 0.02],
  ];
  const mirror = ([px, py]) => [-px, py];
  const outline = [...right, ...right.map(mirror).reverse()];
  const depth = REAR + 0.006;
  const geometry = bar(outline, depth, 0.006);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const px = Math.abs(position.getX(i));
    const lift = Math.max(0, (px - x + cutX) / cutX) * cutY; // kesiğin bu noktadaki yüksekliği
    const outer = position.getY(i) < -REAR_H + lift + 0.012; // yalnızca dış hat, iç duvar değil
    const z = position.getZ(i);
    const y = position.getY(i) - (outer ? (lift * z) / depth : 0);
    position.setY(i, (y * baseHeight(z - D / 2)) / REAR_H); // altı kasanın eğimiyle aynı
  }
  geometry.computeVertexNormals();
  return geometry;
}

// `anisotropy`: yatık açıda netlik. Zaten bulanık resimlerde 1 yeter, ekran kartını boşuna yormaz.
function canvasTexture(w, h, draw, anisotropy = 8) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

// Işık hesaplı büyük yüzeylerin çizim sırası: önce öndekiler. Arkalarında kalan pikseller hiç boyanmaz.
const ORDER = { display: -4, bezel: -3, lidBack: -2, keys: -1 };

async function addKeyboard(root, keyLight, pause) {
  const keys = [];
  ROWS.forEach(([main, numpad], r) => {
    const z = KEYS_Z + (r - 2.5) * ROW;
    const place = (row, left) => {
      let x = left;
      for (const [label, w] of row) {
        const key = { x: x + (w * U) / 2, w };
        if (Array.isArray(label)) {
          keys.push(
            { ...key, label: label[0], z: z - ROW / 4, d: 0.5 },
            { ...key, label: label[1], z: z + ROW / 4, d: 0.5 },
          );
        } else {
          keys.push({ ...key, label, z, d: 1 });
        }
        x += w * U;
      }
    };
    place(main, -KEYS_W / 2);
    place(numpad, KEYS_W / 2 - 4 * U);
  });

  // Aynı boydaki tuşlar tek InstancedMesh: ~100 tuş, boy başına 1 çizim çağrısı.
  const bySize = new Map();
  for (const key of keys) {
    const size = `${key.w}x${key.d}`;
    if (!bySize.has(size)) bySize.set(size, []);
    bySize.get(size).push(key);
  }
  const material = new MeshStandardMaterial({ color: 0x2a2a2f, roughness: 0.5 });
  keyLight.lightCaps(material);
  const matrix = new Matrix4();
  for (const list of bySize.values()) {
    await pause();
    const { w, d } = list[0];
    const size = { w: w * U - KEY_GAP, d: d * ROW - KEY_GAP, h: KEY_H };
    const cap = keycap(size.w, size.d);
    keyLight.prepareCaps(
      cap,
      list.map((k) => k.x),
      size,
    );
    const mesh = new InstancedMesh(cap, material, list.length);
    list.forEach((k, i) => mesh.setMatrixAt(i, matrix.makeTranslation(k.x, 0.001, k.z)));
    mesh.renderOrder = ORDER.keys;
    root.add(mesh);
  }

  await pause();
  // Bütün tuş yazıları tek atlas + tek geometri
  const COLS = 12;
  const CELL = 1024 / COLS;
  const atlas = canvasTexture(1024, 1024, (c) => {
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#fff"; // rengi köşe renklerinden gelir
    keys.forEach((k, i) => {
      c.font = `${k.label.length > 1 ? 27 : 44}px "General Sans"`;
      c.fillText(k.label, ((i % COLS) + 0.5) * CELL, (Math.floor(i / COLS) + 0.53) * CELL);
    });
  });
  const position = [];
  const uv = [];
  const index = [];
  const half = 0.07;
  const y = KEY_H + 0.0018;
  keys.forEach(({ x, z }, i) => {
    const u0 = (i % COLS) / COLS;
    const u1 = u0 + 1 / COLS;
    const v1 = 1 - Math.floor(i / COLS) / COLS;
    const v0 = v1 - 1 / COLS;
    position.push(x - half, y, z - half, x + half, y, z - half, x + half, y, z + half, x - half, y, z + half);
    uv.push(u0, v1, u1, v1, u1, v0, u0, v0);
    index.push(i * 4, i * 4 + 3, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 1);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  const labels = decal(atlas);
  labels.color.setScalar(1.9); // yazı tuşun ışığından parlak olsun ki okunsun
  keyLight.attach(geometry, labels);
  root.add(new Mesh(geometry, labels));

  // Klavyenin üstten görünüşünü `margin` kadar payla canvas'a çizer; `paint(c, tuş)` tuşun ortasına göre çalışır
  const PX = 330; // 1 birim kaç piksel
  const topView = (margin, before, paint) => {
    const draw = (c) => {
      c.scale(PX, PX);
      c.translate(KEYS_W / 2 + margin, KEYS_D / 2 + margin - KEYS_Z);
      before(c);
      for (const key of keys) {
        c.save();
        c.translate(key.x, key.z);
        paint(c, key);
        c.restore();
      }
    };
    const px = (size) => Math.round((size + margin * 2) * PX);
    return canvasTexture(px(KEYS_W), px(KEYS_D), draw, 1);
  };
  const sheet = (margin, y, options) => {
    const plane = new PlaneGeometry(KEYS_W + margin * 2, KEYS_D + margin * 2, 48, 8);
    plane.rotateX(-Math.PI / 2).translate(0, y, KEYS_Z);
    const material = new MeshBasicMaterial({ toneMapped: false, ...options });
    keyLight.attach(plane, material);
    root.add(new Mesh(plane, material));
  };

  await pause();
  // Tuşların arasından sızan ışık: her tuşun altında kendi LED'i var, köşelere doğru zayıflar
  const leds = topView(
    0.005,
    (c) => {
      c.fillStyle = "#4a4a4a";
      c.fillRect(-KEYS_W, -KEYS_D * 2, KEYS_W * 2, KEYS_D * 4);
      c.globalCompositeOperation = "lighten";
    },
    (c, { w, d }) => {
      const [rx, ry] = [w * U * 0.62, d * ROW * 0.72];
      c.scale(rx, ry);
      const led = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      led.addColorStop(0, "#fff");
      led.addColorStop(0.7, "#fff");
      led.addColorStop(1, "#4a4a4a");
      c.fillStyle = led;
      c.fillRect(-1, -1, 2, 2);
    },
  );
  sheet(0.005, 0.004, { map: leds });

  await pause();
  // Işığın havada yayılması: aynı aralıkların bulanığı, tuşların üstüne ve kasaya hafifçe vurur
  const halo = topView(
    0.14,
    (c) => {
      c.filter = "blur(9px)";
      c.fillStyle = "#fff";
      c.fillRect(-KEYS_W / 2, KEYS_Z - KEYS_D / 2, KEYS_W, KEYS_D);
      c.filter = "blur(4px)";
      c.globalCompositeOperation = "destination-out";
    },
    (c, { w, d }) => {
      const [kw, kd] = [w * U - KEY_GAP, d * ROW - KEY_GAP];
      c.fillRect(-kw / 2, -kd / 2, kw, kd);
    },
  );
  sheet(0.14, KEY_H + 0.004, {
    map: halo,
    transparent: true,
    opacity: 0.22,
    blending: AdditiveBlending,
    depthWrite: false,
  });
}

// Laptopun durduğu zemin: yumuşak ışık havuzu, gövdenin altındaki gölge ve klavye renklerinin
// yansıması. Hepsi önceden bulanıklaştırılmış düz resim; gerçek zamanlı gölge hesabı yoktur.
function addFloor(root, keyLight) {
  const floor = new Group();
  floor.position.y = -REAR_H - 0.013;
  root.add(floor);
  // Gövdenin dış hattını bulanıklaştırıp yayar. `side`/`front`: kenarlardan taşma payı (birim).
  // Bulanıklık payın içinde biter; taşsaydı resmin kenarı düz çizgi olarak görünürdü.
  const blurred = (side, front, fill) => {
    const draw = (c) => {
      const mx = (side / (W + side * 2)) * 512;
      const my = (front / (D + front * 2)) * 512;
      c.filter = `blur(${(Math.min(mx, my) * 0.4).toFixed(1)}px)`;
      c.fillStyle = fill;
      c.beginPath();
      c.roundRect(mx, my, 512 - mx * 2, 512 - my * 2, 40);
      c.fill();
    };
    return canvasTexture(512, 512, draw, 1);
  };
  const layer = (size, map, order, options) => {
    const geometry = new PlaneGeometry(...size, 24, 1).rotateX(-Math.PI / 2);
    const material = new MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      ...options,
    });
    const mesh = new Mesh(geometry, material);
    mesh.position.y = order * 0.001;
    mesh.renderOrder = order - 10; // gövdeden önce, alttan üste sırayla
    floor.add(mesh);
    return { geometry, material };
  };

  const pool = canvasTexture(256, 256, (c) => {
    const light = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    light.addColorStop(0, "#ffffff");
    // Kenara varmadan yavaşça sönen yumuşak geçiş
    for (let i = 1; i <= 8; i++) {
      const k = 1 - i / 8;
      light.addColorStop(i / 8, `rgba(255,255,255,${(k * k * (3 - 2 * k)).toFixed(3)})`);
    }
    c.fillStyle = light;
    c.fillRect(0, 0, 256, 256);
  });
  const layers = [
    { ...layer([4.1, 4.1], pool, 1, { color: 0x3a3d46 }), opacity: 0.6 },
    {
      ...layer([W + 0.7, D + 1], blurred(0.35, 0.5, "#ffffff"), 2, {
        blending: AdditiveBlending,
      }),
      opacity: 0.28,
    },
    { ...layer([W + 0.5, D + 0.6], blurred(0.25, 0.3, "#000000"), 3, {}), opacity: 0.95 },
  ];
  keyLight.attach(layers[1].geometry, layers[1].material); // masadaki yansıma

  return {
    /** Laptop yerden kalkarken (kapanırken, ekrana girerken) zemin söner. */
    setOpacity(k) {
      floor.visible = k > 0.01;
      for (const { material, opacity } of layers) material.opacity = opacity * k;
    },
  };
}

// Işıktan bağımsız, yüzeyin hemen üstünde duran baskı (tuş yazısı, logo, hoparlör)
function decal(map) {
  return new MeshBasicMaterial({
    map,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}

// Sitenin logosu, tek renk
function logoTexture(color) {
  return canvasTexture(512, 512, (c) => {
    c.scale(512 / 48, 512 / 48);
    c.translate(-7.5, -8);
    c.fillStyle = color;
    c.fill(new Path2D(BRAND_MARK_OUTER + BRAND_MARK_INNER));
  });
}

// Avuç içindeki üç çıkartma. Hepsi bu site için çizildi; başka markanın logosu veya maskotu yok.
function stickerTexture() {
  const INK = "#f3f1ec";
  const LIME = "#d6ff3f";
  const DARK = "#101013";
  return canvasTexture(816, 256, (c) => {
    c.lineCap = "round";
    c.lineJoin = "round";
    const sticker = (index, fill, draw) => {
      c.save();
      c.translate(index * 280 + 128, 128);
      c.fillStyle = fill;
      c.strokeStyle = "#ffffff30";
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(-118, -118, 236, 236, 40);
      c.fill();
      c.stroke();
      draw();
      c.restore();
    };
    const box = (x, y, w, h, r, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
    };
    const line = (points, color, width) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      points.forEach(([x, y]) => c.lineTo(x, y));
      c.stroke();
    };
    // Robot maskot: gözleri LAYE77IE'deki iki 7
    sticker(0, LIME, () => {
      line([[0, -56], [0, -80]], DARK, 9); // prettier-ignore
      box(-12, -98, 24, 24, 12, DARK);
      box(-92, -16, 18, 46, 9, DARK);
      box(74, -16, 18, 46, 9, DARK);
      box(-68, -58, 136, 124, 34, DARK);
      for (const x of [-43, 13]) line([[x, -22], [x + 30, -22], [x + 11, 16]], LIME, 11); // prettier-ignore
      line([[-18, 42], [18, 42]], LIME, 9); // prettier-ignore
    });
    // Yapay zekâ çipi
    sticker(1, DARK, () => {
      for (let i = -1.5; i <= 1.5; i++) {
        const at = i * 30 - 5;
        box(at, -88, 10, 176, 4, "#8d8d96");
        box(-88, at, 176, 10, 4, "#8d8d96");
      }
      box(-68, -68, 136, 136, 20, INK);
      c.fillStyle = DARK;
      c.font = '600 82px "Clash Display"';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("AI", 0, 5);
    });
    // Terminal imi
    sticker(2, INK, () => {
      line([[-62, -46], [-14, 0], [-62, 46]], DARK, 22); // prettier-ignore
      line([[12, 50], [66, 50]], DARK, 22); // prettier-ignore
    });
  });
}

// Bir yandaki portlar tek resimde. `draw(port, vent)`: konumlar arkadan öne doğru, birim cinsinden.
const SIDE_LENGTH = 1.5;
const SIDE_HEIGHT = 0.075;
function sideTexture(draw) {
  const px = 1024 / SIDE_LENGTH;
  return canvasTexture(1024, Math.round(SIDE_HEIGHT * px), (c) => {
    c.scale(px, px);
    const mid = SIDE_HEIGHT / 2;
    const box = (at, w, h, r, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(at - w / 2, mid - h / 2, w, h, r);
      c.fill();
    };
    // Yuva: açık renk ağız, siyah boşluk, içinde metal dil
    const port = (at, w, h, r = 0.004) => {
      box(at, w + 0.006, h + 0.006, r + 0.003, "#77777d");
      box(at, w, h, r, "#050506");
      if (w > h * 1.5) box(at, w * 0.72, h * 0.22, 0.001, "#4c4c52");
    };
    const vent = (from, to) => {
      for (let x = from; x < to; x += 0.045) box(x, 0.032, 0.046, 0.003, "#050506");
    };
    draw(port, vent);
  });
}

/** @param {import("three").Group} glass Ekranın hareketli katmanı
 *  @param {string} title Menteşenin arkasına ve klavyenin altına basılan küçük yazı */
export async function createLaptop(screenTexture, glass, title, pause) {
  const root = new Group();
  // Gerçeği gibi mat plastik/boyalı yüzey: koyu ama ışığı dağıtır, arkadan da gri görünür
  const shell = new MeshStandardMaterial({ color: 0x45454a, metalness: 0.45, roughness: 0.52 });
  // Kapağın arkası düz ve büyük: metalik olsa çapraz açılarda simsiyah kalıyordu
  const back = new MeshStandardMaterial({ color: 0x4c4c52, metalness: 0.12, roughness: 0.6 });
  const pad = new MeshStandardMaterial({ color: 0x3d3d42, metalness: 0.45, roughness: 0.58 });
  const hinge = new MeshStandardMaterial({ color: 0x2b2b30, metalness: 0.3, roughness: 0.55 });
  const deep = new MeshStandardMaterial({ color: 0x08080a, roughness: 0.7 });
  const bezel = new MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.55 });
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const wordmark = decal(
    canvasTexture(512, 96, (c) => {
      c.fillStyle = "#9a9aa2";
      if (title === WORDMARK.text) {
        // Bu boyda çift çizgi okunmaz, dolu harfler basılır
        c.translate(65, 15);
        c.scale(1.25, 1.25);
        return c.fill(new Path2D(BRAND_WORDMARK_INK + BRAND_WORDMARK_ACCENT));
      }
      c.font = '600 72px "Clash Display"';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.letterSpacing = "10px";
      c.fillText(title, 256, 50, 500);
    }),
  );

  // --- Alt kasa ---
  await pause();
  add(root, chassis(), shell);
  await pause();
  add(root, slab(W - 0.4, 0.09, 0.03, 0.03, 0.006), deep, 0, -REAR_H - 0.012, -D / 2 + 0.3); // arka ayak
  add(root, slab(W - 0.6, 0.06, 0.03, 0.03, 0.006), deep, 0, -FRONT_H - 0.06, D / 2 - 0.3); // ön ayak
  add(root, slab(KEYS_W + 0.05, KEYS_D + 0.05, 0.006, 0.025, 0.002), deep, 0, -0.0035, KEYS_Z); // klavye yatağı
  const keyLight = createKeyboardLight({ width: KEYS_W, depth: KEYS_D, z: KEYS_Z });
  await pause();
  await addKeyboard(root, keyLight, pause);
  await pause();
  const floor = addFloor(root, keyLight);

  await pause();
  // Touchpad: ana tuşların ortasına hizalı, yani sola kayık
  add(root, slab(1.42, 0.8, 0.004, 0.02, 0.0015), deep, -0.2, -0.0025, 0.73); // çevresindeki ince çizgi
  add(root, slab(1.405, 0.785, 0.005, 0.016, 0.0015), pad, -0.2, -0.0025, 0.73);
  // Ön kenarda kapağı açma çentiği
  add(root, slab(0.8, 0.03, 0.006, 0.01, 0.002), deep, 0, -0.0035, D / 2 - 0.014);
  add(root, new PlaneGeometry(0.4, 0.075).rotateX(-Math.PI / 2), wordmark, -KEYS_W / 2 + 0.2, 0.001, 0.29);

  // Sağ avuç içindeki çıkartmalar, ön köşeye yakın
  add(root, new PlaneGeometry(0.58, 0.182).rotateX(-Math.PI / 2), decal(stickerTexture()), 1.3, 0.001, 0.95);

  await pause();
  // Klavyeyle menteşe arasında delikli hoparlör şeridi
  const speaker = decal(
    canvasTexture(1024, 64, (c) => {
      c.fillStyle = "#0a0a0c";
      for (let y = 0; y < 5; y++)
        for (let x = y % 2 ? 11 : 5; x < 1024; x += 12) {
          c.beginPath();
          c.arc(x, 7 + y * 12, 3, 0, Math.PI * 2);
          c.fill();
        }
    }),
  );
  const speakerZ = (HINGE_Z + 0.08 + KEYS_Z - KEYS_D / 2) / 2;
  add(root, new PlaneGeometry(KEYS_W, 0.11).rotateX(-Math.PI / 2), speaker, 0, 0.001, speakerZ);

  await pause();
  // Arkadaki hava çıkışı: içeride soğutucu petekleri, önünde onları gözlere bölen dikmeler
  const VENTS = 24;
  const ventW = W - 0.24;
  const ventTop = -0.03;
  const ventH = REAR_H + ventTop - 0.014;
  const fins = new MeshBasicMaterial({
    toneMapped: false,
    map: canvasTexture(2048, 64, (c) => {
      const light = c.createLinearGradient(0, 0, 0, 64);
      light.addColorStop(0, "#0a0a0c"); // üstü dudağın gölgesinde
      light.addColorStop(1, "#4a4a51");
      c.fillStyle = "#050506";
      c.fillRect(0, 0, 2048, 64);
      c.fillStyle = light;
      for (let x = 4; x < 2048; x += 9) c.fillRect(x, 0, 3, 64);
    }),
  });
  await pause();
  add(root, rearFrame(), shell, 0, 0, -D / 2);
  await pause();
  const finsPlane = new PlaneGeometry(ventW, ventH).rotateY(Math.PI);
  add(root, finsPlane, fins, 0, ventTop - ventH / 2, -D / 2 + 0.075);
  add(root, slab(W - 0.07, 0.19, 0.012, 0.004, 0.002), deep, 0, ventTop, -D / 2 + 0.115); // tavanı
  add(root, new PlaneGeometry(W - 0.07, REAR_H).rotateY(Math.PI), deep, 0, -REAR_H / 2, -D / 2 + 0.08);
  const post = bar(
    [
      [-0.008, 0],
      [0.008, 0],
      [0.008, ventH],
      [-0.008, ventH],
    ],
    0.05,
    0.003,
  );
  const posts = new InstancedMesh(post, bezel, VENTS + 1);
  for (let i = 0; i <= VENTS; i++) {
    const x = (i / VENTS - 0.5) * ventW;
    posts.setMatrixAt(i, new Matrix4().makeTranslation(x, ventTop - ventH, -D / 2 + 0.028));
  }
  root.add(posts);

  // Portlar. Sol: ağ, USB, hava çıkışı, kulaklık. Sağ: güç, HDMI, iki USB, USB-C
  const sides = [
    [
      -1,
      (port, vent) => {
        port(0.12, 0.1, 0.052);
        port(0.29, 0.115, 0.038);
        vent(0.42, 0.86);
        port(1.12, 0.03, 0.03, 0.015);
      },
    ],
    [
      1,
      (port) => {
        port(0.09, 0.042, 0.042, 0.021);
        port(0.24, 0.125, 0.04, 0.012);
        port(0.43, 0.115, 0.038);
        port(0.6, 0.115, 0.038);
        port(0.75, 0.075, 0.026, 0.013);
      },
    ],
  ];
  for (const [side, draw] of sides) {
    await pause();
    const map = sideTexture(draw);
    if (side > 0) {
      // Sağdan bakınca arka taraf sağda kalır: resim aynalanır
      map.repeat.x = -1;
      map.offset.x = 1;
    }
    const z = -D / 2 + 0.2 + SIDE_LENGTH / 2;
    const plane = new PlaneGeometry(SIDE_LENGTH, SIDE_HEIGHT).rotateY((side * Math.PI) / 2);
    add(root, plane, decal(map), side * (W / 2 + 0.001), -baseHeight(z) / 2 - 0.004, z);
  }

  // Menteşe blokları: kasanın arka köşelerinin devamı. Yanları kasayla aynı hizada, arkası pahlı,
  // kapalıyken üstleri kapakla düz. Kapağın dudağı ikisinin arasında döner.
  const LIP_W = W - HINGE_W * 2 - 0.016;
  const top = HINGE_Y + LID_H;
  const block = [
    [REAR + 0.004, -0.014],
    [REAR + 0.004, top - 0.014],
    [REAR - 0.012, top],
    [0.066, top],
    [0, 0.022],
    [0.026, -0.014],
  ];
  for (const side of [-1, 1])
    add(root, sideBar(block, HINGE_W, 0.005), hinge, side * (W / 2 - HINGE_W / 2), 0, -D / 2);

  await pause();
  // --- Kapak: menteşe etrafında döner. Kapalıyken +z yönüne uzanır. ---
  const lid = new Group();
  lid.position.set(0, HINGE_Y, HINGE_Z);
  root.add(lid);
  const lidD = CHIN + SCREEN_H + BROW;
  const lidZ = TONGUE + lidD / 2;
  add(lid, slab(LID_W, lidD, LID_H, LID_CORNER, 0.007), back, 0, 0, lidZ).renderOrder = ORDER.lidBack;
  const frame = slab(LID_W - 0.02, lidD - 0.02, 0.008, LID_CORNER - 0.01, 0.003); // mat çerçeve
  add(lid, frame, bezel, 0, -0.004, lidZ).renderOrder = ORDER.bezel;

  await pause();
  // Dudak: kapağın alt ortası. Kapaktan ince bir çizgi ve hafif bir açıyla ayrılır, açılınca
  // hava çıkışının üstüne iner. Kesiti kapalıyken menteşe bloklarınınkiyle aynı hattadır.
  const LIP_END = 0.028; // dudağın mil hizasındaki kalınlığı
  const lip = [
    [TONGUE - 0.005, -0.004],
    [TONGUE - 0.005, LID_H - 0.002],
    [0, LIP_END],
    [-0.05, -0.006],
    [-0.03, -0.034],
    [0.01, -0.028],
  ];
  add(lid, sideBar(lip, LIP_W, 0.004), back);
  const lipTilt = Math.atan2(LID_H - 0.002 - LIP_END, TONGUE - 0.005);
  const wordmarkBack = new PlaneGeometry(0.4, 0.075)
    .rotateX(-Math.PI / 2)
    .rotateY(Math.PI)
    .rotateX(-lipTilt);
  add(lid, wordmarkBack, wordmark, 0, (LID_H - 0.002 + LIP_END) / 2 + 0.001, TONGUE / 2);

  await pause();
  // Ekran ışıktan etkilenmez: yansıma yazıların okunmasını bozuyordu
  const screenMaterial = new MeshBasicMaterial({ map: screenTexture, toneMapped: false });
  const screenZ = TONGUE + CHIN + SCREEN_H / 2;
  const display = add(
    lid,
    new PlaneGeometry(SCREEN_W, SCREEN_H).rotateX(Math.PI / 2),
    screenMaterial,
    0,
    -0.0048,
    screenZ,
  );
  // Ekranın hareketli katmanı pikselle ölçülür; ekranın boyuna küçültülüp hemen önüne konur
  const pixel = SCREEN_W / GLASS_W;
  glass.rotation.x = Math.PI / 2;
  glass.scale.set(pixel, -pixel, pixel);
  glass.position.set(-SCREEN_W / 2, -0.0054, screenZ + SCREEN_H / 2);
  lid.add(glass);
  display.renderOrder = ORDER.display;
  const lens = new MeshBasicMaterial({ color: 0x1d2030 });
  add(lid, new CircleGeometry(0.011, 16).rotateX(Math.PI / 2), lens, 0, -0.0046, TONGUE + lidD - BROW / 2);

  // Alt çerçevede gümüş, kapağın arkasında ışığı yansıtan logo
  const chinLogo = new PlaneGeometry(0.13, 0.13).rotateX(Math.PI / 2);
  add(lid, chinLogo, decal(logoTexture("#9a9aa2")), 0, -0.0046, TONGUE + CHIN / 2);
  const mirror = new MeshStandardMaterial({
    map: logoTexture("#c9c9d0"),
    metalness: 0.6,
    roughness: 0.28,
    emissive: 0xffffff, // ayrı doku istemez: logonun dışı zaten saydam
    emissiveIntensity: 0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const backLogoPlane = new PlaneGeometry(0.6, 0.6).rotateX(-Math.PI / 2);
  const backLogo = add(lid, backLogoPlane, mirror, 0, LID_H + 0.001, lidZ);

  // Gövdenin köşeleri, `root`un üst grubuna göre: canvas'a sığdırma hesabı bunları kullanır
  const box = (w, y0, y1, z0, z1) =>
    [-w / 2, w / 2].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => new Vector3(x, y, z))));
  const corners = (open) => [
    ...box(W, -REAR_H, 0, -D / 2, D / 2).map((p) => p.add(root.position)),
    ...box(LID_W, 0, LID_H, 0, TONGUE + lidD).map((p) =>
      p
        .applyAxisAngle(new Vector3(1, 0, 0), -OPEN_ANGLE * open)
        .add(lid.position)
        .add(root.position),
    ),
  ];

  return {
    root,
    lid,
    corners,
    display,
    displaySize: { width: SCREEN_W, height: SCREEN_H },
    setKeyboardLight: keyLight.set,
    paintKeyboard: keyLight.paint,
    setFloorOpacity: floor.setOpacity,
    /** Kapaktaki logonun kendi ışığı, 0..1 */
    setLogoGlow(power) {
      mirror.emissiveIntensity = power;
    },
    /** Kapağın arkasındaki logo, laptopa önden mi arkadan mı bakılıyorsa ona göre düz durur. */
    faceLogo(toFront) {
      backLogo.rotation.y = toFront ? 0 : Math.PI;
    },
  };
}

/** Stüdyo ışığı: siyah metalin kenarlarını softbox yansımaları belli eder. */
export function createStudio() {
  const studio = new Scene();
  studio.background = new Color(0x1a1a1d);
  const softbox = (w, h, x, y, z, power) => {
    const color = new Color(0xffffff).multiplyScalar(power);
    const mesh = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color, side: DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  };
  softbox(7, 2.4, 0, 6, -3.5, 7); // üst arka
  softbox(1.1, 6, -6, 1.8, 1.5, 9); // sol şerit
  softbox(1.1, 6, 6, 1.8, -1, 9); // sağ şerit
  softbox(5, 0.7, 0, 1.2, 7, 2.2); // önden zayıf dolgu
  softbox(13, 3, 0, -5.2, 3.4, 1.5); // alttan: geriye yatık kapağın arkası ışık alsın
  softbox(4, 3, -3, -5, 3.2, 3);
  return studio;
}
