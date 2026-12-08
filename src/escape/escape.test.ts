import { describe, expect, it } from "vitest";
import {
  CHESTS,
  COLLIDERS,
  DOORS,
  ESCAPE_CONFIG as C,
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
const hold = (match: EscapeMatch, p: Player) =>
  match.setInput(p.id, { x: 0, z: 0, sprint: false, interact: true });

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
    run(match, C.HUNT_SECONDS + 1);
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

  it("opens the gate after both mechanisms and gives survivors the win on escape", () => {
    const { match, monster, survivors } = hunting();
    place(monster, { x: 0, z: 9 });
    survivors.forEach((p, i) => {
      place(p, TEMPLE_MAP.mechanisms[i]!);
      hold(match, p);
    });
    run(match, C.MECHANISM_SECONDS + 0.2);
    expect(match.gateOpen).toBe(true);

    place(survivors[0]!, TEMPLE_MAP.gate);
    run(match, 0.1);
    expect(survivors[0]!.status).toBe("escaped");
    run(match, C.HUNT_SECONDS);
    expect(match.winner).toBe("survivors");
  });

  it("hides survivor positions from a distant monster until it roars", () => {
    const { match, monster, survivors } = hunting();
    const p = survivors[0]!;
    place(monster, { x: -5, z: -9 });
    place(p, TEMPLE_MAP.hidingSpots[6]!);
    run(match, 0.1);
    const seen = () => match.viewFor(monster.id).players.find((v) => v.id === p.id)!.position;
    expect(seen()).toBeNull();
    match.useAbility(monster.id, "roar");
    expect(seen()).not.toBeNull();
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
      ...TEMPLE_MAP.hidingSpots,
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
    for (const index of [2, 3, 4]) {
      place(p, { x: CHESTS[index]!.x + 1, z: CHESTS[index]!.z });
      hold(match, p);
      run(match, C.CHEST_SECONDS + 0.3);
      expect(match.chests[index]!.looted).toBe(true);
    }
    expect(p.stones).toBe(C.MAX_STONES);
  });

  it("only counts a chest as searched after the full time", () => {
    const { match, monster, survivors } = hunting();
    place(monster, { x: 0, z: 9 });
    const p = place(survivors[0]!, { x: CHESTS[2]!.x + 1, z: CHESTS[2]!.z });
    hold(match, p);
    run(match, C.CHEST_SECONDS - 1);
    expect(match.chests[2]!.looted).toBe(false);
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
