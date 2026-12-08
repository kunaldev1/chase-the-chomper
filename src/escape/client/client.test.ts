import { describe, expect, it } from "vitest";
import { cleanRoomCode, createRoomCode, resolveServerUrl } from "./connection";
import { toInput, type Control } from "./input";

describe("room codes", () => {
  it("creates codes the server accepts and cleans typed ones", () => {
    expect(createRoomCode()).toMatch(/^[A-Z0-9]{6}$/);
    expect(cleanRoomCode(" ab-c 12 3xyz")).toBe("ABC123");
  });
});

describe("server address", () => {
  it("uses the configured address, a local one in development, or none", () => {
    expect(resolveServerUrl("https://x.workers.dev/", false, "site")).toBe("wss://x.workers.dev");
    expect(resolveServerUrl(undefined, true, "192.168.1.5")).toBe("ws://192.168.1.5:8787");
    expect(resolveServerUrl(undefined, true, "localhost")).toBe("ws://127.0.0.1:8787");
    expect(resolveServerUrl("", false, "site")).toBeNull();
  });
});

describe("movement input", () => {
  it("combines held controls and cancels opposites", () => {
    const held = new Set<Control>(["up", "left", "right", "sprint"]);
    expect(toInput(held)).toEqual({ x: 0, z: -1, sprint: true, interact: false });
  });
});
