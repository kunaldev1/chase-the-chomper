import { EscapeMatch, type Ability } from "./match";

export interface Connection {
  send(data: string): void;
  close(): void;
}

const MAX_MESSAGE_LENGTH = 500;
const MAX_MESSAGES_PER_SECOND = 30;

interface Session {
  playerId: string | null;
  windowStart: number;
  count: number;
}

/** Turns network messages into match actions. It has no dependency on any hosting provider. */
export class Room {
  readonly match: EscapeMatch;
  private sessions = new Map<Connection, Session>();
  /** Secret reconnect token to public player id. */
  private tokens = new Map<string, string>();
  private nextId = 1;

  constructor(
    private createToken: () => string,
    private now: () => number = Date.now,
    random?: () => number,
  ) {
    this.match = new EscapeMatch(random);
  }

  get connectionCount(): number {
    return this.sessions.size;
  }

  get running(): boolean {
    // The red-sky chase and the ending cutscene are driven by the same tick loop.
    const phase = this.match.phase;
    return phase === "preparing" || phase === "hunting" || phase === "doom" || phase === "cutscene";
  }

  open(connection: Connection): void {
    this.sessions.set(connection, { playerId: null, windowStart: this.now(), count: 0 });
  }

  close(connection: Connection): void {
    const session = this.sessions.get(connection);
    this.sessions.delete(connection);
    if (session?.playerId) this.match.disconnect(session.playerId);
    this.prune();
    this.broadcast();
  }

  message(connection: Connection, raw: unknown): void {
    const session = this.sessions.get(connection);
    if (!session || typeof raw !== "string" || raw.length > MAX_MESSAGE_LENGTH) return;
    if (this.now() - session.windowStart >= 1000) {
      session.windowStart = this.now();
      session.count = 0;
    }
    if (++session.count > MAX_MESSAGES_PER_SECOND) return;

    let data: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;
      data = parsed as Record<string, unknown>;
    } catch {
      return;
    }
    const type = data["type"];

    if (!session.playerId) {
      if (type === "join") this.join(connection, session, String(data["name"] ?? ""));
      if (type === "rejoin") this.rejoin(connection, session, String(data["token"] ?? ""));
      return;
    }
    const id = session.playerId;
    if (type === "input") {
      this.match.setInput(id, {
        x: Number(data["x"]),
        z: Number(data["z"]),
        sprint: data["sprint"] === true,
        interact: data["interact"] === true,
      });
      return; // Movement is reported on the next tick.
    }
    if (type === "skill") this.match.skillCheck(id);
    else if (type === "item") this.match.useItem(id);
    else if (type === "throw") this.match.throwStone(id, Number(data["x"]), Number(data["z"]));
    else if (type === "start") this.match.start(id);
    else if (type === "ability") {
      const ability = data["ability"];
      if (!["attack", "burst", "roar", "trap"].includes(String(ability))) return;
      this.match.useAbility(id, ability as Ability);
    } else return;
    this.broadcast();
  }

  tick(dt: number): void {
    this.match.tick(dt);
    this.prune();
    this.broadcast();
  }

  private join(connection: Connection, session: Session, name: string): void {
    const id = `p${this.nextId++}`;
    const result = this.match.join(id, name);
    if (!result.ok) {
      connection.send(JSON.stringify({ type: "error", reason: result.reason }));
      return;
    }
    const token = this.createToken();
    this.tokens.set(token, id);
    session.playerId = id;
    connection.send(JSON.stringify({ type: "joined", token }));
    this.broadcast();
  }

  private rejoin(connection: Connection, session: Session, token: string): void {
    const id = this.tokens.get(token);
    if (!id || !this.match.find(id)) {
      connection.send(JSON.stringify({ type: "error", reason: "Session expired" }));
      return;
    }
    // A newer connection replaces any older one for the same player.
    for (const [other, state] of this.sessions) {
      if (state.playerId !== id) continue;
      state.playerId = null;
      other.close();
    }
    session.playerId = id;
    this.match.reconnect(id);
    this.broadcast();
  }

  private prune(): void {
    for (const [token, id] of this.tokens) if (!this.match.find(id)) this.tokens.delete(token);
  }

  private broadcast(): void {
    for (const [connection, session] of this.sessions) {
      if (!session.playerId) continue;
      try {
        connection.send(
          JSON.stringify({ type: "state", state: this.match.viewFor(session.playerId) }),
        );
      } catch {
        // A closing socket is cleaned up by its close event.
      }
    }
  }
}
