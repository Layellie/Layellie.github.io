// MediaQueryList önbelleği: her pointermove karesinde matchMedia() çağırmak yerine
// tekil dinleyici ile güncel kullanıcı tercihini (reduced-motion / coarse pointer) okur.
const queryCache = new Map();

function getMediaQueryList(query) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return null;
  }
  let entry = queryCache.get(query);
  if (!entry) {
    const mql = window.matchMedia(query);
    entry = { mql, matches: Boolean(mql?.matches) };
    const onChange = (event) => {
      entry.matches = Boolean(event.matches);
    };
    if (typeof mql?.addEventListener === "function") {
      mql.addEventListener("change", onChange);
    } else if (typeof mql?.addListener === "function") {
      mql.addListener(onChange);
    }
    queryCache.set(query, entry);
  }
  return entry;
}

export function prefersReducedMotion() {
  const entry = getMediaQueryList("(prefers-reduced-motion: reduce)");
  return entry ? Boolean(entry.mql?.matches ?? entry.matches) : false;
}

export function isCoarsePointer() {
  const entry = getMediaQueryList("(pointer: coarse)");
  return entry ? Boolean(entry.mql?.matches ?? entry.matches) : false;
}

export function isDesktopViewport() {
  const entry = getMediaQueryList("(max-width: 1023px)");
  return entry ? !Boolean(entry.mql?.matches ?? entry.matches) : true;
}
