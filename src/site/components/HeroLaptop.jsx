import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { LogIn, Pause, Play } from "lucide-react";
import { useLang } from "../context/LangContext.jsx";
import { whenIdle } from "../lib/browser.js";
import { HERO_SLOT_CLASS } from "../lib/heroLayout.js";
import { publishLaptop } from "../lib/laptopRemote.js";
import { prefersReducedMotion } from "../lib/mediaPreferences.js";

// Three.js'i indirmeye değer mi? WebGL2 yoksa veya ziyaretçi veri tasarrufundaysa hayır.
function canShowLaptop() {
  return typeof WebGL2RenderingContext !== "undefined" && !navigator.connection?.saveData;
}

// Sayfa yüklendikten sonra hero'nun giriş animasyonu bu kadar sürer; 3D kurulum onunla ve ilk çizimle
// yarışmasın. Sayfa çoktan açıksa (ör. #laptop linkinden çıkınca) beklenmez.
const ENTRANCE_MS = 900;
// Dosyası o beklerken iner; ama hero'nun yazısı çizildikten sonra, yoksa yavaş bağlantıda yazıyı geciktirir.
const DOWNLOAD_MS = 400;
const msUntil = (afterLoad) => {
  const loadedAt = performance.getEntriesByType?.("navigation")[0]?.loadEventStart ?? 0;
  return Math.max(0, loadedAt + afterLoad - performance.now());
};

// Laptopun içini açan adres: layellie.dev/#laptop
const LAPTOP_HASH = "#laptop";
const addressIsLaptop = () => window.location.hash === LAPTOP_HASH;

/**
 * Hero'nun sağ kutusu. Sayfa yüklenip tarayıcı boşa çıkınca 3D laptop indirilir; o ana kadar yerinde
 * yalnızca arkasındaki ışık durur. `children` (Discord kartı) laptop açılamayan tarayıcılar içindir.
 * Laptopa girilince sitenin bütün bölümleri LaptopDesktop'ta açılır.
 */
