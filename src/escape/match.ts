import {
  CHESTS,
  COLLIDERS,
  DOORS,
  ESCAPE_CONFIG as C,
  CUTSCENE,
  HIDING_SPOTS,
  TEMPLE_MAP,
  WALLS,
  type Box,
  type Point,
} from "./config";

export type Phase = "lobby" | "preparing" | "hunting" | "doom" | "cutscene" | "results";
export type Role = "monster" | "survivor";
export type Status = "active" | "downed" | "captured" | "escaped";
export type Winner = "survivors" | "monster";
export type Ability = "attack" | "burst" | "roar" | "trap";

export interface Input {
  /** Movement direction; length is clamped to 1 by the server. */
  x: number;
  z: number;
  sprint: boolean;
  interact: boolean;
}

export interface Player extends Point {
  id: string;
  name: string;
  role: Role;
  status: Status;
  input: Input;
  connected: boolean;
  disconnectedFor: number;
  stamina: number;
  hidden: boolean;
  downs: number;
  bleedOut: number;
  rescue: number;
  protectedFor: number;
  revealedFor: number;
  burstFor: number;
  cooldowns: Record<Ability, number>;
  coins: number;
  /** Towers this survivor helped repair. */
  towers: number;
  /** Seconds until the next skill check while repairing, and time left on the current one. */
  skillIn: number;
  skillLeft: number;
  skillHits: number;
  skillMisses: number;
  /** Set when the player pressed the skill key in time; used on the next tick. */
  skillPressed: boolean;
  lastLoot: LootResult | null;
  /** Monster only: survivors it captured, and traps that caught someone. */
  kills: number;
  trapHits: number;
  adrenaline: number;
  boostFor: number;
  trappedFor: number;
  stones: number;
  stunnedFor: number;
  throwCooldown: number;
  /** Seconds the player has held Use next to a door. */
  doorHold: number;
  /** Set after a door toggled, until Use is released, so one press does one toggle. */
  useLatch: boolean;
}

export interface LootResult {
  /** Counts up, so a screen can tell a new reward from an old one. */
  seq: number;
  chest: number;
  coins: number;
  stones: number;
  adrenaline: boolean;
}

export interface Noise {
  x: number;
  z: number;
  fromX: number;
  fromZ: number;
  age: number;
  hit: boolean;
}

interface ChestState {
  /** Whether this match has a chest here at all. */
  present: boolean;
  looted: boolean;
  progress: number;
  coins: number;
  adrenaline: boolean;
}

export interface Trap extends Point {
  /** Whoever placed it is the monster; survivors only see traps close to them. */
  id: number;
}

export interface Alarm extends Point {
  /** Which tower was just repaired. */
  tower: number;
  age: number;
}

const idle = (): Input => ({ x: 0, z: 0, sprint: false, interact: false });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
const freshCooldowns = (): Record<Ability, number> => ({ attack: 0, burst: 0, roar: 0, trap: 0 });
/** Movement is split into steps this long, so fast players cannot jump through a wall. */
const MAX_STEP = 0.3;

/** Pushes a player out of a block, sliding along it. */
function pushOutOfBox(p: Point, box: Box): void {
  const hx = box.w / 2;
  const hz = box.d / 2;
  const nearX = Math.max(box.x - hx, Math.min(box.x + hx, p.x));
  const nearZ = Math.max(box.z - hz, Math.min(box.z + hz, p.z));
  const dx = p.x - nearX;
  const dz = p.z - nearZ;
  const gap = Math.hypot(dx, dz);
  const radius = C.PLAYER_RADIUS;
  if (gap >= radius) return;
  if (gap > 1e-6) {
    p.x = nearX + (dx / gap) * radius;
    p.z = nearZ + (dz / gap) * radius;
    return;
  }
  // The centre is inside the block: leave through the nearest face.
  const left = p.x - (box.x - hx);
  const right = box.x + hx - p.x;
  const front = p.z - (box.z - hz);
  const back = box.z + hz - p.z;
  const nearest = Math.min(left, right, front, back);
  if (nearest === left) p.x = box.x - hx - radius;
  else if (nearest === right) p.x = box.x + hx + radius;
  else if (nearest === front) p.z = box.z - hz - radius;
  else p.z = box.z + hz + radius;
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const lengthSquared = abx * abx + abz * abz;
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / lengthSquared));
  return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
}

const freshPlayerState = () => ({
  coins: 0,
  towers: 0,
  skillIn: 0,
  skillLeft: 0,
  skillHits: 0,
  skillMisses: 0,
  skillPressed: false,
  lastLoot: null as LootResult | null,
  kills: 0,
  trapHits: 0,
  adrenaline: 0,
  boostFor: 0,
  trappedFor: 0,
  stones: 0,
  stunnedFor: 0,
  throwCooldown: 0,
  doorHold: 0,
  useLatch: false,
});

