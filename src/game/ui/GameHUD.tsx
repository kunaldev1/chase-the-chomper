import {
  Coins,
  Flame,
  HelpCircle,
  Magnet,
  Pause,
  Settings,
  Shield,
  Skull,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import type { HudSnapshot, PowerupKind } from "../sim/types";

interface GameHUDProps {
  hud: HudSnapshot;
  onPause: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onLeft: () => void;
  onRight: () => void;
  onJump: () => void;
  onSlide: () => void;
}

const POWERUP_META: Record<PowerupKind, { label: string; icon: typeof Shield }> = {
  invincibility: { label: "Shield", icon: Shield },
  repellent: { label: "Repel", icon: Flame },
  magnet: { label: "Magnet", icon: Magnet },
  multiplier: { label: "2x Score", icon: Sparkles },
  speedBoost: { label: "Speed", icon: Flame },
};

export function GameHUD({
  hud,
  onPause,
  onOpenSettings,
  onOpenHelp,
  onLeft,
  onRight,
  onJump,
  onSlide,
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
      ? 0.88
      : Math.max(
          hud.hitFlash * 0.65,
          hud.monsterThreat === "critical"
            ? 0.55
            : hud.monsterThreat === "warning"
              ? 0.22
              : 0,
        );

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Red Danger Vignette */}
      {vignetteOpacity > 0.02 && (
        <div
          className={`pointer-events-none fixed inset-0 transition-opacity duration-150 ${
            hud.monsterThreat === "critical" ? "animate-danger-pulse" : ""
          }`}
          style={{
            opacity: vignetteOpacity,
            background:
              "radial-gradient(circle at center, transparent 48%, rgba(185, 28, 28, 0.78) 100%)",
          }}
        />
      )}

      {/* Top HUD Bar */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        {/* Score / Distance / Coins / Speed */}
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
            <div className="text-sm font-semibold text-foreground sm:text-base">{hud.distance}m</div>
          </div>
          <div className="h-7 w-px bg-border" />
          <div className="flex items-center gap-1">
            <Coins className="h-4 w-4 text-torch" />
            <span className="text-sm font-semibold text-foreground sm:text-base">{hud.coins}</span>
          </div>
          <div className="hidden h-7 w-px bg-border sm:block" />
          <div className="hidden sm:block">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Speed</div>
            <div className="text-sm font-semibold text-foreground">{hud.speed.toFixed(1)} m/s</div>
          </div>
        </div>

        {/* Monster Proximity Meter */}
        <div className="flex min-w-[140px] max-w-[230px] flex-1 flex-col gap-1 rounded-xl border border-border bg-card px-3 py-2 backdrop-blur-md">
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
            <span className="flex items-center gap-1 text-foreground">
              <Skull className="h-3.5 w-3.5 text-danger" />
              MONSTER
            </span>
            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${threatColor}`}>
              {threatLabel}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className={`h-full transition-all duration-100 ${
                hud.monsterThreat === "critical"
                  ? "bg-danger"
                  : hud.monsterThreat === "warning"
                    ? "bg-warning"
                    : "bg-safe"
              }`}
              style={{ width: `${Math.max(0, Math.min(100, hud.monsterDistance))}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>Gap: {hud.monsterDistance}m</span>
            {hud.streak >= 3 && <span className="text-safe">Streak x{hud.streak}</span>}
          </div>
        </div>

        {/* Action Buttons */}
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

      {/* Active Power-up Timers */}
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

      {/* Capture Banner */}
      {hud.phase === "capturing" && (
        <div className="relative z-10 my-auto text-center">
          <p className="font-display text-3xl font-extrabold tracking-widest text-danger drop-shadow sm:text-5xl">
            CAPTURED!
          </p>
        </div>
      )}

      {/* Visible Touch Controls (Bottom) */}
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
    </div>
  );
}