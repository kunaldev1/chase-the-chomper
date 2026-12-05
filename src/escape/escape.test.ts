import { describe, expect, it } from "vitest";
import { ESCAPE_CONFIG as C, TEMPLE_MAP, type Point } from "./config";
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
    const p = place(survivors[0]!, { x: 0, z: 0 });
    match.setInput(p.id, { x: 1000, z: 0, sprint: false, interact: false });
    run(match, 1);
    expect(p.x).toBeCloseTo(C.SURVIVOR_SPEED, 5);
  });

  it("downs, allows a rescue, then captures on the second down", () => {
    const { match, monster, survivors } = hunting();
    const [victim, friend] = survivors as [Player, Player];
    place(monster, { x: 0, z: 0 });
    place(victim, { x: 1, z: 0 });
    place(friend, { x: 10, z: 10 });
    match.useAbility(monster.id, "attack");
    expect(victim.status).toBe("downed");

    place(friend, { x: 2, z: 0 });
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
    place(monster, { x: 0, z: 0 });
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
    place(p, TEMPLE_MAP.hidingSpots[2]!);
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