/** Authoritative rules for one Escape Hunt room. Clients only ever send intentions. */
export class EscapeMatch {
  phase: Phase = "lobby";
  players: Player[] = [];
  hostId: string | null = null;
  timeLeft = 0;
  mechanisms: number[] = TEMPLE_MAP.mechanisms.map(() => 0);
  winner: Winner | null = null;
  doorsOpen: boolean[] = DOORS.map(() => false);
  chests: ChestState[] = [];
  noises: Noise[] = [];
  traps: Trap[] = [];
  alarms: Alarm[] = [];
  /** Seconds until each tower can be sabotaged again. */
  towerLock: number[] = TEMPLE_MAP.mechanisms.map(() => 0);
  /** Counts how many times each tower was sabotaged, so screens can show it. */
  towerHits: number[] = TEMPLE_MAP.mechanisms.map(() => 0);
  blackoutFor = 0;
  private nextBlackout = 0;
  private huntClock = 0;
  private lootSeq = 0;
  /** Who has worked on each tower, so everyone who helped is paid when it is repaired. */
  private towerWorkers: Array<Set<string>> = TEMPLE_MAP.mechanisms.map(() => new Set<string>());
  private nextTrapId = 1;
  /** Counts up with every match, so a screen can tell a new result from an old one. */
  round = 0;
  doomTime = 0;
  cutsceneTime = 0;
  victimId: string | null = null;
  private lastCaughtId: string | null = null;
  private previousMonsterId: string | null = null;

  constructor(private random: () => number = Math.random) {
    this.chests = this.newChests();
  }

  private nextSkillGap(): number {
    return C.SKILL_MIN_GAP + this.random() * (C.SKILL_MAX_GAP - C.SKILL_MIN_GAP);
  }

  /** The player pressed the skill key. It only counts if a check is showing. */
  skillCheck(id: string): boolean {
    const p = this.find(id);
    if (!p || p.role !== "survivor" || p.status !== "active" || p.skillLeft <= 0) return false;
    p.skillPressed = true;
    return true;
  }

  /** Rolls which chests exist this match and what is in them. */
  private newChests(): ChestState[] {
    return CHESTS.map((spot) => {
      const present = this.random() < (spot.inside ? C.HOUSE_CHEST_CHANCE : C.OPEN_CHEST_CHANCE);
      const min = spot.inside ? C.HOUSE_COINS_MIN : C.OPEN_COINS_MIN;
      const max = spot.inside ? C.HOUSE_COINS_MAX : C.OPEN_COINS_MAX;
      return {
        present,
        looted: false,
        progress: 0,
        coins: min + Math.floor(this.random() * (max - min + 1)),
        adrenaline: this.random() < C.ADRENALINE_CHANCE,
      };
    });
  }

  get gateOpen(): boolean {
    return this.mechanisms.every((progress) => progress >= 1);
  }

  find(id: string): Player | undefined {
    return this.players.find((p) => p.id === id);
  }

  join(id: string, rawName: string): { ok: true } | { ok: false; reason: string } {
    if (this.phase !== "lobby" && this.phase !== "results") {
      return { ok: false, reason: "A match is already running" };
    }
    if (this.players.length >= C.MAX_PLAYERS) return { ok: false, reason: "Room is full" };
    const name = rawName
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .trim()
      .slice(0, 16);
    if (!name) return { ok: false, reason: "Enter a name" };
    this.players.push({
      id,
      name,
      role: "survivor",
      status: "active",
      x: 0,
      z: 0,
      input: idle(),
      connected: true,
      disconnectedFor: 0,
      stamina: C.STAMINA_SECONDS,
      hidden: false,
      downs: 0,
      bleedOut: 0,
      rescue: 0,
      protectedFor: 0,
      revealedFor: 0,
      burstFor: 0,
      cooldowns: freshCooldowns(),
      ...freshPlayerState(),
    });
    this.hostId ??= id;
    return { ok: true };
  }

  disconnect(id: string): void {
    const player = this.find(id);
    if (!player) return;
    if (this.phase === "lobby" || this.phase === "results") {
      this.remove(id);
      return;
    }
    player.connected = false;
    player.disconnectedFor = 0;
    player.input = idle();
  }

  reconnect(id: string): boolean {
    const player = this.find(id);
    if (!player) return false;
    player.connected = true;
    player.disconnectedFor = 0;
    return true;
  }

  private remove(id: string): void {
    this.players = this.players.filter((p) => p.id !== id);
    if (this.hostId === id) this.hostId = this.players[0]?.id ?? null;
  }

