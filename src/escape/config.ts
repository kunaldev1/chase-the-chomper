import { seededRandom } from "./random";

export const ESCAPE_CONFIG = {
  MIN_PLAYERS: 3,
  MAX_PLAYERS: 6,
  MAP_HALF_WIDTH: 64,
  MAP_HALF_DEPTH: 48,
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
  MECHANISM_SECONDS: 30,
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
  TERROR_RANGE: 15,
  /** Survivors only see the monster when it is this close. */
  MONSTER_VISIBLE_RANGE: 15,
  // The monster can hit a tower being repaired, but each tower can only be hit now and then.
  TOWER_ATTACK_RANGE: 3.5,
  TOWER_DAMAGE: 0.15,
  TOWER_LOCK_SECONDS: 15,
  // While repairing, a "skill check" now and then: hit it for a bonus, miss it for a setback.
  SKILL_MIN_GAP: 7,
  SKILL_MAX_GAP: 13,
  SKILL_WINDOW: 1.4,
  SKILL_BONUS: 0.04,
  SKILL_PENALTY: 0.07,
  // Blackouts put the torches out for a short while.
  BLACKOUT_FIRST: 80,
  BLACKOUT_GAP_MIN: 90,
  BLACKOUT_GAP_MAX: 140,
  BLACKOUT_SECONDS: 12,
  /** The monster gets faster with every tower that is repaired. */
  RAGE_PER_TOWER: 0.05,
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

export interface Wall extends Box {
  height: number;
  /** Ruined wall standing in the open, as opposed to part of a building. */
  ruin: boolean;
}

export interface ChestSpot extends Point {
  /** Stones inside. */
  loot: number;
  /** Chests inside buildings are far more likely to be there. */
  inside: boolean;
}

export type BuildingKind = "house" | "barn" | "garage";

export interface Building extends Point {
  kind: BuildingKind;
  /** Half width and half depth of the outer walls. */
  hw: number;
  hd: number;
  doorWidth: number;
  height: number;
  /** A tower stands in the middle of this building. */
  tower: boolean;
}

const THICKNESS = 1;
const SIZES: Record<BuildingKind, Pick<Building, "hw" | "hd" | "doorWidth" | "height">> = {
  house: { hw: 4.5, hd: 3, doorWidth: 2.4, height: 3.2 },
  barn: { hw: 8, hd: 5, doorWidth: 4.4, height: 5.2 },
  garage: { hw: 5, hd: 3.5, doorWidth: 3.8, height: 3.4 },
};

const make = (kind: BuildingKind, x: number, z: number, tower = false): Building => ({
  kind,
  x,
  z,
  tower,
  ...SIZES[kind],
});

/** Houses, barns and garages. Two of them hold a tower. */
export const BUILDINGS: readonly Building[] = [
  make("barn", -46, -30, true),
  make("garage", 46, -30, true),
  make("barn", 44, 30),
  make("garage", -44, 30),
  make("house", -22, -34),
  make("house", 22, -34),
  make("house", -34, -4),
  make("house", 34, -4),
  make("house", -18, 28),
  make("house", 18, 28),
  make("house", 0, -24),
];

/** Walls with a gap for the door on the south side (+z). */
function wallsOf(b: Building): { walls: Wall[]; door: Box } {
  const { x, z, hw, hd, doorWidth, height } = b;
  const piece = hw + THICKNESS / 2 - doorWidth / 2;
  const pieceX = (doorWidth / 2 + hw + THICKNESS / 2) / 2;
  const wall = (box: Box): Wall => ({ ...box, height, ruin: false });
  return {
    walls: [
      wall({ x, z: z - hd, w: hw * 2 + THICKNESS, d: THICKNESS }),
      wall({ x: x - hw, z, w: THICKNESS, d: hd * 2 }),
      wall({ x: x + hw, z, w: THICKNESS, d: hd * 2 }),
      wall({ x: x - pieceX, z: z + hd, w: piece, d: THICKNESS }),
      wall({ x: x + pieceX, z: z + hd, w: piece, d: THICKNESS }),
    ],
    door: { x, z: z + hd, w: doorWidth, d: 0.5 },
  };
}

const PARTS = BUILDINGS.map(wallsOf);

/** Doors block the way while closed. Anyone can open or close them with Use. */
export const DOORS: readonly Box[] = PARTS.map((p) => p.door);

/** Chests inside buildings: barns hold two, the others one. */
function chestsOf(b: Building): ChestSpot[] {
  const back = b.z - b.hd + 1.5;
  if (b.kind === "barn") {
    return [
      { x: b.x - b.hw + 2, z: back, loot: 2, inside: true },
      { x: b.x + b.hw - 2, z: back, loot: 2, inside: true },
    ];
  }
  if (b.tower) return [{ x: b.x + b.hw - 1.8, z: back, loot: 2, inside: true }];
  return [{ x: b.x, z: back, loot: 2, inside: true }];
}

const OPEN_CHESTS: readonly Point[] = [
  { x: -24, z: 6 },
  { x: 24, z: 7 },
  { x: -8, z: 24 },
  { x: 8, z: -28 },
  { x: -58, z: -14 },
  { x: 58, z: -12 },
  { x: -33, z: -22 },
  { x: 36, z: -18 },
  { x: -58, z: 38 },
  { x: 58, z: 38 },
];

/** Buildings come first, then chests lying out in the open. Each match only some of them exist. */
export const CHESTS: readonly ChestSpot[] = [
  ...BUILDINGS.flatMap(chestsOf),
  ...OPEN_CHESTS.map((c) => ({ ...c, loot: 1, inside: false })),
];

/**
 * Four towers, far from one another: two inside buildings and two in the open.
 * All of them must be repaired to open the gate.
 */
export const TEMPLE_MAP = {
  monsterSpawn: { x: 0, z: -40 },
  survivorSpawn: { x: 0, z: 40 },
  mechanisms: [
    { x: -46, z: -30 },
    { x: 46, z: -30 },
    { x: -54, z: 16 },
    { x: 54, z: 12 },
  ],
  gate: { x: 0, z: 46 },
} as const satisfies Record<string, Point | readonly Point[]>;

// ---- Scenery that blocks you, generated once from a fixed seed ----

const TEMPLE: Collider[] = [
  { x: -14, z: 9, r: 0.8, kind: "pillar" },
  { x: 14, z: 9, r: 0.8, kind: "pillar" },
  { x: -14, z: -9, r: 0.8, kind: "pillar" },
  { x: 14, z: -9, r: 0.8, kind: "pillar" },
  { x: 0, z: 0, r: 1.6, kind: "altar" },
  { x: -36, z: 20, r: 0.8, kind: "pillar" },
  { x: 36, z: 20, r: 0.8, kind: "pillar" },
  { x: -36, z: -20, r: 0.8, kind: "pillar" },
  { x: 36, z: -20, r: 0.8, kind: "pillar" },
];

interface Reserved extends Point {
  r: number;
}

/** Areas kept free of generated scenery. */
const RESERVED: Reserved[] = [
  // A clear lane just north of the survivor spawn, used as a test and a first-steps run-up.
  { x: -1, z: 9, r: 4 },
  { x: -4, z: 6, r: 4.5 },
  { ...TEMPLE_MAP.monsterSpawn, r: 7 },
  { ...TEMPLE_MAP.survivorSpawn, r: 9 },
  { ...TEMPLE_MAP.gate, r: 9 },
  ...TEMPLE_MAP.mechanisms.map((m) => ({ ...m, r: 8 })),
  ...BUILDINGS.map((b) => ({ x: b.x, z: b.z, r: Math.hypot(b.hw, b.hd) + 4 })),
  ...OPEN_CHESTS.map((c) => ({ ...c, r: 3.5 })),
  ...TEMPLE.map((c) => ({ x: c.x, z: c.z, r: c.r + 1.5 })),
];

function generateScenery(): { solids: Collider[]; bushes: Point[]; ruins: Wall[] } {
  const random = seededRandom(20241209);
  const solids: Collider[] = [...TEMPLE];
  const bushes: Point[] = [];
  const ruins: Wall[] = [];
  const half = { x: ESCAPE_CONFIG.MAP_HALF_WIDTH, z: ESCAPE_CONFIG.MAP_HALF_DEPTH };
  const reach = (limit: number) => (random() * 2 - 1) * (limit - 5);
  const round = (value: number) => Math.round(value * 10) / 10;

  // Ruined wall pieces break up the open ground into lanes and corners.
  for (let attempt = 0; attempt < 6000 && ruins.length < 26; attempt += 1) {
    const alongX = random() < 0.5;
    const length = 6 + Math.floor(random() * 7);
    const x = reach(half.x);
    const z = reach(half.z);
    const box: Box = alongX
      ? { x: round(x), z: round(z), w: length, d: THICKNESS }
      : { x: round(x), z: round(z), w: THICKNESS, d: length };
    const reach2 = length / 2 + 2;
    if (RESERVED.some((r) => Math.hypot(x - r.x, z - r.z) < r.r + reach2)) continue;
    if (ruins.some((w) => Math.hypot(x - w.x, z - w.z) < 9 + length / 2)) continue;
    ruins.push({ ...box, height: round(2.2 + random() * 1.4), ruin: true });
  }

  const nearRuin = (x: number, z: number, margin: number) =>
    ruins.some((w) => Math.abs(x - w.x) < w.w / 2 + margin && Math.abs(z - w.z) < w.d / 2 + margin);
  const place = (
    count: number,
    radius: number,
    solidGap: number,
    bushGap: number,
    add: (x: number, z: number) => void,
  ) => {
    let placed = 0;
    for (let attempt = 0; attempt < 6000 && placed < count; attempt += 1) {
      const x = reach(half.x);
      const z = reach(half.z);
      if (RESERVED.some((r) => Math.hypot(x - r.x, z - r.z) < r.r + radius)) continue;
      if (nearRuin(x, z, radius + 1)) continue;
      if (solids.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + radius + solidGap)) continue;
      if (bushes.some((b) => Math.hypot(x - b.x, z - b.z) < radius + 1.2 + bushGap)) continue;
      add(x, z);
      placed += 1;
    }
  };
  place(24, 1.3, 4, 2, (x, z) =>
    solids.push({ x: round(x), z: round(z), r: round(1 + random() * 0.5), kind: "rock" }),
  );
  place(56, 0.55, 4, 2, (x, z) => solids.push({ x: round(x), z: round(z), r: 0.55, kind: "tree" }));
  place(40, 1.2, 1.5, 7, (x, z) => bushes.push({ x: round(x), z: round(z) }));
  return { solids, bushes, ruins };
}

