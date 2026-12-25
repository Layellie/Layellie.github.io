// Ekran koruyucu: Samet'in Wallpaper Engine için yaptığı "ASCII Planet" duvar kâğıdı. Shader'lar oradan alındı;
// sese tepki, ay ve ayar menüsü gibi burada kullanılmayan kısımlar çıkarıldı.
// Üç geçişle çizilir: SCENE her karakter hücresinin parlaklığını hesaplar, RESOLVE hücreye karakter seçer,
// GLYPH karakterleri ekrana basar. Pahalı olan ilk iki geçiş yalnızca hücre sayısı kadar piksel çizer.
import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  CanvasTexture,
  GLSL3,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  NoBlending,
  RawShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderTarget,
} from "three";
import { createTurn } from "./turn.js";

const WIDTH = 1280;
const HEIGHT = 720;
const COLS = 120;
const ROWS = 36;
const FRAME = 1 / 30; // gezegen yavaş döner, daha sık çizmek fark edilmiyor
const TURNING_FRAME = 1 / 60; // elle çevrilirken
const SPIN = 0.06; // radyan/sn
const FIRST_SPIN = 0.9; // karaların göründüğü taraf
const MAX_TILT = 1.1; // kutuplar tam öne gelince karakterler bulanıklaşıyor
const OPENING = 2; // açılış taramasının değeri burada biter
const OPENING_SECONDS = 3.2;

// Koyudan açığa dizilir; sıra, karakterin kapladığı alandan hesaplanır
const RAMP = [..." .'`,:;-~=+*ox%#&@"];
// Yıldızlar (0-3), uydu (5) ve kenar çizgileri (6-9): sırası RESOLVE'daki sayılarla aynı
const SIGNS = [...".+*·:◆/\\|-"];
const FONT = '"Cascadia Mono", Consolas, "DejaVu Sans Mono", Menlo, "Courier New", monospace';

// Hücrenin parlaklığı 4 karenin ortalamasıdır; her kare hücrenin başka bir noktasına bakar
const JITTER = [
  [-0.25, -0.25],
  [0.25, 0.25],
  [0.25, -0.25],
  [-0.25, 0.25],
];

const VERTEX = `in vec3 position; void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const COMMON = `
precision highp float;
out vec4 color;
const vec2 RES = vec2(${WIDTH}.0, ${HEIGHT}.0);
const vec2 GRID = vec2(${COLS}.0, ${ROWS}.0);
const vec2 CELL = RES / GRID;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