  start(requesterId: string): boolean {
    if (this.phase !== "lobby" && this.phase !== "results") return false;
    if (requesterId !== this.hostId || this.players.length < C.MIN_PLAYERS) return false;
    const eligible = this.players.filter((p) => p.id !== this.previousMonsterId);
    const monster = eligible[Math.floor(this.random() * eligible.length)] ?? eligible[0]!;
    this.previousMonsterId = monster.id;
    let slot = 0;
    for (const p of this.players) {
      const isMonster = p === monster;
      const spawn = isMonster ? TEMPLE_MAP.monsterSpawn : TEMPLE_MAP.survivorSpawn;
      Object.assign(p, {
        role: isMonster ? "monster" : "survivor",
        status: "active",
        x: spawn.x + (isMonster ? 0 : (slot++ - 2) * 1.5),
        z: spawn.z,
        input: idle(),
        stamina: C.STAMINA_SECONDS,
        hidden: false,
        downs: 0,
        bleedOut: 0,
        rescue: 0,
        protectedFor: 0,
        revealedFor: 0,
        burstFor: 0,
        cooldowns: freshCooldowns(),
        ...freshPlayerState(),
      });
    }
    this.mechanisms = TEMPLE_MAP.mechanisms.map(() => 0);
    this.doorsOpen = DOORS.map(() => false);
    this.chests = this.newChests();
    this.noises = [];
    this.traps = [];
    this.alarms = [];
    this.towerLock = TEMPLE_MAP.mechanisms.map(() => 0);
    this.towerHits = TEMPLE_MAP.mechanisms.map(() => 0);
    this.blackoutFor = 0;
    this.huntClock = 0;
    this.lootSeq = 0;
    this.nextBlackout = C.BLACKOUT_FIRST + this.random() * C.BLACKOUT_GAP_MIN;
    for (const p of this.players) p.skillIn = this.nextSkillGap();
    this.towerWorkers = TEMPLE_MAP.mechanisms.map(() => new Set<string>());
    this.doomTime = 0;
    this.cutsceneTime = 0;
    this.victimId = null;
    this.lastCaughtId = null;
    this.winner = null;
    this.round += 1;
    this.phase = "preparing";
    this.timeLeft = C.PREPARE_SECONDS;
    return true;
  }

  setInput(id: string, input: Input): void {
    const player = this.find(id);
    if (!player || !Number.isFinite(input.x) || !Number.isFinite(input.z)) return;
    // The monster is controlled by the game once the towers have failed.
    if (player.role === "monster" && (this.phase === "doom" || this.phase === "cutscene")) return;
    const length = Math.max(1, Math.hypot(input.x, input.z));
    player.input = {
      x: input.x / length,
      z: input.z / length,
      sprint: input.sprint === true,
      interact: input.interact === true,
    };
  }

  useAbility(id: string, ability: Ability): boolean {
    const monster = this.find(id);
    if (this.phase !== "hunting" || !monster || monster.role !== "monster") return false;
    if (monster.cooldowns[ability] > 0 || monster.stunnedFor > 0) return false;
    const survivors = this.players.filter((p) => p.role === "survivor" && p.status === "active");
    if (ability === "attack") {
      monster.cooldowns.attack = C.ATTACK_COOLDOWN;
      const target = survivors
        .filter((p) => p.protectedFor <= 0 && distance(p, monster) <= C.ATTACK_RANGE)
        .sort((a, b) => distance(a, monster) - distance(b, monster))[0];
      if (target) this.down(target, monster);
      else this.sabotageTower(monster);
    } else if (ability === "burst") {
      monster.cooldowns.burst = C.BURST_COOLDOWN;
      monster.burstFor = C.BURST_SECONDS;
    } else if (ability === "trap") {
      // Only a few traps can exist at once. A failed attempt does not use the cooldown.
      if (this.traps.length >= C.MAX_TRAPS) return false;
      monster.cooldowns.trap = C.TRAP_COOLDOWN;
      this.traps.push({ id: this.nextTrapId++, x: monster.x, z: monster.z });
    } else {
      monster.cooldowns.roar = C.ROAR_COOLDOWN;
      for (const p of survivors) {
        if (distance(p, monster) <= C.ROAR_RANGE) p.revealedFor = C.ROAR_REVEAL_SECONDS;
      }
    }
    this.checkEnd();
    return true;
  }

  private down(p: Player, monster?: Player): void {
    p.downs += 1;
    p.hidden = false;
    p.rescue = 0;
    p.bleedOut = C.BLEED_OUT_SECONDS;
    if (p.downs >= C.MAX_DOWNS) this.capture(p, monster);
    else p.status = "downed";
  }

  /**
   * The monster can smash a tower someone has started repairing, undoing a little of the work.
   * Each tower can only be hit now and then, so the monster cannot hold the game back for good.
   */
  private sabotageTower(monster: Player): void {
    const index = TEMPLE_MAP.mechanisms.findIndex(
      (spot, i) =>
        distance(monster, spot) <= C.TOWER_ATTACK_RANGE &&
        this.mechanisms[i]! > 0 &&
        this.mechanisms[i]! < 1 &&
        this.towerLock[i]! <= 0,
    );
    if (index < 0) return;
    this.mechanisms[index] = Math.max(0, this.mechanisms[index]! - C.TOWER_DAMAGE);
    this.towerLock[index] = C.TOWER_LOCK_SECONDS;
    this.towerHits[index] = this.towerHits[index]! + 1;
  }

