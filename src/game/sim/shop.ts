import type { PlayerProfile, PowerupKind, UpgradeKind } from "./types";

export interface ConsumableItemDef {
  id: PowerupKind;
  name: string;
  description: string;
  price: number;
  hotkey: string;
}

export interface UpgradeItemDef {
  id: UpgradeKind;
  name: string;
  description: string;
  basePrice: number;
  priceStep: number;
  maxLevel: number;
  effectPerLevelLabel: string;
}

export interface CosmeticItemDef {
  id: string;
  target: "player" | "monster";
  name: string;
  description: string;
  price: number;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    glow: string;
  };
}

export const CONSUMABLE_CATALOG: readonly ConsumableItemDef[] = [
  {
    id: "repellent",
    name: "Monster Repellent",
    description: "Pushes the stalking monster back and holds it at bay.",
    price: 40,
    hotkey: "1",
  },
  {
    id: "invincibility",
    name: "Invincibility Shield",
    description: "Smash safely through obstacles for a short burst.",
    price: 55,
    hotkey: "2",
  },
  {
    id: "magnet",
    name: "Coin Magnet",
    description: "Pulls nearby temple coins straight into your lane.",
    price: 35,
    hotkey: "3",
  },
  {
    id: "multiplier",
    name: "Double Coins & Score",
    description: "Doubles coin value and score earned while active.",
    price: 50,
    hotkey: "4",
  },
  {
    id: "speedBoost",
    name: "Speed Boost",
    description: "Surges forward faster and widens your gap from the monster.",
    price: 45,
    hotkey: "5",
  },
] as const;

export const UPGRADE_CATALOG: readonly UpgradeItemDef[] = [
  {
    id: "magnetDuration",
    name: "Magnet Duration",
    description: "Extends Coin Magnet active time.",
    basePrice: 60,
    priceStep: 50,
    maxLevel: 5,
    effectPerLevelLabel: "+1.5s per level",
  },
  {
    id: "shieldDuration",
    name: "Shield Duration",
    description: "Extends Invincibility Shield active time.",
    basePrice: 75,
    priceStep: 60,
    maxLevel: 5,
    effectPerLevelLabel: "+1.2s per level",
  },
  {
    id: "coinBonus",
    name: "Relic Coin Bonus",
    description: "Increases coins earned from every coin pickup.",
    basePrice: 90,
    priceStep: 80,
    maxLevel: 4,
    effectPerLevelLabel: "+1 bonus coin per level",
  },
  {
    id: "monsterRecovery",
    name: "Monster Recovery",
    description: "Clean obstacle streaks push the monster back faster.",
    basePrice: 70,
    priceStep: 55,
    maxLevel: 5,
    effectPerLevelLabel: "+20% recovery per level",
  },
  {
    id: "extraShield",
    name: "Collision Ward",
    description: "Start each run with charges that absorb obstacle hits.",
    basePrice: 120,
    priceStep: 110,
    maxLevel: 3,
    effectPerLevelLabel: "+1 hit absorbed per run",
  },
] as const;

export const PLAYER_COSMETICS: readonly CosmeticItemDef[] = [
  {
    id: "explorer-classic",
    target: "player",
    name: "Temple Explorer",
    description: "Classic amber tunic and moss hood.",
    price: 0,
    palette: { primary: "#d48c46", secondary: "#3c5a4d", accent: "#2f3b44", glow: "#f5c542" },
  },
  {
    id: "sun-forged",
    target: "player",
    name: "Sun-Forged Relic",
    description: "Gilded desert armor with crimson trim.",
    price: 120,
    palette: { primary: "#eab308", secondary: "#991b1b", accent: "#3f2e21", glow: "#fde047" },
  },
  {
    id: "jade-guardian",
    target: "player",
    name: "Jade Guardian",
    description: "Emerald temple vestment with teal hood.",
    price: 180,
    palette: { primary: "#10b981", secondary: "#0f766e", accent: "#1e293b", glow: "#34d399" },
  },
  {
    id: "shadow-runner",
    target: "player",
    name: "Nightfall Scout",
    description: "Obsidian cloak stitched with moonlit silver.",
    price: 240,
    palette: { primary: "#334155", secondary: "#0f172a", accent: "#1e1b4b", glow: "#38bdf8" },
  },
] as const;

export const MONSTER_COSMETICS: readonly CosmeticItemDef[] = [
  {
    id: "stalker-obsidian",
    target: "monster",
    name: "Temple Stalker",
    description: "Ancient obsidian beast with crimson eyes.",
    price: 0,
    palette: { primary: "#1a161b", secondary: "#2c1d24", accent: "#b91c1c", glow: "#ff1a1a" },
  },
  {
    id: "bloodmoon-fiend",
    target: "monster",
    name: "Bloodmoon Fiend",
    description: "Crimson-plated terror forged in volcanic ash.",
    price: 150,
    palette: { primary: "#3b0a12", secondary: "#7f1d1d", accent: "#f97316", glow: "#ff4500" },
  },
  {
    id: "emerald-idol",
    target: "monster",
    name: "Cursed Jade Idol",
    description: "Moss-carved guardian pulsing with eerie jade fire.",
    price: 200,
    palette: { primary: "#0f2922", secondary: "#115e59", accent: "#10b981", glow: "#34d399" },
  },
  {
    id: "frost-wraith",
    target: "monster",
    name: "Moonlit Wraith",
    description: "Pale bone carapace with glacial blue eyes.",
    price: 260,
    palette: { primary: "#1e293b", secondary: "#475569", accent: "#38bdf8", glow: "#7dd3fc" },
  },
] as const;

