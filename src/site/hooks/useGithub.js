import { useEffect, useState } from "react";
import { latestReleaseTag, sumReleaseDownloads } from "../../presence/systemStatus.js";
import { isAutomatedBrowser, whenIdle } from "../lib/browser.js";

// GitHub canlı verisi: istatistikler + repo listesi + release indirmeleri ve son sürüm
// (localStorage önbellek + canlı fetch).
const GITHUB_CACHE_KEY = "layellie_github_stats_cache_v4";
const GITHUB_CACHE_TTL = 30 * 60 * 1000; // 30 dakika

export function getCachedGithubData(fallback) {
  if (typeof window === "undefined") {
    return { stats: fallback, repos: [], downloadsByRepo: {}, latestTagByRepo: {} };
  }
  try {
    const raw = window.localStorage.getItem(GITHUB_CACHE_KEY);
    if (!raw) return { stats: fallback, repos: [], downloadsByRepo: {}, latestTagByRepo: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.stats) {
      return {
        stats: {
          repos: typeof parsed.stats.repos === "number" ? parsed.stats.repos : fallback.repos,
          stars: typeof parsed.stats.stars === "number" ? parsed.stats.stars : fallback.stars,
          followers:
            typeof parsed.stats.followers === "number" ? parsed.stats.followers : fallback.followers,
        },
        repos: Array.isArray(parsed.repos) ? parsed.repos : [],
        downloadsByRepo:
          parsed.downloadsByRepo && typeof parsed.downloadsByRepo === "object"
            ? parsed.downloadsByRepo
            : {},
        latestTagByRepo:
          parsed.latestTagByRepo && typeof parsed.latestTagByRepo === "object"
            ? parsed.latestTagByRepo
            : {},
        timestamp: typeof parsed.timestamp === "number" ? parsed.timestamp : 0,
      };
    }
  } catch {
    /* localStorage erişim/ayrıştırma hatası → yok say */
  }
  return { stats: fallback, repos: [], downloadsByRepo: {}, latestTagByRepo: {} };
}

export function useGithub(user, fallback, enabled = true, releaseRepos = []) {
  const [data, setData] = useState(() => getCachedGithubData(fallback));
  const releaseKey = releaseRepos.join(",");

  useEffect(() => {
    if (!enabled || isAutomatedBrowser()) return undefined;
    let active = true;
    const cancelIdle = whenIdle(async () => {
      const cached = getCachedGithubData(fallback);
      // Önbellek tazeyse (30 dk dolmadıysa) gereksiz GitHub API istek kotası harcama.
      if (
        cached.timestamp &&
        Date.now() - cached.timestamp < GITHUB_CACHE_TTL &&
        cached.repos.length > 0
      ) {
        return;
      }
      try {
        const repoList = releaseKey ? releaseKey.split(",").filter(Boolean) : [];
        const [reposRes, userRes, ...releaseResults] = await Promise.all([
          fetch(`https://api.github.com/users/${user}/repos?per_page=100&sort=updated`),
          fetch(`https://api.github.com/users/${user}`),
          ...repoList.map((name) =>
            fetch(
              `https://api.github.com/repos/${user}/${encodeURIComponent(name)}/releases?per_page=100`,
            )
              .then((res) => (res.ok ? res.json() : null))
              .then((rels) => [name.toLowerCase(), sumReleaseDownloads(rels), latestReleaseTag(rels)])
              .catch(() => [name.toLowerCase(), 0, ""]),
          ),
        ]);
        if (!reposRes.ok || !userRes.ok) return;
        const repos = await reposRes.json();
        const u = await userRes.json();
        const list = Array.isArray(repos) ? repos : [];
        const stars = list.reduce((s, r) => s + (r.stargazers_count || 0), 0);
        const downloadsByRepo = Object.fromEntries(
          releaseResults
            .filter((entry) => Array.isArray(entry) && entry[1] > 0)
            .map(([k, dl]) => [k, dl]),
        );
        const latestTagByRepo = Object.fromEntries(
          releaseResults
            .filter((entry) => Array.isArray(entry) && entry[2])
            .map(([k, , tag]) => [k, tag]),
        );
        if (active) {
          const freshData = {
            stats: {
              repos: u.public_repos ?? fallback.repos,
              stars: list.length ? stars : fallback.stars,
              followers: u.followers ?? fallback.followers,
            },
            repos: list,
            downloadsByRepo,
            latestTagByRepo,
          };
          setData(freshData);
          try {
            window.localStorage.setItem(
              GITHUB_CACHE_KEY,
              JSON.stringify({ ...freshData, timestamp: Date.now() }),
            );
          } catch {
            /* kota veya gizlilik kısıtı */
          }
        }
      } catch {
        /* ağ hatası → yedek veya önbellekte kal */
      }
    }, 1500);

    return () => {
      active = false;
      cancelIdle();
    };
  }, [user, fallback, enabled, releaseKey]);

  return data;
}
