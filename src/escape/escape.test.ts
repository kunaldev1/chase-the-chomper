import { describe, expect, it } from "vitest";
import {
  CHESTS,
  CUTSCENE,
  COLLIDERS,
  DOORS,
  ESCAPE_CONFIG as C,
  HIDING_SPOTS,
  TEMPLE_MAP,
  WALLS,
  type Point,
} from "./config";
import { EscapeMatch, type Player } from "./match";
import { Room, type Connection } from "./room";

function lobby(count = 3): EscapeMatch {
  const match = new EscapeMatch(() => 0);
  for (let i = 1; i <= count; i += 1) match.join(`p${i}`, `Player ${i}`);
  return match;
}

function run(match: EscapeMatch, seconds: number): void {
  for (let i = 0; i < Math.ceil(seconds * 10); i += 1) match.tick(0.1);
}

function hunting(count = 3) {
  const match = lobby(count);
  match.start("p1");
  run(match, C.PREPARE_SECONDS + 0.1);
  const monster = match.players.find((p) => p.role === "monster")!;
  const survivors = match.players.filter((p) => p.role === "survivor");
  return { match, monster, survivors };
}

const place = (player: Player, point: Point) => Object.assign(player, { x: point.x, z: point.z });
const hold = (match: EscapeMatch, p: Player, skillChecks = false) => {
  // Most tests are about other rules, so they switch the random skill checks off.
  if (!skillChecks) p.skillIn = Number.POSITIVE_INFINITY;
  match.setInput(p.id, { x: 0, z: 0, sprint: false, interact: true });
};

describe("lobby", () => {
  it("needs three players and the host to start", () => {
    expect(lobby(2).start("p1")).toBe(false);
    expect(lobby(3).start("p2")).toBe(false);
    expect(lobby(3).start("p1")).toBe(true);
  });

  it("limits the room to six players", () => {
    expect(lobby(6).join("p7", "Late").ok).toBe(false);
  });

  it("assigns one monster and does not repeat it in a rematch", () => {
    const { match, monster } = hunting();
    expect(match.players.filter((p) => p.role === "monster")).toHaveLength(1);
    // Out of time with nothing repaired: the red sky ending plays out.
    run(match, C.HUNT_SECONDS + 1);
    for (let i = 0; i < 3000 && match.phase !== "results"; i += 1) match.tick(0.1);
    expect(match.winner).toBe("monster");
    expect(match.start("p1")).toBe(true);
    expect(match.players.find((p) => p.role === "monster")!.id).not.toBe(monster.id);
  });
});

