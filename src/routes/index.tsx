import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { MonsterChaseEngine, loadSettings, saveSettings } from "@/game/sim/engine";
import type {
  GameSettings,
  HudSnapshot,
  PlayerProfile,
  PowerupKind,
  UpgradeKind,
} from "@/game/sim/types";
import {
  buyConsumable,
  buyCosmetic,
  buyUpgrade,
  equipCosmetic,
  type PurchaseResult,
} from "@/game/sim/shop";
import { soundEngine } from "@/game/audio/sound";
import { WorldScene } from "@/game/scene/WorldScene";
import { GameHUD } from "@/game/ui/GameHUD";
import { GameOverlays } from "@/game/ui/GameOverlays";
import { recordSoloRun } from "@/account/store";
import { cleanRoomCode, getServerUrl } from "@/escape/client/connection";
import { FpsMeter } from "@/components/FpsMeter";
import { EscapeScreen } from "@/escape/client/EscapeScreen";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "3D Monster Chase" },
      {
        name: "description",
        content: "Outrun a relentless 3D temple monster through moonlit jungle ruins.",
      },
      { property: "og:title", content: "3D Monster Chase" },
      {
        property: "og:description",
        content: "Outrun a relentless 3D temple monster through moonlit jungle ruins.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MonsterChasePage,
});

