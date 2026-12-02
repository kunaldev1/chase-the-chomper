import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { MonsterChaseEngine, loadSettings, saveSettings } from "@/game/sim/engine";
import type { GameSettings, HudSnapshot } from "@/game/sim/types";
import { soundEngine } from "@/game/audio/sound";
import { WorldScene } from "@/game/scene/WorldScene";
import { GameHUD } from "@/game/ui/GameHUD";
import { GameOverlays } from "@/game/ui/GameOverlays";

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
  if (!engineRef.current) {
    engineRef.current = new MonsterChaseEngine();
  }
  const engine = engineRef.current;

  const [hud, setHud] = useState<HudSnapshot>(() => engine.getHudSnapshot());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    soundEngine.configure(settings);
  }, [settings]);

  const handleStart = useCallback(() => {
    soundEngine.unlock();
    engine.startNewRun();
    setHud(engine.getHudSnapshot());
  }, [engine]);

  const handlePause = useCallback(() => {
    engine.pause();
    setHud(engine.getHudSnapshot());
  }, [engine]);

  const handleResume = useCallback(() => {
    soundEngine.unlock();
    engine.resume();
    setHud(engine.getHudSnapshot());
  }, [engine]);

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

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    soundEngine.configure(next);
  }, []);

  // Keyboard controls + Escape pause + visibility auto-pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Escape" || e.code === "KeyP") {
        if (engine.phase === "playing") handlePause();
        else if (engine.phase === "paused") handleResume();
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
      }
    };

    const onVisibility = () => {
      if (document.hidden && engine.phase === "playing") {
        handlePause();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [engine, handleJump, handleLeft, handlePause, handleResume, handleRight, handleSlide]);

  // Touch swipe gestures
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

  return (
    <main
      className="fixed inset-0 h-screen w-screen overflow-hidden bg-background"
      data-scene-ready={sceneReady ? "true" : undefined}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <WorldScene
        engine={engine}
        onHudSync={setHud}
        onReady={() => setSceneReady(true)}
      />

      <GameHUD
        hud={hud}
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
      />

      <GameOverlays
        hud={hud}
        settings={settings}
        showSettings={showSettings}
        showHelp={showHelp}
        onStart={handleStart}
        onResume={handleResume}
        onRestart={handleStart}
        onToggleSettings={setShowSettings}
        onToggleHelp={setShowHelp}
        onUpdateSettings={handleUpdateSettings}
      />
    </main>
  );
}