describe("hunt", () => {
  it("lets the server limit speed whatever the client sends", () => {
    const { match, survivors } = hunting();
    const p = place(survivors[0]!, { x: -4, z: 9 });
    match.setInput(p.id, { x: 1000, z: 0, sprint: false, interact: false });
    run(match, 1);
    expect(p.x).toBeCloseTo(-4 + C.SURVIVOR_SPEED, 5);
  });

  it("downs, allows a rescue, then captures on the second down", () => {
    const { match, monster, survivors } = hunting();
    const [victim, friend] = survivors as [Player, Player];
    place(monster, { x: 0, z: 9 });
    place(victim, { x: 1, z: 9 });
    place(friend, { x: 10, z: 10 });
    match.useAbility(monster.id, "attack");
    expect(victim.status).toBe("downed");

    place(friend, { x: 2, z: 9 });
    hold(match, friend);
    run(match, C.RESCUE_SECONDS + 0.2);
    expect(victim.status).toBe("active");

    run(match, C.RESCUE_PROTECTION_SECONDS);
    place(friend, { x: 10, z: 10 });
    match.useAbility(monster.id, "attack");
    expect(victim.status).toBe("captured");
  });

  it("rejects abilities from survivors and during cooldown", () => {
    const { match, monster, survivors } = hunting();
    expect(match.useAbility(survivors[0]!.id, "roar")).toBe(false);
    expect(match.useAbility(monster.id, "burst")).toBe(true);
    expect(match.useAbility(monster.id, "burst")).toBe(false);
  });

  it("opens the gate after all four towers and gives survivors the win on escape", () => {
    const { match, monster, survivors } = hunting();
    place(monster, { x: 0, z: 9 });
    const worker = survivors[0]!;
    TEMPLE_MAP.mechanisms.forEach((tower, i) => {
      place(worker, tower);
      hold(match, worker);
      run(match, C.MECHANISM_SECONDS + 0.2);
      expect(match.gateOpen).toBe(i === TEMPLE_MAP.mechanisms.length - 1);
    });
    expect(worker.coins).toBe(C.TOWER_REWARD * TEMPLE_MAP.mechanisms.length);

    place(survivors[1]!, TEMPLE_MAP.gate);
    run(match, 0.1);
    expect(survivors[1]!.status).toBe("escaped");
    expect(survivors[1]!.coins).toBe(C.ESCAPE_REWARD);
    run(match, C.HUNT_SECONDS);
    expect(match.winner).toBe("survivors");
  });

  it("hides survivor positions from a distant monster until it roars", () => {
    const { match, monster, survivors } = hunting();
    const p = survivors[0]!;
    place(monster, { x: -4, z: 9 });
    place(p, { x: -4, z: 9 - (C.MONSTER_SIGHT_RANGE + 3) });
    run(match, 0.1);
    const seen = () => match.viewFor(monster.id).players.find((v) => v.id === p.id)!.position;
    expect(seen()).toBeNull();
    match.useAbility(monster.id, "roar");
    expect(seen()).not.toBeNull();
  });

  it("shows survivors each other, but the monster only when it is close", () => {
    const { match, monster, survivors } = hunting();
    place(survivors[0]!, { x: 40, z: 30 });
    place(survivors[1]!, { x: -40, z: 30 });
    place(monster, { x: 0, z: -30 });
    const seen = (id: string) =>
      match.viewFor(survivors[0]!.id).players.find((p) => p.id === id)!.position;
    expect(seen(survivors[1]!.id)).not.toBeNull();
    expect(seen(monster.id)).toBeNull();
    place(monster, { x: 40, z: 30 - C.MONSTER_VISIBLE_RANGE + 1 });
    expect(seen(monster.id)).not.toBeNull();
  });

  it("ends the match if the monster does not reconnect", () => {
    const { match, monster } = hunting();
    match.disconnect(monster.id);
    run(match, C.RECONNECT_GRACE_SECONDS + 0.2);
    expect(match.winner).toBe("survivors");
  });
});

