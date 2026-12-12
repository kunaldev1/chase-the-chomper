import {
  Backpack,
  Coins,
  HelpCircle,
  Home,
  Lock,
  Play,
  RotateCcw,
  Settings,
  ShoppingBag,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  GameSettings,
  HudSnapshot,
  PlayerProfile,
  PowerupKind,
  RunSummary,
  UpgradeKind,
} from "../sim/types";
import type { PurchaseResult } from "../sim/shop";
import { QualityControl } from "@/components/QualityControl";
import { ProfileButton } from "../../account/ProfileButton";
import { InventoryPanel, RecordsPanel, ShopPanel } from "./ProfilePanels";

interface GameOverlaysProps {
  hud: HudSnapshot;
  profile: PlayerProfile;
  runSummary: RunSummary | null;
  settings: GameSettings;
  showSettings: boolean;
  showHelp: boolean;
  showShop: boolean;
  showRecords: boolean;
  showInventory: boolean;
  onStart: () => void;
  /** Present only when an Escape Hunt server is available. */
  onEscapeHunt?: (() => void) | undefined;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onToggleSettings: (open: boolean) => void;
  onToggleHelp: (open: boolean) => void;
  onToggleShop: (open: boolean) => void;
  onToggleRecords: (open: boolean) => void;
  onToggleInventory: (open: boolean) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onBuyConsumable: (kind: PowerupKind) => PurchaseResult;
  onBuyUpgrade: (kind: UpgradeKind) => PurchaseResult;
  onBuyCosmetic: (target: "player" | "monster", id: string) => PurchaseResult;
  onEquipCosmetic: (target: "player" | "monster", id: string) => void;
}

const menuButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold text-foreground transition hover:bg-secondary active:scale-95";
const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-base font-bold text-primary-foreground shadow-lg transition hover:brightness-110 active:scale-95";

function NewRecord({ show }: { show: boolean }) {
  return show ? (
    <span className="ml-1 rounded bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary-foreground">
      New Record
    </span>
  ) : null;
}

