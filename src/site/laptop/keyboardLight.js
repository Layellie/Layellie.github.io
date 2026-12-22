// Klavyenin 3 bölgeli aydınlatması. Her bölge aynı renk sırasını takip eder ama bir adım
// farkla: sol, orta ve sağ hep farklı renktedir ve birbirinin rengine yumuşakça geçer.
// Üstünden soldan sağa yavaş bir parlaklık dalgası geçer. Kapak açılırken ışık ortadan kenarlara yayılır.
//
// Renk ekran kartında hesaplanır: köşe renklerini her karede yeniden yüklemek kareyi bekletiyordu.
import { BufferAttribute, Color, InstancedBufferAttribute, Vector3 } from "three";

const PALETTE = ["#d6ff3f", "#1fd8e0", "#6a5cff", "#ff3d8b", "#ff8a1f"].map((hex) => new Color(hex));
const STEP_SECONDS = 3.5; // bir renkten sonrakine geçiş süresi
const ZONES = 3;
const BLEND = 0.35; // komşu bölgelerin iç içe geçtiği pay (bölge genişliğine oran)
const WAVE_SECONDS = 6; // parlaklık dalgasının klavyeyi bir kez geçme süresi
const WAVE_DIM = 0.62; // dalganın en karanlık yerindeki parlaklık

const smooth = (v) => v * v * (3 - 2 * v);

/** `zone` bölgesinin `time` saniyedeki rengi `target` içine yazılır. */
export function zoneColor(zone, time, target) {
  const position = time / STEP_SECONDS + zone;
  const index = Math.floor(position);
  return target
    .copy(PALETTE[index % PALETTE.length])
    .lerp(PALETTE[(index + 1) % PALETTE.length], smooth(position - index));
}

/** u: klavyede soldan sağa konum (0..1). Bölge sınırlarında iki rengin karışım oranı. */
export function zoneMix(u) {
  const p = Math.min(Math.max(u, 0), 1) * ZONES;
  const border = Math.round(p); // en yakın bölge sınırı
  if (border > 0 && border < ZONES && Math.abs(p - border) < BLEND) {
    return { from: border - 1, to: border, k: smooth((p - border + BLEND) / (BLEND * 2)) };
  }
  const zone = Math.min(Math.floor(p), ZONES - 1);
  return { from: zone, to: zone, k: 0 };
}

// uKeys: klavyenin (genişlik, derinlik, orta z)'si. `share`: noktanın üç bölgeden aldığı pay, bir kez yazılır.
const DECLARE = /* glsl */ `
uniform vec3 uZones[${ZONES}];
uniform vec3 uKeys;
uniform float uTime;
uniform float uPower;
vec3 keyLight(vec3 at, vec3 share) {
  float u = at.x / uKeys.x + 0.5;
  float v = (at.z - uKeys.z) / uKeys.y + 0.5;
  float crest = 0.5 + 0.5 * cos(6.2831853 * (u + v * 0.22 - uTime / ${WAVE_SECONDS.toFixed(1)})); // v payı dalgayı çapraz yapar
  float lit = smoothstep(0.0, 0.6, uPower * 1.6 - min(1.0, abs(u - 0.5) * 2.0));
  vec3 tint = uZones[0] * share.r + uZones[1] * share.g + uZones[2] * share.b;
  return tint * lit * mix(${WAVE_DIM}, 1.0, crest * crest);
}
`;
const APPLY = /* glsl */ `
vColor.rgb = keyLight(position, color);
`;

// Tuş kapağı. `cap`: noktanın tuştaki yeri (x ve z -1..1, y 0 taban 1 tepe). Tepe parmak gibi hafif oyuk
// aydınlanır; yan yüzler tabandaki LED'den aşağıda parlak, yukarı doğru sönen ışık alır.
const CAP_VERTEX = /* glsl */ `
attribute vec3 cap;
attribute vec3 share;
varying vec3 vCap;
varying vec3 vGlow;
`;
const CAP_FRAGMENT = /* glsl */ `
uniform mat3 normalMatrix;
varying vec3 vCap;
varying vec3 vGlow;
`;
const CAP_NORMAL = /* glsl */ `
float top = smoothstep(0.96, 1.0, vCap.y);
normal = normalize(mix(normal, normalMatrix * vec3(-0.3 * vCap.x, 1.0, -0.34 * vCap.z), top));
`;
const CAP_GLOW = /* glsl */ `
float rise = 1.0 - clamp(vCap.y, 0.0, 1.0);
diffuseColor.rgb *= mix(0.45, 1.0, vCap.y);
totalEmissiveRadiance += vGlow * (rise * rise * 0.85 + 0.035);
`;