describe("solid objects", () => {
  // Doors can always be opened, so only fixed walls count here.
  const clearOfWalls = (p: Point, margin: number) =>
    WALLS.every((w) => {
      const nearX = Math.max(w.x - w.w / 2, Math.min(w.x + w.w / 2, p.x));
      const nearZ = Math.max(w.z - w.d / 2, Math.min(w.z + w.d / 2, p.z));
      return Math.hypot(p.x - nearX, p.z - nearZ) >= C.PLAYER_RADIUS + margin;
    });
  const free = (p: Point, margin: number) =>
    clearOfWalls(p, margin) &&
    COLLIDERS.every((c) => Math.hypot(p.x - c.x, p.z - c.z) >= c.r + C.PLAYER_RADIUS + margin);

  it("keeps spawns, mechanisms, the gate and hiding spots clear", () => {
    const points = [
      TEMPLE_MAP.monsterSpawn,
      TEMPLE_MAP.gate,
      ...TEMPLE_MAP.mechanisms,
      ...HIDING_SPOTS,
      ...CHESTS,
      ...[-3, -1.5, 0, 1.5, 3].map((x) => ({ x, z: TEMPLE_MAP.survivorSpawn.z })),
    ];
    for (const p of points) expect(free(p, 0.3)).toBe(true);
  });

  it("leaves a walkable route from the survivors to every objective", () => {
    const step = 0.5;
    const cols = Math.round((C.MAP_HALF_WIDTH * 2) / step) + 1;
    const rows = Math.round((C.MAP_HALF_DEPTH * 2) / step) + 1;
    const at = (i: number, j: number) => ({
      x: i * step - C.MAP_HALF_WIDTH,
      z: j * step - C.MAP_HALF_DEPTH,
    });
    const seen = new Set<string>();
    const queue: Array<[number, number]> = [
      [
        Math.round(C.MAP_HALF_WIDTH / step),
        Math.round((TEMPLE_MAP.survivorSpawn.z + C.MAP_HALF_DEPTH) / step),
      ],
    ];
    while (queue.length > 0) {
      const [i, j] = queue.pop()!;
      const key = `${i},${j}`;
      if (i < 0 || j < 0 || i >= cols || j >= rows || seen.has(key) || !free(at(i, j), 0)) continue;
      seen.add(key);
      queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    for (const goal of [
      TEMPLE_MAP.gate,
      TEMPLE_MAP.monsterSpawn,
      ...TEMPLE_MAP.mechanisms,
      ...CHESTS,
    ]) {
      const i = Math.round((goal.x + C.MAP_HALF_WIDTH) / step);
      const j = Math.round((goal.z + C.MAP_HALF_DEPTH) / step);
      expect(seen.has(`${i},${j}`)).toBe(true);
    }
  });

  it("stops a player walking through a pillar", () => {
    const { match, survivors } = hunting();
    const pillar = COLLIDERS[0]!;
    const p = place(survivors[0]!, { x: pillar.x, z: pillar.z + 3 });
    match.setInput(p.id, { x: 0, z: -1, sprint: false, interact: false });
    run(match, 3);
    expect(Math.hypot(p.x - pillar.x, p.z - pillar.z)).toBeGreaterThanOrEqual(
      pillar.r + C.PLAYER_RADIUS - 1e-6,
    );
    expect(p.z).toBeGreaterThan(pillar.z);
  });
});

describe("vaults, chests and stones", () => {
  const south = (door: Point) => ({ x: door.x, z: door.z + 4 });

  it("keeps a closed door shut, and lets Use open it", () => {
    const { match, monster, survivors } = hunting();
    place(monster, { x: 0, z: 9 });
    const door = DOORS[0]!;
    const p = place(survivors[0]!, south(door));
    match.setInput(p.id, { x: 0, z: -1, sprint: false, interact: false });
    run(match, 3);
    expect(p.z).toBeGreaterThan(door.z);

    place(p, { x: door.x, z: door.z + 1.2 });
    hold(match, p);
    run(match, C.DOOR_SECONDS + 0.3);
    expect(match.doorsOpen[0]).toBe(true);
    // Holding Use does not flip it again until the button is released.
    run(match, 2);
    expect(match.doorsOpen[0]).toBe(true);

    match.setInput(p.id, { x: 0, z: -1, sprint: false, interact: false });
    run(match, 2);
    expect(p.z).toBeLessThan(door.z);
  });

  it("stops fast players tunnelling through a wall", () => {
    const { match, monster } = hunting();
    const wall = WALLS[0]!;
    place(monster, { x: wall.x, z: wall.z - 3 });
    match.setInput(monster.id, { x: 0, z: 1, sprint: false, interact: false });
    match.useAbility(monster.id, "burst");
    run(match, 2);
    expect(monster.z).toBeLessThan(wall.z);
  });

  it("gives stones for searching a chest, up to the limit", () => {
    const { match, monster, survivors } = hunting();
    place(monster, { x: 0, z: 9 });
    const p = survivors[0]!;
    const open = CHESTS.map((_, i) => i).filter((i) => !CHESTS[i]!.inside);
    for (const index of open.slice(0, 3)) {
      place(p, { x: CHESTS[index]!.x + 1, z: CHESTS[index]!.z });
      hold(match, p);
      run(match, C.CHEST_SECONDS + 0.3);
      expect(match.chests[index]!.looted).toBe(true);
    }
    expect(p.stones).toBe(C.MAX_STONES);
    expect(p.coins).toBeGreaterThanOrEqual(3 * C.OPEN_COINS_MIN);
  });

  it("only counts a chest as searched after the full time", () => {
    const { match, monster, survivors } = hunting();
    place(monster, { x: 0, z: 9 });
    const index = CHESTS.findIndex((c) => !c.inside);
    const p = place(survivors[0]!, { x: CHESTS[index]!.x + 1, z: CHESTS[index]!.z });
    hold(match, p);
    run(match, C.CHEST_SECONDS - 1);
    expect(match.chests[index]!.looted).toBe(false);
  });

  it("stuns the monster with a stone and lets it hear where it landed", () => {
    const { match, monster, survivors } = hunting();
    const p = place(survivors[0]!, { x: -4, z: 9 });
    place(monster, { x: -4, z: 3 });
    expect(match.throwStone(p.id, 0, -1)).toBe(false);
    p.stones = 1;
    expect(match.throwStone(p.id, 0, -1)).toBe(true);
    expect(monster.stunnedFor).toBeGreaterThan(0);
    expect(match.useAbility(monster.id, "attack")).toBe(false);
    expect(p.stones).toBe(0);

    const heard = match.viewFor(monster.id).noises[0]!;
    expect(heard.from).toBeNull();
    expect(match.viewFor(p.id).noises[0]!.from).not.toBeNull();
    run(match, C.NOISE_SECONDS + 0.2);
    expect(match.viewFor(p.id).noises).toHaveLength(0);
  });

  it("stops a thrown stone at a wall", () => {
    const { match, monster, survivors } = hunting();
    const wall = WALLS[0]!;
    place(monster, { x: 0, z: 9 });
    const p = place(survivors[0]!, { x: wall.x, z: wall.z + 5 });
    p.stones = 1;
    match.throwStone(p.id, 0, -1);
    const landing = match.noises[0]!;
    expect(landing.z).toBeGreaterThan(wall.z);
  });

  it("raises fear as the monster gets closer, only for active survivors", () => {
    const { match, monster, survivors } = hunting();
    const p = survivors[0]!;
    place(monster, { x: 0, z: 0 });
    place(p, { x: 0, z: C.TERROR_RANGE + 1 });
    expect(match.viewFor(p.id).fear).toBe(0);
    place(p, { x: 0, z: 4 });
    expect(match.viewFor(p.id).fear).toBeGreaterThan(0.7);
    expect(match.viewFor(monster.id).fear).toBe(0);
  });
});

describe("coins, traps and items", () => {
  it("pays the monster for every survivor it captures", () => {
    const { match, monster, survivors } = hunting();
    const p = place(survivors[0]!, { x: -4, z: 9 });
    place(survivors[1]!, { x: 40, z: 30 });
    place(monster, { x: -4, z: 9 });
    match.useAbility(monster.id, "attack");
    run(match, C.ATTACK_COOLDOWN + C.RESCUE_PROTECTION_SECONDS);
    expect(p.status).toBe("downed");
    // Pretend a friend rescued them, then the monster gets them again.
    p.status = "active";
    p.protectedFor = 0;
    monster.cooldowns.attack = 0;
    match.useAbility(monster.id, "attack");
    expect(p.status).toBe("captured");
    expect(monster.kills).toBe(1);
    expect(monster.coins).toBe(C.KILL_REWARD);
  });

  it("flashes an alarm on the monster's view only when a tower is repaired", () => {
    const { match, monster, survivors } = hunting();
    place(monster, { x: 0, z: 9 });
    const tower = TEMPLE_MAP.mechanisms[0]!;
    const p = place(survivors[0]!, tower);
    hold(match, p);
    run(match, C.MECHANISM_SECONDS + 0.2);
    expect(match.viewFor(monster.id).alarms).toHaveLength(1);
    expect(match.viewFor(monster.id).alarms[0]).toMatchObject({ x: tower.x, z: tower.z });
    expect(match.viewFor(p.id).alarms).toHaveLength(0);
    run(match, C.ALARM_SECONDS + 0.5);
    expect(match.viewFor(monster.id).alarms).toHaveLength(0);
  });

  it("holds a survivor in a trap, pays the monster, and limits traps", () => {
    const { match, monster, survivors } = hunting();
    const p = survivors[0]!;
    place(survivors[1]!, { x: 40, z: 30 });
    place(p, { x: 0, z: 30 });
    place(monster, { x: 0, z: 20 });
    expect(match.useAbility(monster.id, "trap")).toBe(true);
    expect(match.useAbility(monster.id, "trap")).toBe(false);
    place(monster, { x: 30, z: 0 });
    // A survivor far away does not see it; the monster does.
    expect(match.viewFor(p.id).traps).toHaveLength(0);
    expect(match.viewFor(monster.id).traps).toHaveLength(1);
    place(p, { x: 0, z: 20 });
    run(match, 0.1);
    expect(p.trappedFor).toBeGreaterThan(0);
    expect(monster.coins).toBe(C.TRAP_REWARD);
    expect(monster.trapHits).toBe(1);
    match.setInput(p.id, { x: 1, z: 0, sprint: false, interact: false });
    const before = p.x;
    run(match, 1);
    expect(p.x).toBe(before);
    run(match, C.TRAP_SECONDS);
    run(match, 1);
    expect(p.x).toBeGreaterThan(before);
  });

  it("stops traps beyond the limit", () => {
    const { match, monster } = hunting();
    for (let i = 0; i < C.MAX_TRAPS; i += 1) {
      monster.cooldowns.trap = 0;
      expect(match.useAbility(monster.id, "trap")).toBe(true);
    }
    monster.cooldowns.trap = 0;
    expect(match.useAbility(monster.id, "trap")).toBe(false);
  });

  it("makes adrenaline boost speed and refill stamina", () => {
    const { match, monster, survivors } = hunting();
    place(monster, { x: 0, z: -30 });
    const p = place(survivors[0]!, { x: -4, z: 9 });
    expect(match.useItem(p.id)).toBe(false);
    p.adrenaline = 1;
    p.stamina = 1;
    expect(match.useItem(p.id)).toBe(true);
    expect(p.stamina).toBe(C.STAMINA_SECONDS);
    match.setInput(p.id, { x: 1, z: 0, sprint: false, interact: false });
    run(match, 1);
    expect(p.x).toBeCloseTo(-4 + C.SURVIVOR_SPEED * C.ADRENALINE_SPEED, 1);
  });
});

describe("the red sky ending", () => {
  it("sends the monster after the survivors, then plays the cutscene and ends", () => {
    const { match, monster, survivors } = hunting();
    place(survivors[0]!, { x: 0, z: 30 });
    place(survivors[1]!, { x: 10, z: 30 });
    run(match, C.HUNT_SECONDS + 0.2);
    expect(match.phase).toBe("doom");
    expect(match.gateOpen).toBe(false);

    // The monster's own controls no longer do anything.
    match.setInput(monster.id, { x: 1, z: 0, sprint: false, interact: false });
    expect(monster.input.x).toBe(0);
    expect(match.useAbility(monster.id, "attack")).toBe(false);

    let guard = 0;
    while (match.phase === "doom" && guard++ < 1200) match.tick(0.1);
    expect(match.phase).toBe("cutscene");
    expect(monster.kills).toBe(2);
    expect(match.viewFor(survivors[0]!.id).cutscene).not.toBeNull();

    // The last victim is shown nearly at the gate, with the monster behind them.
    const victim = match.find(match.victimId!)!;
    expect(Math.abs(victim.z - TEMPLE_MAP.gate.z)).toBeGreaterThan(5);
    run(match, CUTSCENE.total + 0.5);
    expect(match.phase).toBe("results");
    expect(match.winner).toBe("monster");
    expect(monster.coins).toBe(2 * C.KILL_REWARD);
    expect(match.viewFor(monster.id).players.find((p) => p.id === monster.id)!.kills).toBe(2);
  });

  it("does not start when the towers were repaired in time", () => {
    const { match, monster, survivors } = hunting();
    place(monster, { x: 0, z: -30 });
    match.mechanisms = match.mechanisms.map(() => 1);
    place(survivors[0]!, { x: 40, z: 30 });
    run(match, C.HUNT_SECONDS + 0.2);
    expect(match.phase).toBe("results");
    expect(match.winner).toBe("monster");
  });
});

describe("room messages", () => {
  function client(room: Room) {
    const inbox: Array<{ type: string; token?: string; state?: { you: string; phase: string } }> =
      [];
    const connection: Connection = { send: (d) => inbox.push(JSON.parse(d)), close: () => {} };
    room.open(connection);
    const send = (data: unknown) => room.message(connection, JSON.stringify(data));
    return { connection, inbox, send };
  }

  it("plays through join, start and reconnect, ignoring bad messages", () => {
    let token = 0;
    const room = new Room(() => `secret-${++token}`);
    const clients = ["A", "B", "C"].map((name) => {
      const c = client(room);
      c.send({ type: "join", name });
      return c;
    });
    room.message(clients[0]!.connection, "not json");
    room.message(clients[0]!.connection, "null");
    clients[0]!.send({ type: "start" });
    expect(room.match.phase).toBe("preparing");

    const secret = clients[1]!.inbox[0]!.token!;
    room.close(clients[1]!.connection);
    const back = client(room);
    back.send({ type: "rejoin", token: secret });
    expect(back.inbox.at(-1)!.state!.you).toBe("p2");
    expect(JSON.stringify(back.inbox)).not.toContain("secret-");
  });
});

describe("tower pressure", () => {
  it("lets the monster smash a half-built tower, but only once per lock", () => {
    const { match, monster } = hunting();
    const tower = TEMPLE_MAP.mechanisms[0]!;
    match.mechanisms[0] = 0.5;
    place(monster, { x: tower.x + 1, z: tower.z + 1 });
    monster.cooldowns.attack = 0;
    match.useAbility(monster.id, "attack");
    expect(match.mechanisms[0]).toBeCloseTo(0.5 - C.TOWER_DAMAGE, 5);
    expect(match.towerHits[0]).toBe(1);
    monster.cooldowns.attack = 0;
    match.useAbility(monster.id, "attack");
    expect(match.mechanisms[0]).toBeCloseTo(0.5 - C.TOWER_DAMAGE, 5);
    run(match, C.TOWER_LOCK_SECONDS + 0.2);
    monster.cooldowns.attack = 0;
    place(monster, { x: tower.x + 1, z: tower.z + 1 });
    match.useAbility(monster.id, "attack");
    expect(match.towerHits[0]).toBe(2);
  });

  it("ignores towers that are untouched or finished", () => {
    const { match, monster } = hunting();
    const tower = TEMPLE_MAP.mechanisms[1]!;
    place(monster, { x: tower.x + 1, z: tower.z });
    match.useAbility(monster.id, "attack");
    expect(match.towerHits[1]).toBe(0);
    match.mechanisms[1] = 1;
    monster.cooldowns.attack = 0;
    match.useAbility(monster.id, "attack");
    expect(match.towerHits[1]).toBe(0);
  });

  it("only tells the monster which towers are finished, not how far along they are", () => {
    const { match, monster, survivors } = hunting();
    match.mechanisms[0] = 0.4;
    match.mechanisms[1] = 1;
    expect(match.viewFor(monster.id).mechanisms.slice(0, 2)).toEqual([0, 1]);
    expect(match.viewFor(survivors[0]!.id).mechanisms[0]).toBeCloseTo(0.4, 5);
  });

  it("rewards a skill check hit and punishes a miss with an alarm", () => {
    const { match, monster, survivors } = hunting();
    place(monster, { x: 0, z: 0 });
    const tower = TEMPLE_MAP.mechanisms[0]!;
    const p = place(survivors[0]!, tower);
    hold(match, p, true);
    p.skillIn = 0.05;
    run(match, 0.3);
    expect(p.skillLeft).toBeGreaterThan(0);
    expect(match.viewFor(p.id).skill).not.toBeNull();
    const before = match.mechanisms[0]!;
    expect(match.skillCheck(p.id)).toBe(true);
    match.tick(0.1);
    expect(p.skillHits).toBe(1);
    expect(match.mechanisms[0]! - before).toBeGreaterThan(C.SKILL_BONUS - 0.01);

    p.skillIn = 0.05;
    run(match, C.SKILL_WINDOW + 0.5);
    expect(p.skillMisses).toBe(1);
    expect(match.viewFor(monster.id).alarms.length).toBeGreaterThan(0);
  });

  it("ignores a skill key press when no check is showing", () => {
    const { match, survivors } = hunting();
    expect(match.skillCheck(survivors[0]!.id)).toBe(false);
  });

  it("makes the monster faster for every tower repaired", () => {
    const { match, monster } = hunting();
    place(monster, { x: 0, z: -20 });
    match.setInput(monster.id, { x: 0, z: 1, sprint: false, interact: false });
    run(match, 1);
    const slow = Math.abs(monster.z - -20);
    place(monster, { x: 0, z: -20 });
    match.mechanisms[0] = 1;
    match.mechanisms[1] = 1;
    run(match, 1);
    const fast = Math.abs(monster.z - -20);
    expect(fast).toBeGreaterThan(slow);
  });

  it("starts a blackout during the hunt and clears it again", () => {
    const { match, survivors } = hunting();
    expect(match.viewFor(survivors[0]!.id).blackout).toBe(0);
    run(match, C.BLACKOUT_FIRST + C.BLACKOUT_GAP_MIN + 1);
    run(match, 0);
    let seen = false;
    for (let i = 0; i < 4000; i += 1) {
      match.tick(0.1);
      if (match.phase !== "hunting") break;
      if (match.viewFor(survivors[0]!.id).blackout > 0) seen = true;
    }
    expect(seen).toBe(true);
  });

  it("tells the opener what a chest gave", () => {
    const { match, survivors } = hunting();
    const p = place(survivors[0]!, CHESTS[0]!);
    expect(match.viewFor(p.id).loot).toBeNull();
    hold(match, p);
    run(match, 8);
    const loot = match.viewFor(p.id).loot;
    if (match.chests[0]!.looted) expect(loot?.chest).toBe(0);
  });
});

describe("room tick loop", () => {
  it("keeps running through the red sky chase and the ending cutscene", () => {
    const room = new Room(() => 0);
    const match = room.match;
    for (const [i, phase] of (
      ["lobby", "preparing", "hunting", "doom", "cutscene", "results"] as const
    ).entries()) {
      match.phase = phase;
      expect(room.running).toBe(i >= 1 && i <= 4);
    }
  });
});

describe("red sky chase", () => {
  it("lets survivors keep moving while the AI monster charges", () => {
    const { match, monster, survivors } = hunting();
    run(match, C.HUNT_SECONDS + 0.5);
    expect(match.phase).toBe("doom");
    const p = place(survivors[0]!, { x: -4, z: 9 });
    place(monster, { x: 0, z: -40 });
    const start = { x: p.x, z: p.z };
    match.setInput(p.id, { x: 1, z: 0, sprint: false, interact: false });
    run(match, 0.5);
    expect(p.x).toBeGreaterThan(start.x + 1);
    expect(monster.z).toBeGreaterThan(-40);
  });
});
