import { useRef, type PointerEvent, type ReactNode } from "react";
import { ESCAPE_CONFIG as C } from "../config";
import type { Ability, MatchView } from "../match";
import type { Control } from "./input";
import { TempleMap } from "./TempleMap";
import { DEFAULT_CAMERA, PITCH_LIMITS, type CameraAngles } from "./world/shared";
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
    : "Stand still at a mechanism and hold Use. Stand still in a bush to hide.";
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
  const controls = useControls(send, view.phase, angles);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  // Dragging anywhere on the world (mouse or finger) turns the camera.
  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    angles.current.yaw -= (event.clientX - start.x) * 0.008;
    angles.current.pitch = Math.min(
      PITCH_LIMITS.max,
      Math.max(PITCH_LIMITS.min, angles.current.pitch + (event.clientY - start.y) * 0.005),
    );
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    controls.refresh();
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === event.pointerId) drag.current = null;
  };
  const minutes = Math.floor(view.timeLeft / 60);
  const seconds = String(view.timeLeft % 60).padStart(2, "0");

  return (
    <div className="relative h-full min-h-[26rem] w-full overflow-hidden rounded-xl">
      <div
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
      <TempleMap
        view={view}
        className="pointer-events-none absolute right-2 top-14 w-32 opacity-85"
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
                    disabled={wait > 0 || view.phase !== "hunting"}
                    onPointerDown={() => controls.ability(kind)}
                    className={`${button} min-h-12 touch-none select-none`}
                  >
                    {label}
                    {wait > 0 ? ` ${wait}s` : ""}
                  </button>
                );
              })
            ) : (
              <>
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
          {isMonster
            ? "Move: WASD or arrows · Drag to turn the camera · Space attack · Q burst · R roar"
            : "Move: WASD or arrows · Drag to turn the camera · Shift sprint · hold E to use or rescue"}
        </p>
      </div>
    </div>
  );
}