// Döngü sayıları sabit değil uniform: sabit olunca sürücü döngüleri açıp shader'ı 5 kat uzun sürede derliyor
const SCENE = `${COMMON}
const float R = 0.7;
const vec3 SUN = vec3(-0.4839, 0.2516, 0.8381);
uniform float uTime, uSpin, uTilt, uBoot;
uniform int uOctaves, uThree;
uniform vec2 uJitter;

float h21s(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int i = 0; i < uOctaves; i++){ s += a*noise3(p); p = p*2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
float height(vec3 o){
  vec3 q = o*2.1 + 3.0;
  vec3 w = vec3(noise3(q*0.8), noise3(q*0.8 + 11.0), noise3(q*0.8 + 23.0)) - 0.5;
  float base = fbm(q + w*0.7);
  float ridge = 1.0 - abs(2.0*noise3(o*8.0) - 1.0);
  return base + ridge*0.07*smoothstep(0.53, 0.64, base);
}
mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
vec2 rot2(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }

void main(){
  vec2 cell = vec2(floor(gl_FragCoord.x), GRID.y - 1.0 - floor(gl_FragCoord.y));
  vec2 c = (cell + 0.5 + uJitter) * CELL;
  float m = RES.y;
  vec2 p = vec2(c.x - 0.5*RES.x, 0.5*RES.y - c.y) / (0.5*m);
  p.y += 0.07;
  float cellP = CELL.y / (0.5*m);
  vec2 qv = p / R;
  float r2 = dot(qv, qv);
  float lum = 0.0, acc = 0.0, star = 0.0, sat = 0.0;

  if(r2 < 1.0){
    float z = sqrt(1.0 - r2);
    vec3 n = vec3(qv, z);
    mat3 M = rotY(-uSpin) * rotX(-0.41 - uTilt);
    vec3 o = M * n;
    vec3 Lo = M * SUN;
    vec3 up = abs(o.y) > 0.98 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 t1 = normalize(cross(up, o)), t2 = cross(o, t1);
    const float e = 0.010;
    float h = 0.0, hx = 0.0, hy = 0.0;
    for(int i = 0; i < uThree; i++){
      float v = height(i == 0 ? o : normalize(o + (i == 1 ? t1 : t2)*e));
      if(i == 0) h = v; else if(i == 1) hx = v; else hy = v;
    }
    float land = smoothstep(0.50, 0.525, h);
    float elev = clamp((h - 0.5)*3.2, 0.0, 1.0);

    vec3 nb = o;
    float desert = 0.0, rv = 0.0;
    if(land > 0.0){
      nb = normalize(o - (t1*(hx - h) + t2*(hy - h))/e*0.18);
      desert = smoothstep(0.52, 0.68, fbm(o*3.0 + 17.0)) * (1.0 - abs(o.y)*0.8);
      rv = 1.0 - smoothstep(0.0, 0.014, abs(fbm(o*7.0 + 4.0) - 0.5));
    }
    float relief = dot(nb, Lo) - dot(o, Lo);
    float ice = 0.0;
    if(abs(o.y) > 0.86){ ice = smoothstep(0.92, 0.96, abs(o.y) + (fbm(o*5.0) - 0.5)*0.10); }
    float snow = smoothstep(0.66, 0.88, elev + abs(o.y)*0.40) * land;
    float base = mix(mix(0.010, 0.085, smoothstep(0.28, 0.50, h)), mix(0.18, 0.40, desert) + 0.26*elev, land);
    base = mix(base, 0.72, max(snow, ice));
    base -= rv * land * (1.0 - smoothstep(0.15, 0.55, elev)) * 0.20;

    float dif = dot(n, SUN);
    float lit = pow(smoothstep(-0.10, 0.90, dif), 0.8);
    float shimmer = land < 1.0 ? (1.0 - land) * 0.03 * noise3(o*18.0 + uTime*0.5) : 0.0;
    float coast = 1.0 - smoothstep(0.0, 0.016, abs(h - 0.515));

    vec3 drift = vec3(uTime*0.010, 0.0, uTime*0.004);
    float c1 = smoothstep(0.62, 0.80, fbm(o*3.4 + drift));
    float c2 = smoothstep(0.58, 0.78, fbm(vec3(o.x*2.0, o.y*8.0, o.z*2.0) + drift*1.7 + 5.0));
    float cloud = max(c1, 0.55*c2);
    float shadow = smoothstep(0.62, 0.80, fbm((o + Lo*0.05)*3.4 + drift));
    float ground = (base + shimmer) * (1.0 - 0.45*shadow*(1.0 - cloud));

    lum = ground*lit + relief*1.25*land*lit + coast*0.20*lit + cloud*(0.10 + 0.34*lit);
    lum += (0.04 + 0.07*land + 0.2*ice)*(1.0 - lit);
    lum += exp(-pow((dif - 0.05)/0.07, 2.0)) * 0.12;

    float night = 1.0 - smoothstep(-0.05, 0.15, dif);
    float city = step(0.955, h31(floor(o*64.0))) * land * (1.0 - ice) * night;
    if(city > 0.0){ city *= step(0.50, fbm(o*6.0 + 9.0)); }
    lum += city*0.95; acc += city;
    lum += step(0.9990, h31(floor(o*48.0) + mod(floor(uTime*4.0), 4096.0))) * cloud * night * 0.9;

    float lonv = atan(o.x, o.z), latv = asin(clamp(o.y, -1.0, 1.0));
    float band = smoothstep(0.66, 0.78, abs(o.y)) * (1.0 - smoothstep(0.86, 0.94, abs(o.y)));
    float curtain = 0.5 + 0.5*sin(lonv*7.0 + uTime*0.5 + noise3(o*5.0 + vec3(0.0, uTime*0.15, 0.0))*7.0);
    float aurora = band * curtain * night;
    lum += aurora*0.5; acc += aurora*0.9;

    lum += pow(1.0 - z, 2.6) * (0.14 + 0.55*smoothstep(-0.4, 0.5, dif)) + pow(1.0 - z, 9.0) * 0.55;
    float gl = max(1.0 - smoothstep(0.0, 0.012, abs(fract(lonv*1.9099 + 0.5) - 0.5)),
                   1.0 - smoothstep(0.0, 0.012, abs(fract(latv*3.8197 + 0.5) - 0.5)));
    lum += gl*(0.03 + 0.07*lit);
  } else {
    float side = 0.5 + 0.5*smoothstep(-0.5, 0.8, dot(normalize(qv), normalize(SUN.xy)));
    lum += pow(clamp(1.0 - (sqrt(r2) - 1.0)/0.11, 0.0, 1.0), 2.0) * side * 0.55;
    for(int k = 0; k < uThree; k++){
      float fk = float(k);
      vec2 sk = cell + vec2(fk*131.7, fk*57.3);
      if(h21s(sk) > (k == 0 ? 0.972 : (k == 1 ? 0.986 : 0.993))){
        float pick = floor(h21s(sk + vec2(417.3, 53.9))*2.0);
        float type = k == 0 ? (pick < 0.5 ? 0.0 : 3.0) : (k == 1 ? (pick < 0.5 ? 3.0 : 1.0) : (pick < 0.5 ? 1.0 : 2.0));
        star = fk*4.0 + type + 1.0;
      }
    }
    vec2 dp = p*1.25 + vec2(uTime*0.004, uTime*0.0015);
    float dn = noise3(vec3(dp*1.6, 4.0))*0.65 + noise3(vec3(dp*4.0, 9.0))*0.35;
    lum = max(lum, smoothstep(0.70, 0.88, dn) * 0.14);
  }

  for(int i = 0; i < uThree; i++){
    float fi = float(i);
    float a = R*(1.30 + 0.17*fi), b = a*(0.20 + 0.10*fi), ph = -0.45 + 0.62*fi;
    vec2 pr = rot2(p, -ph);
    float ang = atan(pr.y/b, pr.x/a);
    float ring = 1.0 - smoothstep(0.0, cellP*0.7 / b, abs(length(vec2(pr.x/a, pr.y/b)) - 1.0));
    float vis = (r2 < 1.0 && pr.y >= 0.0) ? 0.0 : 1.0;
    lum = max(lum, ring*step(fract(ang*9.549 + fi*0.3), 0.35)*0.5*vis);
    float dir = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    float sa = uTime*(0.20 + 0.06*fi)*dir + fi*1.9;
    vec2 sp = vec2(cos(sa)*a, sin(sa)*b);
    bool hidden = length(rot2(sp, ph)) < R && sp.y >= 0.0;
    if(length(pr - sp) / cellP < 0.85 && !hidden){ sat = 1.0; acc = 1.0; lum = 1.0; }
    float da = mod((sa - ang)*dir, 6.2831853);
    float trail = ring * step(da, 0.8) * (1.0 - da/0.8) * vis;
    if(trail > 0.05 && sat < 0.5){ lum = max(lum, trail*0.9); acc = max(acc, trail*0.6); }
  }

  float mt = mod(uTime, 11.0);
  if(r2 >= 1.0 && mt < 1.4){
    float id = mod(floor(uTime/11.0), 1024.0);
    vec2 start = vec2(h21s(vec2(id, 1.7)), h21s(vec2(id, 5.3))*0.45) * RES;
    vec2 dir = normalize(vec2(h21s(vec2(id, 3.3)) < 0.5 ? 1.0 : -1.0, 0.35 + 0.5*h21s(vec2(id, 9.1))));
    vec2 ab = c - start - dir*(mt*m*0.9);
    float along = dot(ab, -dir), len = m*0.16;
    if(along >= 0.0 && along <= len){
      float fade = smoothstep(0.0, 0.15, mt) * (1.0 - smoothstep(1.0, 1.4, mt));
      float hit = (1.0 - smoothstep(0.35, 0.75, length(ab + dir*along)/CELL.y)) * (1.0 - along/len) * fade;
      lum = max(lum, hit); acc = max(acc, hit*0.6);
    }
  }

  if(uBoot < 1.6){
    float rad = length(p), edge = uBoot*1.25;
    if(rad > edge){ lum = 0.0; acc = 0.0; star = 0.0; sat = 0.0; }
    lum = max(lum, (1.0 - smoothstep(0.0, 0.025, abs(rad - edge)))*0.8);
  }
  color = vec4(clamp(lum, 0.0, 1.0), clamp(acc, 0.0, 1.0), star/16.0, sat);
}`;

