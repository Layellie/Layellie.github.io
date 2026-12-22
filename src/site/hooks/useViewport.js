import { useEffect, useState } from "react";

// Verilen öğe görünüme yaklaşana kadar `false`, sonra kalıcı olarak `true` döner.
export function useNearViewport(ref, rootMargin = "600px 0px") {
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (near || !ref.current) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near, ref, rootMargin]);
  return near;
}

// Öğe ekrandan çıkınca `data-offscreen` alır; index.css içindeki sonsuz döngüleri o sürede durdurur.
export function usePauseOffscreen(ref) {
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      (entries) => node.toggleAttribute("data-offscreen", !entries.at(-1).isIntersecting),
      { rootMargin: "100px" }, // görünmeden az önce yeniden başlasın
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
}

// Scroll-spy: görünürdeki bölümün id'sini döndürür (aşamalı mount sonrası yeniden tarar).
export function useScrollSpy(ids, rescanKey = 0) {
  const [active, setActive] = useState("");
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const trackedIds = new Set(ids);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          if (entry.target.id === "anasayfa") {
            setActive("");
          } else if (trackedIds.has(entry.target.id)) {
            setActive(entry.target.id);
          }
        });
      },
      { rootMargin: "-40% 0px -50% 0px", threshold: 0 },
    );
    const hero = document.getElementById("anasayfa");
    if (hero) observer.observe(hero);
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [ids, rescanKey]);
  return active;
}
