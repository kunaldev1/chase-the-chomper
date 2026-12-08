import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { CHESTS, DOORS, ESCAPE_CONFIG as C } from "../config";
import type { Ability, MatchView } from "../match";
import { escapeAudio, beatInterval } from "./audio";
import { actionForKey, type Control } from "./input";
import { promptFor } from "./interactions";
import { SettingsPanel } from "./SettingsPanel";
import { getSettings, keyLabel } from "./settings";
import { useSettings } from "./useSettings";
import { TempleMap } from "./TempleMap";
import { DEFAULT_CAMERA, FOV_LIMITS, PITCH_LIMITS, type CameraAngles } from "./world/shared";
import { World3D } from "./world/World3D";
import { button } from "./styles";
import { useControls } from "./useControls";

const ABILITIES: ReadonlyArray<{ kind: Ability; label: string }> = [
  { kind: "attack", label: "Attack" },
  { kind: "burst", label: "Sprint Burst" },
  { kind: "roar", label: "Roar" },
];

function HoldButton({
  label,
  control,
  onChange,
  children,
}: {
  label: string;
  control: Control;
  onChange: (control: Control, pressed: boolean) => void;
  children: ReactNode;
}) {
  const press = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    onChange(control, true);
  };
  const release = () => onChange(control, false);
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      className={`${button} min-h-12 min-w-12 touch-none select-none active:bg-primary`}
    >
      {children}
    </button>
  );
}

/** Red edges that pulse with the heartbeat when the monster is near; a white flash when stunned. */
function FearOverlay({
  fear,
  monster,
  stunned,
}: {
  fear: number;
  monster: boolean;
  stunned: boolean;
}) {
  const strength = monster ? 0.25 : Math.min(1, fear * 1.2) ** 1.5;
  return (
    <>
      <style>{`@keyframes escape-pulse{0%,100%{opacity:var(--base)}12%{opacity:calc(var(--base) + 0.25)}30%{opacity:var(--base)}42%{opacity:calc(var(--base) + 0.15)}}`}</style>
      {strength > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={
            {
              "--base": strength * 0.75,
              background:
                "radial-gradient(ellipse at center, transparent 42%, rgba(150,0,0,0.9) 100%)",
              animation: monster ? undefined : `escape-pulse ${beatInterval(fear)}s infinite`,
              opacity: monster ? strength : undefined,
            } as CSSProperties
          }
        />
      )}
      {stunned && <div className="pointer-events-none absolute inset-0 bg-sky-200/20" />}
    </>
  );
}

function objectiveText(view: MatchView, isMonster: boolean, status: string): string {
  if (view.phase === "preparing") {
    return isMonster ? "You are the MONSTER. Wait for the hunt." : "You are a SURVIVOR. Get ready!";
  }
  if (status === "downed") return "You are down. A teammate can rescue you.";
  if (status === "captured") return "You were captured. Watch your team.";
  if (status === "escaped") return "You escaped!";
  if (isMonster) return "Hunt the survivors before they escape.";
  return view.gateOpen
    ? "Gate open: run to it!"
    : "Repair both mechanisms. Search chests for stones. Stand still in a bush to hide.";
}