// Çıkış: R parlaklık, G vurgu, B karakterin sırası, A türü (0 normal, 1 kenar, 2 uydu, 3 yıldız)
const RESOLVE = `${COMMON}
uniform float uTime, uRamp;
uniform sampler2D uS0, uS1, uS2, uS3;
float b2(float x, float y){ return 2.0*x + 3.0*y - 4.0*x*y; }
float bayer4(vec2 c){
  vec2 q = mod(floor(c), 4.0), lo = mod(q, 2.0), hi = floor(q/2.0);
  return (4.0*b2(lo.x, lo.y) + b2(hi.x, hi.y) + 0.5)/16.0;
}
float lumAt(vec2 t){ return (texture(uS0, t).r + texture(uS1, t).r + texture(uS2, t).r + texture(uS3, t).r) * 0.25; }

void main(){
  vec2 cell = vec2(floor(gl_FragCoord.x), GRID.y - 1.0 - floor(gl_FragCoord.y));
  vec2 t = gl_FragCoord.xy / GRID, px = 1.0/GRID;
  vec4 a = texture(uS0, t), b = texture(uS1, t), c = texture(uS2, t), d = texture(uS3, t);
  vec2 s = (a.rg + b.rg + c.rg + d.rg)*0.25;
  float code = floor(max(max(a.b, b.b), max(c.b, d.b))*16.0 + 0.5);
  float sat = max(max(a.a, b.a), max(c.a, d.a));
  float rR = lumAt(t + vec2(px.x, 0.0)), rL = lumAt(t - vec2(px.x, 0.0));
  float rU = lumAt(t + vec2(0.0, px.y)), rD = lumAt(t - vec2(0.0, px.y));
  float raw = s.r + 0.9*(s.r - (rR + rL + rU + rD)*0.25);
  float shoulder = raw < 0.55 ? raw : 0.55 + (raw - 0.55)/(1.0 + (raw - 0.55)*1.8);
  float lum = clamp((shoulder - 0.36)*1.4 + 0.36, 0.0, 1.0);

  float v = clamp(lum*1.1, 0.0, 1.0)*(uRamp - 1.0);
  float g = floor(v + mix(0.5, bayer4(cell), 0.4));
  float mode = 0.0, shade = lum;
  float gx = rR - rL, gy = rU - rD;
  if(length(vec2(gx, gy)) > 0.46 && lum > 0.14 && lum < 0.88 && sat < 0.5 && code < 0.5){
    float ax = abs(gx), ay = abs(gy);
    g = uRamp + (ay > ax*2.4 ? 9.0 : (ax > ay*2.4 ? 8.0 : (gx*gy > 0.0 ? 7.0 : 6.0)));
    mode = 1.0;
  }
  if(sat > 0.5){ g = uRamp + 5.0; mode = 2.0; }
  else if(code > 0.5 && lum < 0.45){
    float layer = floor((code - 1.0)/4.0);
    float speed = floor(300.0 + 600.0*h21(cell + 3.7));
    float sw = 0.5 + 0.5*sin(uTime*(6.2831853*speed/3600.0) + h21(cell + 1.1)*6.2831853);
    g = uRamp + mod(code - 1.0, 4.0); mode = 3.0;
    shade = (layer < 0.5 ? 0.30 : (layer < 1.5 ? 0.55 : 1.0)) * smoothstep(0.04, 0.45, sw);
  }
  color = vec4(shade, clamp(s.g, 0.0, 1.0), g/255.0, mode/8.0);
}`;