  /** Takes a survivor out of the match. The monster is paid for every one it catches. */
  private capture(p: Player, monster?: Player): void {
    p.status = "captured";
    p.hidden = false;
    this.lastCaughtId = p.id;
    const paid = monster ?? this.players.find((m) => m.role === "monster");
    if (paid && paid !== p) {
      paid.kills += 1;
      paid.coins += C.KILL_REWARD;
    }
  }

  /** Uses an item from a chest. */
  useItem(id: string): boolean {
    const p = this.find(id);
    if (this.phase !== "hunting" && this.phase !== "doom") return false;
    if (!p || p.role !== "survivor" || p.status !== "active" || p.adrenaline <= 0) return false;
    p.adrenaline -= 1;
    p.boostFor = C.ADRENALINE_SECONDS;
    p.stamina = C.STAMINA_SECONDS;
    return true;
  }

  tick(dt: number): void {
    if (this.phase === "cutscene") {
      this.tickCutscene(dt);
      return;
    }
    if (this.phase !== "preparing" && this.phase !== "hunting" && this.phase !== "doom") return;
    if (this.phase !== "doom") this.timeLeft = Math.max(0, this.timeLeft - dt);

    for (const p of this.players) {
      if (p.connected) continue;
      p.disconnectedFor += dt;
      if (p.disconnectedFor < C.RECONNECT_GRACE_SECONDS) continue;
      // In the final chase nobody needs the monster's player, because the game drives it.
      if (p.role === "monster" && this.phase !== "doom") {
        this.finish("survivors");
        return;
      }
      if (p.status === "active" || p.status === "downed") p.status = "captured";
    }

    for (const p of this.players) this.updatePlayer(p, dt);

    if (this.phase === "preparing") {
      if (this.timeLeft <= 0) {
        this.phase = "hunting";
        this.timeLeft = C.HUNT_SECONDS;
      }
      return;
    }
    for (const noise of this.noises) noise.age += dt;
    this.noises = this.noises.filter((noise) => noise.age < C.NOISE_SECONDS);
    this.updateTraps();
    if (this.phase === "doom") {
      this.updateDoom(dt);
      return;
    }
    this.huntClock += dt;
    this.blackoutFor = Math.max(0, this.blackoutFor - dt);
    if (this.huntClock >= this.nextBlackout) {
      this.blackoutFor = C.BLACKOUT_SECONDS;
      this.nextBlackout =
        this.huntClock +
        C.BLACKOUT_SECONDS +
        C.BLACKOUT_GAP_MIN +
        this.random() * (C.BLACKOUT_GAP_MAX - C.BLACKOUT_GAP_MIN);
    }
    this.updateObjectives(dt);
    for (const alarm of this.alarms) alarm.age += dt;
    this.alarms = this.alarms.filter((alarm) => alarm.age < C.ALARM_SECONDS);
    this.checkEnd();
  }

  /** Survivors who step on a trap are held for a few seconds, and the monster is paid. */
  private updateTraps(): void {
    const monster = this.players.find((p) => p.role === "monster");
    this.traps = this.traps.filter((trap) => {
      const victim = this.players.find(
        (p) =>
          p.role === "survivor" &&
          p.status === "active" &&
          p.trappedFor <= 0 &&
          distance(p, trap) <= C.TRAP_TRIGGER_RANGE,
      );
      if (!victim) return true;
      victim.trappedFor = C.TRAP_SECONDS;
      victim.hidden = false;
      if (monster) {
        monster.trapHits += 1;
        monster.coins += C.TRAP_REWARD;
      }
      return false;
    });
  }

  /** The towers failed: the sky is red and the monster charges at whoever is left. */
  private startDoom(): void {
    this.phase = "doom";
    this.doomTime = 0;
    this.timeLeft = 0;
    this.lastCaughtId = null;
    const monster = this.players.find((p) => p.role === "monster");
    if (monster) {
      monster.stunnedFor = 0;
      monster.input = idle();
    }
  }

  private updateDoom(dt: number): void {
    this.doomTime += dt;
    const left = this.players.filter(
      (p) => p.role === "survivor" && (p.status === "active" || p.status === "downed"),
    );
    if (this.doomTime >= C.DOOM_MAX_SECONDS) for (const p of left) this.capture(p);
    const remaining = left.filter((p) => p.status !== "captured");
    if (remaining.length === 0) this.startCutscene();
  }

