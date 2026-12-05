export type GamePhase = "title" | "playing" | "paused" | "capturing" | "gameover";

export type LaneIndex = -1 | 0 | 1;

export type ObstacleKind =
  | "barrier"
  | "rock"
  | "log"
  | "gap"
  | "overhead"
  | "moving"
  | "fire";

export type PowerupKind = "invincibility" | "repellent" | "magnet" | "multiplier" | "speedBoost";

export type MonsterThreat = "safe" | "warning" | "critical";

export type CaptureVariant = "bridgeThrow" | "shadowDevour";

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  lane: LaneIndex;
  z: number;
  /** For moving hazards: oscillation phase & speed */
  movePhase: number;
  moveSpeed: number;
  /** Current X in world space (updated for moving hazards) */
  x: number;
  hit: boolean;
  passed: boolean;
  /** Set when the player jumped, slid or changed lanes to get past it */
  cleared?: boolean;
}

export interface CoinEntity {
  id: number;
  lane: LaneIndex;
  z: number;
  y: number;
  x: number;
  collected: boolean;
}

export interface PowerupEntity {
  id: number;
  kind: PowerupKind;
  lane: LaneIndex;
  z: number;
  y: number;
  collected: boolean;
}

export interface ActivePowerups {
  invincibility: number;
  repellent: number;
  magnet: number;
  multiplier: number;
  speedBoost: number;
}

export interface GameSettings {
  soundEnabled: boolean;
  volume: number;
  reduceShake: boolean;
  reduceJumpscare: boolean;
}

export type UpgradeKind =
  | "magnetDuration"
  | "shieldDuration"
  | "coinBonus"
  | "monsterRecovery"
  | "extraShield";

export interface PersonalRecords {
  highestScore: number;
  longestDistance: number;
  bestSurvivalTime: number;
  mostCoinsInRun: number;
  totalRuns: number;
  lifetimeCoins: number;
  totalObstaclesAvoided: number;
}

export interface PlayerProfile {
  schemaVersion: number;
  totalCoins: number;
  records: PersonalRecords;
  consumables: Record<PowerupKind, number>;
  upgrades: Record<UpgradeKind, number>;
  ownedPlayerCosmetics: string[];
  ownedMonsterCosmetics: string[];
  equippedPlayerCosmetic: string;
  equippedMonsterCosmetic: string;
}

export interface RunSummary {
  score: number;
  distance: number;
  survivalTime: number;
  runCoins: number;
  obstaclesAvoided: number;
  isNewBestScore: boolean;
  newRecords: {
    score: boolean;
    distance: boolean;
    survivalTime: boolean;
    coins: boolean;
  };
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  distance: number;
  survivalTime: number;
  coins: number;
  totalCoins: number;
  consumables: Record<PowerupKind, number>;
  obstaclesAvoided: number;
  speed: number;
  monsterDistance: number;
  monsterThreat: MonsterThreat;
  mistakeStreak: number;
  shieldCharges: number;
  powerups: ActivePowerups;
  streak: number;
  hitFlash: number;
  captureProgress: number;
  captureVariant: CaptureVariant;
}

export interface SimEvents {
  jumped: boolean;
  landed: boolean;
  slid: boolean;
  laneChanged: boolean;
  footstep: boolean;
  coinCollected: number;
  powerupCollected: PowerupKind | null;
  hitObstacle: boolean;
  shieldAbsorbed: boolean;
  captured: boolean;
  captureImpact: boolean;
  nearMiss: boolean;
}

export const GAME_CONFIG = {
  LANE_WIDTH: 2.6,
  TRACK_SEGMENT_LENGTH: 20,
  TRACK_SEGMENT_COUNT: 9,
  BASE_SPEED: 16,
  MAX_SPEED: 34,
  SPEED_RAMP_PER_SEC: 0.24,
  LANE_LERP_RATE: 15,
  GRAVITY: 38,
  JUMP_VELOCITY: 14.5,
  FAST_FALL_VELOCITY: -24,
  SLIDE_DURATION: 0.65,
  MONSTER_MAX_DIST: 100,
  MONSTER_START_DIST: 68,
  MONSTER_HIT_PENALTY: 28,
  MONSTER_COMPOUND_PENALTY: 11,
  MONSTER_MAX_COMPOUND_PENALTY: 22,
  MONSTER_FIRST_HIT_FLOOR: 8,
  MONSTER_CLEAN_RECOVERY: 3.4,
  MONSTER_PASSIVE_PRESSURE: 0.55,
  POWERUP_DURATION: {
    invincibility: 6.5,
    repellent: 7.5,
    magnet: 8.5,
    multiplier: 10,
    speedBoost: 5.5,
  },
  SPAWN_AHEAD_Z: -125,
  DESPAWN_BEHIND_Z: 18,
  FOOTSTEP_STRIDE_METERS: 2.4,
  ROW_GAP_START_MIN: 18,
  ROW_GAP_END_MIN: 15,
  ROW_GAP_START_MAX: 23,
  ROW_GAP_END_MAX: 20,
  CAPTURE_DURATION: 1.75,
} as const;