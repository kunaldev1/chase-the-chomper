import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Flame,
  HelpCircle,
  Magnet,
  Pause,
  Settings,
  Shield,
  Skull,
  Sparkles,
  Zap,
} from "lucide-react";
import type { HudSnapshot, PowerupKind } from "../sim/types";
import { CONSUMABLE_CATALOG } from "../sim/shop";

interface GameHUDProps {
  hud: HudSnapshot;
  reduceJumpscare: boolean;
  onPause: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onLeft: () => void;
  onRight: () => void;
  onJump: () => void;
  onSlide: () => void;
  onUsePowerup: (kind: PowerupKind) => void;
}

const POWERUP_META: Record<PowerupKind, { label: string; icon: typeof Shield }> = {
  repellent: { label: "Repel", icon: Flame },
  invincibility: { label: "Shield", icon: Shield },
  magnet: { label: "Magnet", icon: Magnet },
  multiplier: { label: "2x Coins", icon: Sparkles },
  speedBoost: { label: "Speed", icon: Zap },
};

export function GameHUD({
  hud,
  reduceJumpscare,
  onPause,
  onOpenSettings,
  onOpenHelp,
  onLeft,
  onRight,
  onJump,
  onSlide,
  onUsePowerup,
}: GameHUDProps) {
  if (hud.phase !== "playing" && hud.phase !== "capturing") return null;

  const threatColor =
    hud.monsterThreat === "critical"
      ? "bg-danger text-destructive-foreground"
      : hud.monsterThreat === "warning"
        ? "bg-warning text-primary-foreground"
        : "bg-safe text-accent-foreground";
  const threatLabel =
    hud.monsterThreat === "critical"
      ? "CRITICAL"
      : hud.monsterThreat === "warning"
        ? "CLOSING IN"
        : "SAFE GAP";
  const activePowerups = (Object.keys(hud.powerups) as PowerupKind[]).filter(
    (k) => hud.powerups[k] > 0,
  );
  const vignetteOpacity =
    hud.phase === "capturing"
      ? reduceJumpscare
        ? 0.25
        : 0.88
      : Math.max(
          hud.hitFlash * 0.65,
          hud.monsterThreat === "critical" ? 0.55 : hud.monsterThreat === "warning" ? 0.22 : 0,
        );

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {vignetteOpacity > 0.02 && (
        <div
          className={`pointer-events-none fixed inset-0 transition-opacity duration-150 ${hud.monsterThreat === "critical" && !reduceJumpscare ? "animate-danger-pulse" : ""}`}
          style={{
            opacity: vignetteOpacity,
            background:
              "radial-gradient(circle at center, transparent 48%, rgba(185, 28, 28, 0.78) 100%)",
          }}
        />
      )}

      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 backdrop-blur-md">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Score</div>
            <div className="font-display text-lg font-bold leading-tight text-foreground sm:text-2xl">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div className="h-7 w-px bg-border" />
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Dist</div>
            <div className="text-sm font-semibold text-foreground sm:text-base">
              {hud.distance}m
            </div>
          </div>
          <div className="h-7 w-px bg-border" />
          <div className="flex items-center gap-1" title="Run Coins">
            <Coins className="h-4 w-4 text-torch" />
            <span className="text-sm font-semibold text-foreground sm:text-base">{hud.coins}</span>
          </div>
          <div
            className="hidden items-center gap-1 text-xs text-muted-foreground min-[420px]:flex"
            title="Persistent Total Coins"
          >
            / {hud.totalCoins.toLocaleString()} total
          </div>
          <div className="hidden h-7 w-px bg-border sm:block" />
          <div className="hidden sm:block">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Speed</div>
            <div className="text-sm font-semibold text-foreground">{hud.speed.toFixed(1)} m/s</div>
          </div>
        </div>

        <div className="flex min-w-[140px] max-w-[230px] flex-1 flex-col gap-1 rounded-xl border border-border bg-card px-3 py-2 backdrop-blur-md">
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
            <span className="flex items-center gap-1 text-foreground">
              <Skull className="h-3.5 w-3.5 text-danger" /> MONSTER
            </span>
            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${threatColor}`}>
              {threatLabel}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className={`h-full transition-all duration-100 ${hud.monsterThreat === "critical" ? "bg-danger" : hud.monsterThreat === "warning" ? "bg-warning" : "bg-safe"}`}
              style={{ width: `${Math.max(0, Math.min(100, hud.monsterDistance))}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>Gap: {hud.monsterDistance}m</span>
            {hud.shieldCharges > 0 ? (
              <span className="text-primary">Wards ×{hud.shieldCharges}</span>
            ) : hud.streak >= 3 ? (
              <span className="text-safe">Streak ×{hud.streak}</span>
            ) : null}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Controls Help"
            onClick={onOpenHelp}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground backdrop-blur-md transition hover:bg-secondary"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Settings"
            onClick={onOpenSettings}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground backdrop-blur-md transition hover:bg-secondary"
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Pause"
            onClick={onPause}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground backdrop-blur-md transition hover:bg-secondary"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {activePowerups.length > 0 && (
        <div className="relative z-10 mt-2 flex flex-wrap gap-2">
          {activePowerups.map((kind) => {
            const Icon = POWERUP_META[kind].icon;
            return (
              <div
                key={kind}
                className="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-card px-2.5 py-1 text-xs font-semibold text-foreground backdrop-blur-md"
              >
                <Icon className="h-3.5 w-3.5 text-primary" />
                <span>{POWERUP_META[kind].label}</span>
                <span className="text-primary">{hud.powerups[kind].toFixed(1)}s</span>
              </div>
            );
          })}
        </div>
      )}

      {hud.phase === "capturing" && (
        <CaptureOverlay progress={hud.captureProgress} soft={reduceJumpscare} />
      )}

      {hud.phase === "capturing" && (
        <div className="relative z-10 my-auto text-center">
          <p
            className="font-display text-3xl font-extrabold tracking-widest text-danger drop-shadow sm:text-5xl"
            style={{ animation: "capture-title 0.5s cubic-bezier(0.2, 1.4, 0.4, 1) both" }}
          >
            CAPTURED!
          </p>
          <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-foreground">
            {hud.captureVariant === "bridgeThrow"
              ? "The bridge claims another explorer"
              : "The stalker strikes"}
          </p>
        </div>
      )}

      {hud.phase === "playing" && (
        <>
          <div className="pointer-events-auto relative z-10 mx-auto mb-3 flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-xl border border-border bg-card/85 p-1.5 backdrop-blur-md">
            {CONSUMABLE_CATALOG.map((item) => {
              const Icon = POWERUP_META[item.id].icon;
              const count = hud.consumables[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={count <= 0}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onUsePowerup(item.id);
                  }}
                  aria-label={`Use ${item.name}, ${count} owned`}
                  title={`${item.hotkey}: ${item.name}`}
                  className="flex items-center gap-1 rounded-lg border border-border bg-secondary px-2 py-1.5 text-[10px] font-semibold text-secondary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 sm:text-xs"
                >
                  <Icon className="h-3.5 w-3.5 text-primary" />
                  <span className="hidden sm:inline">{item.hotkey}</span>
                  <span>{count}</span>
                </button>
              );
            })}
          </div>
          <div className="pointer-events-auto relative z-10 mt-auto flex items-end justify-between gap-4 pb-1">
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Move Left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onLeft();
                }}
                className="flex h-13 w-13 items-center justify-center rounded-xl border border-border bg-card/80 text-foreground backdrop-blur-md active:scale-95 active:bg-primary active:text-primary-foreground sm:h-12 sm:w-12"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onRight();
                }}
                className="flex h-13 w-13 items-center justify-center rounded-xl border border-border bg-card/80 text-foreground backdrop-blur-md active:scale-95 active:bg-primary active:text-primary-foreground sm:h-12 sm:w-12"
              >
                <ArrowRight className="h-6 w-6" />
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Slide"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onSlide();
                }}
                className="flex h-13 w-13 items-center justify-center rounded-xl border border-border bg-card/80 text-foreground backdrop-blur-md active:scale-95 active:bg-primary active:text-primary-foreground sm:h-12 sm:w-12"
              >
                <ArrowDown className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Jump"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onJump();
                }}
                className="flex h-13 w-13 items-center justify-center rounded-xl border border-border bg-card/80 text-foreground backdrop-blur-md active:scale-95 active:bg-primary active:text-primary-foreground sm:h-12 sm:w-12"
              >
                <ArrowUp className="h-6 w-6" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** Claw slashes and a white flash at the strike, then a slow fade to dark as the game over screen arrives. */
function CaptureOverlay({ progress, soft }: { progress: number; soft: boolean }) {
  const struck = progress >= 0.36;
  const sinceStrike = Math.max(0, progress - 0.36);
  const flash = struck ? Math.max(0, 1 - sinceStrike / 0.08) * (soft ? 0.25 : 0.85) : 0;
  const dark = Math.max(0, (progress - 0.72) / 0.28) * 0.75;
  return (
    <>
      {struck && !soft && (
        <svg
          className="pointer-events-none fixed inset-0 z-10 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {[
            [18, 8, 46, 82],
            [38, 4, 66, 90],
            [58, 10, 86, 78],
          ].map(([x1, y1, x2, y2], i) => (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#b91c1c"
              strokeWidth="2.2"
              strokeLinecap="round"
              pathLength={100}
              style={{ animation: `claw-slash 0.22s ease-out ${i * 0.05}s both` }}
            />
          ))}
        </svg>
      )}
      <div
        className="pointer-events-none fixed inset-0 bg-white"
        style={{ opacity: flash }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 bg-black"
        style={{ opacity: dark }}
        aria-hidden="true"
      />
    </>
  );
}