  /** The ending: the last survivor runs for the gate and the monster catches them. */
  private startCutscene(): void {
    const monster = this.players.find((p) => p.role === "monster");
    const victim =
      this.find(this.lastCaughtId ?? "") ?? this.players.find((p) => p.role === "survivor");
    this.phase = "cutscene";
    this.cutsceneTime = 0;
    this.victimId = victim?.id ?? null;
    for (const p of this.players) p.input = idle();
    if (victim) {
      victim.x = TEMPLE_MAP.gate.x;
      victim.z = TEMPLE_MAP.gate.z - CUTSCENE.runnerStart;
    }
    if (monster) {
      monster.x = TEMPLE_MAP.gate.x;
      monster.z = TEMPLE_MAP.gate.z - CUTSCENE.runnerStart - CUTSCENE.chaseGap;
    }
  }

  private tickCutscene(dt: number): void {
    this.cutsceneTime += dt;
    const t = this.cutsceneTime;
    const run = Math.min(t, CUTSCENE.catchAt);
    const victim = this.find(this.victimId ?? "");
    const monster = this.players.find((p) => p.role === "monster");
    if (victim) {
      victim.z = TEMPLE_MAP.gate.z - CUTSCENE.runnerStart + CUTSCENE.runnerSpeed * run;
    }
    if (monster && victim) {
      monster.z =
        t < CUTSCENE.catchAt
          ? TEMPLE_MAP.gate.z - CUTSCENE.runnerStart - CUTSCENE.chaseGap + CUTSCENE.monsterSpeed * t
          : victim.z - 1.4;
    }
    if (t >= CUTSCENE.total) this.finish("monster");
  }

  /** Throw a stone. It makes noise where it lands, and stuns the monster if it hits. */
  throwStone(id: string, rawX: number, rawZ: number): boolean {
    const p = this.find(id);
    const flying = this.phase === "hunting" || this.phase === "doom";
    if (!flying || !p || p.role !== "survivor" || p.status !== "active") {
      return false;
    }
    if (p.stones <= 0 || p.throwCooldown > 0) return false;
    const length = Math.hypot(rawX, rawZ);
    if (!Number.isFinite(length) || length < 1e-6) return false;
    const dx = rawX / length;
    const dz = rawZ / length;
    // The stone flies until it hits something solid or runs out of range.
    let reach = 0.6;
    while (
      reach + 0.5 <= C.THROW_RANGE &&
      !this.blocked(p.x + dx * (reach + 0.5), p.z + dz * (reach + 0.5))
    ) {
      reach += 0.5;
    }
    const landing = { x: p.x + dx * reach, z: p.z + dz * reach };
    p.stones -= 1;
    p.throwCooldown = C.THROW_COOLDOWN;
    const monster = this.players.find((m) => m.role === "monster" && m.status === "active");
    const hit = !!monster && distanceToSegment(monster, p, landing) <= 1;
    if (monster && hit) monster.stunnedFor = C.STONE_STUN_SECONDS;
    this.noises.push({ ...landing, fromX: p.x, fromZ: p.z, age: 0, hit });
    this.noises = this.noises.slice(-12);
    return true;
  }

  /** Whether a point is inside something solid: walls, closed doors, pillars or the map edge. */
  private blocked(x: number, z: number): boolean {
    if (Math.abs(x) >= C.MAP_HALF_WIDTH || Math.abs(z) >= C.MAP_HALF_DEPTH) return true;
    if (COLLIDERS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r)) return true;
    return this.solidBoxes().some(
      (b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2,
    );
  }

  private solidBoxes(): Box[] {
    return [...WALLS, ...DOORS.filter((_, i) => !this.doorsOpen[i])];
  }

