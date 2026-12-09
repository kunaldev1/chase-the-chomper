import { useEffect, useRef, type RefObject } from "react";
import {
  CHESTS,
  COLLIDERS,
  DOORS,
  ESCAPE_CONFIG as C,
  HIDING_SPOTS,
  TEMPLE_MAP,
  WALLS,
  type Box,
  type Point,
} from "../config";
import type { MatchView } from "../match";
import type { CameraAngles } from "./world/shared";

const SCALE = 12;
const WIDTH = C.MAP_HALF_WIDTH * 2 * SCALE;
const HEIGHT = C.MAP_HALF_DEPTH * 2 * SCALE;
const toCanvas = (p: Point) => ({
  x: (p.x + C.MAP_HALF_WIDTH) * SCALE,
  y: (p.z + C.MAP_HALF_DEPTH) * SCALE,
});

function circle(ctx: CanvasRenderingContext2D, at: Point, radius: number, color: string) {
  const { x, y } = toCanvas(at);
  ctx.beginPath();
  ctx.arc(x, y, radius * SCALE, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function ring(ctx: CanvasRenderingContext2D, at: Point, radius: number, progress: number) {
  const { x, y } = toCanvas(at);
  ctx.beginPath();
  ctx.arc(x, y, radius * SCALE, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#fbbf24";
  ctx.stroke();
}

function label(ctx: CanvasRenderingContext2D, at: Point, text: string, size = 26) {
  const { x, y } = toCanvas(at);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = "center";
  // Keep labels near the edges inside the picture.
  ctx.fillText(text, x, Math.max(22, y - 18));
}

/** A cone showing which way you are looking. */
function lookCone(ctx: CanvasRenderingContext2D, at: Point, camera: CameraAngles) {
  const { x, y } = toCanvas(at);
  const half = (camera.fov * Math.PI) / 360;
  const centre = Math.atan2(-Math.cos(camera.yaw), -Math.sin(camera.yaw));
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, 7 * SCALE, centre - half, centre + half);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fill();
}

function draw(
  ctx: CanvasRenderingContext2D,
  view: MatchView,
  shown: Map<string, Point>,
  camera?: CameraAngles,
) {
  ctx.fillStyle = "#16201e";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const rect = (box: Box, color: string) => {
    const { x, y } = toCanvas(box);
    ctx.fillStyle = color;
    ctx.fillRect(x - (box.w / 2) * SCALE, y - (box.d / 2) * SCALE, box.w * SCALE, box.d * SCALE);
  };
  for (const solid of COLLIDERS) circle(ctx, solid, solid.r, "#4b5563");
  for (const wall of WALLS) rect(wall, "#6b7280");
  DOORS.forEach((door, i) => rect(door, view.doors[i]?.open ? "#365314" : "#b45309"));
  CHESTS.forEach((spot, i) => {
    const chest = view.chests[i];
    if (chest?.present) circle(ctx, spot, 0.7, chest.looted ? "#374151" : "#facc15");
  });
  for (const trap of view.traps) circle(ctx, trap, 0.6, "#f97316");
  for (const noise of view.noises) {
    const { x, y } = toCanvas(noise);
    ctx.beginPath();
    ctx.arc(x, y, (0.6 + noise.age * 3) * SCALE, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(253,230,138,0.8)";
    ctx.stroke();
  }
  for (const spot of HIDING_SPOTS) circle(ctx, spot, 1.2, "#1f4d33");
  TEMPLE_MAP.mechanisms.forEach((spot, i) => {
    const progress = view.mechanisms[i] ?? 0;
    circle(ctx, spot, 0.9, progress >= 1 ? "#10b981" : "#64748b");
    ring(ctx, spot, 1.3, progress);
    label(ctx, spot, `Tower ${i + 1} · ${Math.floor(progress * 100)}%`, 34);
  });
  circle(ctx, TEMPLE_MAP.gate, 1.8, view.gateOpen ? "#fbbf24" : "#475569");
  label(ctx, TEMPLE_MAP.gate, view.gateOpen ? "GATE OPEN" : "Gate", 34);

  // Only the monster gets a red alarm when a tower is repaired.
  const pulse = (performance.now() % 700) / 700;
  for (const alarm of view.alarms) {
    const { x, y } = toCanvas(alarm);
    ctx.beginPath();
    ctx.arc(x, y, (2 + pulse * 7) * SCALE, 0, Math.PI * 2);
    ctx.lineWidth = 7;
    ctx.strokeStyle = `rgba(239,68,68,${1 - pulse})`;
    ctx.stroke();
    circle(ctx, alarm, 1.8, "#ef4444");
    label(ctx, alarm, `ALARM · Tower ${alarm.tower + 1} repaired`, 40);
  }
  const monsterViewing = view.players.find((p) => p.id === view.you)?.role === "monster";

  for (const player of view.players) {
    const at = shown.get(player.id);
    if (!at || player.status === "escaped" || player.status === "captured") continue;
    const mine = player.id === view.you;
    // Neither side can see the other on the map: survivors see each other, the monster sees itself.
    if (monsterViewing ? !mine : player.role === "monster") continue;
    const color =
      player.role === "monster" ? "#ef4444" : player.status === "downed" ? "#f97316" : "#38bdf8";
    ctx.globalAlpha = player.hidden ? 0.55 : 1;
    if (mine && camera) lookCone(ctx, at, camera);
    if (mine) circle(ctx, at, 0.85, "#ffffff");
    circle(ctx, at, player.role === "monster" ? 0.9 : 0.65, color);
    ctx.globalAlpha = 1;
    if (player.status === "downed") ring(ctx, at, 1, player.rescue);
    label(ctx, at, mine ? "You" : player.name);
  }
}

/** Top-down view. Positions are eased between the server's updates so movement looks smooth. */
export function TempleMap({
  view,
  camera,
  className = "",
}: {
  view: MatchView;
  camera?: RefObject<CameraAngles>;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    const shown = new Map<string, Point>();
    let frame = 0;
    let last = performance.now();
    const render = (now: number) => {
      const blend = 1 - Math.exp(-18 * Math.min(0.1, (now - last) / 1000));
      last = now;
      const current = viewRef.current;
      for (const player of current.players) {
        const target = player.position;
        if (!target) {
          shown.delete(player.id);
          continue;
        }
        const from = shown.get(player.id) ?? target;
        shown.set(player.id, {
          x: from.x + (target.x - from.x) * blend,
          z: from.z + (target.z - from.z) * blend,
        });
      }
      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) draw(ctx, current, shown, camera?.current);
      frame = requestAnimationFrame(render);
    };
    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, [camera]);

  return (
    <canvas
      ref={canvasRef}
      width={WIDTH}
      height={HEIGHT}
      aria-label="Temple map"
      className={`rounded-xl border border-border object-contain ${className}`}
    />
  );
}
