// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pickCommit, useLastCommit } from "../../src/site/hooks/useLastCommit.js";

const commit = (message, { parents = 1, type = "User" } = {}) => ({
  parents: Array(parents).fill({}),
  author: { type },
  commit: { message, committer: { date: "2026-12-20T10:00:00Z" } },
});
const merge = commit("Merge pull request #2", { parents: 2 });
const bot = commit("chore: bump", { type: "Bot" });

describe("pickCommit", () => {
  it("skips merges and bots, and keeps only the first line", () => {
    const picked = pickCommit([merge, bot, commit("feat: arama\n\nuzun açıklama")], "site");
    expect(picked).toEqual({ message: "feat: arama", repo: "site", date: "2026-12-20T10:00:00Z" });
    expect(pickCommit([merge], "site")).toBeNull();
    expect(pickCommit([], "site")).toBeNull();
    expect(pickCommit([{ parents: [], commit: { message: "" } }], "site")).toBeNull();
  });
});

describe("useLastCommit", () => {
  let replies;
  let stored;
  const json = (body, ok = true) => ({ ok, status: ok ? 200 : 403, json: async () => body });

  beforeEach(() => {
    // Node'un kendi localStorage'ı jsdom'unkini gölgeliyor, yerine basit bir depo konur
    stored = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
    });
    replies = {
      "users/me/repos": json([{ name: "çatal", fork: true }, { name: "yeni" }, { name: "eski" }]),
      "repos/me/yeni/commits": json([merge]),
      "repos/me/eski/commits": json([commit("fix: menü")]),
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => replies[new URL(url).pathname.slice(1)]),
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("looks past forks and merge-only repos, then answers from the cache", async () => {
    const first = renderHook(() => useLastCommit("me"));
    await waitFor(() => expect(first.result.current?.message).toBe("fix: menü"));
    expect(first.result.current.repo).toBe("eski");
    expect(fetch).toHaveBeenCalledTimes(3);
    await waitFor(() => expect(stored.size).toBe(1));

    const second = renderHook(() => useLastCommit("me"));
    expect(second.result.current.message).toBe("fix: menü");
    await new Promise((done) => setTimeout(done, 300));
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("stays empty and logs the reason when GitHub refuses", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    replies["users/me/repos"] = json({}, false);
    const { result } = renderHook(() => useLastCommit("me"));
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });

  it("ignores a broken cache and asks nothing when it is turned off", () => {
    stored.set("layellie_last_commit_v1", '{"commit":{"message":5}}');
    expect(renderHook(() => useLastCommit("me", false)).result.current).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