export function HuntView({
  view,
  send,
}: {
  view: MatchView;
  send: (message: Record<string, unknown>) => void;
}) {
  const me = view.players.find((p) => p.id === view.you);
  const isMonster = me?.role === "monster";
  const angles = useRef<CameraAngles>({ ...DEFAULT_CAMERA });
  const settings = useSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const blocked = useRef(false);
  blocked.current = settingsOpen;
  const controls = useControls(send, view.phase, angles, blocked);
  const controlsRef = useRef(controls);
  controlsRef.current = controls;
  const blockedRef = blocked;
  const isMonsterRef = useRef(isMonster);
  isMonsterRef.current = isMonster;
  const surface = useRef<HTMLDivElement>(null);
  const [locked, setLocked] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const oriented = useRef(false);

  // Face the middle of the temple when the match starts: the monster spawns on the opposite side.
  useEffect(() => {
    if (!me || oriented.current) return;
    oriented.current = true;
    angles.current.yaw = me.role === "monster" ? Math.PI : 0;
  }, [me]);

  const zoomBy = (factor: number) => {
    angles.current.fov = Math.min(
      FOV_LIMITS.max,
      Math.max(FOV_LIMITS.min, angles.current.fov * factor),
    );
  };

  // One finger or the mouse turns the view; two fingers pinch to zoom.
  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (document.pointerLockElement) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (document.pointerLockElement) return;
    const points = pointers.current;
    const before = points.get(event.pointerId);
    if (!before) return;
    const after = { x: event.clientX, y: event.clientY };
    if (points.size >= 2) {
      const other = [...points.entries()].find(([id]) => id !== event.pointerId)?.[1];
      if (other) {
        const was = Math.hypot(before.x - other.x, before.y - other.y);
        const now = Math.hypot(after.x - other.x, after.y - other.y);
        if (was > 0 && now > 0) zoomBy(was / now);
      }
    } else {
      const slow = (angles.current.fov / 70) * getSettings().sensitivity;
      angles.current.yaw -= (after.x - before.x) * 0.006 * slow;
      angles.current.pitch = Math.min(
        PITCH_LIMITS.max,
        Math.max(PITCH_LIMITS.min, angles.current.pitch - (after.y - before.y) * 0.005 * slow),
      );
      controls.refresh();
    }
    points.set(event.pointerId, after);
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
  };

  // Tab locks the mouse to the game: the cursor turns into a red cross and moving the mouse turns
  // the camera. Left click attacks (monster) or uses things (survivor). Tab or Esc lets go.
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const isLocked = () => document.pointerLockElement === element;
    const onKey = (event: KeyboardEvent) => {
      if (blockedRef.current) return;
      if (actionForKey(event.code, getSettings().bindings) !== "lock") return;
      event.preventDefault();
      if (event.repeat) return;
      if (isLocked()) document.exitPointerLock();
      else void Promise.resolve(element.requestPointerLock()).catch(() => undefined);
    };
    const onChange = () => {
      setLocked(isLocked());
      if (!isLocked()) controlsRef.current.set("interact", false);
    };
    const onMove = (event: MouseEvent) => {
      if (!isLocked()) return;
      // Some browsers report one huge jump when the lock starts; ignore it.
      if (Math.abs(event.movementX) > 250 || Math.abs(event.movementY) > 250) return;
      const slow = (angles.current.fov / 70) * getSettings().sensitivity;
      angles.current.yaw -= event.movementX * 0.0025 * slow;
      angles.current.pitch = Math.min(
        PITCH_LIMITS.max,
        Math.max(PITCH_LIMITS.min, angles.current.pitch - event.movementY * 0.0022 * slow),
      );
      controlsRef.current.refresh();
    };
    const onClick = (event: MouseEvent) => {
      if (!isLocked()) return;
      const pressed = event.type === "mousedown";
      if (event.button === 2) {
        if (pressed && !isMonsterRef.current) controlsRef.current.throwStone();
        return;
      }
      if (event.button !== 0) return;
      if (isMonsterRef.current) {
        if (pressed) controlsRef.current.ability("attack");
      } else {
        controlsRef.current.set("interact", pressed);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerlockchange", onChange);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("mouseup", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerlockchange", onChange);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("mouseup", onClick);
      if (isLocked()) document.exitPointerLock();
    };
  }, []);

  // The mouse wheel zooms. It needs a non-passive listener so the page does not scroll.
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      angles.current.fov = Math.min(
        FOV_LIMITS.max,
        Math.max(FOV_LIMITS.min, angles.current.fov + event.deltaY * 0.04),
      );
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);
  // Browsers only start sound after a click or key press.
  useEffect(() => {
    const unlock = () => escapeAudio.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);
  useEffect(() => escapeAudio.setVolume(settings.volume), [settings.volume]);

  // Doors, chests and stones make a sound when their state changes.
  const lastView = useRef(view);
  useEffect(() => {
    const before = lastView.current;
    lastView.current = view;
    const at = me?.position;
    const loudness = (x: number, z: number) =>
      at ? Math.max(0, 1 - Math.hypot(at.x - x, at.z - z) / 30) : 0.5;
    view.doors.forEach((door, i) => {
      if (before.doors[i] && before.doors[i]!.open !== door.open) {
        escapeAudio.effect("door", 0.8 * loudness(DOORS[i]!.x, DOORS[i]!.z));
      }
    });
    view.chests.forEach((chest, i) => {
      if (before.chests[i] && !before.chests[i]!.looted && chest.looted) {
        escapeAudio.effect("chest", 0.8 * loudness(CHESTS[i]!.x, CHESTS[i]!.z));
      }
    });
    if (view.noises.length > before.noises.length) {
      const noise = view.noises[view.noises.length - 1]!;
      escapeAudio.effect(noise.from ? "throw" : "thud", 0.7 * loudness(noise.x, noise.z));
    }
  }, [view, me]);

  const useKey = keyLabel(settings.bindings.interact);
  const prompt = settingsOpen ? null : promptFor(view, useKey);
  const stunned = !!me?.stunned;
  const key = (action: keyof typeof settings.bindings) => keyLabel(settings.bindings[action]);
  const hint = isMonster
    ? `Move: ${key("up")}${key("left")}${key("down")}${key("right")} · ${key("lock")} locks the mouse · wheel or pinch zooms · ${key("attack")} attack · ${key("burst")} burst · ${key("roar")} roar · hold ${key("interact")} for doors`
    : `Move: ${key("up")}${key("left")}${key("down")}${key("right")} · ${key("lock")} locks the mouse · wheel or pinch zooms · ${key("sprint")} sprint · ${key("throw")} or right click throws · hold ${key("interact")} to use`;
  const minutes = Math.floor(view.timeLeft / 60);
  const seconds = String(view.timeLeft % 60).padStart(2, "0");

  return (
    <div className="relative h-full min-h-[26rem] w-full overflow-hidden rounded-xl">
      <div
        ref={surface}
        className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onContextMenu={(e) => e.preventDefault()}
      >
        <World3D view={view} angles={angles} />
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center px-2">
        <div className="rounded-xl bg-black/55 px-3 py-1.5 text-center text-sm text-foreground">
          <strong className="mr-2 font-display text-xl">
            {minutes}:{seconds}
          </strong>
          {objectiveText(view, isMonster, me?.status ?? "active")}
          {!isMonster && (
            <span className="ml-2 text-muted-foreground">
              Stamina {Math.round((view.stamina / C.STAMINA_SECONDS) * 100)}%
            </span>
          )}
        </div>
      </div>
      <FearOverlay fear={view.fear} monster={isMonster} stunned={stunned} />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        {locked ? (
          <span aria-label="Red cross cursor" className="relative h-7 w-7">
            <span className="absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-red-500 shadow" />
            <span className="absolute left-0 top-1/2 h-0.5 w-full -translate-y-1/2 bg-red-500 shadow" />
          </span>
        ) : (
          <span className="h-1.5 w-1.5 rounded-full bg-white/70 shadow" />
        )}
      </div>
      {prompt && (
        <div className="pointer-events-none absolute inset-x-0 top-[58%] flex justify-center px-2">
          <span className="rounded bg-black/60 px-3 py-1 text-sm font-semibold text-amber-200">
            {prompt}
          </span>
        </div>
      )}
      <button
        type="button"
        aria-label="Settings"
        onClick={() => {
          if (document.pointerLockElement) document.exitPointerLock();
          setSettingsOpen(true);
        }}
        className={`${button} absolute left-2 top-2 z-10 min-h-10 min-w-10`}
      >
        ⚙
      </button>
      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}
      <TempleMap
        view={view}
        camera={angles}
        className="pointer-events-none absolute right-2 top-14 w-36 opacity-85 sm:w-48"
      />
      <div className="absolute inset-x-0 bottom-2 flex flex-col items-center gap-1 px-2">
        <div className="flex w-full max-w-3xl items-end justify-between gap-3">
          <div className="grid grid-cols-3 gap-1">
            <span />
            <HoldButton label="Move up" control="up" onChange={controls.set}>
              ▲
            </HoldButton>
            <span />
            <HoldButton label="Move left" control="left" onChange={controls.set}>
              ◀
            </HoldButton>
            <HoldButton label="Move down" control="down" onChange={controls.set}>
              ▼
            </HoldButton>
            <HoldButton label="Move right" control="right" onChange={controls.set}>
              ▶
            </HoldButton>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {isMonster ? (
              ABILITIES.map(({ kind, label }) => {
                const wait = Math.ceil(view.cooldowns?.[kind] ?? 0);
                return (
                  <button
                    key={kind}
                    type="button"
                    disabled={wait > 0 || stunned || view.phase !== "hunting"}
                    onPointerDown={() => controls.ability(kind)}
                    className={`${button} min-h-12 touch-none select-none`}
                  >
                    {label}
                    {wait > 0 ? ` ${wait}s` : ""}
                  </button>
                );
              }).concat([
                <HoldButton key="use" label="Use" control="interact" onChange={controls.set}>
                  Use
                </HoldButton>,
              ])
            ) : (
              <>
                <button
                  type="button"
                  disabled={view.stones <= 0 || view.throwCooldown > 0 || view.phase !== "hunting"}
                  onPointerDown={() => controls.throwStone()}
                  className={`${button} min-h-12 touch-none select-none`}
                >
                  Throw ({view.stones})
                </button>
                <HoldButton label="Sprint" control="sprint" onChange={controls.set}>
                  Sprint
                </HoldButton>
                <HoldButton label="Use" control="interact" onChange={controls.set}>
                  Use
                </HoldButton>
              </>
            )}
          </div>
        </div>
        <p className="hidden rounded bg-black/45 px-2 text-xs text-muted-foreground sm:block">
          {hint}
        </p>
      </div>
    </div>
  );
}
