export const ESCAPE_CONFIG = {
  MIN_PLAYERS: 3,
  MAX_PLAYERS: 6,
  MAP_HALF_WIDTH: 20,
  MAP_HALF_DEPTH: 15,
  PREPARE_SECONDS: 15,
  HUNT_SECONDS: 360,
  SURVIVOR_SPEED: 4,
  SURVIVOR_SPRINT_SPEED: 6,
  MONSTER_SPEED: 5,
  MONSTER_BURST_SPEED: 8.5,
  STAMINA_SECONDS: 5,
  STAMINA_REGEN_PER_SEC: 0.6,
  ATTACK_RANGE: 1.6,
  ATTACK_COOLDOWN: 2,
  BURST_SECONDS: 3,
  BURST_COOLDOWN: 14,
  ROAR_RANGE: 14,
  ROAR_REVEAL_SECONDS: 3,
  ROAR_COOLDOWN: 20,
  INTERACT_RANGE: 2,
  MECHANISM_SECONDS: 20,
  RESCUE_SECONDS: 4,
  BLEED_OUT_SECONDS: 40,
  RESCUE_PROTECTION_SECONDS: 3,
  MAX_DOWNS: 2,
  HIDE_DETECT_RANGE: 2,
  MONSTER_SIGHT_RANGE: 12,
  RECONNECT_GRACE_SECONDS: 30,
} as const;

export interface Point {
  x: number;
  z: number;
}

export const TEMPLE_MAP = {
  monsterSpawn: { x: 0, z: -12 },
  survivorSpawn: { x: 0, z: 12 },
  mechanisms: [
    { x: -15, z: -6 },
    { x: 15, z: -6 },
  ],
  gate: { x: 0, z: 14.5 },
  hidingSpots: [
    { x: -12, z: 8 },
    { x: 12, z: 8 },
    { x: -5, z: -2 },
    { x: 6, z: -9 },
  ],
} as const satisfies Record<string, Point | readonly Point[]>;