// Renkler sitenin açık rengi ve lime'ı. Hedef doku sRGB, sonuç doğrusal renge çevrilir; üs 2.2 değil 1.9,
// çünkü ekran küçülünce ince karakterler soluyor.
const GLYPH = `${COMMON}
const vec3 DARK = vec3(0.10);
const vec3 INK = vec3(0.953, 0.945, 0.925);
const vec3 LIME = vec3(0.839, 1.0, 0.247);
uniform float uCount;
uniform sampler2D uCells, uAtlas;
void main(){
  vec2 at = vec2(gl_FragCoord.x, RES.y - gl_FragCoord.y) / CELL;
  vec2 cell = clamp(floor(at), vec2(0.0), GRID - 1.0), inCell = fract(at);
  vec4 s = texture(uCells, vec2(cell.x + 0.5, GRID.y - cell.y - 0.5)/GRID);
  float g = floor(s.b*255.0 + 0.5), mode = floor(s.a*8.0 + 0.5);
  vec3 col = mix(mix(DARK, INK, s.r), LIME*1.25, s.g)*1.2;
  if(mode > 2.5) col = INK * s.r;
  else if(mode > 1.5) col = LIME*1.4;
  else if(mode > 0.5) col *= 1.25;
  col *= texture(uAtlas, vec2((g + 0.03 + 0.94*inCell.x)/uCount, 0.03 + 0.94*inCell.y)).a;
  color = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.9)), 1.0);
}`;

