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

describe("camera relative movement", () => {
  it("moves away from the camera whichever way it faces", () => {
    const up = new Set<Control>(["up"]);
    expect(toInput(up, 0)).toMatchObject({ x: 0, z: -1 });
    // Camera turned a quarter turn: "forward" now points along the x axis.
    const turned = toInput(up, Math.PI / 2);
    expect(turned.x).toBeCloseTo(-1);
    expect(turned.z).toBeCloseTo(0);
    const behind = toInput(up, Math.PI);
    expect(behind.z).toBeCloseTo(1);
  });

  it("sends strafing right as the camera's right", () => {
    const right = new Set<Control>(["right"]);
    expect(toInput(right, 0).x).toBe(1);
    expect(toInput(right, Math.PI / 2)).toMatchObject({ x: 0, z: -1 });
  });
});

describe("movement input", () => {
  it("combines held controls and cancels opposites", () => {
    const held = new Set<Control>(["up", "left", "right", "sprint"]);
    expect(toInput(held)).toEqual({ x: 0, z: -1, sprint: true, interact: false });
  });
});