  private updatePlayer(p: Player, dt: number): void {
    for (const key of ["attack", "burst", "roar"] as const) {
      p.cooldowns[key] = Math.max(0, p.cooldowns[key] - dt);
    }
    p.burstFor = Math.max(0, p.burstFor - dt);
    p.protectedFor = Math.max(0, p.protectedFor - dt);
    p.revealedFor = Math.max(0, p.revealedFor - dt);
    p.stunnedFor = Math.max(0, p.stunnedFor - dt);
    p.trappedFor = Math.max(0, p.trappedFor - dt);
    p.boostFor = Math.max(0, p.boostFor - dt);
    p.throwCooldown = Math.max(0, p.throwCooldown - dt);

    if (p.status === "downed") {
      p.bleedOut -= dt;
      if (p.bleedOut <= 0) this.capture(p);
      return;
    }
    if (p.status !== "active") return;
    // The monster waits while survivors get a head start.
    if (p.role === "monster" && this.phase === "preparing") return;

    // The enraged monster runs straight at the nearest survivor, through anything in its way.
    if (p.role === "monster" && this.phase === "doom") {
      this.chase(p, dt);
      return;
    }
    // Stunned or trapped players stand still.
    if (p.stunnedFor > 0 || p.trappedFor > 0) return;

    const moving = p.input.x !== 0 || p.input.z !== 0;
    const sprinting = p.role === "survivor" && moving && p.input.sprint && p.stamina > 0;
    p.stamina = sprinting
      ? Math.max(0, p.stamina - dt)
      : Math.min(C.STAMINA_SECONDS, p.stamina + C.STAMINA_REGEN_PER_SEC * dt);
    const speed =
      p.role === "monster"
        ? p.burstFor > 0
          ? C.MONSTER_BURST_SPEED * this.rage()
          : C.MONSTER_SPEED * this.rage()
        : (sprinting ? C.SURVIVOR_SPRINT_SPEED : C.SURVIVOR_SPEED) *
          (p.boostFor > 0 ? C.ADRENALINE_SPEED : 1);
    const steps = Math.max(1, Math.ceil((speed * dt) / MAX_STEP));
    const boxes = this.solidBoxes();
    for (let step = 0; step < steps; step += 1) {
      p.x = clamp(p.x + (p.input.x * speed * dt) / steps, C.MAP_HALF_WIDTH);
      p.z = clamp(p.z + (p.input.z * speed * dt) / steps, C.MAP_HALF_DEPTH);
      // Solid objects push the player back out, so walls and pillars slide rather than stick.
      for (const solid of COLLIDERS) {
        const dx = p.x - solid.x;
        const dz = p.z - solid.z;
        const gap = Math.hypot(dx, dz);
        const minimum = solid.r + C.PLAYER_RADIUS;
        if (gap >= minimum) continue;
        const push = gap > 1e-6 ? minimum / gap : 0;
        p.x = gap > 1e-6 ? solid.x + dx * push : solid.x + minimum;
        p.z = gap > 1e-6 ? solid.z + dz * push : solid.z;
      }
      for (const box of boxes) pushOutOfBox(p, box);
    }
    p.hidden =
      p.role === "survivor" && !moving && HIDING_SPOTS.some((spot) => distance(p, spot) <= 1.2);
  }

  /** The monster speeds up as towers are repaired, and a little more in a blackout. */
  private rage(): number {
    const repaired = this.mechanisms.filter((progress) => progress >= 1).length;
    return 1 + C.RAGE_PER_TOWER * repaired + (this.blackoutFor > 0 ? 0.1 : 0);
  }

  private chase(monster: Player, dt: number): void {
    if (monster.stunnedFor > 0) return;
    const target = this.players
      .filter((p) => p.role === "survivor" && (p.status === "active" || p.status === "downed"))
      .sort((a, b) => distance(a, monster) - distance(b, monster))[0];
    if (!target) return;
    const gap = distance(target, monster);
    if (gap <= C.DOOM_CATCH_RANGE) {
      this.capture(target, monster);
      return;
    }
    const step = Math.min(gap, C.DOOM_SPEED * dt);
    monster.x += ((target.x - monster.x) / gap) * step;
    monster.z += ((target.z - monster.z) / gap) * step;
  }

  private updateObjectives(dt: number): void {
    const helpers = this.players.filter(
      (p) =>
        p.role === "survivor" &&
        p.status === "active" &&
        p.connected &&
        p.input.interact &&
        p.input.x === 0 &&
        p.input.z === 0,
    );
    const busy = new Set<string>();

    // Rescuing takes priority over mechanisms. Moving or being downed interrupts it.
    for (const downed of this.players.filter((p) => p.status === "downed")) {
      const rescuer = helpers.find(
        (h) => !busy.has(h.id) && distance(h, downed) <= C.INTERACT_RANGE,
      );
      if (!rescuer) {
        downed.rescue = 0;
        continue;
      }
      busy.add(rescuer.id);
      downed.rescue += dt / C.RESCUE_SECONDS;
      if (downed.rescue >= 1) {
        downed.status = "active";
        downed.rescue = 0;
        rescuer.coins += C.RESCUE_REWARD;
        downed.protectedFor = C.RESCUE_PROTECTION_SECONDS;
      }
    }

    this.towerLock = this.towerLock.map((left) => Math.max(0, left - dt));
    const repairing = new Set<string>();
    TEMPLE_MAP.mechanisms.forEach((spot, index) => {
      const crew = helpers.filter((h) => !busy.has(h.id) && distance(h, spot) <= C.INTERACT_RANGE);
      if (this.mechanisms[index]! >= 1) return;
      for (const h of crew) {
        this.towerWorkers[index]!.add(h.id);
        repairing.add(h.id);
      }
      // A second helper speeds the work up, which rewards teamwork.
      const rate = crew.length === 0 ? 0 : 1 + (Math.min(crew.length, 2) - 1) * 0.6;
      let progress = this.mechanisms[index]! + (rate * dt) / C.MECHANISM_SECONDS;

      // Skill checks: hit them for a bonus; miss them and the tower slips back and the monster is told.
      for (const h of crew) {
        if (h.skillLeft > 0) {
          if (h.skillPressed) {
            progress += C.SKILL_BONUS;
            h.skillHits += 1;
            h.skillLeft = 0;
            h.skillIn = this.nextSkillGap();
          } else {
            h.skillLeft -= dt;
            if (h.skillLeft <= 0) {
              progress -= C.SKILL_PENALTY;
              h.skillMisses += 1;
              h.skillIn = this.nextSkillGap();
              this.alarms.push({ tower: index, x: spot.x, z: spot.z, age: 0 });
            }
          }
        } else {
          h.skillIn -= dt;
          if (h.skillIn <= 0) h.skillLeft = C.SKILL_WINDOW;
        }
        h.skillPressed = false;
      }
      this.mechanisms[index] = Math.max(0, Math.min(1, progress));
      if (this.mechanisms[index]! < 1) return;
      // Everyone who helped is paid, and the monster's map flashes where it happened.
      for (const id of this.towerWorkers[index]!) {
        const worker = this.find(id);
        if (worker) {
          worker.coins += C.TOWER_REWARD;
          worker.towers += 1;
        }
      }
      this.alarms.push({ tower: index, x: spot.x, z: spot.z, age: 0 });
    });
    // Anyone not at a tower is not being tested.
    for (const p of this.players) {
      if (!repairing.has(p.id)) {
        p.skillLeft = 0;
        p.skillPressed = false;
      }
    }

    this.updateChests(helpers, busy, dt);
    this.updateDoors(busy, dt);

    if (!this.gateOpen) return;
    for (const p of this.players) {
      if (p.role !== "survivor" || p.status !== "active") continue;
      if (distance(p, TEMPLE_MAP.gate) > C.INTERACT_RANGE) continue;
      p.status = "escaped";
      p.coins += C.ESCAPE_REWARD;
    }
  }

