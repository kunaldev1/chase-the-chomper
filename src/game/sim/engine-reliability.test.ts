import { describe, expect, it } from "vitest";
import { MonsterChaseEngine } from "./engine";
import { GAME_CONFIG, type LaneIndex, type ObstacleEntity, type ObstacleKind } from "./types";
import { PersistenceService, type StorageAdapter } from "../storage/persistence";

class MemoryStorage implements StorageAdapter {
  private values = new Map<string, string>();
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

function createEngine(seed = 1): { engine: MonsterChaseEngine; persistence: PersistenceService } {
  const persistence = new PersistenceService(new MemoryStorage());
  const engine = new MonsterChaseEngine(seed, persistence);
  engine.startNewRun(seed);
  return { engine, persistence };
}

function obstacle(kind: ObstacleKind, lane: LaneIndex = 0, z = -0.2): ObstacleEntity {
  return {
    id: 9000,
    kind,
    lane,
    z,
    movePhase: 0,
    moveSpeed: 0,
    x: lane * GAME_CONFIG.LANE_WIDTH,
    hit: false,
    passed: false,
  };
}

describe("footstep cadence", () => {
  it("is deterministic and advances by distance while running grounded", () => {
    const first = createEngine(81).engine;
    const second = createEngine(81).engine;
    const firstEvents: boolean[] = [];
    const secondEvents: boolean[] = [];

    for (let i = 0; i < 60; i += 1) {
      firstEvents.push(first.step(1 / 60).footstep);
      secondEvents.push(second.step(1 / 60).footstep);
    }

    expect(firstEvents).toEqual(secondEvents);
    expect(firstEvents.filter(Boolean).length).toBeGreaterThan(0);
    expect(firstEvents.filter(Boolean).length).toBeLessThanOrEqual(7);
  });

  it("does not fire in menus, airtime, slides, pauses, or capture", () => {
    const title = new MonsterChaseEngine(4, new PersistenceService(new MemoryStorage()));
    expect(title.step(0.05).footstep).toBe(false);

    const jumping = createEngine(5).engine;
    jumping.jump();
    for (let i = 0; i < 20; i += 1) expect(jumping.step(1 / 60).footstep).toBe(false);

    const sliding = createEngine(6).engine;
    sliding.slide();
    for (let i = 0; i < 20; i += 1) expect(sliding.step(1 / 60).footstep).toBe(false);

    const paused = createEngine(7).engine;
    paused.pause();
    expect(paused.step(0.05).footstep).toBe(false);

    const captured = createEngine(8).engine;
    captured.monsterDistance = 1;
    captured.monsterTargetDistance = 0;
    captured.step(1 / 60);
    expect(captured.phase).toBe("capturing");
    expect(captured.step(0.05).footstep).toBe(false);
  });
});

describe("pause, restart, capture, and persistent progression", () => {
  it("freezes every gameplay and chase timer while paused", () => {
    const { engine } = createEngine(10);
    engine.jump();
    engine.step(1 / 60);
    engine.pause();
    const before = {
      elapsed: engine.elapsed,
      distance: engine.distance,
      score: engine.score,
      speed: engine.speed,
      playerY: engine.playerY,
      playerVy: engine.playerVy,
      slideTimer: engine.slideTimer,
      runCycle: engine.runCycle,
      monsterRunCycle: engine.monsterRunCycle,
      monsterDistance: engine.monsterDistance,
      monsterTargetDistance: engine.monsterTargetDistance,
      recentHitDecay: engine.recentHitDecay,
      cameraShake: engine.cameraShake,
      trackOffset: engine.trackOffset,
      powerups: { ...engine.powerups },
      obstacleZ: engine.obstacles.map((entry) => entry.z),
    };

    for (let i = 0; i < 120; i += 1) engine.step(0.05);

    expect({
      elapsed: engine.elapsed,
      distance: engine.distance,
      score: engine.score,
      speed: engine.speed,
      playerY: engine.playerY,
      playerVy: engine.playerVy,
      slideTimer: engine.slideTimer,
      runCycle: engine.runCycle,
      monsterRunCycle: engine.monsterRunCycle,
      monsterDistance: engine.monsterDistance,
      monsterTargetDistance: engine.monsterTargetDistance,
      recentHitDecay: engine.recentHitDecay,
      cameraShake: engine.cameraShake,
      trackOffset: engine.trackOffset,
      powerups: { ...engine.powerups },
      obstacleZ: engine.obstacles.map((entry) => entry.z),
    }).toEqual(before);
  });

  it("credits each coin once and finalizes capture and records once", () => {
    const { engine, persistence } = createEngine(11);
    engine.coinEntities.push({ id: -1, lane: 0, z: 0, y: 0.9, x: 0, collected: false });
    expect(engine.step(1 / 60).coinCollected).toBe(1);
    for (let i = 0; i < 20; i += 1) engine.step(1 / 60);
    expect(engine.getProfile().totalCoins).toBe(1);
    expect(engine.getProfile().records.lifetimeCoins).toBe(1);

    engine.monsterDistance = 1;
    engine.monsterTargetDistance = 0;
    let captureEvents = 0;
    let impactEvents = 0;
    for (let i = 0; i < 150; i += 1) {
      const events = engine.step(1 / 60);
      if (events.captured) captureEvents += 1;
      if (events.captureImpact) impactEvents += 1;
    }

    expect(engine.phase).toBe("gameover");
    expect(captureEvents).toBe(1);
    expect(impactEvents).toBe(1);
    expect(engine.getProfile().records.totalRuns).toBe(1);
    expect(engine.getProfile().totalCoins).toBe(1);
    expect(persistence.loadProfile().records.totalRuns).toBe(1);
    const saved = persistence.loadProfile();
    for (let i = 0; i < 20; i += 1) engine.step(0.05);
    expect(persistence.loadProfile()).toEqual(saved);
  });

  it("restart resets run-only state and preserves wallet, records, and upgrades", () => {
    const persistence = new PersistenceService(new MemoryStorage());
    const profile = persistence.loadProfile();
    profile.totalCoins = 125;
    profile.records.totalRuns = 3;
    profile.records.highestScore = 900;
    profile.upgrades.extraShield = 2;
    persistence.saveProfile(profile);
    const engine = new MonsterChaseEngine(12, persistence);
    engine.startNewRun(12);
    engine.score = 500;
    engine.distance = 200;
    engine.coins = 9;
    engine.powerups.magnet = 4;
    engine.startNewRun(13);

    expect(engine.score).toBe(0);
    expect(engine.distance).toBe(0);
    expect(engine.coins).toBe(0);
    expect(engine.powerups.magnet).toBe(0);
    expect(engine.getRunSummary()).toBeNull();
    expect(engine.shieldCharges).toBe(2);
    expect(engine.getProfile().totalCoins).toBe(125);
    expect(engine.getProfile().records.totalRuns).toBe(3);
    expect(engine.bestScore).toBe(900);
  });
});

describe("obstacle collision and protection boundaries", () => {
  it.each(["log", "rock", "fire", "gap"] as const)(
    "jumping clears %s at the designed height",
    (kind) => {
      const { engine } = createEngine(20);
      engine.playerY = 1;
      engine.obstacles = [obstacle(kind)];
      expect(engine.step(1 / 60).hitObstacle).toBe(false);
    },
  );

  it("requires a slide for overhead beams", () => {
    const sliding = createEngine(21).engine;
    sliding.slideTimer = 0.5;
    sliding.obstacles = [obstacle("overhead")];
    expect(sliding.step(1 / 60).hitObstacle).toBe(false);

    const standing = createEngine(21).engine;
    standing.obstacles = [obstacle("overhead")];
    expect(standing.step(1 / 60).hitObstacle).toBe(true);
  });

  it.each([
    ["barrier", 1.8, false],
    ["barrier", 1.7, true],
    ["moving", 1.5, false],
    ["moving", 1.4, true],
  ] as const)("handles %s at jump height %s", (kind, height, shouldHit) => {
    const { engine } = createEngine(22);
    engine.playerY = height;
    engine.obstacles = [obstacle(kind)];
    expect(engine.step(1 / 60).hitObstacle).toBe(shouldHit);
  });

  it("a collision ward emits one absorption event without a monster penalty", () => {
    const persistence = new PersistenceService(new MemoryStorage());
    const profile = persistence.loadProfile();
    profile.upgrades.extraShield = 1;
    persistence.saveProfile(profile);
    const engine = new MonsterChaseEngine(23, persistence);
    engine.startNewRun(23);
    engine.obstacles = [obstacle("barrier")];
    const events = engine.step(1 / 60);

    expect(events.shieldAbsorbed).toBe(true);
    expect(events.hitObstacle).toBe(false);
    expect(engine.shieldCharges).toBe(0);
    expect(engine.monsterTargetDistance).toBeCloseTo(GAME_CONFIG.MONSTER_START_DIST, 1);

    engine.obstacles = [obstacle("barrier")];
    const second = engine.step(1 / 60);
    expect(second.shieldAbsorbed).toBe(false);
    expect(second.hitObstacle).toBe(true);
  });
});

describe("monster recovery and compound penalties", () => {
  it("a first gap hit leaves a recovery chance instead of forcing immediate capture", () => {
    const { engine } = createEngine(30);
    engine.monsterDistance = 30;
    engine.monsterTargetDistance = 30;
    engine.obstacles = [obstacle("gap")];
    const events = engine.step(1 / 60);

    expect(events.hitObstacle).toBe(true);
    expect(events.captured).toBe(false);
    expect(engine.phase).toBe("playing");
    expect(engine.monsterTargetDistance).toBeCloseTo(GAME_CONFIG.MONSTER_FIRST_HIT_FLOOR, 1);
  });

  it("rapid follow-up hits remain lethal and compound penalties are capped", () => {
    const { engine } = createEngine(31);
    for (let i = 0; i < 3; i += 1) {
      engine.obstacles = [obstacle("barrier")];
      engine.step(1 / 60);
    }
    expect(engine.monsterTargetDistance).toBe(0);

    const capped = createEngine(32).engine;
    capped.recentHits = 3;
    capped.monsterTargetDistance = 100;
    capped.obstacles = [obstacle("barrier")];
    capped.step(1 / 60);
    expect(capped.monsterTargetDistance).toBeCloseTo(50, 1);
  });

  it("clean obstacle streaks restore monster distance", () => {
    const { engine } = createEngine(33);
    engine.cleanStreak = 2;
    engine.monsterTargetDistance = 40;
    engine.monsterDistance = 40;
    engine.playerY = 2.5;
    engine.obstacles = [obstacle("rock", 0, 0.6)];
    engine.step(1 / 60);
    engine.step(1 / 60);

    expect(engine.cleanStreak).toBe(3);
    expect(engine.monsterTargetDistance).toBeGreaterThan(43);
  });
});

describe("abandoned runs", () => {
  it.each(["menu", "restart"] as const)("are recorded once on %s", (action) => {
    const { engine, persistence } = createEngine(50);
    for (let i = 0; i < 180; i += 1) engine.step(1 / 60);
    engine.pause();
    const distance = Math.floor(engine.distance);
    if (action === "menu") {
      engine.returnToTitle();
      engine.startNewRun(51);
    } else {
      engine.startNewRun(51);
    }
    const records = persistence.loadProfile().records;
    expect(records.totalRuns).toBe(1);
    expect(records.longestDistance).toBe(distance);
  });

  it("does not record a finished run a second time", () => {
    const { engine, persistence } = createEngine(52);
    engine.monsterDistance = 1;
    engine.monsterTargetDistance = 0;
    for (let i = 0; i < 150; i += 1) engine.step(1 / 60);
    engine.returnToTitle();
    engine.startNewRun(53);
    expect(persistence.loadProfile().records.totalRuns).toBe(1);
  });
});

describe("low frame rate collisions", () => {
  it("never lets a boosted player pass through a barrier at 20 fps", () => {
    let missed = 0;
    for (let i = 0; i < 200; i += 1) {
      const { engine } = createEngine(i + 1);
      engine.elapsed = 200;
      engine.powerups.speedBoost = 99;
      engine.obstacles = [obstacle("barrier", 0, -5 - (i / 200) * 3)];
      let hit = false;
      for (let frame = 0; frame < 8; frame += 1) hit = engine.step(0.05).hitObstacle || hit;
      if (!hit) missed += 1;
    }
    expect(missed).toBe(0);
  });
});

describe("avoided obstacle counting", () => {
  function runPast(entry: ObstacleEntity, setup: (engine: MonsterChaseEngine) => void) {
    const { engine } = createEngine(40);
    setup(engine);
    engine.obstacles = [entry];
    for (let i = 0; i < 20; i += 1) engine.step(1 / 60);
    return engine;
  }

  it("ignores obstacles in other lanes", () => {
    const engine = runPast(obstacle("barrier", 1, -1.5), () => {});
    expect(engine.obstaclesAvoided).toBe(0);
    expect(engine.cleanStreak).toBe(0);
  });

  function changeLaneNear(z: number) {
    const { engine } = createEngine(40);
    engine.obstacles = [obstacle("barrier", 0, z)];
    engine.moveLeft();
    for (let i = 0; i < 150; i += 1) {
      engine.step(1 / 60);
      if (engine.obstacles.some((o) => o.id === 9000 && o.passed)) break;
    }
    return engine.obstacles.find((o) => o.id === 9000);
  }

  it("treats a close lane change as a dodge", () => {
    expect(changeLaneNear(-6)).toMatchObject({ passed: true, hit: false, cleared: true });
  });

  it("ignores a lane change made far ahead of an obstacle", () => {
    const entry = changeLaneNear(-30);
    expect(entry?.passed).toBe(true);
    expect(entry?.cleared).toBeUndefined();
  });

  it("counts a jumped obstacle once", () => {
    const engine = runPast(obstacle("rock", 0, -2.5), (e) => e.jump());
    expect(engine.obstaclesAvoided).toBe(1);
  });

  it("counts a slid-under beam once", () => {
    const engine = runPast(obstacle("overhead", 0, -1.5), (e) => e.slide());
    expect(engine.obstaclesAvoided).toBe(1);
    expect(engine.cleanStreak).toBe(1);
  });
});

interface GeneratedRow {
  z: number;
  obstacles: Array<Pick<ObstacleEntity, "kind" | "lane">>;
}

function generateRows(seed: number, duration: number, elapsedStart: number): GeneratedRow[] {
  const { engine } = createEngine(seed);
  engine.elapsed = elapsedStart;
  engine.powerups.invincibility = duration + 10;
  engine.powerups.repellent = duration + 10;
  const rows = new Map<number, GeneratedRow>();
  const seen = new Set<number>();
  const record = () => {
    for (const entry of engine.obstacles) {
      if (seen.has(entry.id)) continue;
      seen.add(entry.id);
      const trackZ = entry.z - engine.distance;
      const key = Math.round(trackZ * 1000);
      const row = rows.get(key) ?? { z: trackZ, obstacles: [] };
      row.obstacles.push({ kind: entry.kind, lane: entry.lane });
      rows.set(key, row);
    }
  };
  record();
  for (let i = 0; i < duration * 60; i += 1) {
    engine.step(1 / 60);
    record();
  }
  return [...rows.values()].sort((a, b) => b.z - a.z);
}

describe("seeded procedural obstacle fairness", () => {
  it("keeps a reachable open-lane path and reaction spacing across seeds and difficulties", () => {
    const scenarios = [
      { duration: 20, elapsedStart: 0 },
      { duration: 35, elapsedStart: 40 },
      { duration: 45, elapsedStart: 90 },
    ];
    let checkedRows = 0;

    for (let seed = 1; seed <= 36; seed += 1) {
      for (const scenario of scenarios) {
        const rows = generateRows(seed, scenario.duration, scenario.elapsedStart);
        let reachableLanes = new Set<LaneIndex>([0]);
        let previousZ: number | null = null;

        for (const row of rows) {
          if (previousZ !== null) {
            expect(previousZ - row.z).toBeGreaterThanOrEqual(GAME_CONFIG.ROW_GAP_END_MIN - 0.001);
          }
          previousZ = row.z;
          const movingRow = row.obstacles.some((entry) => entry.kind === "moving");
          expect(row.obstacles.length).toBeLessThanOrEqual(3);
          const openLanes = ([-1, 0, 1] as LaneIndex[]).filter(
            (lane) =>
              movingRow ||
              row.obstacles
                .filter((e) => e.lane === lane)
                .every((e) => e.kind === "log" || e.kind === "overhead"),
          );
          expect(openLanes.length).toBeGreaterThan(0);
          reachableLanes = new Set(
            openLanes.filter((lane) =>
              [...reachableLanes].some((previousLane) => Math.abs(previousLane - lane) <= 1),
            ),
          );
          expect(reachableLanes.size).toBeGreaterThan(0);
          checkedRows += 1;
        }
      }
    }

    expect(checkedRows).toBeGreaterThan(2000);
    expect(GAME_CONFIG.ROW_GAP_END_MIN / GAME_CONFIG.MAX_SPEED).toBeGreaterThan(0.44);
  });
});