/** Karakterleri yan yana çizer; dolgu karakterleri kapladıkları alana göre açıktan koyuya sıralanır. */
function drawAtlas() {
  const [w, h] = [21, 40]; // hücrenin yaklaşık iki katı
  const canvas = document.createElement("canvas");
  canvas.width = (RAMP.length + SIGNS.length) * w;
  canvas.height = h;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  c.font = `700 ${Math.round(h * 0.82)}px ${FONT}`;
  c.textAlign = "center";
  c.fillStyle = "#fff";
  const put = (sign, i) => c.fillText(sign, i * w + w / 2, h * 0.78);
  RAMP.forEach(put);
  const ink = (i) => {
    const { data } = c.getImageData(i * w, 0, w, h);
    let sum = 0;
    for (let n = 3; n < data.length; n += 4) sum += data[n];
    return sum;
  };
  const weights = new Map(RAMP.map((sign, i) => [sign, ink(i)]));
  c.clearRect(0, 0, canvas.width, h);
  [...RAMP]
    .sort((a, b) => weights.get(a) - weights.get(b))
    .concat(SIGNS)
    .forEach(put);
  return canvas;
}

/**
 * Gezegeni kurar. Shader'lar arka planda derlenir, bu sırada laptop dönmeye devam eder.
 * @param {import("three").WebGLRenderer} renderer
 * @param {{ pause: () => Promise<void>, settled: () => Promise<void> }} steps `pause` ağır adımların arasında
 *   tarayıcıya nefes aldırır, `settled` ekran kartının işini bitirmesini bekler
 */
