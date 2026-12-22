import { useEffect, useMemo, useState } from "react";
import {
  fetchDiscordPresence,
  isValidDiscordUserId,
  parseLanyardPresence,
} from "../../presence/discordPresence.js";
import { isAutomatedBrowser, whenIdle } from "../lib/browser.js";

const DISCORD_POLL_MS = 60_000;

let istanbulClock; // kurması pahalı (yavaş telefonda ~20 ms), bir kez kurulur

export function formatIstanbulClock(date = new Date()) {
  try {
    istanbulClock ??= new Intl.DateTimeFormat("tr-TR", {
      timeZone: "Europe/Istanbul",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return istanbulClock.format(date);
  } catch {
    return "";
  }
}

export function useIstanbulClock(active) {
  const [clock, setClock] = useState("");
  useEffect(() => {
    if (!active) return undefined;
    const update = () => setClock(formatIstanbulClock());
    const cancelIdle = whenIdle(update); // ilk çizimi bekletmesin; saat ancak laptop gelince görünür
    const id = window.setInterval(update, 30_000);
    return () => {
      cancelIdle();
      window.clearInterval(id);
    };
  }, [active]);
  return clock;
}

export function useDiscordPresence(config, lang) {
  const enabled = Boolean(config?.enabled) && isValidDiscordUserId(config?.userId);
  const userId = enabled ? config.userId.trim() : "";
  const professionalFilter = config?.professionalFilter !== false;
  const [payload, setPayload] = useState(null);

  useEffect(() => {
    if (!enabled || !userId || isAutomatedBrowser()) {
      setPayload(null);
      return undefined;
    }
    let active = true;
    let controller = null;
    let intervalId = 0;
    let lastFetchedAt = 0;

    const load = async () => {
      if (!active) return;
      controller?.abort();
      controller = new AbortController();
      lastFetchedAt = Date.now();
      const next = await fetchDiscordPresence(userId, { signal: controller.signal });
      if (active) setPayload(next);
    };

    const cancelIdle = whenIdle(() => {
      void load();
      intervalId = window.setInterval(() => {
        if (typeof document === "undefined" || document.visibilityState === "visible") {
          void load();
        }
      }, DISCORD_POLL_MS);
    }, 1200);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetchedAt > 45_000) {
        void load();
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    return () => {
      active = false;
      cancelIdle();
      controller?.abort();
      if (intervalId) window.clearInterval(intervalId);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }, [enabled, userId]);

  return useMemo(
    () => (enabled ? parseLanyardPresence(payload, { professionalFilter, lang }) : null),
    [enabled, payload, professionalFilter, lang],
  );
}