export function HeroLaptop({ card, avatarPath, children }) {
  const { lang } = useLang();
  const hostRef = useRef(null);
  const laptopRef = useRef(null);
  // "waiting": laptop yolda, "ready": sahnede, "card": açılamıyor, Discord kartı gösterilir
  const [view, setView] = useState(() => (canShowLaptop() ? "waiting" : "card"));
  const ready = view === "ready";
  const [LaptopDesktop, setLaptopDesktop] = useState(null);
  // İçerideyken { titleFrom, titleTo }: adın laptop ekranındaki yeri, girişte ve çıkışta
  const [inside, setInside] = useState(null);
  const phaseRef = useRef("page"); // "page" → "entering" → "inside" → "leaving" → "page"
  // Linkle gelindiyse içerisi beklemeden açılır; 3D laptop ancak çıkınca indirilir
  const [direct, setDirect] = useState(addressIsLaptop);
  const pushedRef = useRef(false); // adresi biz mi değiştirdik (geri tuşu sayfaya döner)
  const [motion, setMotion] = useState(() => !prefersReducedMotion());
  const motionRef = useRef(motion);

  // İçerik aynıysa ekran yeniden çizilmesin diye nesne kimliği yerine değeri izlenir.
  const cardKey = JSON.stringify(card);
  const cardRef = useRef(null);
  cardRef.current ??= JSON.parse(cardKey);
  useEffect(() => {
    cardRef.current = JSON.parse(cardKey);
    laptopRef.current?.setCard(cardRef.current);
  }, [cardKey]);

  useEffect(() => {
    motionRef.current = motion;
    laptopRef.current?.setMotion(motion);
  }, [motion]);

  // Terminal laptopu buradan tanır: komut verir ve kendi bölümünde ekranına yerleşir
  useEffect(() => {
    if (view === "card") return undefined;
    const remote = ready && {
      isInside: () => phaseRef.current !== "page",
      light: (hexes) => laptopRef.current.setLight(hexes),
      lid: (shut) => laptopRef.current.setLid(shut),
      spin: (on) => {
        // Butondaki durum da değişsin; laptop hızlanmadan önce hareketin açıldığını bilmeli
        flushSync(() => setMotion(on));
        if (on) laptopRef.current.kick();
      },
      planet: (on) => laptopRef.current.setPlanet(on),
      turnPlanet: (...angles) => laptopRef.current.turnPlanet(...angles),
      holdPlanet: (on) => laptopRef.current.holdPlanet(on),
      stats: () => laptopRef.current?.stats() ?? null,
      attachStage: (...args) => laptopRef.current.attachStage(...args),
    };
    publishLaptop({ remote: remote || null });
    return () => publishLaptop(null);
  }, [view, ready]);

  // Masaüstünün kodu laptop hazır olunca arkadan iner. İnemezse laptop döner ama içine girilmez.
  useEffect(() => {
    if (!ready && !direct) return;
    import("./LaptopDesktop.jsx")
      .then((m) => setLaptopDesktop(() => m.LaptopDesktop))
      .catch((error) => {
        console.warn("Laptopun içi indirilemedi:", error);
        setDirect(false);
      });
  }, [ready, direct]);

  // Laptopa tıklayınca kamera ekrana girer, masaüstü orada açılır. Hareket kapalıysa doğrudan açılır.
  const enterLaptop = () => {
    if (!LaptopDesktop || phaseRef.current !== "page") return;
    phaseRef.current = "entering";
    // Ad laptop ekranından silindiği karede sayfada belirmeli; React'in sonraki turu beklenirse göz kırpar
    const showDesktop = (titleFrom = null) => {
      phaseRef.current = "inside";
      flushSync(() => setInside({ titleFrom }));
      if (addressIsLaptop()) return;
      window.history.pushState(null, "", LAPTOP_HASH);
      pushedRef.current = true;
    };
    if (!laptopRef.current?.enter(showDesktop)) showDesktop();
  };
  const finishLeaving = () => {
    phaseRef.current = "page";
    flushSync(() => {
      setInside(null);
      setDirect(false);
    });
    laptopRef.current?.leave();
  };
  // Ad önce laptop ekranındaki yerine uçar, sonra kamera geri çekilir. Uçarken yeniden istenirse beklenmez.
  const leaveLaptop = () => {
    if (phaseRef.current === "leaving") return finishLeaving();
    if (phaseRef.current !== "inside") return;
    phaseRef.current = "leaving";
    if (addressIsLaptop()) {
      const { pathname, search } = window.location;
      if (pushedRef.current) window.history.back();
      else window.history.replaceState(null, "", pathname + search);
    }
    pushedRef.current = false;
    const titleTo = laptopRef.current?.prepareLeave() ?? null;
    if (titleTo) setInside((current) => ({ ...current, titleTo }));
    else finishLeaving();
  };
  const enterRef = useRef(enterLaptop);
  enterRef.current = enterLaptop;
  const leaveRef = useRef(leaveLaptop);
  leaveRef.current = leaveLaptop;

  useEffect(() => {
    if (direct && LaptopDesktop) queueMicrotask(() => enterRef.current());
  }, [direct, LaptopDesktop]);

  // Tarayıcının geri/ileri tuşları ve adres çubuğu
  useEffect(() => {
    const onPopState = () => {
      if (!addressIsLaptop()) {
        if (phaseRef.current === "inside") leaveRef.current();
      } else if (phaseRef.current === "page") enterRef.current();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!canShowLaptop() || direct) return undefined;
    const abort = new AbortController();
    let cancelIdle = () => {};
    let download = 0;
    let entrance = 0;

    const load = async () => {
      try {
        const { mountLaptop } = await import("../laptop/scene.js");
        if (abort.signal.aborted) return;
        const laptop = await mountLaptop(hostRef.current, {
          card: cardRef.current,
          motion: motionRef.current,
          avatarPath,
          signal: abort.signal,
          onSelect: () => enterRef.current(),
          onLost: () => {
            laptopRef.current = null;
            if (phaseRef.current === "entering") phaseRef.current = "page";
            setView("card");
          },
        });
        if (!laptop) return;
        laptopRef.current = laptop;
        // Kurulum sürerken değişmiş olabilir
        laptop.setCard(cardRef.current);
        laptop.setMotion(motionRef.current);
        setView("ready");
      } catch (error) {
        if (abort.signal.aborted) return;
        console.warn("3D laptop açılamadı, Discord kartı gösteriliyor:", error);
        setView("card");
      }
    };
    const schedule = () => {
      download = window.setTimeout(() => {
        import("../laptop/scene.js").catch(() => {}); // inmezse hatayı load() bildirir
      }, msUntil(DOWNLOAD_MS));
      entrance = window.setTimeout(() => {
        cancelIdle = whenIdle(() => void load());
      }, msUntil(ENTRANCE_MS));
    };

    // Görseller ve fontlar dahil sayfa bitmeden 3D koda bant genişliği harcama
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });

    return () => {
      abort.abort();
      window.clearTimeout(download);
      window.clearTimeout(entrance);
      cancelIdle();
      window.removeEventListener("load", schedule);
      laptopRef.current?.dispose();
      laptopRef.current = null;
      setView("waiting");
    };
  }, [avatarPath, direct]);

  const MotionIcon = motion ? Pause : Play;
  const motionLabel =
    lang === "en" ? (motion ? "Stop rotation" : "Start rotation") : motion ? "Dönmeyi durdur" : "Döndür";
  const controlClass =
    "inline-flex h-10 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent";

  return (
    <div ref={hostRef} data-hero-laptop={view} className={HERO_SLOT_CLASS}>
      {view === "card" && children}
      {view !== "card" && (
        <>
          <div aria-hidden className="hero-laptop-layer hero-laptop-glow" />
          {/* Canvas ekran okuyucuya kapalı; ekrandaki bilgi burada metin olarak durur */}
          <p className="sr-only">
            {`Discord: ${card.name}, ${card.statusText}${card.activity ? `, ${card.activity}` : ""}`}
          </p>
          {card.commit && (
            <p className="sr-only">
              {`${lang === "en" ? "Last commit" : "Son commit"}: ${card.commit.message}, ${card.commit.where}`}
            </p>
          )}
        </>
      )}
      {ready && (
        <>
          <div className="absolute bottom-0 right-0 z-10 flex gap-2">
            {LaptopDesktop && (
              <button type="button" onClick={enterLaptop} className={`${controlClass} gap-2 px-4 text-xs`}>
                <LogIn className="h-4 w-4" aria-hidden />
                {lang === "en" ? "Enter laptop" : "Laptopa gir"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMotion((on) => !on)}
              aria-label={motionLabel}
              title={motionLabel}
              className={`${controlClass} w-10`}
            >
              <MotionIcon className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </>
      )}
      {inside && (
        <LaptopDesktop
          card={card}
          titleFrom={inside.titleFrom}
          titleTo={inside.titleTo}
          onClose={leaveLaptop}
          onLeft={finishLeaving}
        />
      )}
    </div>
  );
}