  /** Searching a chest: stand still next to it and hold Use. */
  private updateChests(helpers: Player[], busy: Set<string>, dt: number): void {
    const atMechanism = (p: Player) =>
      TEMPLE_MAP.mechanisms.some((spot) => distance(p, spot) <= C.INTERACT_RANGE);
    const free = helpers.filter((h) => !busy.has(h.id) && !atMechanism(h));
    CHESTS.forEach((spot, index) => {
      const chest = this.chests[index]!;
      if (chest.looted || !chest.present) return;
      const near = free
        .filter((h) => distance(h, spot) <= C.INTERACT_RANGE)
        .sort((a, b) => distance(a, spot) - distance(b, spot))[0];
      if (!near) {
        chest.progress = 0;
        return;
      }
      busy.add(near.id);
      chest.progress += dt / C.CHEST_SECONDS;
      if (chest.progress < 1) return;
      chest.progress = 1;
      chest.looted = true;
      const stones = Math.min(C.MAX_STONES, near.stones + spot.loot) - near.stones;
      near.stones += stones;
      near.coins += chest.coins;
      const adrenaline = chest.adrenaline && near.adrenaline < C.MAX_ADRENALINE;
      if (adrenaline) near.adrenaline += 1;
      this.lootSeq += 1;
      near.lastLoot = { seq: this.lootSeq, chest: index, coins: chest.coins, stones, adrenaline };
    });
  }

  /** Opening or closing a door: stand still next to it and hold Use for a moment. */
  private updateDoors(busy: Set<string>, dt: number): void {
    for (const p of this.players) {
      if (!p.input.interact) {
        p.useLatch = false;
        p.doorHold = 0;
        continue;
      }
      const still = p.input.x === 0 && p.input.z === 0;
      const door = DOORS.map((box, index) => ({ index, gap: distance(p, box) }))
        .filter((d) => d.gap <= C.INTERACT_RANGE)
        .sort((a, b) => a.gap - b.gap)[0];
      if (p.status !== "active" || !p.connected || !still || !door || busy.has(p.id)) {
        p.doorHold = 0;
        continue;
      }
      if (p.useLatch) continue;
      p.doorHold += dt;
      if (p.doorHold < C.DOOR_SECONDS) continue;
      this.doorsOpen[door.index] = !this.doorsOpen[door.index];
      p.doorHold = 0;
      p.useLatch = true;
    }
  }

  private checkEnd(): void {
    if (this.phase !== "hunting") return;
    const survivors = this.players.filter((p) => p.role === "survivor");
    const escaped = survivors.some((p) => p.status === "escaped");
    // Nobody left standing means nobody can rescue the downed.
    const noneActive = !survivors.some((p) => p.status === "active");
    if (noneActive) this.finish(escaped ? "survivors" : "monster");
    else if (this.timeLeft <= 0) {
      if (escaped) this.finish("survivors");
      // Out of time with the towers unrepaired: the sky turns red and the monster charges.
      else if (!this.gateOpen) this.startDoom();
      else this.finish("monster");
    }
  }

  private finish(winner: Winner): void {
    this.winner = winner;
    this.phase = "results";
    this.timeLeft = 0;
    for (const p of [...this.players]) if (!p.connected) this.remove(p.id);
  }

