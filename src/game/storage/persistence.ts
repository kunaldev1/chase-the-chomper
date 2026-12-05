import type { GameSettings, PersonalRecords, PlayerProfile, RunSummary } from "../sim/types";

export const PROFILE_SCHEMA_VERSION = 2;
export const STORAGE_PROFILE_KEY = "monster_chase_profile_v2";
export const STORAGE_SETTINGS_KEY = "monster_chase_settings_v2";
const LEGACY_BEST_KEY = "monster_chase_best_score_v1";
const LEGACY_SETTINGS_KEY = "monster_chase_settings_v1";

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getBrowserStorage(): StorageAdapter | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createDefaultProfile(): PlayerProfile {
  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    totalCoins: 0,
    records: {
      highestScore: 0,
      longestDistance: 0,
      bestSurvivalTime: 0,
      mostCoinsInRun: 0,
      totalRuns: 0,
      lifetimeCoins: 0,
      totalObstaclesAvoided: 0,
    },
    consumables: {
      invincibility: 0,
      repellent: 0,
      magnet: 0,
      multiplier: 0,
      speedBoost: 0,
    },
    upgrades: {
      magnetDuration: 0,
      shieldDuration: 0,
      coinBonus: 0,
      monsterRecovery: 0,
      extraShield: 0,
    },
    ownedPlayerCosmetics: ["explorer-classic"],
    ownedMonsterCosmetics: ["stalker-obsidian"],
    equippedPlayerCosmetic: "explorer-classic",
    equippedMonsterCosmetic: "stalker-obsidian",
  };
}

export function createDefaultSettings(): GameSettings {
  return {
    soundEnabled: true,
    volume: 0.75,
    reduceShake: false,
    reduceJumpscare: false,
  };
}

function safeNonNegInt(val: unknown, fallback = 0): number {
  return typeof val === "number" && Number.isFinite(val) && val >= 0 ? Math.floor(val) : fallback;
}

function safeNonNegFloat(val: unknown, fallback = 0): number {
  return typeof val === "number" && Number.isFinite(val) && val >= 0 ? val : fallback;
}

function sanitizeProfile(raw: unknown): PlayerProfile {
  const def = createDefaultProfile();
  if (!raw || typeof raw !== "object") return def;
  const obj = raw as Partial<PlayerProfile>;
  const rec = (obj.records ?? {}) as Partial<PersonalRecords>;
  const cons = (obj.consumables ?? {}) as Record<string, unknown>;
  const upg = (obj.upgrades ?? {}) as Record<string, unknown>;

  const ownedPlayer = Array.isArray(obj.ownedPlayerCosmetics)
    ? Array.from(
        new Set([
          "explorer-classic",
          ...obj.ownedPlayerCosmetics.filter((x) => typeof x === "string"),
        ]),
      )
    : def.ownedPlayerCosmetics;

  const ownedMonster = Array.isArray(obj.ownedMonsterCosmetics)
    ? Array.from(
        new Set([
          "stalker-obsidian",
          ...obj.ownedMonsterCosmetics.filter((x) => typeof x === "string"),
        ]),
      )
    : def.ownedMonsterCosmetics;

  const eqPlayer =
    typeof obj.equippedPlayerCosmetic === "string" &&
    ownedPlayer.includes(obj.equippedPlayerCosmetic)
      ? obj.equippedPlayerCosmetic
      : "explorer-classic";

  const eqMonster =
    typeof obj.equippedMonsterCosmetic === "string" &&
    ownedMonster.includes(obj.equippedMonsterCosmetic)
      ? obj.equippedMonsterCosmetic
      : "stalker-obsidian";

  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    totalCoins: safeNonNegInt(obj.totalCoins, 0),
    records: {
      highestScore: safeNonNegInt(rec.highestScore, 0),
      longestDistance: safeNonNegInt(rec.longestDistance, 0),
      bestSurvivalTime: safeNonNegFloat(rec.bestSurvivalTime, 0),
      mostCoinsInRun: safeNonNegInt(rec.mostCoinsInRun, 0),
      totalRuns: safeNonNegInt(rec.totalRuns, 0),
      lifetimeCoins: safeNonNegInt(rec.lifetimeCoins, 0),
      totalObstaclesAvoided: safeNonNegInt(rec.totalObstaclesAvoided, 0),
    },
    consumables: {
      invincibility: safeNonNegInt(cons["invincibility"], 0),
      repellent: safeNonNegInt(cons["repellent"], 0),
      magnet: safeNonNegInt(cons["magnet"], 0),
      multiplier: safeNonNegInt(cons["multiplier"], 0),
      speedBoost: safeNonNegInt(cons["speedBoost"], 0),
    },
    upgrades: {
      magnetDuration: Math.min(5, safeNonNegInt(upg["magnetDuration"], 0)),
      shieldDuration: Math.min(5, safeNonNegInt(upg["shieldDuration"], 0)),
      coinBonus: Math.min(4, safeNonNegInt(upg["coinBonus"], 0)),
      monsterRecovery: Math.min(5, safeNonNegInt(upg["monsterRecovery"], 0)),
      extraShield: Math.min(3, safeNonNegInt(upg["extraShield"], 0)),
    },
    ownedPlayerCosmetics: ownedPlayer,
    ownedMonsterCosmetics: ownedMonster,
    equippedPlayerCosmetic: eqPlayer,
    equippedMonsterCosmetic: eqMonster,
  };
}

