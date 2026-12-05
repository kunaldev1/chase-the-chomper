import { describe, expect, it } from "vitest";
import { MonsterChaseEngine } from "./engine";
import { GAME_CONFIG } from "./types";
import { PersistenceService } from "../storage/persistence";

const ACTIONS = ["wait", "moveLeft", "moveRight", "jump", "slide"] as const;
/** The searching player may act once every 6 frames (0.1 s). */
const FRAMES_PER_DECISION = 6;
const MAX_BRANCHES = 40;
const TOP_SPEED_ELAPSED = 200;

function fork(source: MonsterChaseEngine): MonsterChaseEngine {
  const copy = Object.assign(Object.create(MonsterChaseEngine.prototype), source);
  copy.obstacles = source.obstacles.map((entry) => ({ ...entry }));
  copy.powerups = { ...source.powerups };
  copy.coinEntities = [];
  copy.powerupEntities = [];
  return copy;
}

/** Merges near-identical player states so the search stays small. */
function stateKey(e: MonsterChaseEngine): string {
  return [
    e.targetLane,
    e.playerX.toFixed(0),
    e.playerY.toFixed(1),
    (e.playerVy / 4).toFixed(0),
    e.slideTimer.toFixed(0),
  ].join("|");
}

/** Returns how many seconds a hit-free route exists for, up to `seconds`. */
function survivableSeconds(seed: number, seconds: number, boosted: boolean): number {
  const start = new MonsterChaseEngine(seed, new PersistenceService(null));
  start.startNewRun(seed);
  start.elapsed = TOP_SPEED_ELAPSED;
  if (boosted) start.powerups.speedBoost = seconds + 10;
  let branches = [start];
  const decisions = Math.round((seconds * 60) / FRAMES_PER_DECISION);

  for (let decision = 0; decision < decisions; decision += 1) {
    const next = new Map<string, MonsterChaseEngine>();
    for (const branch of branches) {
      for (const action of ACTIONS) {
        const candidate = fork(branch);
        if (action !== "wait" && !candidate[action]()) continue;
        let hit = false;
        for (let frame = 0; frame < FRAMES_PER_DECISION && !hit; frame += 1) {
          // Only obstacle routes are under test, so keep the monster and pickups out of it.
          candidate.monsterDistance = candidate.monsterTargetDistance =
            GAME_CONFIG.MONSTER_MAX_DIST;
          candidate.coinEntities = [];
          candidate.powerupEntities = [];
          hit = candidate.step(1 / 60).hitObstacle;
        }
        if (!hit) next.set(stateKey(candidate), candidate);
      }
    }
    if (next.size === 0) return (decision * FRAMES_PER_DECISION) / 60;
    const all = [...next.values()];
    const stride = Math.max(1, all.length / MAX_BRANCHES);
    branches = Array.from(
      { length: Math.min(all.length, MAX_BRANCHES) },
      (_, i) => all[Math.floor(i * stride)]!,
    );
  }
  return seconds;
}

describe("top speed fairness", () => {
  it.each([false, true])(
    "has a hit-free route across seeds (speed boost: %s)",
    (boosted) => {
      const failures: string[] = [];
      for (let seed = 1; seed <= 20; seed += 1) {
        const reached = survivableSeconds(seed, 20, boosted);
        if (reached < 20) failures.push(`seed ${seed} blocked after ${reached.toFixed(1)}s`);
      }
      expect(failures).toEqual([]);
    },
    60_000,
  );
});
