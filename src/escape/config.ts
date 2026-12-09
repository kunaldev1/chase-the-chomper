import { seededRandom } from "./random";

export const ESCAPE_CONFIG = {
  MIN_PLAYERS: 3,
  MAX_PLAYERS: 6,
  MAP_HALF_WIDTH: 50,
  MAP_HALF_DEPTH: 38,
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
  MECHANISM_SECONDS: 25,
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
  /** Survivors only see the monster when it is this close. */
  MONSTER_VISIBLE_RANGE: 45,
  // Coins
  TOWER_REWARD: 40,
  RESCUE_REWARD: 25,
  ESCAPE_REWARD: 100,
  KILL_REWARD: 60,
  TRAP_REWARD: 25,
  HOUSE_COINS_MIN: 20,
  HOUSE_COINS_MAX: 50,
  OPEN_COINS_MIN: 8,
  OPEN_COINS_MAX: 25,
  HOUSE_CHEST_CHANCE: 0.85,
  OPEN_CHEST_CHANCE: 0.4,
  // Items
  ADRENALINE_CHANCE: 0.35,
  ADRENALINE_SECONDS: 4,
  ADRENALINE_SPEED: 1.3,
  MAX_ADRENALINE: 2,
  // Monster traps
  MAX_TRAPS: 3,
  TRAP_COOLDOWN: 6,
  TRAP_SECONDS: 3.5,
  TRAP_TRIGGER_RANGE: 0.9,
  TRAP_SEEN_RANGE: 7,
  ALARM_SECONDS: 20,
  // When the towers are not repaired in time the monster goes berserk.
  DOOM_SPEED: 9.5,
  DOOM_CATCH_RANGE: 1.6,
  DOOM_MAX_SECONDS: 60,
} as const;

/** The ending scene, in seconds from its start. Timed on the server so every screen sees the same. */
export const CUTSCENE = {
  /** The last survivor starts this far in front of the gate, running toward it. */
  runnerStart: 14,
  /** The monster starts this far behind the survivor. */
  chaseGap: 12,
  runnerSpeed: 3.5,
  monsterSpeed: 10.5,
  catchAt: 1.5,
  roarUntil: 2.8,
  raiseUntil: 3.6,
  slamAt: 3.9,
  blackAt: 4.3,
  total: 5.8,
} as const;

export interface Point {
  x: number;
  z: number;
}

export interface Collider extends Point {
  r: number;
  kind: "pillar" | "rock" | "altar" | "tree";
}

/** An axis-aligned block: centre and full size. */
export interface Box extends Point {
  w: number;
  d: number;
}

export interface ChestSpot extends Point {
  /** Stones inside. */
  loot: number;
  /** Chests inside buildings are far more likely to be there. */
  inside: boolean;
}

const HOUSE = { halfWidth: 4.5, halfDepth: 3, thickness: 1, doorWidth: 2.4 };

/** A small stone building with one door on its south side (+z). */
function house(cx: number, cz: number): { walls: Box[]; door: Box; chest: ChestSpot } {
  const { halfWidth: hw, halfDepth: hd, thickness: t, doorWidth } = HOUSE;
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
    chest: { x: cx, z: cz - hd + 1.4, loot: 2, inside: true },
  };
}

export const HOUSE_CENTRES: readonly Point[] = [
  { x: -22, z: -24 },
  { x: 22, z: -24 },
  { x: -34, z: 0 },
  { x: 34, z: 0 },
  { x: -14, z: 22 },
  { x: 14, z: 22 },
  { x: -32, z: 24 },
  { x: 32, z: 24 },
  { x: 0, z: -14 },
];
const HOUSES = HOUSE_CENTRES.map((c) => house(c.x, c.z));

/** Fixed walls. The server and the 3D scene both use them. */
export const WALLS: readonly Box[] = HOUSES.flatMap((h) => h.walls);

/** Doors block the way while closed. Anyone can open or close them with Use. */
export const DOORS: readonly Box[] = HOUSES.map((h) => h.door);

const OPEN_CHESTS: readonly Point[] = [
  { x: -22, z: 4 },
  { x: 22, z: 5 },
  { x: -8, z: 17 },
  { x: 8, z: -18 },
  { x: -44, z: -10 },
  { x: 44, z: -8 },
  { x: -30, z: -14 },
  { x: 30, z: -14 },
  { x: -44, z: 28 },
  { x: 44, z: 28 },
];