  /** 0 to 1: how close the monster is to a survivor. It drives the heartbeat and screen effects. */
  private fearOf(viewer: Player | undefined): number {
    if ((this.phase !== "hunting" && this.phase !== "doom") || !viewer) return 0;
    if (viewer.role !== "survivor") return 0;
    if (viewer.status !== "active") return 0;
    const monster = this.players.find((p) => p.role === "monster" && p.status === "active");
    if (!monster) return 0;
    const fear = Math.max(0, 1 - distance(viewer, monster) / C.TERROR_RANGE);
    return Math.round(fear * 20) / 20;
  }

  /** What one player is allowed to know. Hidden positions are never sent to the monster. */
  viewFor(viewerId: string) {
    const viewer = this.find(viewerId);
    const playing =
      this.phase === "preparing" ||
      this.phase === "hunting" ||
      this.phase === "doom" ||
      this.phase === "cutscene";
    const hunting = this.phase === "preparing" || this.phase === "hunting";
    return {
      phase: this.phase,
      you: viewerId,
      hostId: this.hostId,
      timeLeft: Math.ceil(this.timeLeft),
      // The monster only learns that a tower is done, never how far along anyone is.
      mechanisms:
        viewer?.role === "monster"
          ? this.mechanisms.map((progress) => (progress >= 1 ? 1 : 0))
          : [...this.mechanisms],
      towerLock: [...this.towerLock],
      towerHits: [...this.towerHits],
      blackout: Math.round(this.blackoutFor * 10) / 10,
      skill:
        viewer && viewer.skillLeft > 0 ? { left: viewer.skillLeft, window: C.SKILL_WINDOW } : null,
      skillHits: viewer?.skillHits ?? 0,
      skillMisses: viewer?.skillMisses ?? 0,
      loot: viewer?.lastLoot ?? null,
      gateOpen: this.gateOpen,
      winner: this.winner,
      stamina: viewer?.stamina ?? 0,
      cooldowns: viewer ? { ...viewer.cooldowns } : null,
      stones: viewer?.stones ?? 0,
      adrenaline: viewer?.adrenaline ?? 0,
      boostFor: viewer?.boostFor ?? 0,
      round: this.round,
      doomTime: this.doomTime,
      cutscene:
        this.phase === "cutscene" ? { t: this.cutsceneTime, victimId: this.victimId } : null,
      traps: this.traps
        .filter(
          (t) =>
            viewer?.role === "monster" || (!!viewer && distance(viewer, t) <= C.TRAP_SEEN_RANGE),
        )
        .map((t) => ({ id: t.id, x: t.x, z: t.z })),
      // Only the monster learns where a tower was repaired.
      alarms:
        viewer?.role === "monster"
          ? this.alarms.map((a) => ({ tower: a.tower, x: a.x, z: a.z, age: a.age }))
          : [],
      throwCooldown: viewer?.throwCooldown ?? 0,
      fear: this.fearOf(viewer),
      doors: this.doorsOpen.map((open) => ({ open })),
      chests: this.chests.map((c) => ({
        present: c.present,
        looted: c.looted,
        progress: c.progress,
      })),
      noises: this.noises.map((n) => ({
        x: n.x,
        z: n.z,
        age: n.age,
        hit: n.hit,
        // The monster hears where a stone landed, but never learns who threw it.
        from: viewer?.role === "monster" ? null : { x: n.fromX, z: n.fromZ },
      })),
      players: this.players.map((p) => {
        let visible = playing;
        if (hunting && viewer?.role === "monster" && p.role === "survivor") {
          const range = p.hidden ? C.HIDE_DETECT_RANGE : C.MONSTER_SIGHT_RANGE;
          visible = p.revealedFor > 0 || distance(viewer, p) <= range;
        }
        // Survivors see each other, but only see the monster when it is fairly close.
        if (hunting && viewer?.role === "survivor" && p.role === "monster") {
          visible = distance(viewer, p) <= C.MONSTER_VISIBLE_RANGE;
        }
        const scene = this.phase === "cutscene" && p.id === this.victimId;
        return {
          id: p.id,
          name: p.name,
          role: playing || this.phase === "results" ? p.role : null,
          status: scene ? ("active" as const) : p.status,
          connected: p.connected,
          coins: p.id === viewerId || this.phase === "results" ? p.coins : null,
          kills: this.phase === "results" ? p.kills : null,
          towers: this.phase === "results" ? p.towers : null,
          trapHits: this.phase === "results" ? p.trapHits : null,
          trapped: visible && p.trappedFor > 0,
          position: visible ? { x: p.x, z: p.z } : null,
          hidden: visible && p.hidden,
          rescue: p.rescue,
          stunned: visible && p.stunnedFor > 0,
        };
      }),
    };
  }
}

export type MatchView = ReturnType<EscapeMatch["viewFor"]>;
