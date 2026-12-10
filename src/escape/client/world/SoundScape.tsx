import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { ESCAPE_CONFIG as C } from "../../config";
import type { MatchView } from "../../match";
import { escapeAudio, hearingGain, stereoPan } from "../audio";
import type { CameraAngles, Shown } from "./shared";

/** Distance between footsteps while walking. Monsters take longer strides. */
const STRIDE = { survivor: 1.5, monster: 2.2 };

/** Plays footsteps for everyone who moves, placed left or right of you, and the heartbeat. */
export function SoundScape({
  viewRef,
  shown,
  angles,
}: {
  viewRef: RefObject<MatchView>;
  shown: RefObject<Map<string, Shown>>;
  angles: RefObject<CameraAngles>;
}) {
  const walked = useRef(new Map<string, number>());

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const view = viewRef.current;
    const map = shown.current;
    if (!view || !map) return;
    escapeAudio.heartbeat(dt, view.fear);

    const listener = state.camera.position;
    for (const [id, point] of map) {
      const player = view.players.find((p) => p.id === id);
      if (!player || player.hidden || player.status !== "active" || point.speed < 0.8) {
        walked.current.delete(id);
        continue;
      }
      const monster = player.role === "monster";
      const distance = (walked.current.get(id) ?? 0) + point.speed * dt;
      const stride = monster ? STRIDE.monster : STRIDE.survivor;
      if (distance < stride) {
        walked.current.set(id, distance);
        continue;
      }
      walked.current.set(id, distance - stride);
      const dx = point.x - listener.x;
      const dz = point.z - listener.z;
      const mine = id === view.you;
      const loudness = mine ? 0.5 : hearingGain(Math.hypot(dx, dz), monster ? C.TERROR_RANGE : 28);
      const running = point.speed > 4.6;
      escapeAudio.footstep(
        loudness * (running ? 1.4 : 1),
        mine ? 0 : stereoPan(dx, dz, angles.current.yaw),
        monster,
      );
    }
  });
  return null;
}