/**
 * Klavye ışığıyla renklenen parçaları hazırlar.
 * @param {{ width: number, depth: number, z: number }} keys Klavyenin boyutu ve orta çizgisi
 */
export function createKeyboardLight({ width, depth, z }) {
  const zones = Array.from({ length: ZONES }, () => new Color());
  const next = new Color();
  let painted = null; // ziyaretçinin seçtiği üç renk; null: renkler sırayla akar
  const uniforms = {
    uZones: { value: zones },
    uKeys: { value: new Vector3(width, depth, z) },
    uTime: { value: 0 },
    uPower: { value: 0 },
  };
  const shareAt = (x, target, offset) => {
    const { from, to, k } = zoneMix(x / width + 0.5);
    target[offset + from] += 1 - k;
    target[offset + to] += k;
  };
  return {
    /** Geometriyi ve malzemesini ışığa bağlar. */
    attach(geometry, material) {
      const { position } = geometry.attributes;
      const weights = new Float32Array(position.count * 3);
      for (let i = 0; i < position.count; i++) shareAt(position.getX(i), weights, i * 3);
      geometry.setAttribute("color", new BufferAttribute(weights, 3));
      material.vertexColors = true;
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", `#include <common>\n${DECLARE}`)
          .replace("#include <color_vertex>", `#include <color_vertex>\n${APPLY}`);
      };
      material.customProgramCacheKey = () => "keyboard-light";
    },
    /** Tuş kapaklarının malzemesi: ışığı alttan alır. */
    lightCaps(material) {
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", `#include <common>\n${DECLARE}${CAP_VERTEX}`)
          .replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nvCap = cap;\nvGlow = keyLight(instanceMatrix[3].xyz, share);",
          );
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", `#include <common>\n${CAP_FRAGMENT}`)
          .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${CAP_NORMAL}`)
          .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${CAP_GLOW}`);
      };
      material.customProgramCacheKey = () => "key-cap";
    },
    /** `xs`: aynı boydaki tuşların yatay yerleri. `cap` ve `share` özelliklerini geometriye yazar. */
    prepareCaps(geometry, xs, { w, d, h }) {
      const { position } = geometry.attributes;
      const cap = new Float32Array(position.count * 3);
      for (let i = 0; i < position.count; i++) {
        cap[i * 3] = (position.getX(i) * 2) / w;
        cap[i * 3 + 1] = position.getY(i) / h;
        cap[i * 3 + 2] = (position.getZ(i) * 2) / d;
      }
      geometry.setAttribute("cap", new BufferAttribute(cap, 3));
      const share = new Float32Array(xs.length * 3);
      xs.forEach((x, i) => shareAt(x, share, i * 3));
      geometry.setAttribute("share", new InstancedBufferAttribute(share, 3));
    },
    /** Soldan sağa 1-3 renk seçer (iki renkte orta bölge ikisinin karışımıdır); null akan renklere döner. */
    paint(hexes) {
      const colors = hexes?.map((hex) => new Color(hex));
      const middle = colors?.length === 2 ? colors[0].clone().lerp(colors[1], 0.5) : colors?.[1];
      painted = colors ? [colors[0], middle ?? colors[0], colors.at(-1)] : null;
    },
    /**
     * `power`: kapağın açıklığı; 0'da her yer karanlık, 1'de her yer yanık.
     * `follow`: renklerin hedefe bu çağrıda ne kadar yaklaşacağı, 1 doğrudan geçer.
     */
    set(time, power, follow = 1) {
      zones.forEach((color, zone) => color.lerp(painted?.[zone] ?? zoneColor(zone, time, next), follow));
      uniforms.uTime.value = time % WAVE_SECONDS;
      uniforms.uPower.value = power;
    },
  };
}
