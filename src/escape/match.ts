import { COLLIDERS, ESCAPE_CONFIG as C, TEMPLE_MAP, type Point } from "./config";

export type Phase = "lobby" | "preparing" | "hunting" | "results";
export type Role = "monster" | "survivor";
export type Status = "active" | "downed" | "captured" | "escaped";
export type Winner = "survivors" | "monster";
export type Ability = "attack" | "burst" | "roar";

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
}

const idle = (): Input => ({ x: 0, z: 0, sprint: false, interact: false });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/** Authoritative rules for one Escape Hunt room. Clients only ever send intentions. */
export class EscapeMatch {
  phase: Phase = "lobby";
  players: Player[] = [];
  hostId: string | null = null;
  timeLeft = 0;
  mechanisms: number[] = TEMPLE_MAP.mechanisms.map(() => 0);
  winner: Winner | null = null;
  private previousMonsterId: string | null = null;

  constructor(private random: () => number = Math.random) {}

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
      cooldowns: { attack: 0, burst: 0, roar: 0 },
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
        cooldowns: { attack: 0, burst: 0, roar: 0 },
      });
    }
    this.mechanisms = TEMPLE_MAP.mechanisms.map(() => 0);
    this.winner = null;
    this.phase = "preparing";
    this.timeLeft = C.PREPARE_SECONDS;
    return true;
  }

  setInput(id: string, input: Input): void {
    const player = this.find(id);
    if (!player || !Number.isFinite(input.x) || !Number.isFinite(input.z)) return;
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
    if (monster.cooldowns[ability] > 0) return false;
    const survivors = this.players.filter((p) => p.role === "survivor" && p.status === "active");
    if (ability === "attack") {
      monster.cooldowns.attack = C.ATTACK_COOLDOWN;
      const target = survivors
        .filter((p) => p.protectedFor <= 0 && distance(p, monster) <= C.ATTACK_RANGE)
        .sort((a, b) => distance(a, monster) - distance(b, monster))[0];
      if (target) this.down(target);
    } else if (ability === "burst") {
      monster.cooldowns.burst = C.BURST_COOLDOWN;
      monster.burstFor = C.BURST_SECONDS;
    } else {
      monster.cooldowns.roar = C.ROAR_COOLDOWN;
      for (const p of survivors) {
        if (distance(p, monster) <= C.ROAR_RANGE) p.revealedFor = C.ROAR_REVEAL_SECONDS;
      }
    }
    this.checkEnd();
    return true;
  }

  private down(p: Player): void {
    p.downs += 1;
    p.hidden = false;
    p.rescue = 0;
    p.status = p.downs >= C.MAX_DOWNS ? "captured" : "downed";
    p.bleedOut = C.BLEED_OUT_SECONDS;
  }

  tick(dt: number): void {
    if (this.phase !== "preparing" && this.phase !== "hunting") return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);

    for (const p of this.players) {
      if (p.connected) continue;
      p.disconnectedFor += dt;
      if (p.disconnectedFor < C.RECONNECT_GRACE_SECONDS) continue;
      if (p.role === "monster") {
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
    this.updateObjectives(dt);
    this.checkEnd();
  }

  private updatePlayer(p: Player, dt: number): void {
    for (const key of ["attack", "burst", "roar"] as const) {
      p.cooldowns[key] = Math.max(0, p.cooldowns[key] - dt);
    }
    p.burstFor = Math.max(0, p.burstFor - dt);
    p.protectedFor = Math.max(0, p.protectedFor - dt);
    p.revealedFor = Math.max(0, p.revealedFor - dt);

    if (p.status === "downed") {
      p.bleedOut -= dt;
      if (p.bleedOut <= 0) p.status = "captured";
      return;
    }
    if (p.status !== "active") return;
    // The monster waits while survivors get a head start.
    if (p.role === "monster" && this.phase === "preparing") return;

    const moving = p.input.x !== 0 || p.input.z !== 0;
    const sprinting = p.role === "survivor" && moving && p.input.sprint && p.stamina > 0;
    p.stamina = sprinting
      ? Math.max(0, p.stamina - dt)
      : Math.min(C.STAMINA_SECONDS, p.stamina + C.STAMINA_REGEN_PER_SEC * dt);
    const speed =
      p.role === "monster"
        ? p.burstFor > 0
          ? C.MONSTER_BURST_SPEED
          : C.MONSTER_SPEED
        : sprinting
          ? C.SURVIVOR_SPRINT_SPEED
          : C.SURVIVOR_SPEED;
    p.x = clamp(p.x + p.input.x * speed * dt, C.MAP_HALF_WIDTH);
    p.z = clamp(p.z + p.input.z * speed * dt, C.MAP_HALF_DEPTH);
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
    p.hidden =
      p.role === "survivor" &&
      !moving &&
      TEMPLE_MAP.hidingSpots.some((spot) => distance(p, spot) <= 1.2);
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
        downed.protectedFor = C.RESCUE_PROTECTION_SECONDS;
      }
    }

    TEMPLE_MAP.mechanisms.forEach((spot, index) => {
      const workers = helpers.filter(
        (h) => !busy.has(h.id) && distance(h, spot) <= C.INTERACT_RANGE,
      ).length;
      // A second helper speeds the work up, which rewards teamwork.
      const rate = workers === 0 ? 0 : 1 + (Math.min(workers, 2) - 1) * 0.6;
      this.mechanisms[index] = Math.min(
        1,
        this.mechanisms[index]! + (rate * dt) / C.MECHANISM_SECONDS,
      );
    });

    if (!this.gateOpen) return;
    for (const p of this.players) {
      if (p.role !== "survivor" || p.status !== "active") continue;
      if (distance(p, TEMPLE_MAP.gate) <= C.INTERACT_RANGE) p.status = "escaped";
    }
  }

  private checkEnd(): void {
    if (this.phase !== "hunting") return;
    const survivors = this.players.filter((p) => p.role === "survivor");
    const escaped = survivors.some((p) => p.status === "escaped");
    // Nobody left standing means nobody can rescue the downed.
    const noneActive = !survivors.some((p) => p.status === "active");
    if (noneActive || this.timeLeft <= 0) this.finish(escaped ? "survivors" : "monster");
  }

  private finish(winner: Winner): void {
    this.winner = winner;
    this.phase = "results";
    this.timeLeft = 0;
    for (const p of [...this.players]) if (!p.connected) this.remove(p.id);
  }

  /** What one player is allowed to know. Hidden positions are never sent to the monster. */
  viewFor(viewerId: string) {
    const viewer = this.find(viewerId);
    const playing = this.phase === "preparing" || this.phase === "hunting";
    return {
      phase: this.phase,
      you: viewerId,
      hostId: this.hostId,
      timeLeft: Math.ceil(this.timeLeft),
      mechanisms: [...this.mechanisms],
      gateOpen: this.gateOpen,
      winner: this.winner,
      stamina: viewer?.stamina ?? 0,
      cooldowns: viewer ? { ...viewer.cooldowns } : null,
      players: this.players.map((p) => {
        let visible = playing;
        if (playing && viewer?.role === "monster" && p.role === "survivor") {
          const range = p.hidden ? C.HIDE_DETECT_RANGE : C.MONSTER_SIGHT_RANGE;
          visible = p.revealedFor > 0 || distance(viewer, p) <= range;
        }
        return {
          id: p.id,
          name: p.name,
          role: playing || this.phase === "results" ? p.role : null,
          status: p.status,
          connected: p.connected,
          position: visible ? { x: p.x, z: p.z } : null,
          hidden: visible && p.hidden,
          rescue: p.rescue,
        };
      }),
    };
  }
}

export type MatchView = ReturnType<EscapeMatch["viewFor"]>;
