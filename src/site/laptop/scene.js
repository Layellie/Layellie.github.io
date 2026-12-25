// Hero laptopunun sahnesi: dönüş, sürükleme ve çizim döngüsü. Three.js yalnızca bu dosyadan
// ve model.js'ten gelir; HeroLaptop.jsx burayı dinamik import eder, ilk JS paketine girmez.
import {
  BoxGeometry,
  CanvasTexture,
  DirectionalLight,
  Group,
  MathUtils,
  Mesh,
  NeutralToneMapping,
  PMREMGenerator,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { bootPose, closingPose, fitScale, laptopPoses, lidZoom, smooth } from "./fit.js";
import { OPEN_ANGLE, createLaptop, createStudio } from "./model.js";
import { BOOT_SECONDS, createGlass, tickerRow } from "./glass.js";
import { createIdleClock } from "./idle.js";
import { createQualityGovernor } from "./quality.js";
import { createScreen } from "./screen.js";

const TAU = Math.PI * 2;
const REST = -0.42; // dururken ziyaretçiye baktığı açı
const MAX_SCALE = 1.2;
const HOLD = 3; // terminalden ya da içeriden dönünce ekranı kaç saniye dönük tutar
const BOOT_HOLD = 0.6; // açılıştan sonra dönmeye başlamadan önceki bekleme
const BOOT_AT = 1.3; // ekranda logonun belirdiği an
const DRAG_THRESHOLD = 6;
const CLOSE_FROM = 0.05; // sayfa kaç ekran boyu kayınca kapak kapanmaya başlar
const CLOSE_TO = 0.45; // ve tamamen kapanmış olur
const CLOSE_SECONDS = 1.8; // ne kadar hızlı kaydırılırsa kaydırılsın kapak bundan çabuk açılıp kapanmaz
const ENTER_SECONDS = 1.4; // tıklayınca ekrana girme (ve çıkma) süresi
const PAINT_SECONDS = 0.9; // seçilen ışık rengine geçiş süresi
const SPIN_KICK = 7; // "döndür" komutunun verdiği ilk hız (radyan/sn), sonra normal dönüşe yavaşlar
// Terminal bölümünde: kamera ekrana dik bakar, ekran tam bir dikdörtgen görünür. Uzaklık perspektifi belirler.
const STAGE_DISTANCE = 20;
const STAGE_OPEN = 0.5; // laptopun üstü pencerenin bu kadarına çıkınca kapak açılır
const STAGE_CLOSE = 0.55; // sayfa ilerleyip laptopun yalnızca bu kadarı kalınca kapanır
const TURN_SECONDS = 2; // "döndür" komutunun orada attırdığı tam tur
const TURN_DIP = 0.36; // dönerken köşeler kameraya yaklaşır; kesilmesin diye laptop bu kadar geri çekilir
const SAVER_IN = 0.8; // ekran koruyucunun belirme ve dokununca sönme süresi
const SAVER_OUT = 0.35;
const SAVER_OUT_STAGED = 1; // terminal önce üstünü örter, altından laptopun ekranı görünmesin
const FOV = 26;
const PIXEL_RATIO = 2;
const MAX_PIXELS = 2.4e6; // geniş monitörde çizim yükü sınırı: üstüne çıkınca oran 2x'ten aşağı iner

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const mix = (a, b, k) => a + (b - a) * k;
// `goal` açısının `yaw`a en yakın tam turu
const nearestTurn = (yaw, goal) => Math.round((yaw - goal) / TAU) * TAU + goal;

// Kurulumu parçalara böler: aralarda tarayıcı kaydırma ve tıklamaya cevap verebilir. Safari'de scheduler yok.
const nextTask = () => globalThis.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve));

/** Sık çağrılabilen mola: son moladan beri `SLICE_MS` geçmediyse beklemeden döner. */
const SLICE_MS = 8; // yavaş telefon bunu ~4 katı sürede yapar, yine de takılma sayılan 50 ms'nin altında kalır
function createPause() {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < SLICE_MS) return;
    await nextTask();
    since = performance.now();
  };
}

/** Ekran kartı sıradaki işini bitirene kadar sayfayı dondurmadan bekler. Beklenmezse bir sonraki sorgu dondurur. */
function gpuDone(renderer) {
  const gl = renderer.getContext();
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!sync) return Promise.resolve(); // GPU bağlamı kaybolmuş
  gl.flush();
  return new Promise((resolve) => {
    const check = () => {
      if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(check, 4);
      gl.deleteSync(sync);
      resolve();
    };
    setTimeout(check);
  });
}

