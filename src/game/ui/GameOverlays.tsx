import {
  Coins,
  HelpCircle,
  Lock,
  Play,
  RotateCcw,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { GameSettings, HudSnapshot } from "../sim/types";

interface GameOverlaysProps {
  hud: HudSnapshot;
  settings: GameSettings;
  showSettings: boolean;
  showHelp: boolean;
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onToggleSettings: (open: boolean) => void;
  onToggleHelp: (open: boolean) => void;
  onUpdateSettings: (next: GameSettings) => void;
}

export function GameOverlays({
  hud,
  settings,
  showSettings,
  showHelp,
  onStart,
  onResume,
  onRestart,
  onToggleSettings,
  onToggleHelp,
  onUpdateSettings,
}: GameOverlaysProps) {
  return (
    <>
      {/* Title / Start Screen */}
      {hud.phase === "title" && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-background/55 px-4 text-center backdrop-blur-[3px]">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-primary">
            Moonlit Jungle Ruins
          </p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-6xl">
            3D MONSTER CHASE
          </h1>
          <p className="mt-3 max-w-md text-sm text-muted-foreground sm:text-base">
            Sprint across ancient temple lanes, dodge traps, and outrun the stalking beast closing
            in behind you.
          </p>

          {hud.bestScore > 0 && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card px-4 py-1.5 text-sm font-semibold text-foreground">
              <Trophy className="h-4 w-4 text-primary" />
              Best Score: {hud.bestScore.toLocaleString()}
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-7 py-3.5 text-base font-bold text-primary-foreground shadow-lg transition hover:brightness-110 active:scale-95"
            >
              <Play className="h-5 w-5 fill-current" />
              Start Chase
            </button>
            <button
              type="button"
              onClick={() => onToggleHelp(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3.5 text-sm font-semibold text-foreground transition hover:bg-secondary"
            >
              <HelpCircle className="h-4 w-4" />
              Controls
            </button>
            <button
              type="button"
              onClick={() => onToggleSettings(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3.5 text-sm font-semibold text-foreground transition hover:bg-secondary"
            >
              <Settings className="h-4 w-4" />
              Sound
            </button>
          </div>

          {/* Future Biomes clearly labeled as locked / coming soon */}
          <div className="mt-8 flex flex-wrap justify-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-lg border border-primary/50 bg-card px-3 py-1.5 font-semibold text-foreground">
              Active: Overgrown Temple
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card/60 px-3 py-1.5 opacity-70">
              <Lock className="h-3 w-3" /> Sunken Catacombs (Coming Soon)
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card/60 px-3 py-1.5 opacity-70">
              <Lock className="h-3 w-3" /> Obsidian Caldera (Coming Soon)
            </span>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {hud.phase === "paused" && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-background/70 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-foreground">PAUSED</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The monster waits in the shadows.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-bold text-primary-foreground transition hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume Run
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-5 py-2.5 text-sm font-semibold text-secondary-foreground transition hover:brightness-110"
              >
                <RotateCcw className="h-4 w-4" />
                Restart
              </button>
              <button
                type="button"
                onClick={() => onToggleSettings(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition hover:bg-secondary"
              >
                <Settings className="h-4 w-4" />
                Sound Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {hud.phase === "gameover" && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-background/78 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-danger/45 bg-card p-6 text-center shadow-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-danger">
              Caught by the Temple Stalker
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold text-foreground">
              GAME OVER
            </h2>

            <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-border bg-background/60 p-3">
              <div>
                <div className="text-[11px] uppercase text-muted-foreground">Score</div>
                <div className="font-display text-lg font-bold text-foreground">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase text-muted-foreground">Distance</div>
                <div className="font-display text-lg font-bold text-foreground">
                  {hud.distance}m
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase text-muted-foreground">Coins</div>
                <div className="flex items-center justify-center gap-1 font-display text-lg font-bold text-torch">
                  <Coins className="h-4 w-4" />
                  {hud.coins}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Trophy className="h-4 w-4 text-primary" />
              Best Score:{" "}
              <span className="font-bold text-foreground">{hud.bestScore.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={onRestart}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-base font-bold text-primary-foreground shadow-lg transition hover:brightness-110 active:scale-95"
            >
              <RotateCcw className="h-5 w-5" />
              Run Again
            </button>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/75 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-popover p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-foreground">Audio Settings</h3>
              <button
                type="button"
                aria-label="Close Settings"
                onClick={() => onToggleSettings(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                  {settings.soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-primary" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-muted-foreground" />
                  )}
                  Sound & Monster Audio
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    settings.soundEnabled
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground"
                  }`}
                >
                  {settings.soundEnabled ? "ON" : "MUTED"}
                </button>
              </div>

              <div>
                <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
                  <span>Master Volume</span>
                  <span>{Math.round(settings.volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.volume}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, volume: Number.parseFloat(e.target.value) })
                  }
                  className="w-full accent-primary"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Controls / Help Overlay */}
      {showHelp && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/75 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-border bg-popover p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-foreground">How to Play</h3>
              <button
                type="button"
                aria-label="Close Help"
                onClick={() => onToggleHelp(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
              <li>
                <strong className="text-foreground">A / D or Left / Right:</strong> Switch between
                the 3 temple lanes.
              </li>
              <li>
                <strong className="text-foreground">Space / Up / W:</strong> Jump over rocks, fallen
                logs, fire traps, and gaps.
              </li>
              <li>
                <strong className="text-foreground">S / Down:</strong> Slide under overhead stone
                beams (or fast-fall in mid-air).
              </li>
              <li>
                <strong className="text-foreground">Mobile:</strong> Swipe in any direction or use
                the on-screen touch buttons.
              </li>
              <li>
                <strong className="text-foreground">Monster Pursuit:</strong> Every hit lets the
                monster surge closer. Clean streaks push it back. At 0m, it catches you!
              </li>
            </ul>
          </div>
        </div>
      )}
    </>
  );
}