export function getUpgradePrice(def: UpgradeItemDef, currentLevel: number): number {
  return def.basePrice + currentLevel * def.priceStep;
}

export function getPlayerCosmeticPalette(id: string): CosmeticItemDef["palette"] {
  return (PLAYER_COSMETICS.find((c) => c.id === id) ?? PLAYER_COSMETICS[0]!).palette;
}

export function getMonsterCosmeticPalette(id: string): CosmeticItemDef["palette"] {
  return (MONSTER_COSMETICS.find((c) => c.id === id) ?? MONSTER_COSMETICS[0]!).palette;
}

export interface PurchaseResult {
  ok: boolean;
  reason?: string;
  profile: PlayerProfile;
}

export function buyConsumable(profile: PlayerProfile, kind: PowerupKind): PurchaseResult {
  const def = CONSUMABLE_CATALOG.find((item) => item.id === kind);
  if (!def) return { ok: false, reason: "Unknown item", profile };
  if (profile.totalCoins < def.price) {
    return { ok: false, reason: "Not enough coins", profile };
  }
  return {
    ok: true,
    profile: {
      ...profile,
      totalCoins: profile.totalCoins - def.price,
      consumables: {
        ...profile.consumables,
        [kind]: (profile.consumables[kind] ?? 0) + 1,
      },
    },
  };
}

export function buyUpgrade(profile: PlayerProfile, kind: UpgradeKind): PurchaseResult {
  const def = UPGRADE_CATALOG.find((item) => item.id === kind);
  if (!def) return { ok: false, reason: "Unknown upgrade", profile };
  const currentLevel = profile.upgrades[kind] ?? 0;
  if (currentLevel >= def.maxLevel) {
    return { ok: false, reason: "Already at max level", profile };
  }
  const price = getUpgradePrice(def, currentLevel);
  if (profile.totalCoins < price) {
    return { ok: false, reason: "Not enough coins", profile };
  }
  return {
    ok: true,
    profile: {
      ...profile,
      totalCoins: profile.totalCoins - price,
      upgrades: {
        ...profile.upgrades,
        [kind]: currentLevel + 1,
      },
    },
  };
}

export function buyCosmetic(
  profile: PlayerProfile,
  target: "player" | "monster",
  cosmeticId: string,
): PurchaseResult {
  const list = target === "player" ? PLAYER_COSMETICS : MONSTER_COSMETICS;
  const def = list.find((item) => item.id === cosmeticId);
  if (!def) return { ok: false, reason: "Unknown cosmetic", profile };

  const ownedList =
    target === "player" ? profile.ownedPlayerCosmetics : profile.ownedMonsterCosmetics;
  if (ownedList.includes(cosmeticId)) {
    return { ok: false, reason: "Already owned", profile };
  }
  if (profile.totalCoins < def.price) {
    return { ok: false, reason: "Not enough coins", profile };
  }

  if (target === "player") {
    return {
      ok: true,
      profile: {
        ...profile,
        totalCoins: profile.totalCoins - def.price,
        ownedPlayerCosmetics: [...profile.ownedPlayerCosmetics, cosmeticId],
        equippedPlayerCosmetic: cosmeticId,
      },
    };
  }

  return {
    ok: true,
    profile: {
      ...profile,
      totalCoins: profile.totalCoins - def.price,
      ownedMonsterCosmetics: [...profile.ownedMonsterCosmetics, cosmeticId],
      equippedMonsterCosmetic: cosmeticId,
    },
  };
}

export function equipCosmetic(
  profile: PlayerProfile,
  target: "player" | "monster",
  cosmeticId: string,
): PlayerProfile {
  const ownedList =
    target === "player" ? profile.ownedPlayerCosmetics : profile.ownedMonsterCosmetics;
  if (!ownedList.includes(cosmeticId)) return profile;
  return target === "player"
    ? { ...profile, equippedPlayerCosmetic: cosmeticId }
    : { ...profile, equippedMonsterCosmetic: cosmeticId };
}

export function consumeInventoryItem(
  profile: PlayerProfile,
  kind: PowerupKind,
): { ok: boolean; profile: PlayerProfile } {
  const current = profile.consumables[kind] ?? 0;
  if (current <= 0) return { ok: false, profile };
  return {
    ok: true,
    profile: {
      ...profile,
      consumables: {
        ...profile.consumables,
        [kind]: current - 1,
      },
    },
  };
}