export async function createPlanet(renderer, { pause, settled }) {
  const cells = () =>
    new WebGLRenderTarget(COLS, ROWS, {
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      depthBuffer: false,
    });
  const samples = JITTER.map(cells);
  const resolved = cells();
  const picture = new WebGLRenderTarget(WIDTH, HEIGHT, {
    minFilter: LinearMipmapLinearFilter, // laptop yan dönünce ve uzaktan karakterler titremesin
    generateMipmaps: true,
    anisotropy: 8,
    colorSpace: SRGBColorSpace,
    depthBuffer: false,
  });

  await pause();
  const atlas = new CanvasTexture(drawAtlas());
  atlas.flipY = false;
  atlas.generateMipmaps = false;
  atlas.minFilter = LinearFilter;

  // Bütün hedefi örten tek üçgen
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
  );
  const camera = new Camera();
  const pass = (fragmentShader, values) => {
    const uniforms = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value }]));
    const material = new RawShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader,
      uniforms,
      glslVersion: GLSL3,
      blending: NoBlending, // alfa kanalı saydamlık değil veri taşır
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    return { mesh, uniforms };
  };
  const scene = pass(SCENE, {
    uTime: 0,
    uSpin: 0,
    uTilt: 0,
    uBoot: 0,
    uJitter: new Vector2(),
    uOctaves: 6,
    uThree: 3,
  });
  const resolve = pass(RESOLVE, {
    uTime: 0,
    uRamp: RAMP.length,
    ...Object.fromEntries(samples.map(({ texture }, i) => [`uS${i}`, texture])),
  });
  const glyph = pass(GLYPH, {
    uCount: RAMP.length + SIGNS.length,
    uCells: resolved.texture,
    uAtlas: atlas,
  });

  const draw = ({ mesh }, target) => {
    renderer.setRenderTarget(target);
    renderer.render(mesh, camera);
  };
  function dispose() {
    for (const target of [...samples, resolved, picture]) target.dispose();
    for (const { mesh } of [scene, resolve, glyph]) mesh.material.dispose();
    atlas.dispose();
    geometry.dispose();
  }

  try {
    for (const [step, target] of [
      [scene, samples[0]],
      [resolve, resolved],
      [glyph, picture],
    ]) {
      await pause();
      await renderer.compileAsync(step.mesh, camera);
      // İlk çizim ayrıca hazırlık ister; bitmeden yeni iş verilirse sayfa onu beklerken donar
      draw(step, target);
      renderer.setRenderTarget(null);
      await settled();
    }
  } catch (error) {
    dispose();
    throw error;
  }

  let clock = 0;
  let boot = 0;
  let due = 0;
  let slot = 0;
  let held = false;
  const spin = createTurn(FIRST_SPIN, { drift: SPIN });
  const tilt = createTurn(0, { limit: MAX_TILT });

  function drawSample() {
    const { uTime, uSpin, uTilt, uBoot, uJitter } = scene.uniforms;
    uTime.value = clock;
    uSpin.value = spin.angle;
    uTilt.value = tilt.angle;
    uBoot.value = boot;
    uJitter.value.fromArray(JITTER[slot]);
    draw(scene, samples[slot]);
    slot = (slot + 1) % samples.length;
  }
  // Görüntü 4 örneğin ortalamasıdır: hızlı dönerken hepsi yenilenmezse eski kareler iz bırakır
  function drawSamples() {
    for (let i = 0; i < samples.length; i++) drawSample();
  }
  function drawPicture() {
    resolve.uniforms.uTime.value = clock;
    draw(resolve, resolved);
    draw(glyph, picture);
    renderer.setRenderTarget(null);
  }

  return {
    texture: picture.texture,

    /** Gezegen ortadan dışarı doğru yeniden açılır; önceki açılıştan görüntü kalmaz. `still`: açılmış olarak durur. */
    restart(still) {
      boot = still ? OPENING : 0;
      due = 0;
      drawSamples();
      drawPicture();
    },

    /** Ziyaretçi tuttu ya da bıraktı. */
    hold(on) {
      held = on;
    },

    /** Elle çevirir (radyan): `yaw` sağa, `pitch` aşağı. */
    turn(yaw, pitch) {
      spin.add(yaw);
      tilt.add(pitch);
    },

    /**
     * Süreyi ilerletir, sırası geldiyse yeni kareyi çizer.
     * @param {boolean} still Hareket kapalı: yalnızca elle çevrilince çizilir
     * @returns {boolean} Elle verilen dönüş sürüyor mu
     */
    advance(dt, still) {
      const spinning = spin.step(dt, held, still);
      const tilting = tilt.step(dt, held, still);
      const turning = spinning || tilting;
      if (still && !turning) return false;
      if (!still) {
        clock += dt;
        boot = Math.min(OPENING, boot + (dt * OPENING) / OPENING_SECONDS);
      }
      const frame = turning ? TURNING_FRAME : FRAME;
      due += dt;
      if (due < frame && !still) return turning;
      due %= frame;
      if (turning) drawSamples();
      else drawSample();
      drawPicture();
      return turning;
    },

    dispose,
  };
}
