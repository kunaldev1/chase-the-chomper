import { describe, expect, it } from "vitest";
import {
  DEFAULT_ACCOUNT,
  levelOf,
  levelProgress,
  parseAccount,
  withEscapeResult,
  withProfile,
  withSoloRun,
  type EscapeResult,
} from "./account";

const result: EscapeResult = {
  key: "ABCD:1",
  role: "survivor",
  won: true,
  escaped: true,
  coins: 100,
  towers: 2,
  kills: 0,
};

describe("account", () => {
  it("works out levels from experience", () => {
    expect(levelOf(0)).toBe(1);
    expect(levelOf(99)).toBe(1);
    expect(levelOf(100)).toBe(2);
    expect(levelOf(400)).toBe(3);
    expect(levelProgress(150)).toEqual({ level: 2, into: 50, needed: 300 });
  });

  it("counts a match once and updates stats", () => {
    const once = withEscapeResult(DEFAULT_ACCOUNT, result);
    expect(once.stats.escapes).toBe(1);
    expect(once.stats.towers).toBe(2);
    expect(once.xp).toBeGreaterThan(0);
    expect(withEscapeResult(once, result)).toBe(once);
  });

  it("unlocks titles from stats and refuses locked ones", () => {
    const locked = withProfile(DEFAULT_ACCOUNT, { title: "hunter" });
    expect(locked.title).toBe("rookie");
    const earned = withEscapeResult(DEFAULT_ACCOUNT, result);
    expect(withProfile(earned, { title: "survivor" }).title).toBe("survivor");
  });

  it("cleans names and ignores bad genders", () => {
    const named = withProfile(DEFAULT_ACCOUNT, { name: "  Ana   Maria  Long Name Here Too " });
    expect(named.name.length).toBeLessThanOrEqual(16);
    expect(named.name).not.toMatch(/\s\s/);
    expect(withProfile(named, { gender: "nope" as never }).gender).toBe("unspecified");
  });

  it("rewards solo runs", () => {
    const next = withSoloRun(DEFAULT_ACCOUNT, 1234);
    expect(next.stats.soloRuns).toBe(1);
    expect(next.xp).toBe(10 + 12);
  });

  it("survives broken saved data", () => {
    expect(parseAccount("nonsense")).toBe(DEFAULT_ACCOUNT);
    expect(parseAccount(null)).toBe(DEFAULT_ACCOUNT);
    const odd = parseAccount(
      JSON.stringify({ name: 5, xp: -3, title: "hunter", stats: { towers: "x" } }),
    );
    expect(odd.xp).toBe(0);
    expect(odd.title).toBe("rookie");
    expect(odd.stats.towers).toBe(0);
  });
});