export class PersistenceService {
  private storage: StorageAdapter | null;

  constructor(storage?: StorageAdapter | null) {
    this.storage = storage !== undefined ? storage : getBrowserStorage();
  }

  loadProfile(): PlayerProfile {
    if (!this.storage) return createDefaultProfile();
    try {
      const raw = this.storage.getItem(STORAGE_PROFILE_KEY);
      if (raw) {
        return sanitizeProfile(JSON.parse(raw));
      }
      // Migrate legacy v1 best score if present
      const legacyBest = this.storage.getItem(LEGACY_BEST_KEY);
      const profile = createDefaultProfile();
      if (legacyBest) {
        const parsed = Number.parseInt(legacyBest, 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          profile.records.highestScore = parsed;
        }
      }
      return profile;
    } catch {
      return createDefaultProfile();
    }
  }

  saveProfile(profile: PlayerProfile): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(
        STORAGE_PROFILE_KEY,
        JSON.stringify({ ...profile, schemaVersion: PROFILE_SCHEMA_VERSION }),
      );
    } catch {
      // Ignore quota / private-mode storage errors
    }
  }

  loadSettings(): GameSettings {
    const def = createDefaultSettings();
    if (!this.storage) return def;
    try {
      const raw =
        this.storage.getItem(STORAGE_SETTINGS_KEY) ?? this.storage.getItem(LEGACY_SETTINGS_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        soundEnabled:
          typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : def.soundEnabled,
        volume:
          typeof parsed.volume === "number" && parsed.volume >= 0 && parsed.volume <= 1
            ? parsed.volume
            : def.volume,
        reduceShake: typeof parsed.reduceShake === "boolean" ? parsed.reduceShake : def.reduceShake,
        reduceJumpscare:
          typeof parsed.reduceJumpscare === "boolean"
            ? parsed.reduceJumpscare
            : def.reduceJumpscare,
      };
    } catch {
      return def;
    }
  }

  saveSettings(settings: GameSettings): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }
}

export function applyRunToRecords(profile: PlayerProfile, summary: RunSummary): PlayerProfile {
  const prev = profile.records;
  return {
    ...profile,
    records: {
      highestScore: Math.max(prev.highestScore, Math.floor(summary.score)),
      longestDistance: Math.max(prev.longestDistance, Math.floor(summary.distance)),
      bestSurvivalTime: Math.max(prev.bestSurvivalTime, summary.survivalTime),
      mostCoinsInRun: Math.max(prev.mostCoinsInRun, Math.floor(summary.runCoins)),
      totalRuns: prev.totalRuns + 1,
      lifetimeCoins: prev.lifetimeCoins,
      totalObstaclesAvoided: prev.totalObstaclesAvoided + Math.floor(summary.obstaclesAvoided),
    },
  };
}

export function creditCoinsToProfile(profile: PlayerProfile, amount: number): PlayerProfile {
  if (amount <= 0 || !Number.isFinite(amount)) return profile;
  const delta = Math.floor(amount);
  return {
    ...profile,
    totalCoins: profile.totalCoins + delta,
    records: {
      ...profile.records,
      lifetimeCoins: profile.records.lifetimeCoins + delta,
    },
  };
}

export const persistenceService = new PersistenceService();