export function GameOverlays(props: GameOverlaysProps) {
  const {
    hud,
    profile,
    runSummary,
    settings,
    showSettings,
    showHelp,
    showShop,
    showRecords,
    showInventory,
    onStart,
    onEscapeHunt,
    onResume,
    onRestart,
    onMainMenu,
    onToggleSettings,
    onToggleHelp,
    onToggleShop,
    onToggleRecords,
    onToggleInventory,
    onUpdateSettings,
  } = props;

  return (
    <>
      {hud.phase === "title" && <ProfileButton />}
      {hud.phase === "title" && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center overflow-y-auto bg-background/55 px-4 py-8 text-center backdrop-blur-[3px] [touch-action:pan-y]">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card px-4 py-1.5 text-sm font-semibold text-torch">
            <Coins className="h-4 w-4" /> {profile.totalCoins.toLocaleString()} Total Coins
          </div>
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
          <button type="button" onClick={onStart} className={`${primaryButton} mt-7 px-8`}>
            <Play className="h-5 w-5 fill-current" /> Play
          </button>
          {onEscapeHunt && (
            <button type="button" onClick={onEscapeHunt} className={`${menuButton} mt-3 px-8`}>
              Escape Hunt (multiplayer beta)
            </button>
          )}
          <div className="mt-4 grid w-full max-w-lg grid-cols-2 gap-2.5 sm:grid-cols-4">
            <button type="button" onClick={() => onToggleShop(true)} className={menuButton}>
              <ShoppingBag className="h-4 w-4" /> Shop
            </button>
            <button type="button" onClick={() => onToggleRecords(true)} className={menuButton}>
              <Trophy className="h-4 w-4" /> Highest Record
            </button>
            <button type="button" onClick={() => onToggleInventory(true)} className={menuButton}>
              <Backpack className="h-4 w-4" /> Inventory
            </button>
            <button type="button" onClick={() => onToggleSettings(true)} className={menuButton}>
              <Settings className="h-4 w-4" /> Settings
            </button>
          </div>
          <button
            type="button"
            onClick={() => onToggleHelp(true)}
            className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
          >
            <HelpCircle className="h-4 w-4" /> Controls & Save Info
          </button>
          <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs text-muted-foreground">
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

      {hud.phase === "paused" && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-background/70 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-foreground">PAUSED</h2>
            <p className="mt-1 text-sm text-muted-foreground">The monster waits in the shadows.</p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button type="button" onClick={onResume} className={primaryButton}>
                <Play className="h-4 w-4 fill-current" /> Resume
              </button>
              <button type="button" onClick={onRestart} className={menuButton}>
                <RotateCcw className="h-4 w-4" /> Restart
              </button>
              <button type="button" onClick={() => onToggleSettings(true)} className={menuButton}>
                <Settings className="h-4 w-4" /> Settings
              </button>
              <button type="button" onClick={onMainMenu} className={menuButton}>
                <Home className="h-4 w-4" /> Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {hud.phase === "gameover" && runSummary && (
        <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-background/80 p-3 backdrop-blur-sm [touch-action:pan-y]">
          <div className="my-auto w-full max-w-lg rounded-2xl border border-danger/45 bg-card p-5 text-center shadow-2xl sm:p-6">
            <p className="text-xs font-bold uppercase tracking-widest text-danger">
              Caught by the Temple Stalker
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold text-foreground">
              RUN RESULTS
            </h2>
            <div className="mt-5 grid grid-cols-2 gap-2 text-left sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-background/60 p-3">
                <div className="text-[10px] uppercase text-muted-foreground">Score</div>
                <div className="font-display text-xl font-bold text-foreground">
                  {runSummary.score.toLocaleString()}
                  <NewRecord show={runSummary.newRecords.score} />
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-3">
                <div className="text-[10px] uppercase text-muted-foreground">Distance</div>
                <div className="font-display text-xl font-bold text-foreground">
                  {runSummary.distance}m<NewRecord show={runSummary.newRecords.distance} />
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-3">
                <div className="text-[10px] uppercase text-muted-foreground">Survival</div>
                <div className="font-display text-xl font-bold text-foreground">
                  {runSummary.survivalTime.toFixed(1)}s
                  <NewRecord show={runSummary.newRecords.survivalTime} />
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-3">
                <div className="text-[10px] uppercase text-muted-foreground">Run Coins</div>
                <div className="font-display text-xl font-bold text-torch">
                  +{runSummary.runCoins}
                  <NewRecord show={runSummary.newRecords.coins} />
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-3">
                <div className="text-[10px] uppercase text-muted-foreground">Total Coins</div>
                <div className="font-display text-xl font-bold text-torch">
                  {profile.totalCoins.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-3">
                <div className="text-[10px] uppercase text-muted-foreground">Obstacles Avoided</div>
                <div className="font-display text-xl font-bold text-foreground">
                  {runSummary.obstaclesAvoided}
                </div>
              </div>
            </div>
            <button type="button" onClick={onRestart} className={`${primaryButton} mt-5 w-full`}>
              <RotateCcw className="h-5 w-5" /> Play Again
            </button>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <button type="button" onClick={() => onToggleRecords(true)} className={menuButton}>
                <Trophy className="h-4 w-4" /> Highest Record
              </button>
              <button type="button" onClick={() => onToggleShop(true)} className={menuButton}>
                <ShoppingBag className="h-4 w-4" /> Shop
              </button>
              <button type="button" onClick={onMainMenu} className={menuButton}>
                <Home className="h-4 w-4" /> Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {showShop && (
        <ShopPanel
          profile={profile}
          onClose={() => onToggleShop(false)}
          onBuyConsumable={props.onBuyConsumable}
          onBuyUpgrade={props.onBuyUpgrade}
          onBuyCosmetic={props.onBuyCosmetic}
          onEquipCosmetic={props.onEquipCosmetic}
        />
      )}
      {showRecords && <RecordsPanel profile={profile} onClose={() => onToggleRecords(false)} />}
      {showInventory && (
        <InventoryPanel profile={profile} onClose={() => onToggleInventory(false)} />
      )}

      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 px-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            className="w-full max-w-sm rounded-2xl border border-border bg-popover p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-foreground">Settings</h3>
              <button
                type="button"
                aria-label="Close Settings"
                onClick={() => onToggleSettings(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                  {settings.soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-primary" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-muted-foreground" />
                  )}{" "}
                  Sound & Monster Audio
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${settings.soundEnabled ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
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
                  aria-label="Master Volume"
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
              {(
                [
                  [
                    "reduceShake",
                    "Reduce Camera Shake",
                    "Greatly softens collision, monster-proximity, and capture shake.",
                  ],
                  [
                    "reduceJumpscare",
                    "Reduce Jumpscare",
                    "Uses a wider capture view and softer red flash.",
                  ],
                ] as const
              ).map(([key, label, description]) => (
                <div key={key} className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-foreground">{label}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{description}</div>
                  </div>
                  <button
                    type="button"
                    aria-pressed={settings[key]}
                    onClick={() => onUpdateSettings({ ...settings, [key]: !settings[key] })}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold ${settings[key] ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
                  >
                    {settings[key] ? "ON" : "OFF"}
                  </button>
                </div>
              ))}
              <QualityControl />
            </div>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-background/80 p-4 backdrop-blur-sm [touch-action:pan-y]">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="How to Play"
            className="my-auto w-full max-w-md rounded-2xl border border-border bg-popover p-6 shadow-2xl"
          >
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
                <strong className="text-foreground">Space / Up / W:</strong> Jump over rocks, logs,
                fire, and gaps.
              </li>
              <li>
                <strong className="text-foreground">S / Down:</strong> Slide under overhead beams or
                fast-fall.
              </li>
              <li>
                <strong className="text-foreground">1–5:</strong> Activate owned Repellent, Shield,
                Magnet, Multiplier, and Speed Boost. HUD buttons work too.
              </li>
              <li>
                <strong className="text-foreground">Mobile:</strong> Swipe or use the visible touch
                buttons.
              </li>
              <li>
                <strong className="text-foreground">Monster Pursuit:</strong> Hits pull it closer.
                Clean streaks and power-ups widen the gap.
              </li>
            </ul>
            <p className="mt-5 rounded-xl border border-border bg-card p-3 text-xs leading-relaxed text-muted-foreground">
              <Lock className="mr-1 inline h-3.5 w-3.5" /> Your wallet, items, upgrades, cosmetics,
              settings, and records are saved only in this browser on this device. This is not
              cross-device account sync.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
