import { describe, expect, it } from "vitest";
import { cleanRoomCode, createRoomCode, resolveServerUrl } from "./connection";
import { beatInterval, hearingGain, stereoPan } from "./audio";
import { actionForKey, toInput, type Control } from "./input";
import { promptFor } from "./interactions";
import { DEFAULT_BINDINGS, DEFAULT_SETTINGS, keyLabel, parseSettings, rebind } from "./settings";
import { CHESTS, DOORS } from "../config";
import { EscapeMatch } from "../match";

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
    expect(resolveServerUrl("", false, "site")).toBe(
      "wss://chomper-escape.kunal-chomper.workers.dev",
    );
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

describe("rebindable keys", () => {
  it("looks up actions from the player's own keys, and arrows always move", () => {
    expect(actionForKey("KeyW", DEFAULT_BINDINGS)).toBe("up");
    const custom = rebind(DEFAULT_BINDINGS, "up", "KeyI");
    expect(actionForKey("KeyI", custom)).toBe("up");
    expect(actionForKey("ArrowUp", custom)).toBe("up");
    expect(actionForKey("KeyP", custom)).toBeUndefined();
  });

  it("has a key for every new action, all different", () => {
    expect(actionForKey("KeyT", DEFAULT_BINDINGS)).toBe("trap");
    expect(actionForKey("KeyG", DEFAULT_BINDINGS)).toBe("item");
    expect(new Set(Object.values(DEFAULT_BINDINGS)).size).toBe(
      Object.keys(DEFAULT_BINDINGS).length,
    );
  });

  it("swaps two actions when a key is already taken", () => {
    const swapped = rebind(DEFAULT_BINDINGS, "throw", "KeyE");
    expect(swapped.throw).toBe("KeyE");
    expect(swapped.interact).toBe("KeyF");
  });

  it("ignores broken or clashing saved settings", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("not json")).toEqual(DEFAULT_SETTINGS);
    const clash = JSON.stringify({ bindings: { up: "KeyE" } });
    expect(parseSettings(clash).bindings).toEqual(DEFAULT_BINDINGS);
    const saved = JSON.stringify({ bindings: { up: "KeyI" }, sensitivity: 99, volume: 0.5 });
    const parsed = parseSettings(saved);
    expect(parsed.bindings.up).toBe("KeyI");
    expect(parsed.sensitivity).toBe(3);
    expect(parsed.volume).toBe(0.5);
  });

  it("shows readable key names", () => {
    expect(keyLabel("KeyF")).toBe("F");
    expect(keyLabel("ShiftLeft")).toBe("Left Shift");
    expect(keyLabel("Digit4")).toBe("4");
  });
});

describe("sound helpers", () => {
  it("speeds the heartbeat up with fear", () => {
    expect(beatInterval(0)).toBeGreaterThan(beatInterval(1));
    expect(beatInterval(5)).toBe(beatInterval(1));
  });

  it("makes far sounds quieter and places them left or right", () => {
    expect(hearingGain(2)).toBeGreaterThan(hearingGain(15));
    expect(hearingGain(40)).toBe(0);
    // Facing -z, something at +x is on the right and something at -x on the left.
    expect(stereoPan(5, 0, 0)).toBeCloseTo(1);
    expect(stereoPan(-5, 0, 0)).toBeCloseTo(-1);
    expect(stereoPan(0, -5, 0)).toBeCloseTo(0);
  });
});

describe("use prompts", () => {
  function started() {
    const match = new EscapeMatch(() => 0);
    for (let i = 1; i <= 3; i += 1) match.join(`p${i}`, `P${i}`);
    match.start("p1");
    for (let i = 0; i < 200; i += 1) match.tick(0.1);
    const survivor = match.players.find((p) => p.role === "survivor")!;
    return { match, survivor };
  }

  it("tells you what you can do next to a chest or a door", () => {
    const { match, survivor } = started();
    expect(promptFor(match.viewFor(survivor.id), "E")).toBeNull();
    Object.assign(survivor, { x: CHESTS[2]!.x + 1, z: CHESTS[2]!.z });
    expect(promptFor(match.viewFor(survivor.id), "E")).toContain("search the chest");
    Object.assign(survivor, { x: DOORS[0]!.x, z: DOORS[0]!.z + 1.2 });
    expect(promptFor(match.viewFor(survivor.id), "E")).toContain("open the door");
    match.doorsOpen[0] = true;
    expect(promptFor(match.viewFor(survivor.id), "E")).toContain("close the door");
  });
});
