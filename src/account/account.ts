/**
 * The player's account: name, optional gender, level and titles. Everything is saved in this
 * browser, so it works without signing in. The pure helpers here are covered by tests.
 */
export type Gender = "unspecified" | "male" | "female" | "other";

export interface AccountStats {
  escapeMatches: number;
  escapeWins: number;
  escapes: number;
  towers: number;
  kills: number;
  monsterWins: number;
  coinsEarned: number;
  soloRuns: number;
}

export interface Account {
  name: string;
  gender: Gender;
  title: string;
  xp: number;
  stats: AccountStats;
  /** The last match counted, so a screen that redraws never counts it twice. */
  lastKey: string;
}

export const GENDERS: ReadonlyArray<{ id: Gender; label: string }> = [
  { id: "unspecified", label: "Prefer not to say" },
  { id: "male", label: "Male" },
  { id: "female", label: "Female" },
  { id: "other", label: "Other" },
];

export interface TitleInfo {
  id: string;
  label: string;
  /** How to earn it, shown while it is locked. */
  how: string;
  unlocked: (account: Account) => boolean;
}

export const TITLES: readonly TitleInfo[] = [
  { id: "rookie", label: "Rookie", how: "Everyone starts here", unlocked: () => true },
  {
    id: "survivor",
    label: "Survivor",
    how: "Escape through the gate once",
    unlocked: (a) => a.stats.escapes >= 1,
  },
  {
    id: "engineer",
    label: "Tower Tech",
    how: "Repair 5 towers",
    unlocked: (a) => a.stats.towers >= 5,
  },
  {
    id: "runner",
    label: "Endless Runner",
    how: "Finish 10 solo runs",
    unlocked: (a) => a.stats.soloRuns >= 10,
  },
  {
    id: "hunter",
    label: "Hunter",
    how: "Catch 3 survivors as the monster",
    unlocked: (a) => a.stats.kills >= 3,
  },
  {
    id: "nightmare",
    label: "Nightmare",
    how: "Win 3 matches as the monster",
    unlocked: (a) => a.stats.monsterWins >= 3,
  },
  {
    id: "tycoon",
    label: "Treasure Hunter",
    how: "Earn 500 coins in Escape Hunt",
    unlocked: (a) => a.stats.coinsEarned >= 500,
  },
  { id: "veteran", label: "Veteran", how: "Reach level 5", unlocked: (a) => levelOf(a.xp) >= 5 },
];

export const MAX_NAME = 16;

/** Level 1 needs no XP; each level costs more than the one before (100, 400, 900 ...). */
export const levelOf = (xp: number) => Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
export const xpForLevel = (level: number) => 100 * (level - 1) ** 2;

export function levelProgress(xp: number): { level: number; into: number; needed: number } {
  const level = levelOf(xp);
  const start = xpForLevel(level);
  return { level, into: xp - start, needed: xpForLevel(level + 1) - start };
}

const EMPTY_STATS: AccountStats = {
  escapeMatches: 0,
  escapeWins: 0,
  escapes: 0,
  towers: 0,
  kills: 0,
  monsterWins: 0,
  coinsEarned: 0,
  soloRuns: 0,
};

export const DEFAULT_ACCOUNT: Account = {
  name: "",
  gender: "unspecified",
  title: "rookie",
  xp: 0,
  stats: EMPTY_STATS,
  lastKey: "",
};

export const cleanName = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME);

const count = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

/** Reads a saved account, ignoring anything that looks wrong. */
export function parseAccount(raw: string | null): Account {
  if (!raw) return DEFAULT_ACCOUNT;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return DEFAULT_ACCOUNT;
    const saved = data as Record<string, unknown>;
    const stats = { ...EMPTY_STATS };
    const savedStats = (saved["stats"] ?? {}) as Record<string, unknown>;
    for (const key of Object.keys(stats) as Array<keyof AccountStats>) {
      stats[key] = count(savedStats[key]);
    }
    const gender = GENDERS.some((g) => g.id === saved["gender"])
      ? (saved["gender"] as Gender)
      : "unspecified";
    const account: Account = {
      name: typeof saved["name"] === "string" ? cleanName(saved["name"]) : "",
      gender,
      title: typeof saved["title"] === "string" ? saved["title"] : "rookie",
      xp: count(saved["xp"]),
      stats,
      lastKey: typeof saved["lastKey"] === "string" ? saved["lastKey"].slice(0, 40) : "",
    };
    // A title that is no longer unlocked (or unknown) falls back to Rookie.
    const title = TITLES.find((t) => t.id === account.title);
    return title?.unlocked(account) ? account : { ...account, title: "rookie" };
  } catch {
    return DEFAULT_ACCOUNT;
  }
}

export interface EscapeResult {
  /** Which match this was, so it is only counted once. */
  key: string;
  role: "monster" | "survivor";
  /** True when this player's side won. */
  won: boolean;
  escaped: boolean;
  coins: number;
  towers: number;
  kills: number;
}

export const escapeXp = (r: EscapeResult) =>
  25 +
  (r.won ? 50 : 0) +
  (r.escaped ? 40 : 0) +
  r.towers * 15 +
  r.kills * 20 +
  Math.floor(r.coins / 5);

/** Adds one Escape Hunt match, unless that match was already counted. */
export function withEscapeResult(account: Account, r: EscapeResult): Account {
  if (account.lastKey === r.key) return account;
  const s = account.stats;
  return {
    ...account,
    lastKey: r.key,
    xp: account.xp + escapeXp(r),
    stats: {
      ...s,
      escapeMatches: s.escapeMatches + 1,
      escapeWins: s.escapeWins + (r.won ? 1 : 0),
      escapes: s.escapes + (r.escaped ? 1 : 0),
      towers: s.towers + r.towers,
      kills: s.kills + r.kills,
      monsterWins: s.monsterWins + (r.role === "monster" && r.won ? 1 : 0),
      coinsEarned: s.coinsEarned + r.coins,
    },
  };
}

/** Adds a finished solo run: a little XP, more for a long score. */
export function withSoloRun(account: Account, score: number): Account {
  const bonus = Math.min(60, Math.floor(Math.max(0, score) / 100));
  return {
    ...account,
    xp: account.xp + 10 + bonus,
    stats: { ...account.stats, soloRuns: account.stats.soloRuns + 1 },
  };
}

/** Changes the name, gender or title. A locked title is refused. */
export function withProfile(
  account: Account,
  change: Partial<Pick<Account, "name" | "gender" | "title">>,
): Account {
  const next = { ...account };
  if (change.name !== undefined) next.name = cleanName(change.name);
  if (change.gender && GENDERS.some((g) => g.id === change.gender)) next.gender = change.gender;
  if (change.title) {
    const title = TITLES.find((t) => t.id === change.title);
    if (title?.unlocked(account)) next.title = title.id;
  }
  return next;
}
