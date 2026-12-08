export const ESCAPE_CONFIG = {
  MIN_PLAYERS: 3,
  MAX_PLAYERS: 6,
  MAP_HALF_WIDTH: 32,
  MAP_HALF_DEPTH: 24,
  PREPARE_SECONDS: 15,
  HUNT_SECONDS: 420,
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
  ROAR_RANGE: 20,
  ROAR_REVEAL_SECONDS: 3,
  ROAR_COOLDOWN: 20,
  INTERACT_RANGE: 2,
  MECHANISM_SECONDS: 20,
  RESCUE_SECONDS: 4,
  BLEED_OUT_SECONDS: 40,
  RESCUE_PROTECTION_SECONDS: 3,
  MAX_DOWNS: 2,
  HIDE_DETECT_RANGE: 2,
  MONSTER_SIGHT_RANGE: 14,
  RECONNECT_GRACE_SECONDS: 30,
  PLAYER_RADIUS: 0.5,
  DOOR_SECONDS: 0.6,
  CHEST_SECONDS: 3,
  MAX_STONES: 2,
  THROW_RANGE: 14,
  THROW_COOLDOWN: 1,
  STONE_STUN_SECONDS: 2,
  NOISE_SECONDS: 4,
  /** Survivors feel the monster closer than this: the heartbeat and screen effects grow. */
  TERROR_RANGE: 26,
} as const;

export interface Point {
  x: number;
  z: number;
}

export interface Collider extends Point {
  r: number;
  kind: "pillar" | "rock" | "altar" | "tree";
}

/** Solid objects. The server stops players walking through them, and the 3D scene draws them. */
export const COLLIDERS: readonly Collider[] = [
  // The temple in the middle: pillars around an altar.
  { x: -8, z: 5, r: 0.8, kind: "pillar" },
  { x: 8, z: 5, r: 0.8, kind: "pillar" },
  { x: -8, z: -5, r: 0.8, kind: "pillar" },
  { x: 8, z: -5, r: 0.8, kind: "pillar" },
  { x: 0, z: 0, r: 1.6, kind: "altar" },
  // Ruined pillars in the outer courtyard.
  { x: -18, z: 10, r: 0.8, kind: "pillar" },
  { x: 18, z: 10, r: 0.8, kind: "pillar" },
  { x: -18, z: -12, r: 0.8, kind: "pillar" },
  { x: 18, z: -12, r: 0.8, kind: "pillar" },
  // Boulders.
  { x: -4, z: -11, r: 1, kind: "rock" },
  { x: 4, z: 12, r: 1, kind: "rock" },
  { x: -22, z: 0, r: 1.4, kind: "rock" },
  { x: 22, z: 1, r: 1.4, kind: "rock" },
  { x: -12.5, z: -18, r: 1.2, kind: "rock" },
  { x: 12.5, z: -19.5, r: 1.2, kind: "rock" },
  { x: -26, z: 15, r: 1.3, kind: "rock" },
  { x: 25, z: 16, r: 1.3, kind: "rock" },
  { x: -11, z: 16, r: 1.1, kind: "rock" },
  { x: 12, z: -8, r: 1.1, kind: "rock" },
  // Old trees growing inside the ruins.
  { x: -13, z: -6, r: 0.55, kind: "tree" },
  { x: 14, z: -3, r: 0.55, kind: "tree" },
  { x: -23, z: -14, r: 0.55, kind: "tree" },
  { x: 23, z: -15, r: 0.55, kind: "tree" },
  { x: -28, z: 5, r: 0.55, kind: "tree" },
  { x: 28, z: 6, r: 0.55, kind: "tree" },
  { x: -20, z: 19, r: 0.55, kind: "tree" },
  { x: 20, z: 20, r: 0.55, kind: "tree" },
  { x: -6, z: -17, r: 0.55, kind: "tree" },
  { x: 7, z: 17, r: 0.55, kind: "tree" },
];

/** An axis-aligned block: centre and full size. */
export interface Box extends Point {
  w: number;
  d: number;
}

const VAULT = { halfWidth: 4, halfDepth: 2.5, thickness: 1, doorWidth: 2.4 };

/** A small stone room with one door facing the courtyard (+z). */
function vault(cx: number, cz: number): { walls: Box[]; door: Box } {
  const { halfWidth: hw, halfDepth: hd, thickness: t, doorWidth } = VAULT;
  const piece = hw + t / 2 - doorWidth / 2;
  const pieceX = (doorWidth / 2 + hw + t / 2) / 2;
  return {
    walls: [
      { x: cx, z: cz - hd, w: hw * 2 + t, d: t },
      { x: cx - hw, z: cz, w: t, d: hd * 2 },
      { x: cx + hw, z: cz, w: t, d: hd * 2 },
      { x: cx - pieceX, z: cz + hd, w: piece, d: t },
      { x: cx + pieceX, z: cz + hd, w: piece, d: t },
    ],
    door: { x: cx, z: cz + hd, w: doorWidth, d: 0.5 },
  };
}

const VAULTS = [vault(-20, -20), vault(20, -20)];

/** Fixed walls. The server and the 3D scene both use them. */
export const WALLS: readonly Box[] = VAULTS.flatMap((v) => v.walls);

/** Doors block the way while closed. Anyone can open or close them with Use. */
export const DOORS: readonly Box[] = VAULTS.map((v) => v.door);

export interface ChestSpot extends Point {
  /** How many stones searching it gives. */
  loot: number;
}

export const CHESTS: readonly ChestSpot[] = [
  { x: -20, z: -20.3, loot: 2 },
  { x: 20, z: -20.3, loot: 2 },
  { x: -14, z: 1, loot: 1 },
  { x: 14, z: 2, loot: 1 },
  { x: -27, z: 21, loot: 1 },
  { x: 27, z: 21, loot: 1 },
];

export const TEMPLE_MAP = {
  monsterSpawn: { x: 0, z: -19 },
  survivorSpawn: { x: 0, z: 19 },
  mechanisms: [
    { x: -26, z: -8 },
    { x: 26, z: -8 },
  ],
  gate: { x: 0, z: 23 },
  /** Bushes. Stand still in one to hide. */
  hidingSpots: [
    { x: -22, z: 12 },
    { x: 22, z: 12 },
    { x: -13, z: 12 },
    { x: 13, z: 9 },
    { x: -5, z: -7 },
    { x: 6, z: -6 },
    { x: -19, z: -5 },
    { x: 19, z: -4 },
    { x: -10, z: -15 },
    { x: 11, z: -14 },
    { x: -27, z: -2 },
    { x: 27, z: -1 },
  ],
} as const satisfies Record<string, Point | readonly Point[]>;
