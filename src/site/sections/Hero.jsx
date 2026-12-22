import { useEffect, useRef } from "react";
import { ArrowDown, MapPin } from "lucide-react";
import { resolveAvailabilityConfig } from "../../content/availability.js";
import { AVAILABILITY, DISCORD_PRESENCE, IDENTITY } from "../../content/publicContent.js";
import { isValidDiscordUserId } from "../../presence/discordPresence.js";
import { useLang } from "../context/LangContext.jsx";
import { useDiscordPresence, useIstanbulClock } from "../hooks/useDiscordPresence.js";
import { usePauseOffscreen } from "../hooks/useViewport.js";
import { useLastCommit } from "../hooks/useLastCommit.js";
import { WIDE_WRAP, formatRelativePush } from "../lib/browser.js";
import { HERO_GRID_CLASS, HERO_INTRO_CLASS } from "../lib/heroLayout.js";
import { isCoarsePointer, isDesktopViewport, prefersReducedMotion } from "../lib/mediaPreferences.js";
import { BrandMark } from "../../components/BrandMark.jsx";
import { HeroLaptop } from "../components/HeroLaptop.jsx";
import { MagneticButton, Meteors } from "../components/UiPrimitives.jsx";

const ACTIVITY_HEADING = {
  tr: { coding: "GELİŞTİRİYOR", spotify: "DİNLİYOR", activity: "AKTİF" },
  en: { coding: "CODING", spotify: "LISTENING", activity: "ACTIVE" },
};

function AnimatedWord({ text, offset = 0 }) {
  return text.split("").map((ch, i) => (
    <span key={i} className="hero-char inline-block" style={{ "--i": offset + i }}>
      {ch}
    </span>
  ));
}