async function loadImage(src) {
  if (!src) return null;
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// Font ve görseller hazır olmadan canvas'a çizilirse eksik çıkar. Biri gelmezse laptop
// yine açılır; eksik olan konsola düşer.
async function loadAssets(avatarPath) {
  const results = await Promise.allSettled([
    loadImage(avatarPath),
    document.fonts.load('600 40px "Clash Display"'),
    document.fonts.load('400 40px "General Sans"'),
    document.fonts.load('500 40px "General Sans"'),
  ]);
  for (const r of results) {
    if (r.status === "rejected") console.warn("Laptop ekranı için bir varlık yüklenemedi:", r.reason);
  }
  return { avatar: results[0].value ?? null };
}

/**
 * Laptopu `host` içine kurar.
 * @param {{ card: object, motion: boolean, avatarPath?: string,
 *   signal: AbortSignal, onSelect: () => void, onLost: () => void }} options
 *   `onSelect`: laptopa tıklanınca, `onLost`: GPU bağlamı kaybolursa çağrılır.
 * @returns {Promise<{ setCard(card): void, setMotion(on: boolean): void,
 *   enter(onInside: (from: { left: number, top: number, width: number } | null) => void): boolean,
 *   prepareLeave(): { left: number, top: number, width: number } | null, leave(): void, dispose(): void } | null>}
 *   Kurulum bitmeden `signal` iptal edilirse null.
 */
// Stüdyonun yansıma haritası. PMREMGenerator üç ağır shader'ını derleyip hemen kullanır ve sayfayı o sürede
// dondurur (ölçülen 170-290 ms). Burada ilk tur boş sahneyle yalnızca o shader'ları toplar, tarayıcı onları
// stüdyonunkiyle birlikte arka planda derler, harita ikinci turda hazır programlarla çizilir.
async function studioReflections(renderer, studio, pause) {
  await pause();
  const pmrem = new PMREMGenerator(renderer);
  const BLUR = 0.03;
  const maps = pmrem._cubeMapGenerator; // three'nin iç alanı; sürüm değişip kaybolursa harita bekleyerek çizilir
  if (typeof maps?.render === "function") {
    const box = new BoxGeometry();
    const shaders = new Map();
    maps.render = (target, lod, material) => shaders.set(material, new Mesh(box, material));
    const draft = pmrem.fromScene(new Scene(), BLUR);
    delete maps.render;
    const camera = new PerspectiveCamera();
    const compiled = [];
    for (const part of [...shaders.values(), studio]) {
      await pause();
      renderer.setRenderTarget(draft); // program hedefin renk uzayına göre derlenir
      compiled.push(renderer.compileAsync(part, camera));
      renderer.setRenderTarget(null);
    }
    await Promise.all(compiled);
    await pause();
    // Stüdyonun ilk çizimi pahalıdır, haritanınkinden ayrı parçada yapılır
    renderer.setRenderTarget(draft);
    renderer.render(studio, camera);
    renderer.setRenderTarget(null);
    draft.dispose();
    box.dispose();
  }
  await nextTask();
  const environment = pmrem.fromScene(studio, BLUR);
  pmrem.dispose();
  return environment;
}

export async function mountLaptop(host, options) {
  const assets = await loadAssets(options.avatarPath);
  if (options.signal.aborted) return null;

  // Bağlam burada açılır: three.js açamayınca konsola hata yazıyor, oysa kart göstermek beklenen durum
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    // Ekran kartı yoksa (yazılımla çizim) sayfayı yavaşlatmaktansa normal kart kalsın
    failIfMajorPerformanceCaveat: true,
  });
  if (!context) throw new Error("Ekran kartı 3D çizime izin vermiyor");
  const renderer = new WebGLRenderer({ canvas, context });
  try {
    return await buildLaptop(host, renderer, assets, options);
  } catch (error) {
    // Kurulum yarıda kalırsa ekran kartındaki yeri boşalsın
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
}

