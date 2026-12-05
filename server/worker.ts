/**
 * Cloudflare Worker for Escape Hunt. Each room code maps to one Durable Object, which is the only
 * authority for that match. Minimal local types keep this file free of extra packages.
 */
import { Room, type Connection } from "../src/escape/room";

interface ServerSocket extends Connection {
  accept(): void;
  addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
  addEventListener(type: "close" | "error", listener: () => void): void;
}

interface Env {
  ROOMS: {
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(request: Request): Promise<Response> };
  };
  /** Comma separated list of web addresses allowed to connect. Empty allows any. */
  ALLOWED_ORIGINS?: string;
}

declare const WebSocketPair: new () => { 0: unknown; 1: ServerSocket };

const TICK_MS = 100;
const MAX_CONNECTIONS = 12;

export class EscapeRoom {
  private room = new Room(() => crypto.randomUUID());
  private timer: ReturnType<typeof setInterval> | null = null;

  async fetch(_request: Request): Promise<Response> {
    if (this.room.connectionCount >= MAX_CONNECTIONS) {
      return new Response("Room is busy", { status: 429 });
    }
    const pair = new WebSocketPair();
    const socket = pair[1];
    socket.accept();
    this.room.open(socket);
    socket.addEventListener("message", (event) => {
      this.room.message(socket, event.data);
      this.updateTimer();
    });
    let closed = false;
    const leave = () => {
      if (closed) return;
      closed = true;
      this.room.close(socket);
      this.updateTimer();
    };
    socket.addEventListener("close", leave);
    socket.addEventListener("error", leave);
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }

  /** The clock runs only during a match with someone connected, to save free plan duration. */
  private updateTimer(): void {
    const needed = this.room.running && this.room.connectionCount > 0;
    if (needed && !this.timer) {
      let last = Date.now();
      this.timer = setInterval(() => {
        const now = Date.now();
        this.room.tick(Math.min(0.25, (now - last) / 1000));
        last = now;
        this.updateTimer();
      }, TICK_MS);
    } else if (!needed && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      // Everyone left mid match: start fresh for the next group.
      if (this.room.connectionCount === 0) this.room = new Room(() => crypto.randomUUID());
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const match = /^\/room\/([A-Z0-9]{6})$/.exec(new URL(request.url).pathname);
    if (!match) return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }
    const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").filter(Boolean);
    if (allowed.length > 0 && !allowed.includes(request.headers.get("Origin") ?? "")) {
      return new Response("Origin not allowed", { status: 403 });
    }
    return env.ROOMS.get(env.ROOMS.idFromName(match[1]!)).fetch(request);
  },
};