export function DiscordProfileCard({ config = DISCORD_PRESENCE }) {
  const { t, lang } = useLang();
  const enabled = Boolean(config?.enabled) && isValidDiscordUserId(config?.userId);
  const presence = useDiscordPresence(config, lang);
  const localTime = useIstanbulClock(enabled);
  const lastCommit = useLastCommit(IDENTITY.githubUser, enabled);
  if (!enabled) return null;

  const isOnline = Boolean(presence?.isOnline);
  const hasActivity = Boolean(presence && presence.kind !== "status");
  const statusText = isOnline
    ? lang === "en"
      ? "Online"
      : "Çevrimiçi"
    : lang === "en"
      ? "Offline"
      : "Çevrimdışı";
  const activityHeading = hasActivity
    ? ACTIVITY_HEADING[lang === "en" ? "en" : "tr"][presence.kind] || "ACTIVE"
    : "";

  const activityTrack = hasActivity
    ? `${presence.label} · ${presence.label} ·\u00A0`
    : `${config.screenLine} · `.repeat(4).trimEnd() + "\u00A0";

  // Laptop ekranına çizilecek içerik; aşağıdaki kartla aynı bilgi
  const laptopCard = {
    title: config.screenTitle,
    line: config.screenLine,
    name: IDENTITY.name,
    handle: `@${IDENTITY.handle.toLowerCase()}`,
    clock: localTime ? `Bursa · ${localTime} UTC+3` : "",
    isOnline,
    statusText,
    activity: hasActivity ? presence.label : "",
    commit: lastCommit && {
      message: lastCommit.message,
      where: `${lastCommit.repo} · ${formatRelativePush(lastCommit.date, lang)}`,
    },
  };

  return (
    <HeroLaptop card={laptopCard} avatarPath={config.avatarPath}>
      <aside
        aria-label={lang === "en" ? "Discord live profile" : "Discord canlı profil kartı"}
        data-discord-presence={isOnline ? "online" : "offline"}
        data-presence-kind={presence?.kind || "offline"}
        className="mx-auto flex w-full max-w-[342px] flex-col overflow-hidden rounded-2xl border border-[#1f1f24] bg-[#050507] shadow-[0_24px_60px_rgba(0,0,0,0.75)] lg:mx-0 lg:w-[326px] lg:shrink-0"
      >
        <div className="relative aspect-[3/1] w-full shrink-0 overflow-hidden bg-[radial-gradient(circle_at_82%_20%,rgba(214,255,63,0.18),transparent_58%),linear-gradient(135deg,#0f0f14_0%,#050507_100%)]">
          {config.bannerPath && (
            <img
              src={config.bannerPath}
              srcSet={
                config.bannerPath === "/media/profile/banner/layellie-banner.webp"
                  ? "/media/profile/banner/layellie-banner-1x.webp 1x, /media/profile/banner/layellie-banner.webp 1.25x"
                  : undefined
              }
              alt={lang === "en" ? "Layellie profile banner" : "Layellie profil banner"}
              width={324}
              height={108}
              fetchpriority="high"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
        </div>

        <div className="px-4 pb-3.5">
          <div className="-mt-8">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-[#050507] bg-[#0d0d11] font-display text-xl font-semibold text-accent">
              {config.avatarPath ? (
                <img
                  src={config.avatarPath}
                  srcSet={
                    config.avatarPath === "/media/profile/avatar/layellie-pp.webp"
                      ? "/media/profile/avatar/layellie-pp-1x.webp 1x, /media/profile/avatar/layellie-pp.webp 1.25x"
                      : undefined
                  }
                  alt={IDENTITY.name}
                  width={56}
                  height={56}
                  className="h-full w-full rounded-full object-cover"
                  decoding="async"
                />
              ) : (
                <BrandMark />
              )}
              <span
                aria-hidden
                className={`absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-[3px] border-[#050507] ${
                  isOnline ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]" : "bg-[#52525b]"
                }`}
              />
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="truncate font-display text-lg font-semibold leading-tight tracking-tight text-ink">
              {IDENTITY.name}
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                isOnline
                  ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                  : "border-[#1f1f24] bg-[#0a0a0d] text-faint"
              }`}
            >
              {statusText}
            </span>
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-2 font-mono text-[11px] text-faint">
            @{IDENTITY.handle.toLowerCase()}
            {localTime && <span className="tabular-nums text-muted">Bursa · {localTime} UTC+3</span>}
          </div>
          <p className="mt-1.5 truncate text-xs text-muted">{t.hero.role}</p>

          <div className="mt-3 flex min-h-[54px] flex-col justify-center overflow-hidden rounded-xl border border-[#1f1f24] bg-[#0a0a0d] px-3 py-2">
            {hasActivity && (
              <div className="mb-1 font-mono text-[10px] leading-none tracking-[0.14em] text-accent">
                {activityHeading}
              </div>
            )}
            <div className="profile-marquee-mask flex items-center overflow-hidden">
              <div className="animate-profile-marquee whitespace-nowrap font-mono text-xs font-medium tracking-[0.14em] text-ink">
                <span className={hasActivity ? "tracking-normal" : undefined}>{activityTrack}</span>
                <span aria-hidden className={hasActivity ? "tracking-normal" : undefined}>
                  {activityTrack}
                </span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </HeroLaptop>
  );
}

export function HeroBackdrop() {
  const wrapRef = useRef(null);
  const lanternRef = useRef(null);
  usePauseOffscreen(wrapRef);

  useEffect(() => {
    if (typeof window === "undefined" || isCoarsePointer() || prefersReducedMotion()) {
      return undefined;
    }
    const wrap = wrapRef.current;
    const lantern = lanternRef.current;
    if (!wrap || !lantern) return undefined;

    let frame = 0;
    let active = false;
    let initialized = false;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;

    const render = () => {
      frame = 0;
      cx += (tx - cx) * 0.14;
      cy += (ty - cy) * 0.14;
      lantern.style.setProperty("--hx", `${cx.toFixed(1)}px`);
      lantern.style.setProperty("--hy", `${cy.toFixed(1)}px`);
      lantern.style.setProperty("--ho", active ? "1" : "0");
      if (active && Math.hypot(tx - cx, ty - cy) >= 0.4) {
        frame = window.requestAnimationFrame(render);
      }
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(render);
    };

    const onMove = (e) => {
      if (isCoarsePointer() || prefersReducedMotion()) return;
      const rect = wrap.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const inside = x >= -60 && x <= rect.width + 60 && y >= -60 && y <= rect.height + 60;
      if (!inside) {
        if (active) {
          active = false;
          lantern.style.setProperty("--ho", "0");
        }
        return;
      }
      tx = x;
      ty = y;
      if (!initialized) {
        cx = x;
        cy = y;
        initialized = true;
      }
      active = true;
      schedule();
    };

    const onLeave = () => {
      active = false;
      lantern.style.setProperty("--ho", "0");
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 h-screen min-h-[640px] overflow-hidden -z-10"
    >
      <div className="hero-grid absolute inset-0 opacity-75" />
      <div ref={lanternRef} data-hero-lantern="" className="hero-grid-lantern absolute inset-0" />
      <Meteors count={2} />
    </div>
  );
}

export function Hero() {
  const { t } = useLang();
  const ref = useRef(null);
  const parallaxRef = useRef(null);
  usePauseOffscreen(ref);

  // Hafif parallax (yalnızca masaüstünde): mobilde kaydırma sırasında alt bölümlerin
  // üzerine binmeyi önlemek için kapatılır.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const section = ref.current;
      const inner = parallaxRef.current;
      if (!section || !inner) return;
      if (!isDesktopViewport() || prefersReducedMotion()) {
        inner.style.transform = "";
        inner.style.opacity = "";
        return;
      }
      const progress = Math.min(1, Math.max(0, window.scrollY / (section.offsetHeight || 1)));
      inner.style.transform = `translate3d(0, ${(progress * 64).toFixed(1)}px, 0)`;
      // Laptopun kapanışı görünsün diye solma kapak kapanmaya yakınken başlar
      inner.style.opacity = String(Math.min(1, Math.max(0, (1 - progress) / 0.6)));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    if (window.scrollY > 0) schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const showDiscordCard =
    Boolean(DISCORD_PRESENCE?.enabled) && isValidDiscordUserId(DISCORD_PRESENCE?.userId);
  const availability = resolveAvailabilityConfig(AVAILABILITY);

  return (
    <section
      id="anasayfa"
      ref={ref}
      className={`${WIDE_WRAP} relative flex flex-col justify-center pb-14 pt-20 lg:min-h-screen lg:pb-16 lg:pt-28`}
    >
      <div ref={parallaxRef} className={showDiscordCard ? HERO_GRID_CLASS : undefined}>
        <div
          className="hero-rise mb-5 flex flex-wrap items-center gap-2.5 text-xs sm:text-sm lg:mb-8 lg:gap-3"
          style={{ "--hero-dur": "0.7s" }}
        >
          {availability.visible && (
            <>
              <span className="relative flex h-2.5 w-2.5">
                {availability.pulse && (
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${availability.pingClass}`}
                    style={availability.pingStyle}
                  />
                )}
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ${availability.dotClass}`}
                  style={availability.dotStyle}
                />
              </span>
              <span className="text-muted">{t.hero.available}</span>
              <span className="text-faint">/</span>
            </>
          )}
          <span className="inline-flex items-center gap-1 text-muted">
            <MapPin className="h-3.5 w-3.5" /> {t.hero.location}
          </span>
        </div>

        <div className="relative min-w-0 lg:col-start-1">
          <div
            aria-hidden
            className="hero-glow pointer-events-none absolute -left-[6%] top-1/2 -z-10 h-[130%] w-[55%] -translate-y-1/2 rounded-full blur-[60px] md:blur-[100px]"
            style={{
              background: "radial-gradient(circle, var(--color-accent) 0%, transparent 70%)",
            }}
          />
          <h1
            aria-label={`${IDENTITY.name}.`}
            className={`relative font-display font-semibold tracking-[-0.03em] leading-[0.9] lg:leading-[0.82] ${
              showDiscordCard
                ? "text-[clamp(3rem,13.5vw,4.5rem)] lg:text-[clamp(3.25rem,min(10.5vw,19vh),max(10.5rem,8.75vw))]"
                : "text-[clamp(3.25rem,14vw,12.5rem)]"
            }`}
          >
            <span aria-hidden className="block overflow-hidden pb-[0.08em]">
              <AnimatedWord text="Samet" />
            </span>
            <span className="sr-only"> </span>
            {/* Alt pay ş'nin çengeline yer açar, eksi boşluk satırı yerinde tutar */}
            <span aria-hidden className="-mb-[0.1em] block overflow-hidden pb-[0.18em]">
              <AnimatedWord text="Kaşmer" offset={5} />
              <span className="hero-char inline-block text-accent" style={{ "--i": 11 }}>
                <span className="hero-dot inline-block">.</span>
              </span>
            </span>
          </h1>
        </div>
        {showDiscordCard && <DiscordProfileCard />}

        <div className={HERO_INTRO_CLASS} style={{ "--hero-delay": "0.1s", "--hero-dur": "0.75s" }}>
          <div className="max-w-xl">
            <h2 className="font-display text-lg tracking-tight sm:text-xl md:text-2xl">{t.hero.role}</h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted sm:text-base md:mt-3 md:text-lg">
              {t.hero.tagline}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <MagneticButton
              href="#projeler"
              className="group items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-medium text-canvas transition hover:opacity-90"
            >
              {t.hero.ctaProjects}
              <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" />
            </MagneticButton>
            <MagneticButton
              href="#iletisim"
              className="items-center gap-2 rounded-full border border-line px-6 py-3 text-sm font-medium transition hover:bg-surface"
            >
              {t.hero.ctaContact}
            </MagneticButton>
          </div>
        </div>
      </div>
    </section>
  );
}