async function buildLaptop(host, renderer, assets, { card, motion, signal, onSelect, onLost }) {
  renderer.toneMapping = NeutralToneMapping;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "hero-laptop-layer hero-laptop-canvas";

  await nextTask();
  const pause = createPause();
  const scene = new Scene();
  const studio = createStudio();
  const environment = await studioReflections(renderer, studio, pause);
  scene.environment = environment.texture;
  await gpuDone(renderer);
  const keyLight = new DirectionalLight(0xffffff, 0.7);
  keyLight.position.set(-2.5, 5, 4);
  scene.add(keyLight);
  // Önden ve alttan dolgu: laptop arkasını dönünce geriye yatık kapak karanlıkta kalmasın
  const lidLight = new DirectionalLight(0xffffff, 0.9);
  lidLight.position.set(2.5, -1.6, 6);
  scene.add(lidLight);

  await nextTask();
  const screen = createScreen(assets);
  const screenTexture = new CanvasTexture(screen.canvas);
  screenTexture.colorSpace = SRGBColorSpace;
  screenTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  await pause();
  screen.drawCard(card);
  await pause();
  screen.drawTicker(card);
  await pause();
  const glass = createGlass(screen);
  glass.setCard(card);
  glass.poseBoot(0);

  await nextTask();
  const laptop = await createLaptop(screenTexture, glass.group, card.title, pause);
  laptop.root.position.set(0, -0.6, 0.45); // dönüş ekseni, dönerken iki yana en az taşan yerden geçsin
  const rig = new Group();
  rig.add(laptop.root);
  scene.add(rig);

  const camera = new PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.set(0, 2.3, 8.8);
  camera.lookAt(0, 0, 0);
  const home = { position: camera.position.clone(), quaternion: camera.quaternion.clone() };

  // Shader'lar ilk karede derlenseydi sayfa o sırada donardı; burada arka planda derlenir
  const meshes = [];
  scene.traverse((node) => node.isMesh && meshes.push({ node, visible: node.visible }));
  const compiled = [];
  for (const { node } of meshes) {
    await pause();
    compiled.push(renderer.compileAsync(node, camera, scene));
  }
  await Promise.all(compiled);
  // Dokular ve geometri de ilk karede değil burada, tek tek ekran kartına gider: dönüş takılarak başlamasın
  for (const map of new Set(meshes.map(({ node }) => node.material.map))) {
    if (!map || signal.aborted) continue;
    renderer.initTexture(map);
    await gpuDone(renderer);
  }
  for (const { node } of meshes) node.visible = false;
  for (const { node } of meshes) {
    if (signal.aborted) break;
    node.visible = true;
    renderer.render(scene, camera);
    node.visible = false;
    await pause();
  }
  for (const { node, visible } of meshes) node.visible = visible;

  let clock = 0;
  let lightClock = 0;
  let booting = true;
  let tickerClock = 0; // alt satırın süresi
  let yaw = -Math.PI;
  let spin = 0;
  let hold = 0;
  let open = 0;
  let fit = 1; // laptopun canvas'a sığan ölçeği, resize() belirler
  let screenDirty = false;
  const governor = createQualityGovernor();
  let quality = 1;
  let visible = true;
  let frame = 0;
  let last = 0;
  let closeGoal = 0; // kaydırmanın istediği kapanma, 0..1
  let closeT = 0; // o hedefe süreye bağlı ilerler
  let closing = 0; // closeT'nin yumuşatılmış hali
  let entering = null; // ekrana girme animasyonu sürerken dolu
  let titleAway = false; // ad şu an içerideki sayfada mı
  let painting = 0; // ışık rengi geçişinin kalan süresi
  let lidShut = false; // kapak komutla kapatıldı mı
  let stage = null; // terminal bölümündeki yer: { box, screen, onChange, watcher }
  let staged = false; // laptop şu an orada mı
  let turn = 1; // oradaki tam turun ilerlemesi, 1: dönmüyor
  let glow = 0; // kapanan kapaktaki logonun ışığı
  let planet = null; // ekran koruyucu: ziyaretçi bir süre dokunmayınca ya da terminalden isteyince indirilir
  let planetReady = null; // hazırlığın sonucu (Promise); istenmediyse null
  let planetKept = false; // terminalden açıldı: dokununca kapanmaz
  let paintSaver = () => {}; // görünürlüğünü ekrana uygular
  let saverOn = false;
  let saver = 0; // o anki görünürlüğü, 0..1
  let disposed = false;
  const idle = createIdleClock(() => {
    saverOn = false;
  });

  // Hareket kapalıyken ve her şey yerine oturmuşken yeni kare istenmez: GPU boşta kalır.
  function wake() {
    if (frame || !visible) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  }

  function finishBoot() {
    booting = false;
    open = 1;
    glass.finishBoot();
  }

  // ---------- Ziyaretçi dokunmayınca ekranda ASCII gezegen döner ----------
  async function createSaver() {
    try {
      const { createPlanet } = await import("./planet.js");
      if (disposed) return false;
      const made = await createPlanet(renderer, { pause: createPause(), settled: () => gpuDone(renderer) });
      if (disposed) {
        made.dispose();
        return false;
      }
      paintSaver = glass.addSaver(made.texture);
      paintSaver(0);
      planet = made;
      wake();
      return true;
    } catch (error) {
      // Gezegen olmadan laptop eskisi gibi dönmeye devam eder. Laptop kaldırıldıysa hata beklenir
      if (!disposed) console.warn("Ekran koruyucu açılamadı:", error);
      return false;
    }
  }
  const preparePlanet = () => (planetReady ??= createSaver());
  /** Bir kare ilerletir. Görünürlüğü değişiyorsa ya da gezegen elle dönüyorsa true: yeni kare gerekir. */
  function stepSaver(dt) {
    const open = !booting && !entering && closeT === 0 && closeGoal === 0;
    if (open && planetKept) {
      idle.reset();
      saverOn = Boolean(planet) && turn === 1;
    } else if (open && motion && !staged && !drag) {
      // Kendiliğinden yalnızca hero'da, laptop kendi halinde dönerken açılır
      const { prepare, show } = idle.step(dt);
      if (prepare) void preparePlanet();
      // Açılışı görülsün diye ekranın ziyaretçiye dönmesini bekler
      if (show && planet && Math.cos(yaw - REST) > 0.8) saverOn = true;
    } else {
      idle.reset();
      saverOn = false;
    }
    if (!planet) return false;
    if (saverOn && saver === 0) {
      planet.restart(!motion);
      if (staged) saver = 1; // terminal henüz üstünde, söndükçe altından görünür
    }
    const goal = saverOn ? 1 : 0;
    const out = staged ? SAVER_OUT_STAGED : SAVER_OUT;
    saver = clamp01(saver + (saverOn ? dt / SAVER_IN : -dt / out));
    paintSaver(smooth(saver));
    if (saver === 0) return false;
    // Arkası dönükken boşuna çizilmez
    const turning = Math.cos(yaw) > -0.25 && planet.advance(dt, !motion);
    return motion || turning || saver !== goal;
  }

  /**
   * Terminalden: gezegeni beklemeden açar ve açık tutar, ya da kapatır.
   * @returns {Promise<boolean>} Açılamadıysa false
   */
  async function setPlanet(on) {
    planetKept = on;
    if (!on) {
      saverOn = false;
      report();
      wake();
      return true;
    }
    // Gezegen kapalı kapağın arkasında kalmasın: kapak açılır, laptop ekranın ortasına gelir
    lidShut = false;
    if (staged && lidGoal() === 1) stage.box.scrollIntoView({ block: "center" });
    onScroll();
    wake();
    const retry = Boolean(planetReady); // kendiliğinden hazırlanırken inememiş olabilir
    let made = await preparePlanet();
    if (!made && retry && !disposed) {
      planetReady = null;
      made = await preparePlanet();
    }
    if (made || disposed) return true;
    planetReady = null; // komut tekrar yazılınca yeniden denensin
    planetKept = false;
    return false;
  }

  function tick(now) {
    frame = 0;
    // Ekrana girerken canvas pencere boyundadır, oradaki hız kalite kararına karışmasın
    const change = last && !entering && document.hasFocus() ? governor.sample(now - last) : null;
    if (change) {
      quality = change;
      setResolution(canvas.clientWidth, canvas.clientHeight);
    }
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    let busy = motion;
    if (closeT !== closeGoal && !entering) {
      const step = dt / CLOSE_SECONDS;
      setClosing(closeT + Math.min(step, Math.max(-step, closeGoal - closeT)));
    }
    let lidOpen = 1 - closing;

    if (entering) {
      lidOpen = stepEnter(dt);
      busy = !entering || entering.direction < 0 || entering.t < 1; // içerideyken çizim durur
    } else if (booting) {
      // Kapalı ve arkası dönük başlar, dönerken kapağı açılır, sonra ekranda logo oynar
      clock += dt;
      ({ yaw, open } = bootPose(clock, REST));
      glass.poseBoot(Math.max(0, clock - BOOT_AT));
      if (clock - BOOT_AT > BOOT_SECONDS) {
        finishBoot();
        hold = BOOT_HOLD;
      }
    } else if (staged) {
      turn = Math.min(1, turn + dt / TURN_SECONDS);
      yaw = turn < 1 ? TAU * smooth(turn) : 0;
      if (turn < 1) busy = true;
    } else if (drag) {
      busy = false; // açıyı pointermove belirler
    } else if (hold > 0 || closing > 0 || closeGoal > 0 || !motion) {
      // En yakın yönden ziyaretçiye dönüp orada bekler; sayfa kayarken tam öne döner
      hold = closing > 0 || closeGoal > 0 ? 1 : Math.max(0, hold - dt);
      spin = 0;
      const goal = nearestTurn(yaw, mix(REST, 0, closing));
      if (Math.abs(goal - yaw) < 0.0005) yaw = goal;
      else {
        yaw += (goal - yaw) * (1 - Math.exp(-dt * 5));
        busy = true;
      }
    } else {
      // Sürekli dönüş: ekran görünürken yavaş, arkası dönükken hızlı
      const cruise = 0.2 + (0.62 * (1 - Math.cos(yaw - REST))) / 2;
      spin += (cruise - spin) * (1 - Math.exp(-dt * 1.8));
      yaw += spin * dt;
    }

    if (closeT !== closeGoal && !entering) busy = true;
    if (stepSaver(dt)) busy = true;

    // Klavye ışığı kapakla birlikte yanar; "durdur" ışığı da o anki renginde dondurur
    if (motion) lightClock += dt;
    // Alt satır: son commit varsa sırayla görünür, "durdur" onu da durdurur
    if (motion && !booting && card.commit) tickerClock += dt;
    glass.rollTicker(card.commit ? tickerRow(tickerClock) : 0);
    painting = Math.max(0, painting - dt);
    if (painting > 0) busy = true;
    laptop.setKeyboardLight(lightClock, open * lidOpen, painting > 0 ? 1 - Math.exp(-dt * 6) : 1);
    laptop.lid.rotation.x = -OPEN_ANGLE * open * lidOpen;
    laptop.faceLogo(Math.cos(yaw) > 0.3);
    laptop.setFloorOpacity(open * lidOpen);
    rig.rotation.y = yaw;
    rig.scale.setScalar(fit * lidZoom(open * lidOpen) * (1 - TURN_DIP * Math.sin(Math.PI * turn)));
    // Terminalden aşağı inilince kapak kapanır, ardından logo yanar
    const glowGoal = staged && closeT === 1 ? 1 : 0;
    glow = Math.abs(glowGoal - glow) < 0.01 ? glowGoal : glow + (glowGoal - glow) * (1 - Math.exp(-dt * 3));
    if (glow !== glowGoal) busy = true;
    laptop.setLogoGlow(glow);
    const { tilt, lift } = closingPose(lidOpen);
    rig.rotation.x = tilt;
    rig.position.y = lift;
    // Ekran arkaya bakıyorsa doku yüklemesini ertele
    if (screenDirty && Math.cos(yaw) > -0.25) {
      screen.drawCard(card);
      screenTexture.needsUpdate = true;
      screenDirty = false;
    }
    if (entering?.onInside && entering.t === 1) {
      // Vardık: ad, içerideki üst bara uçacak olan yazıya devredilir
      const { onInside } = entering;
      entering.onInside = null; // içerideyken kart değişince de kare çizilir, orada yeniden çağrılmasın
      const from = titleSpot();
      titleAway = Boolean(from);
      glass.showTitle(!titleAway);
      onInside(from);
    }
    renderer.render(scene, camera);
    report();
    if (busy && visible) frame = requestAnimationFrame(tick);
  }

  // Laptopu `angle` açısında, kapağı tam açık durdurur; kamera hesapları bu duruşa göredir
  function poseOpen(angle, scale) {
    rig.rotation.set(0, angle, 0);
    rig.position.y = 0;
    rig.scale.setScalar(scale);
    laptop.lid.rotation.x = -OPEN_ANGLE;
    rig.updateMatrixWorld(true);
  }
  // Ekranın ortası ve baktığı yön
  const screenPlane = () => ({
    center: laptop.display.getWorldPosition(new Vector3()),
    normal: new Vector3(0, -1, 0).transformDirection(laptop.display.matrixWorld),
  });

  // ---------- Tıklayınca kamera ekranın içine girer ----------
  // Canvas bütün pencereye yayılır; `setViewOffset` sayesinde laptop yerinden oynamaz.
  function frameWindow() {
    canvas.classList.add("is-entering");
    if (canvas.parentNode !== document.body) document.body.append(canvas);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    setResolution(width, height);
    const slot = host.querySelector(".hero-laptop-glow").getBoundingClientRect(); // canvas'ın sayfadaki yeri

    // Kameranın varacağı yer: laptop düz bakarken, ekranın pencereyi iki yönde de kapladığı uzaklık
    const { center, normal } = screenPlane();
    camera.aspect = slot.width / slot.height; // pencere içerideyken boyut değiştirdiyse eskimiştir
    const unit = (2 * Math.tan((camera.fov * Math.PI) / 360)) / slot.height; // 1 px'in 1 birim uzaktaki boyu
    const size = laptop.displaySize;
    const distance = (0.96 * rig.scale.x * Math.min(size.width / width, size.height / height)) / unit;
    const target = camera.clone();
    target.position.copy(center).addScaledVector(normal, distance);
    target.lookAt(center);
    return { slot, width, height, target };
  }

  /**
   * Kamera ekranı doldurana kadar yaklaşır, varınca `onInside(from)` çağrılır: `from` adın penceredeki
   * yeridir, ad oradan sonra sayfada çizilir. `leave()` geri çıkarır.
   * @returns {boolean} Başlatılamadıysa false
   */
  function enter(onInside) {
    if (entering || booting || staged || !motion || closing > 0.5) return false;
    const goal = nearestTurn(yaw, 0);
    planetKept = false;
    poseOpen(goal, fit);
    resizeObserver.disconnect();
    entering = { t: 0, direction: 1, yaw, goal, lid: 1 - closing, onInside, ...frameWindow() };
    wake();
    return true;
  }

  // Adın o an penceredeki yeri
  function titleSpot() {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    return glass.titleRect(camera, entering.width, entering.height);
  }

  /**
   * Çıkmadan önce ekranı, adın yeri boş olarak hazırlar. Sayfadaki ad oraya uçar, varınca `leave()` çağrılır.
   * @returns Adın ekrandaki yeri; içeride değilse veya ad sayfaya verilmemişse null
   */
  function prepareLeave() {
    if (!entering || entering.t < 1 || !titleAway) return null;
    setClosing(0);
    // Pencere içerideyken boyut değiştirmiş olabilir
    Object.assign(entering, { yaw: entering.goal, lid: 1 }, frameWindow());
    stepEnter(0);
    const spot = titleSpot();
    renderer.render(scene, camera);
    return spot;
  }

  function leave() {
    if (!entering || entering.direction < 0) return;
    setClosing(0);
    titleAway = false;
    glass.showTitle(true);
    Object.assign(entering, { direction: -1, yaw: entering.goal, lid: 1 }, frameWindow());
    wake();
  }

  // Bir kare ilerletir, kapağın açıklığını döndürür
  function stepEnter(dt) {
    const { slot, width, height, target, direction } = entering;
    entering.t = clamp01(entering.t + (direction * dt) / ENTER_SECONDS);
    yaw = mix(entering.yaw, entering.goal, smooth(clamp01(entering.t / 0.65)));
    const k = smooth(clamp01((entering.t - 0.12) / 0.88));
    camera.position.lerpVectors(home.position, target.position, k);
    camera.quaternion.slerpQuaternions(home.quaternion, target.quaternion, k);
    camera.setViewOffset(
      slot.width,
      slot.height,
      mix(-slot.left, (slot.width - width) / 2, k),
      mix(-slot.top, (slot.height - height) / 2, k),
      width,
      height,
    );
    const lidOpen = mix(entering.lid, 1, k);
    if (direction < 0 && entering.t === 0) returnToPage();
    return lidOpen;
  }

  function returnToPage() {
    canvas.classList.remove("is-entering");
    host.append(canvas);
    camera.position.copy(home.position);
    camera.quaternion.copy(home.quaternion);
    camera.clearViewOffset();
    entering = null;
    hold = HOLD;
    onScroll();
    resize();
    resizeObserver.observe(canvas);
  }

  // ---------- Sayfa kaydıkça kapak kapanır ----------
  function setClosing(t) {
    closeT = t;
    closing = smooth(t);
  }
  function lidGoal() {
    if (lidShut) return 1;
    if (!motion) return 0;
    if (staged) {
      const { top, bottom, height } = stage.box.getBoundingClientRect();
      return top > window.innerHeight * STAGE_OPEN || bottom < height * STAGE_CLOSE ? 1 : 0;
    }
    return clamp01((window.scrollY / window.innerHeight - CLOSE_FROM) / (CLOSE_TO - CLOSE_FROM));
  }
  function onScroll() {
    closeGoal = lidGoal();
    // Laptop ekranda değilken beklemeden yerine geçer; görünürken tick() süreye yayar
    if (!visible) setClosing(closeGoal);
    else if (closeT !== closeGoal) wake();
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  // ---------- Terminal bölümünde laptop sabit durur, ekranında sayfanın terminali açılır ----------
  /**
   * Terminalin yerini tanıtır. `box` yaklaşınca laptop oraya, hero yaklaşınca yerine geçer.
   * `screen`: laptopun ekranının tam üstüne oturacağı öğe. `onChange({ shown, shut, planet })`: ekran düz ve
   * açık mı, kapağı ziyaretçi mi kapattı, ekranda gezegen mi var.
   * @returns {() => void} Yeri kaldırır
   */
  function attachStage(box, screenBox, onChange) {
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) if (isIntersecting) moveCanvas(target === box);
      },
      { rootMargin: "50% 0px" },
    );
    const place = { box, screen: screenBox, onChange, watcher, told: "" };
    stage = place;
    watcher.observe(box);
    watcher.observe(host);
    return () => {
      watcher.disconnect();
      if (stage !== place) return;
      moveCanvas(false);
      stage = null;
    };
  }

  function moveCanvas(toStage) {
    if (staged === toStage || entering) return;
    if (booting) finishBoot();
    planetKept = false;
    saverOn = false;
    saver = 0;
    paintSaver(0);
    staged = toStage;
    (toStage ? stage.box : host).append(canvas);
    turn = 1;
    spin = 0;
    hold = HOLD;
    yaw = toStage ? 0 : REST;
    if (!toStage) {
      camera.position.copy(home.position);
      camera.quaternion.copy(home.quaternion);
      camera.fov = FOV;
      camera.clearViewOffset();
    }
    closeGoal = lidGoal();
    setClosing(closeGoal); // yer değiştirirken kapak animasyonu oynamaz
    resize();
    report();
  }

  // Kamerayı, laptopun ekranı `stage.screen` ile birebir örtüşecek şekilde kurar
  function frameStage(w, h) {
    const canvasBox = canvas.getBoundingClientRect();
    const spot = stage.screen.getBoundingClientRect();
    fit = 1;
    poseOpen(0, fit);
    const { center, normal } = screenPlane();
    camera.position.copy(center).addScaledVector(normal, STAGE_DISTANCE);
    camera.lookAt(center);
    const focal = (spot.width / laptop.displaySize.width) * STAGE_DISTANCE; // px
    camera.fov = MathUtils.radToDeg(2 * Math.atan(h / 2 / focal));
    camera.aspect = w / h;
    const x = spot.left + spot.width / 2 - canvasBox.left;
    const y = spot.top + spot.height / 2 - canvasBox.top;
    camera.setViewOffset(w, h, w / 2 - x, h / 2 - y, w, h);
    wake();
  }

  // Terminal yalnızca ekran düz ve açıkken görünür; değişince haber verilir
  function report() {
    if (!stage || !staged) return;
    const next = {
      shown: closeT === 0 && closeGoal === 0 && turn === 1,
      shut: lidShut,
      planet: saverOn,
    };
    const told = JSON.stringify(next);
    if (told === stage.told) return;
    stage.told = told;
    stage.onChange(next);
  }

  // ---------- Sürükleyince elle çevrilir ----------
  let drag = null;
  function onDown(e) {
    if (e.button !== 0 || booting || entering) return;
    drag = { id: e.pointerId, x: e.clientX, moved: false };
  }
  function onMove(e) {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) <= DRAG_THRESHOLD) return;
    if (!drag.moved) {
      drag.moved = true;
      canvas.setPointerCapture(e.pointerId);
    }
    yaw += dx * 0.009;
    spin = dx * 0.25;
    hold = 0;
    drag.x = e.clientX;
    wake();
  }
  function onUp(e) {
    if (drag?.id !== e.pointerId) return;
    const clicked = e.type === "pointerup" && !drag.moved;
    drag = null;
    wake();
    if (clicked) onSelect();
  }
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  // ---------- Boyut ve görünürlük ----------
  function setResolution(w, h) {
    // Normal ekranda da 2x çizilir: tarayıcı küçültünce ekrandaki yazılar netleşir
    renderer.setPixelRatio(Math.min(PIXEL_RATIO, Math.sqrt((MAX_PIXELS * quality) / (w * h))));
    renderer.setSize(w, h, false);
  }
  const poses = laptopPoses(REST);
  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h || entering) return;
    setResolution(w, h);
    if (staged) return frameStage(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    fit = fitScale(laptop.corners, poses, camera, MAX_SCALE);
    wake();
  }
  const resizeObserver = new ResizeObserver(resize);

  let inView = true;
  function updateVisibility() {
    visible = inView && !document.hidden;
    if (visible) wake();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      if (!entering) setClosing(closeGoal);
    }
  }
  const viewObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updateVisibility();
  });
  document.addEventListener("visibilitychange", updateVisibility);

  function dispose() {
    visible = false;
    disposed = true;
    idle.dispose();
    planet?.dispose();
    window.removeEventListener("scroll", onScroll);
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    viewObserver.disconnect();
    document.removeEventListener("visibilitychange", updateVisibility);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    canvas.remove();
    stage?.watcher.disconnect();
    stage = null;
    for (const root of [scene, studio]) {
      root.traverse((node) => {
        node.geometry?.dispose();
        node.material?.map?.dispose();
        node.material?.dispose();
      });
    }
    environment.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  function onContextLost() {
    dispose();
    onLost();
  }
  canvas.addEventListener("webglcontextlost", onContextLost);

  if (signal.aborted) {
    dispose();
    return null;
  }
  if (!motion) {
    yaw = REST;
    finishBoot();
  }
  host.append(canvas);
  onScroll();
  setClosing(closeGoal);
  resize();
  resizeObserver.observe(canvas);
  viewObserver.observe(canvas);

  return {
    setCard(next) {
      if (JSON.stringify(next) === JSON.stringify(card)) return; // aynı ekran boşuna yeniden yüklenmesin
      const line = ({ activity, line: text, commit }) => JSON.stringify([activity, text, commit]);
      if (line(next) !== line(card)) {
        screen.drawTicker(next);
        glass.refreshTicker();
      }
      card = next;
      glass.setCard(card);
      if (!booting) glass.showTitle(!titleAway);
      screenDirty = true;
      wake();
    },
    setMotion(on) {
      motion = on;
      if (!on && booting) finishBoot();
      onScroll();
      wake();
    },
    /** Klavyeyi soldan sağa 1-3 renge boyar; null akan renklere döndürür. */
    setLight(hexes) {
      laptop.paintKeyboard(hexes);
      painting = PAINT_SECONDS;
      wake();
    },
    setLid(shut) {
      lidShut = shut;
      onScroll();
      report();
    },
    /** Hızlı bir tur attırır. */
    kick() {
      if (booting || entering) return;
      if (staged) turn = 0;
      else {
        hold = 0;
        spin = SPIN_KICK;
      }
      wake();
    },
    setPlanet,
    /** Gezegeni elle çevirir (radyan). */
    turnPlanet(yaw, pitch) {
      planet?.turn(yaw, pitch);
      wake();
    },
    holdPlanet(on) {
      planet?.hold(on);
      wake();
    },
    /** Son çizilen karenin gerçek değerleri; laptopun içindeki görev yöneticisi gösterir. */
    stats() {
      const gl = renderer.getContext();
      const names = gl.getExtension("WEBGL_debug_renderer_info");
      const { render, memory, programs } = renderer.info;
      return {
        draws: render.calls,
        triangles: render.triangles,
        textures: memory.textures,
        programs: programs.length,
        width: canvas.width,
        height: canvas.height,
        gpu: String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ""),
        planet: Boolean(planet),
      };
    },
    attachStage,
    enter,
    prepareLeave,
    leave,
    dispose,
  };
}
