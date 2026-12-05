import {
  GAME_CONFIG,
  type ActivePowerups,
  type CaptureVariant,
  type CoinEntity,
  type GamePhase,
  type GameSettings,
  type HudSnapshot,
  type LaneIndex,
  type MonsterThreat,
  type ObstacleEntity,
  type ObstacleKind,
  type PlayerProfile,
  type PowerupEntity,
  type PowerupKind,
  type RunSummary,
  type SimEvents,
} from "./types";
import {
  PersistenceService,
  applyRunToRecords,
  creditCoinsToProfile,
  persistenceService,
} from "../storage/persistence";
import { consumeInventoryItem } from "./shop";

const MAX_SUBSTEP = 1 / 60;
/** How close (in seconds of travel) an obstacle must be for leaving its lane to count as a dodge */
const LANE_DODGE_WINDOW = 0.6;

function mergeEvents(into: SimEvents, next: SimEvents): void {
  into.jumped ||= next.jumped;
  into.landed ||= next.landed;
  into.slid ||= next.slid;
  into.laneChanged ||= next.laneChanged;
  into.footstep ||= next.footstep;
  into.coinCollected += next.coinCollected;
  into.powerupCollected = next.powerupCollected ?? into.powerupCollected;
  into.hitObstacle ||= next.hitObstacle;
  into.shieldAbsorbed ||= next.shieldAbsorbed;
  into.captured ||= next.captured;
  into.captureImpact ||= next.captureImpact;
  into.nearMiss ||= next.nearMiss;
}

export function laneToX(lane: LaneIndex): number {
  return lane * GAME_CONFIG.LANE_WIDTH;
}

export function getMonsterThreat(distance: number): MonsterThreat {
  if (distance <= 28) return "critical";
  if (distance <= 55) return "warning";
  return "safe";
}

export function loadBestScore(): number {
  return persistenceService.loadProfile().records.highestScore;
}

export function saveBestScore(score: number): void {
  const profile = persistenceService.loadProfile();
  const highestScore = Math.max(profile.records.highestScore, Math.floor(score));
  if (highestScore === profile.records.highestScore) return;
  persistenceService.saveProfile({
    ...profile,
    records: { ...profile.records, highestScore },
  });
}

export function loadSettings(): GameSettings {
  return persistenceService.loadSettings();
}

export function saveSettings(settings: GameSettings): void {
  persistenceService.saveSettings(settings);
}

export class MonsterChaseEngine {
  phase: GamePhase = "title";
  elapsed = 0;
  distance = 0;
  score = 0;
  bestScore = 0;
  coins = 0;
  speed: number = GAME_CONFIG.BASE_SPEED;

  // Player state
  targetLane: LaneIndex = 0;
  playerX = 0;
  playerY = 0;
  playerVy = 0;
  isJumping = false;
  slideTimer = 0;
  runCycle = 0;
  stumbleTimer = 0;

  // Monster pursuit state (0 = captured, 100 = far behind)
  monsterDistance: number = GAME_CONFIG.MONSTER_START_DIST;
  monsterTargetDistance: number = GAME_CONFIG.MONSTER_START_DIST;
  monsterX = 0;
  monsterRunCycle = 0;
  recentHits = 0;
  recentHitDecay = 0;
  cleanStreak = 0;
  obstaclesAvoided = 0;
  captureTimer = 0;
  captureVariant: CaptureVariant = "shadowDevour";

  // Visual feedback timers
  cameraShake = 0;
  hitFlash = 0;

  // Active power-ups and run-specific collision wards
  powerups: ActivePowerups = {
    invincibility: 0,
    repellent: 0,
    magnet: 0,
    multiplier: 0,
    speedBoost: 0,
  };
  shieldCharges = 0;

  // Track recycling & world entities
  trackOffset = 0;
  obstacles: ObstacleEntity[] = [];
  coinEntities: CoinEntity[] = [];
  powerupEntities: PowerupEntity[] = [];

