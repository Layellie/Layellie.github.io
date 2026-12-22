import { useEffect, useState } from "react";
import { isAutomatedBrowser, whenIdle } from "../lib/browser.js";

// Kullanıcının herkese açık depolarındaki son commit'i (laptop ekranının alt satırı).
// GitHub'ın anahtarsız kotası saatte 60 istek; bu yüzden sonuç 30 dakika saklanır.
const CACHE_KEY = "layellie_last_commit_v1";
const CACHE_TTL = 30 * 60 * 1000;

function readCache() {
  try {
    const cached = JSON.parse(window.localStorage.getItem(CACHE_KEY));
    const { message, repo, date } = cached.commit;
    const valid = [message, repo, date].every((value) => typeof value === "string" && value);
    return valid ? { commit: { message, repo, date }, timestamp: Number(cached.timestamp) || 0 } : null;
  } catch {
    return null; // kayıt yok, bozuk ya da depolama kapalı
  }
}

/** GitHub'ın commit listesinden (yeniden eskiye) birleştirme ve bot commit'i olmayan ilkini seçer. */
export function pickCommit(commits, repo) {
  const found = commits.find((c) => c.parents?.length < 2 && c.author?.type !== "Bot");
  const message = found?.commit?.message?.split("\n")[0].trim();
  const date = found?.commit?.committer?.date;
  return message && date ? { message, repo, date } : null;
}

async function getJson(path) {
  const response = await fetch(`https://api.github.com/${path}`);
  if (!response.ok) throw new Error(`GitHub ${response.status}: ${path}`);
  return response.json();
}

async function fetchLastCommit(user) {
  // Son push alan üç depo: en yenisinde yalnızca birleştirme/bot commit'i varsa sıradakine bakılır
  const repos = await getJson(`users/${user}/repos?sort=pushed&per_page=6`);
  for (const { name } of repos.filter((repo) => !repo.fork).slice(0, 3)) {
    const commit = pickCommit(
      await getJson(`repos/${user}/${encodeURIComponent(name)}/commits?per_page=10`),
      name,
    );
    if (commit) return commit;
  }
  return null;
}

/** @returns {{ message: string, repo: string, date: string } | null} Alınamazsa son bilinen commit ya da null */
export function useLastCommit(user, enabled = true) {
  const [commit, setCommit] = useState(() => readCache()?.commit ?? null);

  useEffect(() => {
    if (!enabled || isAutomatedBrowser()) return undefined;
    const cached = readCache();
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) return undefined;
    let active = true;
    const cancelIdle = whenIdle(async () => {
      try {
        const latest = await fetchLastCommit(user);
        if (!latest) return;
        if (active) setCommit(latest);
        window.localStorage.setItem(CACHE_KEY, JSON.stringify({ commit: latest, timestamp: Date.now() }));
      } catch (error) {
        // Kota, ağ ya da depolama: satırda eldeki commit, o da yoksa yalnızca panelin metni kalır
        console.warn("Son commit alınamadı:", error);
      }
    });
    return () => {
      active = false;
      cancelIdle();
    };
  }, [user, enabled]);

  return commit;
}
