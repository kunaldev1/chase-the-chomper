import { describe, expect, it } from "vitest";
import { MonsterChaseEngine, laneToX } from "./engine";
import { GAME_CONFIG } from "./types";

describe("MonsterChaseEngine", () => {
  it("switches lanes within bounds and smoothly interpolates playerX", () => {
    const engine = new MonsterChaseEngine(42);
    engine.startNewRun(42);
    expect(engine.targetLane).toBe(0);

    expect(engine.moveLeft()).toBe(true);
    expect(engine.targetLane).toBe(-1);
    expect(engine.moveLeft()).toBe(false);

    for (let i = 0; i < 30; i++) engine.step(1 / 60);
    expect(engine.playerX).toBeCloseTo(laneToX(-1), 1);

    expect(engine.moveRight()).toBe(true);
    expect(engine.moveRight()).toBe(true);
    expect(engine.targetLane).toBe(1);
    expect(engine.moveRight()).toBe(false);
  });

  it("jumps and lands back on the ground, and slides for configured duration", () => {
    const engine = new MonsterChaseEngine(7);
    engine.startNewRun(7);

    expect(engine.jump()).toBe(true);
    expect(engine.isJumping).toBe(true);
    for (let i = 0; i < 10; i++) engine.step(1 / 60);
    expect(engine.playerY).toBeGreaterThan(1.0);

    for (let i = 0; i < 60; i++) engine.step(1 / 60);
    expect(engine.playerY).toBe(0);
    expect(engine.isJumping).toBe(false);

    expect(engine.slide()).toBe(true);
    expect(engine.slideTimer).toBeCloseTo(GAME_CONFIG.SLIDE_DURATION, 2);
    for (let i = 0; i < 45; i++) engine.step(1 / 60);
    expect(engine.slideTimer).toBe(0);
  });

  it("closes monster distance on obstacle hits and triggers capture then gameover at zero", () => {
    const engine = new MonsterChaseEngine(99);
    engine.startNewRun(99);
    const startDist = engine.monsterDistance;

    // Place two barriers directly in front of the player to force hits
    engine.obstacles = [
      {
        id: 1,
        kind: "barrier",
        lane: 0,
        z: -0.2,
        movePhase: 0,
        moveSpeed: 0,
        x: 0,
        hit: false,
        passed: false,
      },
      {
        id: 2,
        kind: "barrier",
        lane: 0,
        z: -6,
        movePhase: 0,
        moveSpeed: 0,
        x: 0,
        hit: false,
        passed: false,
      },
      {
        id: 3,
        kind: "barrier",
        lane: 0,
        z: -12,
        movePhase: 0,
        moveSpeed: 0,
        x: 0,
        hit: false,
        passed: false,
      },
    ];

    let sawHit = false;
    let sawCapture = false;
    for (let i = 0; i < 120; i++) {
      const ev = engine.step(1 / 60);
      if (ev.hitObstacle) sawHit = true;
      if (ev.captured) sawCapture = true;
    }

    expect(sawHit).toBe(true);
    expect(engine.monsterDistance).toBeLessThan(startDist);
    expect(sawCapture).toBe(true);
    expect(engine.phase).toBe("capturing");

    // Advance through capture sequence into gameover
    for (let i = 0; i < 100; i++) engine.step(1 / 60);
    expect(engine.phase).toBe("gameover");
  });

  it("collects coins and applies multiplier & repellent powerups", () => {
    const engine = new MonsterChaseEngine(123);
    engine.startNewRun(123);
    engine.monsterDistance = 30;
    engine.monsterTargetDistance = 30;

    engine.coinEntities = [{ id: 10, lane: 0, z: -0.3, y: 1.0, x: 0, collected: false }];
    engine.powerupEntities = [
      { id: 11, kind: "repellent", lane: 0, z: -0.4, y: 1.1, collected: false },
    ];

    const ev = engine.step(1 / 60);
    expect(ev.coinCollected).toBe(1);
    expect(ev.powerupCollected).toBe("repellent");
    expect(engine.coins).toBe(1);
    expect(engine.powerups.repellent).toBeGreaterThan(0);
    expect(engine.monsterTargetDistance).toBeGreaterThan(45);
  });

  it("pauses and resumes cleanly without advancing distance while paused", () => {
    const engine = new MonsterChaseEngine(5);
    engine.startNewRun(5);
    engine.step(0.05);
    const distBefore = engine.distance;
    engine.pause();
    expect(engine.phase).toBe("paused");
    engine.step(0.05);
    expect(engine.distance).toBe(distBefore);
    engine.resume();
    expect(engine.phase).toBe("playing");
    engine.step(0.05);
    expect(engine.distance).toBeGreaterThan(distBefore);
  });
});
