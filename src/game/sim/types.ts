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

export type PowerupKind = "invincibility" | "repellent" | "magnet" | "multiplier";

export type MonsterThreat = "safe" | "warning" | "critical";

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
}

export interface GameSettings {
  soundEnabled: boolean;
  volume: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  distance: number;
  coins: number;
  speed: number;
  monsterDistance: number;
  monsterThreat: MonsterThreat;
  powerups: ActivePowerups;
  streak: number;
  hitFlash: number;
  captureProgress: number;
}

export interface SimEvents {
  jumped: boolean;
  slid: boolean;
  laneChanged: boolean;
  coinCollected: number;
  powerupCollected: PowerupKind | null;
  hitObstacle: boolean;
  captured: boolean;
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
  MONSTER_CLEAN_RECOVERY: 3.4,
  MONSTER_PASSIVE_PRESSURE: 0.55,
  POWERUP_DURATION: {
    invincibility: 6.5,
    repellent: 7.5,
    magnet: 8.5,
    multiplier: 10,
  },
  SPAWN_AHEAD_Z: -125,
  DESPAWN_BEHIND_Z: 18,
  CAPTURE_DURATION: 1.45,
} as const;