const scenery = generateScenery();

/** Fixed walls: buildings and ruined walls. The server and the 3D scene both use them. */
export const WALLS: readonly Wall[] = [...PARTS.flatMap((p) => p.walls), ...scenery.ruins];

/** Solid objects. The server stops players walking through them, and the 3D scene draws them. */
export const COLLIDERS: readonly Collider[] = scenery.solids;

/** Bushes. Stand still in one to hide. */
export const HIDING_SPOTS: readonly Point[] = scenery.bushes;

export interface TorchSpot extends Point {
  /** Blue flames burn beside the towers. */
  blue: boolean;
}

/** Where torches stand: red ones along the walls and around buildings, blue ones by the towers. */
export const TORCH_SPOTS: readonly TorchSpot[] = (() => {
  const spots: TorchSpot[] = [];
  const red = (x: number, z: number) => spots.push({ x, z, blue: false });
  const hx = ESCAPE_CONFIG.MAP_HALF_WIDTH - 1.5;
  const hz = ESCAPE_CONFIG.MAP_HALF_DEPTH - 1.5;
  for (let x = -hx + 6; x < hx; x += 12) {
    red(x, -hz);
    if (Math.abs(x) > 6) red(x, hz);
  }
  for (let z = -hz + 6; z < hz; z += 12) {
    red(-hx, z);
    red(hx, z);
  }
  red(-4, TEMPLE_MAP.gate.z - 1.5);
  red(4, TEMPLE_MAP.gate.z - 1.5);
  red(-5, TEMPLE_MAP.survivorSpawn.z - 3);
  red(5, TEMPLE_MAP.survivorSpawn.z - 3);
  red(-5, TEMPLE_MAP.monsterSpawn.z + 3);
  red(5, TEMPLE_MAP.monsterSpawn.z + 3);
  for (const c of TEMPLE) if (c.kind === "pillar") red(c.x + 1.4, c.z + 1.4);
  for (const b of BUILDINGS) {
    red(b.x + b.doorWidth / 2 + 1.6, b.z + b.hd + 1.4);
    red(b.x - b.doorWidth / 2 - 1.6, b.z + b.hd + 1.4);
  }
  TEMPLE_MAP.mechanisms.forEach((m, i) => {
    const inside = BUILDINGS.some((b) => b.tower && b.x === m.x && b.z === m.z);
    const reach = inside ? 2.6 : 4;
    for (const [dx, dz] of [
      [-reach, -reach],
      [reach, -reach],
      [-reach, reach],
      [reach, reach],
    ] as const) {
      if (i >= 0) spots.push({ x: m.x + dx, z: m.z + dz, blue: true });
    }
  });
  return spots;
})();