/** Houses come first, then chests lying out in the open. Each match only some of them exist. */
export const CHESTS: readonly ChestSpot[] = [
  ...HOUSES.map((h) => h.chest),
  ...OPEN_CHESTS.map((c) => ({ ...c, loot: 1, inside: false })),
];

export const TEMPLE_MAP = {
  monsterSpawn: { x: 0, z: -30 },
  survivorSpawn: { x: 0, z: 30 },
  /** The four towers. All of them must be repaired to open the gate. */
  mechanisms: [
    { x: -38, z: -26 },
    { x: 38, z: -26 },
    { x: -40, z: 12 },
    { x: 40, z: 12 },
  ],
  gate: { x: 0, z: 36 },
} as const satisfies Record<string, Point | readonly Point[]>;

// ---- Scenery that blocks you, generated once from a fixed seed ----

const TEMPLE: Collider[] = [
  { x: -12, z: 8, r: 0.8, kind: "pillar" },
  { x: 12, z: 8, r: 0.8, kind: "pillar" },
  { x: -12, z: -8, r: 0.8, kind: "pillar" },
  { x: 12, z: -8, r: 0.8, kind: "pillar" },
  { x: 0, z: 0, r: 1.6, kind: "altar" },
  { x: -30, z: 17, r: 0.8, kind: "pillar" },
  { x: 30, z: 17, r: 0.8, kind: "pillar" },
  { x: -30, z: -18, r: 0.8, kind: "pillar" },
  { x: 30, z: -18, r: 0.8, kind: "pillar" },
];

interface Reserved extends Point {
  r: number;
}

/** Areas kept free of generated scenery. */
const RESERVED: Reserved[] = [
  { ...TEMPLE_MAP.monsterSpawn, r: 6 },
  { ...TEMPLE_MAP.survivorSpawn, r: 8 },
  { ...TEMPLE_MAP.gate, r: 8 },
  ...TEMPLE_MAP.mechanisms.map((m) => ({ ...m, r: 6 })),
  ...HOUSE_CENTRES.map((c) => ({ ...c, r: 8 })),
  ...OPEN_CHESTS.map((c) => ({ ...c, r: 3.5 })),
];

function generateScenery(): { solids: Collider[]; bushes: Point[] } {
  const random = seededRandom(20241208);
  const solids: Collider[] = [...TEMPLE];
  const bushes: Point[] = [];
  const reach = (half: number) => (random() * 2 - 1) * (half - 4);
  const place = (
    count: number,
    radius: number,
    solidGap: number,
    bushGap: number,
    add: (x: number, z: number) => void,
  ) => {
    let placed = 0;
    for (let attempt = 0; attempt < 4000 && placed < count; attempt += 1) {
      const x = reach(ESCAPE_CONFIG.MAP_HALF_WIDTH);
      const z = reach(ESCAPE_CONFIG.MAP_HALF_DEPTH);
      if (RESERVED.some((r) => Math.hypot(x - r.x, z - r.z) < r.r + radius)) continue;
      if (solids.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + radius + solidGap)) continue;
      if (bushes.some((b) => Math.hypot(x - b.x, z - b.z) < radius + 1.2 + bushGap)) continue;
      add(x, z);
      placed += 1;
    }
  };
  const round = (value: number) => Math.round(value * 10) / 10;
  place(16, 1.3, 4, 2, (x, z) =>
    solids.push({ x: round(x), z: round(z), r: round(1 + random() * 0.5), kind: "rock" }),
  );
  place(34, 0.55, 4, 2, (x, z) => solids.push({ x: round(x), z: round(z), r: 0.55, kind: "tree" }));
  place(28, 1.2, 1.5, 7, (x, z) => bushes.push({ x: round(x), z: round(z) }));
  return { solids, bushes };
}

const scenery = generateScenery();

/** Solid objects. The server stops players walking through them, and the 3D scene draws them. */
export const COLLIDERS: readonly Collider[] = scenery.solids;

/** Bushes. Stand still in one to hide. */
export const HIDING_SPOTS: readonly Point[] = scenery.bushes;