function MonsterChasePage() {
  const engineRef = useRef<MonsterChaseEngine | null>(null);
  if (!engineRef.current) engineRef.current = new MonsterChaseEngine();
  const engine = engineRef.current;

  const [hud, setHud] = useState<HudSnapshot>(() => engine.getHudSnapshot());
  const [profile, setProfile] = useState<PlayerProfile>(() => engine.getProfile());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [escapeServer] = useState(getServerUrl);
  // A link ending in ?room=CODE opens Escape Hunt directly.
  const [invitedCode] = useState(() =>
    cleanRoomCode(new URLSearchParams(window.location.search).get("room") ?? ""),
  );
  const [showEscape, setShowEscape] = useState(() => invitedCode.length > 0);

  useEffect(() => {
    soundEngine.configure(settings);
    if (engine.phase !== "playing") soundEngine.resetPursuit();
  }, [engine, settings]);

  const syncFromEngine = useCallback(() => {
    setHud(engine.getHudSnapshot());
    setProfile(engine.getProfile());
  }, [engine]);

  const closePanels = useCallback(() => {
    setShowSettings(false);
    setShowHelp(false);
    setShowShop(false);
    setShowRecords(false);
    setShowInventory(false);
  }, []);

  const handleStart = useCallback(() => {
    soundEngine.unlock();
    closePanels();
    engine.startNewRun();
    syncFromEngine();
  }, [closePanels, engine, syncFromEngine]);

  const handlePause = useCallback(() => {
    engine.pause();
    soundEngine.resetPursuit();
    syncFromEngine();
  }, [engine, syncFromEngine]);
  const handleResume = useCallback(() => {
    soundEngine.unlock();
    engine.resume();
    syncFromEngine();
  }, [engine, syncFromEngine]);
  const handleMainMenu = useCallback(() => {
    soundEngine.resetPursuit();
    closePanels();
    engine.returnToTitle();
    syncFromEngine();
  }, [closePanels, engine, syncFromEngine]);

  const handleLeft = useCallback(() => {
    soundEngine.unlock();
    if (engine.moveLeft()) soundEngine.playLane();
  }, [engine]);
  const handleRight = useCallback(() => {
    soundEngine.unlock();
    if (engine.moveRight()) soundEngine.playLane();
  }, [engine]);
  const handleJump = useCallback(() => {
    soundEngine.unlock();
    if (engine.jump()) soundEngine.playJump();
  }, [engine]);
  const handleSlide = useCallback(() => {
    soundEngine.unlock();
    if (engine.slide()) soundEngine.playSlide();
  }, [engine]);

  const handleUsePowerup = useCallback(
    (kind: PowerupKind) => {
      soundEngine.unlock();
      if (engine.activateInventoryItem(kind)) {
        soundEngine.playPowerup(kind);
        syncFromEngine();
      }
    },
    [engine, syncFromEngine],
  );

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    soundEngine.configure(next);
  }, []);

  const finishTransaction = useCallback(
    (result: PurchaseResult): PurchaseResult => {
      if (result.ok) {
        engine.commitProfile(result.profile);
        syncFromEngine();
      }
      return result;
    },
    [engine, syncFromEngine],
  );

  const handleBuyConsumable = useCallback(
    (kind: PowerupKind) => finishTransaction(buyConsumable(engine.getProfile(), kind)),
    [engine, finishTransaction],
  );
  const handleBuyUpgrade = useCallback(
    (kind: UpgradeKind) => finishTransaction(buyUpgrade(engine.getProfile(), kind)),
    [engine, finishTransaction],
  );
  const handleBuyCosmetic = useCallback(
    (target: "player" | "monster", id: string) =>
      finishTransaction(buyCosmetic(engine.getProfile(), target, id)),
    [engine, finishTransaction],
  );
  const handleEquipCosmetic = useCallback(
    (target: "player" | "monster", id: string) => {
      const next = equipCosmetic(engine.getProfile(), target, id);
      if (next !== engine.getProfile()) engine.commitProfile(next);
      syncFromEngine();
    },
    [engine, syncFromEngine],
  );

  // Keyboard controls, inventory hotkeys, pause, and visibility auto-pause.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Escape" || e.code === "KeyP") {
        if (engine.phase === "playing") handlePause();
        else if (
          engine.phase === "paused" &&
          !showSettings &&
          !showHelp &&
          !showShop &&
          !showRecords &&
          !showInventory
        )
          handleResume();
        return;
      }
      if (engine.phase !== "playing") return;
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        e.preventDefault();
        handleLeft();
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        handleRight();
      } else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        handleJump();
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        handleSlide();
      } else {
        const hotkeys: Partial<Record<string, PowerupKind>> = {
          Digit1: "repellent",
          Digit2: "invincibility",
          Digit3: "magnet",
          Digit4: "multiplier",
          Digit5: "speedBoost",
        };
        const kind = hotkeys[e.code];
        if (kind) {
          e.preventDefault();
          handleUsePowerup(kind);
        }
      }
    };
    const onVisibility = () => {
      if (document.hidden && engine.phase === "playing") handlePause();
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [
    engine,
    handleJump,
    handleLeft,
    handlePause,
    handleResume,
    handleRight,
    handleSlide,
    handleUsePowerup,
    showSettings,
    showHelp,
    showShop,
    showRecords,
    showInventory,
  ]);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    const t = e.changedTouches[0];
    touchStartRef.current = null;
    if (!start || !t || engine.phase !== "playing") return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) handleLeft();
      else handleRight();
    } else {
      if (dy < 0) handleJump();
      else handleSlide();
    }
  };

  // Development-only fixed-step hooks make the real flow testable despite slow software WebGL.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let debugCoinId = -1;
    const debugWindow = window as unknown as { __game?: Record<string, unknown> };
    debugWindow.__game = {
      get state() {
        return {
          hud: engine.getHudSnapshot(),
          profile: engine.getProfile(),
          summary: engine.getRunSummary(),
        };
      },
      start: handleStart,
      sim: (seconds: number) => {
        const steps = Math.min(36000, Math.max(0, Math.ceil(seconds * 60)));
        for (let i = 0; i < steps; i += 1) engine.step(1 / 60);
        syncFromEngine();
      },
      collectCoin: () => {
        engine.coinEntities.push({
          id: debugCoinId--,
          lane: 0,
          z: 0,
          y: engine.playerY + 0.9,
          x: engine.playerX,
          collected: false,
        });
        engine.step(1 / 60);
        syncFromEngine();
      },
      capture: () => {
        if (engine.phase !== "playing") return;
        engine.monsterDistance = 0;
        engine.monsterTargetDistance = 0;
        engine.step(1 / 60);
        syncFromEngine();
      },
    };
    return () => {
      delete debugWindow.__game;
    };
  }, [engine, handleStart, syncFromEngine]);

  // Each finished solo run adds a little experience to the profile.
  const wasOver = useRef(false);
  useEffect(() => {
    const over = hud.phase === "gameover";
    if (over && !wasOver.current) {
      const summary = engine.getRunSummary();
      if (summary) recordSoloRun(summary.score);
    }
    wasOver.current = over;
  }, [hud.phase, engine]);

  // The 3D runner is unmounted meanwhile, which saves battery and frame time on phones.
  if (showEscape && escapeServer) {
    return (
      <>
        <EscapeScreen
          serverUrl={escapeServer}
          initialCode={invitedCode}
          onExit={() => {
            setSceneReady(false);
            setShowEscape(false);
          }}
        />
        <FpsMeter />
      </>
    );
  }

  return (
    <main
      className="fixed inset-0 h-screen w-screen overflow-hidden bg-background"
      data-scene-ready={sceneReady ? "true" : undefined}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <FpsMeter />
      <WorldScene
        engine={engine}
        settings={settings}
        onHudSync={(snapshot) => {
          setHud(snapshot);
          setProfile(engine.getProfile());
        }}
        onReady={() => setSceneReady(true)}
      />
      <GameHUD
        hud={hud}
        reduceJumpscare={settings.reduceJumpscare}
        onPause={handlePause}
        onOpenSettings={() => {
          if (engine.phase === "playing") handlePause();
          setShowSettings(true);
        }}
        onOpenHelp={() => {
          if (engine.phase === "playing") handlePause();
          setShowHelp(true);
        }}
        onLeft={handleLeft}
        onRight={handleRight}
        onJump={handleJump}
        onSlide={handleSlide}
        onUsePowerup={handleUsePowerup}
      />
      <GameOverlays
        hud={hud}
        profile={profile}
        runSummary={hud.phase === "gameover" ? engine.getRunSummary() : null}
        settings={settings}
        showSettings={showSettings}
        showHelp={showHelp}
        showShop={showShop}
        showRecords={showRecords}
        showInventory={showInventory}
        onStart={handleStart}
        onEscapeHunt={escapeServer ? () => setShowEscape(true) : undefined}
        onResume={handleResume}
        onRestart={handleStart}
        onMainMenu={handleMainMenu}
        onToggleSettings={setShowSettings}
        onToggleHelp={setShowHelp}
        onToggleShop={setShowShop}
        onToggleRecords={setShowRecords}
        onToggleInventory={setShowInventory}
        onUpdateSettings={handleUpdateSettings}
        onBuyConsumable={handleBuyConsumable}
        onBuyUpgrade={handleBuyUpgrade}
        onBuyCosmetic={handleBuyCosmetic}
        onEquipCosmetic={handleEquipCosmetic}
      />
    </main>
  );
}