  private nextEntityId = 1;
  private nextSpawnZ = -34;
  private rowsSpawned = 0;
  private rngState = 1337;
  private persistence: PersistenceService;
  private profile: PlayerProfile;
  private runSummary: RunSummary | null = null;
  private captureImpactEmitted = false;
  private lastHitKind: ObstacleKind | null = null;
  private footstepDistance = 0;
  private previousSafeLane: LaneIndex = 0;

  constructor(seed = 1337, persistence: PersistenceService = persistenceService) {
    this.rngState = seed >>> 0 || 1337;
    this.persistence = persistence;
    this.profile = this.persistence.loadProfile();
    this.bestScore = this.profile.records.highestScore;
  }

  getProfile(): PlayerProfile {
    return this.profile;
  }

  getRunSummary(): RunSummary | null {
    return this.runSummary;
  }

  /** Saves a completed shop transaction exactly once. */
  commitProfile(profile: PlayerProfile): void {
    this.profile = profile;
    this.bestScore = Math.max(this.bestScore, profile.records.highestScore);
    this.persistence.saveProfile(profile);
  }

  /** Deterministic-friendly PRNG for reproducible tests and varied runs */
  private rand(): number {
    let t = (this.rngState += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private randInt(min: number, max: number): number {
    return Math.floor(this.rand() * (max - min + 1)) + min;
  }

  startNewRun(seed?: number): void {
    this.recordAbandonedRun();
    if (typeof seed === "number") {
      this.rngState = seed >>> 0 || 1337;
    } else {
      this.rngState = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0 || 1337;
    }
    this.phase = "playing";
    this.elapsed = 0;
    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.speed = GAME_CONFIG.BASE_SPEED;
    this.bestScore = this.profile.records.highestScore;
    this.runSummary = null;

    this.targetLane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.isJumping = false;
    this.slideTimer = 0;
    this.runCycle = 0;
    this.stumbleTimer = 0;

    this.monsterDistance = GAME_CONFIG.MONSTER_START_DIST;
    this.monsterTargetDistance = GAME_CONFIG.MONSTER_START_DIST;
    this.monsterX = 0;
    this.monsterRunCycle = 0;
    this.recentHits = 0;
    this.recentHitDecay = 0;
    this.cleanStreak = 0;
    this.obstaclesAvoided = 0;
    this.captureTimer = 0;
    this.captureVariant = "shadowDevour";
    this.captureImpactEmitted = false;
    this.lastHitKind = null;
    this.footstepDistance = 0;
    this.previousSafeLane = 0;

    this.cameraShake = 0;
    this.hitFlash = 0;
    this.powerups = { invincibility: 0, repellent: 0, magnet: 0, multiplier: 0, speedBoost: 0 };
    this.shieldCharges = this.profile.upgrades.extraShield;

    this.trackOffset = 0;
    this.obstacles = [];
    this.coinEntities = [];
    this.powerupEntities = [];
    this.nextEntityId = 1;
    this.nextSpawnZ = -34;
    this.rowsSpawned = 0;

    this.fillAhead();
  }

  returnToTitle(): void {
    this.recordAbandonedRun();
    this.phase = "title";
    this.captureTimer = 0;
    this.cameraShake = 0;
    this.hitFlash = 0;
  }

  pause(): void {
    if (this.phase === "playing") {
      this.phase = "paused";
    }
  }

  resume(): void {
    if (this.phase === "paused") {
      this.phase = "playing";
    }
  }

  /** Marks obstacles that were close ahead in the lane the player is leaving. */
  private markLaneDodges(fromLane: LaneIndex): void {
    for (const obs of this.obstacles) {
      if (obs.hit || obs.passed || obs.kind === "moving" || obs.lane !== fromLane) continue;
      if (obs.z < 0 && -obs.z <= this.speed * LANE_DODGE_WINDOW) obs.cleared = true;
    }
  }

  moveLeft(): boolean {
    if (this.phase !== "playing") return false;
    if (this.targetLane > -1) {
      this.markLaneDodges(this.targetLane);
      this.targetLane = (this.targetLane - 1) as LaneIndex;
      return true;
    }
    return false;
  }

  moveRight(): boolean {
    if (this.phase !== "playing") return false;
    if (this.targetLane < 1) {
      this.markLaneDodges(this.targetLane);
      this.targetLane = (this.targetLane + 1) as LaneIndex;
      return true;
    }
    return false;
  }

  jump(): boolean {
    if (this.phase !== "playing") return false;
    if (!this.isJumping && this.playerY <= 0.05) {
      this.isJumping = true;
      this.playerVy = GAME_CONFIG.JUMP_VELOCITY;
      this.slideTimer = 0;
      return true;
    }
    return false;
  }

  slide(): boolean {
    if (this.phase !== "playing") return false;
    if (this.isJumping && this.playerY > 0.15) {
      // Fast-fall into slide
      this.playerVy = Math.min(this.playerVy, GAME_CONFIG.FAST_FALL_VELOCITY);
      this.slideTimer = GAME_CONFIG.SLIDE_DURATION;
      return true;
    }
    if (this.slideTimer <= 0.1) {
      this.slideTimer = GAME_CONFIG.SLIDE_DURATION;
      return true;
    }
    return false;
  }

  /** Consumes an owned item only when its effect is actually activated. */
  activateInventoryItem(kind: PowerupKind): boolean {
    if (this.phase !== "playing") return false;
    const result = consumeInventoryItem(this.profile, kind);
    if (!result.ok) return false;
    this.commitProfile(result.profile);
    this.activatePowerup(kind);
    return true;
  }

  /**
   * Advances the game by one frame. Long frames are split into substeps so that
   * fast obstacles cannot skip past the collision window at low frame rates.
   */
  step(rawDt: number): SimEvents {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    const count = Math.max(1, Math.ceil(dt / MAX_SUBSTEP - 1e-9));
    const events = this.advance(dt / count);
    for (let i = 1; i < count; i += 1) mergeEvents(events, this.advance(dt / count));
    return events;
  }

  private advance(dt: number): SimEvents {
    const events: SimEvents = {
      jumped: false,
      landed: false,
      slid: false,
      laneChanged: false,
      footstep: false,
      coinCollected: 0,
      powerupCollected: null,
      hitObstacle: false,
      shieldAbsorbed: false,
      captured: false,
      captureImpact: false,
      nearMiss: false,
    };

    if (this.phase === "title") {
      // Gentle idle animation on title screen
      this.runCycle += dt * 7;
      this.monsterRunCycle += dt * 7.5;
      this.trackOffset = (this.trackOffset + 8 * dt) % GAME_CONFIG.TRACK_SEGMENT_LENGTH;
      return events;
    }

    if (this.phase === "paused" || this.phase === "gameover") {
      return events;
    }

    if (this.phase === "capturing") {
      this.captureTimer += dt;
      this.monsterDistance = 0;
      this.monsterX += (this.playerX - this.monsterX) * (1 - Math.exp(-12 * dt));
      this.cameraShake = Math.max(this.cameraShake, 0.42);
      this.hitFlash = Math.max(0, this.hitFlash - dt * 1.4);
      if (!this.captureImpactEmitted && this.captureTimer >= GAME_CONFIG.CAPTURE_DURATION * 0.36) {
        this.captureImpactEmitted = true;
        events.captureImpact = true;
        this.cameraShake = 0.95;
        this.hitFlash = 1;
      }
      if (this.captureTimer >= GAME_CONFIG.CAPTURE_DURATION) {
        this.finishRun();
      }
      return events;
    }

    // Playing phase
    this.elapsed += dt;
    const baseTargetSpeed = Math.min(
      GAME_CONFIG.MAX_SPEED,
      GAME_CONFIG.BASE_SPEED + this.elapsed * GAME_CONFIG.SPEED_RAMP_PER_SEC,
    );
    const boostFactor = this.powerups.speedBoost > 0 ? 1.22 : 1;
    const stumbleFactor = this.stumbleTimer > 0 ? 0.72 : 1;
    this.speed = baseTargetSpeed * boostFactor * stumbleFactor;
    const dz = this.speed * dt;

    this.distance += dz;
    const mult = this.powerups.multiplier > 0 ? 2 : 1;
    this.score += dz * 2.2 * mult;
    if (this.score > this.bestScore) {
      this.bestScore = Math.floor(this.score);
    }

    this.trackOffset = (this.trackOffset + dz) % GAME_CONFIG.TRACK_SEGMENT_LENGTH;
    this.runCycle += dt * (this.speed * 0.62);
    this.monsterRunCycle += dt * (this.speed * 0.68);

    // Timers
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 2.4);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.6);
    if (this.recentHitDecay > 0) {
      this.recentHitDecay -= dt;
      if (this.recentHitDecay <= 0) this.recentHits = 0;
    }

    // Power-up countdowns
    const p = this.powerups;
    if (p.invincibility > 0) p.invincibility = Math.max(0, p.invincibility - dt);
    if (p.repellent > 0) p.repellent = Math.max(0, p.repellent - dt);
    if (p.magnet > 0) p.magnet = Math.max(0, p.magnet - dt);
    if (p.multiplier > 0) p.multiplier = Math.max(0, p.multiplier - dt);
    if (p.speedBoost > 0) p.speedBoost = Math.max(0, p.speedBoost - dt);

    // Player lane movement
    const desiredX = laneToX(this.targetLane);
    this.playerX += (desiredX - this.playerX) * (1 - Math.exp(-GAME_CONFIG.LANE_LERP_RATE * dt));

    // Player vertical physics
    if (this.isJumping || this.playerY > 0) {
      this.playerY += this.playerVy * dt;
      this.playerVy -= GAME_CONFIG.GRAVITY * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.isJumping = false;
      }
    }
    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }

    // Distance-based footsteps are deterministic and capped to one event per step.
    // Airtime, slides, pauses, menus, and capture do not advance the stride.
    if (!this.isJumping && this.playerY <= 0 && this.slideTimer <= 0) {
      this.footstepDistance += dz;
      if (this.footstepDistance >= GAME_CONFIG.FOOTSTEP_STRIDE_METERS) {
        this.footstepDistance -= GAME_CONFIG.FOOTSTEP_STRIDE_METERS;
        events.footstep = true;
      }
    }

    // Advance & recycle world entities
    this.nextSpawnZ += dz;
    for (const obs of this.obstacles) {
      obs.z += dz;
      if (obs.kind === "moving") {
        obs.movePhase += obs.moveSpeed * dt;
        obs.x = Math.sin(obs.movePhase) * GAME_CONFIG.LANE_WIDTH;
      }
    }
    for (const coin of this.coinEntities) {
      coin.z += dz;
      if (!coin.collected && this.powerups.magnet > 0 && coin.z > -16 && coin.z < 4) {
        const pull = 1 - Math.exp(-14 * dt);
        coin.x += (this.playerX - coin.x) * pull;
        coin.y += (this.playerY + 1.0 - coin.y) * pull;
      }
    }
    for (const pup of this.powerupEntities) {
      pup.z += dz;
    }

    // Despawn behind camera
    this.obstacles = this.obstacles.filter((o) => o.z < GAME_CONFIG.DESPAWN_BEHIND_Z);
    this.coinEntities = this.coinEntities.filter(
      (c) => !c.collected && c.z < GAME_CONFIG.DESPAWN_BEHIND_Z,
    );
    this.powerupEntities = this.powerupEntities.filter(
      (u) => !u.collected && u.z < GAME_CONFIG.DESPAWN_BEHIND_Z,
    );

    // Spawn ahead
    this.fillAhead();

    // Check collisions with obstacles
    const isSliding = this.slideTimer > 0 && this.playerY < 0.25;
    for (const obs of this.obstacles) {
      if (obs.hit) continue;
      const zRange = obs.kind === "gap" ? 1.55 : obs.kind === "fire" ? 1.15 : 0.95;
      if (Math.abs(obs.z) < zRange) {
        const dx = Math.abs(this.playerX - obs.x);
        const hitWidth = obs.kind === "moving" ? 1.05 : 1.0;
        if (dx < hitWidth) {
          const dodged = this.didDodgeObstacle(obs.kind, this.playerY, isSliding);
          if (dodged) obs.cleared = true;
          if (!dodged) {
            obs.hit = true;
            if (this.powerups.invincibility > 0) {
              // Timed shield smashes through safely.
              this.cameraShake = Math.max(this.cameraShake, 0.2);
              this.score += 35 * mult;
            } else if (this.shieldCharges > 0) {
              // Permanent Collision Ward charges absorb one hit each.
              this.shieldCharges -= 1;
              events.shieldAbsorbed = true;
              this.cleanStreak = 0;
              this.hitFlash = 0.35;
              this.cameraShake = Math.max(this.cameraShake, 0.25);
            } else {
              events.hitObstacle = true;
              this.applyObstacleHit(obs.kind);
            }
          }
        }
      } else if (!obs.passed && obs.z > zRange) {
        obs.passed = true;
        // Only obstacles the player actually dodged count as avoided.
        if (!obs.cleared) continue;
        this.cleanStreak += 1;
        this.obstaclesAvoided += 1;
        // Clean sequences gradually restore a little monster distance.
        if (this.cleanStreak >= 3) {
          const recoveryMultiplier = 1 + this.profile.upgrades.monsterRecovery * 0.2;
          this.monsterTargetDistance = Math.min(
            GAME_CONFIG.MONSTER_MAX_DIST,
            this.monsterTargetDistance + GAME_CONFIG.MONSTER_CLEAN_RECOVERY * recoveryMultiplier,
          );
        }
      }
    }

    // Check coin pickups. The collected flag and immediate removal make each entity unique.
    for (const coin of this.coinEntities) {
      if (coin.collected) continue;
      if (Math.abs(coin.z) < 1.25 && Math.abs(this.playerX - coin.x) < 1.25) {
        if (Math.abs(this.playerY + 0.9 - coin.y) < 1.45) {
          coin.collected = true;
          const coinValue = (1 + this.profile.upgrades.coinBonus) * mult;
          this.coins += coinValue;
          this.score += 15 * coinValue;
          events.coinCollected += 1;
          // Wallet and lifetime coins are credited here only, never again in the run summary.
          this.profile = creditCoinsToProfile(this.profile, coinValue);
          this.persistence.saveProfile(this.profile);
        }
      }
    }

    // Check power-up pickups
    for (const pup of this.powerupEntities) {
      if (pup.collected) continue;
      const px = laneToX(pup.lane);
      if (Math.abs(pup.z) < 1.35 && Math.abs(this.playerX - px) < 1.25) {
        if (Math.abs(this.playerY + 1.0 - pup.y) < 1.6) {
          pup.collected = true;
          this.activatePowerup(pup.kind);
          events.powerupCollected = pup.kind;
        }
      }
    }

    // Monster pursuit pressure & smooth interpolation (never teleports during normal play)
    const repellentPush = this.powerups.repellent > 0 ? 7.5 : 0;
    const boostPush = this.powerups.speedBoost > 0 ? 5 : 0;
    if (repellentPush + boostPush > 0) {
      this.monsterTargetDistance = Math.min(
        GAME_CONFIG.MONSTER_MAX_DIST,
        this.monsterTargetDistance + (repellentPush + boostPush) * dt,
      );
    } else {
      // Slight constant tension; clean running slowly pushes back.
      const pressure = this.cleanStreak >= 5 ? -1.4 : GAME_CONFIG.MONSTER_PASSIVE_PRESSURE;
      this.monsterTargetDistance = Math.max(
        0,
        Math.min(GAME_CONFIG.MONSTER_MAX_DIST, this.monsterTargetDistance - pressure * dt),
      );
    }

    const pursueRate = this.monsterTargetDistance < this.monsterDistance ? 5.2 : 2.6;
    this.monsterDistance +=
      (this.monsterTargetDistance - this.monsterDistance) * (1 - Math.exp(-pursueRate * dt));
    this.monsterX += (this.playerX - this.monsterX) * (1 - Math.exp(-5.5 * dt));

    // Ambient shake when monster is critical
    if (this.monsterDistance <= 26) {
      const proximityFactor = 1 - this.monsterDistance / 26;
      this.cameraShake = Math.max(this.cameraShake, proximityFactor * 0.18);
    }

    // Capture check at zero distance. Gameplay freezes until the result screen is ready.
    if (this.monsterDistance <= 1.2) {
      this.monsterDistance = 0;
      this.monsterTargetDistance = 0;
      this.phase = "capturing";
      this.captureTimer = 0;
      this.captureImpactEmitted = false;
      this.captureVariant =
        this.lastHitKind === "gap"
          ? "bridgeThrow"
          : this.lastHitKind !== null
            ? "shadowDevour"
            : this.rand() < 0.45
              ? "bridgeThrow"
              : "shadowDevour";
      this.cameraShake = 0.7;
      events.captured = true;
    }

    return events;
  }

  private didDodgeObstacle(kind: ObstacleKind, playerY: number, isSliding: boolean): boolean {
    switch (kind) {
      case "log":
      case "rock":
      case "fire":
      case "gap":
        return playerY > 0.75;
      case "overhead":
        return isSliding;
      case "barrier":
        return playerY > 1.75;
      case "moving":
        return playerY > 1.45;
    }
  }

  private applyObstacleHit(kind: ObstacleKind): void {
    this.lastHitKind = kind;
    const isFirstHit = this.recentHits === 0;
    this.recentHits += 1;
    this.recentHitDecay = 6.5;
    this.cleanStreak = 0;
    this.stumbleTimer = 0.48;
    this.hitFlash = 0.85;
    this.cameraShake = Math.max(this.cameraShake, 0.55);

    const compound = Math.min(
      (this.recentHits - 1) * GAME_CONFIG.MONSTER_COMPOUND_PENALTY,
      GAME_CONFIG.MONSTER_MAX_COMPOUND_PENALTY,
    );
    const basePenalty =
      kind === "gap" ? GAME_CONFIG.MONSTER_HIT_PENALTY + 10 : GAME_CONFIG.MONSTER_HIT_PENALTY;
    const distanceBeforeHit = this.monsterTargetDistance;
    const penalizedDistance = Math.max(0, distanceBeforeHit - (basePenalty + compound));
    // A first mistake leaves a brief recovery chance; rapid follow-up hits remain lethal.
    this.monsterTargetDistance = isFirstHit
      ? Math.min(
          distanceBeforeHit,
          Math.max(GAME_CONFIG.MONSTER_FIRST_HIT_FLOOR, penalizedDistance),
        )
      : penalizedDistance;
  }

  private activatePowerup(kind: PowerupKind): void {
    let duration: number = GAME_CONFIG.POWERUP_DURATION[kind];
    if (kind === "magnet") duration += this.profile.upgrades.magnetDuration * 1.5;
    if (kind === "invincibility") duration += this.profile.upgrades.shieldDuration * 1.2;
    this.powerups[kind] = duration;
    if (kind === "repellent") {
      this.monsterTargetDistance = Math.min(
        GAME_CONFIG.MONSTER_MAX_DIST,
        this.monsterTargetDistance + 22,
      );
    }
    if (kind === "speedBoost") {
      this.monsterTargetDistance = Math.min(
        GAME_CONFIG.MONSTER_MAX_DIST,
        this.monsterTargetDistance + 16,
      );
    }
  }

  /** A run the player restarts or quits still counts toward records. */
  private recordAbandonedRun(): void {
    const active =
      this.phase === "playing" || this.phase === "paused" || this.phase === "capturing";
    if (active && this.elapsed > 0) this.recordRun();
  }

  private finishRun(): void {
    this.recordRun();
    this.phase = "gameover";
  }

  private recordRun(): void {
    if (this.runSummary) return;
    const previous = this.profile.records;
    const score = Math.floor(this.score);
    const distance = Math.floor(this.distance);
    const runCoins = Math.floor(this.coins);
    const summary: RunSummary = {
      score,
      distance,
      survivalTime: this.elapsed,
      runCoins,
      obstaclesAvoided: this.obstaclesAvoided,
      isNewBestScore: score > previous.highestScore,
      newRecords: {
        score: score > previous.highestScore,
        distance: distance > previous.longestDistance,
        survivalTime: this.elapsed > previous.bestSurvivalTime,
        coins: runCoins > previous.mostCoinsInRun,
      },
    };
    this.runSummary = summary;
    this.profile = applyRunToRecords(this.profile, summary);
    this.bestScore = this.profile.records.highestScore;
    this.persistence.saveProfile(this.profile);
  }

  private fillAhead(): void {
    while (this.nextSpawnZ > GAME_CONFIG.SPAWN_AHEAD_Z) {
      this.spawnRow(this.nextSpawnZ);
      const densityFactor = Math.min(1, this.elapsed / 75);
      const minGap =
        GAME_CONFIG.ROW_GAP_START_MIN -
        densityFactor * (GAME_CONFIG.ROW_GAP_START_MIN - GAME_CONFIG.ROW_GAP_END_MIN);
      const maxGap =
        GAME_CONFIG.ROW_GAP_START_MAX -
        densityFactor * (GAME_CONFIG.ROW_GAP_START_MAX - GAME_CONFIG.ROW_GAP_END_MAX);
      this.nextSpawnZ -= minGap + this.rand() * (maxGap - minGap);
    }
  }

  private spawnRow(z: number): void {
    this.rowsSpawned += 1;
    const lanes: LaneIndex[] = [-1, 0, 1];
    // The designated route never jumps across all three lanes between adjacent rows.
    // At maximum speed the minimum 15m spacing still allows over 0.44s for that move.
    const reachableLanes = lanes.filter((lane) => Math.abs(lane - this.previousSafeLane) <= 1);
    const safeLane = reachableLanes[this.randInt(0, reachableLanes.length - 1)] ?? 0;
    this.previousSafeLane = safeLane;

    // Moving hazard row (always single moving hazard so player can time or jump)
    if (this.rowsSpawned > 3 && this.rand() < 0.16) {
      const speed = 1.8 + this.rand() * 1.4;
      const phase = this.rand() * Math.PI * 2;
      this.obstacles.push({
        id: this.nextEntityId++,
        kind: "moving",
        lane: 0,
        z,
        movePhase: phase,
        moveSpeed: speed,
        x: Math.sin(phase) * GAME_CONFIG.LANE_WIDTH,
        hit: false,
        passed: false,
      });
      this.spawnCoinLine(safeLane, z + 4, 3);
      return;
    }

    // Pick 1 or 2 blocked lanes; NEVER block all 3 lanes with non-passable obstacles
    const difficulty = Math.min(1, this.elapsed / 65);
    const blockTwo = this.rowsSpawned > 2 && this.rand() < 0.38 + difficulty * 0.34;
    const otherLanes = lanes.filter((l) => l !== safeLane);
    const blockedLanes: LaneIndex[] = blockTwo
      ? otherLanes
      : [otherLanes[this.randInt(0, otherLanes.length - 1)] ?? 1];

    const kinds: ObstacleKind[] = ["barrier", "rock", "log", "gap", "overhead", "fire"];
    for (const lane of blockedLanes) {
      const kind = kinds[this.randInt(0, kinds.length - 1)] ?? "rock";
      this.obstacles.push({
        id: this.nextEntityId++,
        kind,
        lane,
        z,
        movePhase: 0,
        moveSpeed: 0,
        x: laneToX(lane),
        hit: false,
        passed: false,
      });
    }

    // Occasionally put a jumpable log or slideable overhead in the safe lane for rhythm
    if (this.rowsSpawned > 4 && this.rand() < 0.24) {
      const rhythmKind: ObstacleKind = this.rand() < 0.5 ? "log" : "overhead";
      this.obstacles.push({
        id: this.nextEntityId++,
        kind: rhythmKind,
        lane: safeLane,
        z,
        movePhase: 0,
        moveSpeed: 0,
        x: laneToX(safeLane),
        hit: false,
        passed: false,
      });
      if (rhythmKind === "log") {
        // Arc of coins over the log
        this.spawnCoinArc(safeLane, z);
      }
    } else {
      // Spawn coins or a power-up along the open lane
      if (this.rowsSpawned % 6 === 0 && this.rand() < 0.72) {
        const pKinds: PowerupKind[] = [
          "invincibility",
          "repellent",
          "magnet",
          "multiplier",
          "speedBoost",
        ];
        const kind = pKinds[this.randInt(0, pKinds.length - 1)] ?? "magnet";
        this.powerupEntities.push({
          id: this.nextEntityId++,
          kind,
          lane: safeLane,
          z,
          y: 1.25,
          collected: false,
        });
      } else if (this.rand() < 0.78) {
        this.spawnCoinLine(safeLane, z, this.randInt(3, 5));
      }
    }
  }

  private spawnCoinLine(lane: LaneIndex, startZ: number, count: number): void {
    const x = laneToX(lane);
    for (let i = 0; i < count; i++) {
      this.coinEntities.push({
        id: this.nextEntityId++,
        lane,
        z: startZ - i * 2.1,
        y: 1.05,
        x,
        collected: false,
      });
    }
  }

  private spawnCoinArc(lane: LaneIndex, centerZ: number): void {
    const x = laneToX(lane);
    const offsets = [-2.2, 0, 2.2];
    const heights = [1.3, 2.35, 1.3];
    for (let i = 0; i < offsets.length; i++) {
      this.coinEntities.push({
        id: this.nextEntityId++,
        lane,
        z: centerZ + (offsets[i] ?? 0),
        y: heights[i] ?? 1.3,
        x,
        collected: false,
      });
    }
  }

  getHudSnapshot(): HudSnapshot {
    return {
      phase: this.phase,
      score: Math.floor(this.score),
      bestScore: Math.floor(this.bestScore),
      distance: Math.floor(this.distance),
      survivalTime: this.elapsed,
      coins: this.coins,
      totalCoins: this.profile.totalCoins,
      consumables: { ...this.profile.consumables },
      obstaclesAvoided: this.obstaclesAvoided,
      speed: Math.round(this.speed * 10) / 10,
      monsterDistance: Math.round(this.monsterDistance),
      monsterThreat: getMonsterThreat(this.monsterDistance),
      mistakeStreak: this.recentHits,
      shieldCharges: this.shieldCharges,
      powerups: { ...this.powerups },
      streak: this.cleanStreak,
      hitFlash: this.hitFlash,
      captureProgress:
        this.phase === "capturing"
          ? Math.min(1, this.captureTimer / GAME_CONFIG.CAPTURE_DURATION)
          : this.phase === "gameover"
            ? 1
            : 0,
      captureVariant: this.captureVariant,
    };
  }
}
