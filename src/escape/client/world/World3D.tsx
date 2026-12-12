import { useEffect, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { PerformanceMonitor } from "@react-three/drei";
import { reportSlow, useQuality } from "@/lib/quality";
import { CUTSCENE, TEMPLE_MAP } from "../../config";
import type { MatchView } from "../../match";
import { Figure } from "./Figures";
import { CutsceneFx, ThrowEffects, Traps } from "./Effects";
import { Gate, Mechanisms } from "./Objectives";
import { Bushes, SolidProps, Torches } from "./Props";
import { FOV_LIMITS, PITCH_LIMITS, type CameraAngles, type Shown } from "./shared";
import { SoundScape } from "./SoundScape";
import { Chests, Doors, Walls } from "./Structures";
import { Sky } from "./Sky";
import { Terrain } from "./Terrain";

const EYE_HEIGHT = { survivor: 1.65, monster: 2.15, hidden: 0.95, downed: 0.45 };

/** Sees through your character's eyes. Rotation comes from dragging; zoom changes the field of view. */
function FirstPersonCamera({
  viewRef,
  shown,
  angles,
}: {
  viewRef: RefObject<MatchView>;
  shown: RefObject<Map<string, Shown>>;
  angles: RefObject<CameraAngles>;
}) {
  const eye = useRef<number>(EYE_HEIGHT.survivor);
  const walk = useRef(0);
  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const view = viewRef.current;
    const map = shown.current;
    if (!view || !map) return;
    const camera = state.camera as THREE.PerspectiveCamera;

    // The ending scene: a film camera with three shots: a side-on chase, a push in at the catch,
    // and a low, shaking close-up as the axe falls.
    if (view.cutscene) {
      const victim = map.get(view.cutscene.victimId ?? "");
      const monsterId = view.players.find((p) => p.role === "monster")?.id ?? "";
      const monster = map.get(monsterId);
      if (victim && monster) {
        const t = view.cutscene.t;
        const mid = { x: (victim.x + monster.x) / 2, z: (victim.z + monster.z) / 2 };
        let goal: THREE.Vector3;
        let look: THREE.Vector3;
        let fov = 55;
        if (t < CUTSCENE.catchAt) {
          goal = new THREE.Vector3(victim.x + 10, 2.2, mid.z + 2);
          look = new THREE.Vector3(victim.x, 1.4, mid.z);
        } else if (t < CUTSCENE.slamAt) {
          const push = Math.min(1, (t - CUTSCENE.catchAt) / 1.2);
          goal = new THREE.Vector3(
            victim.x + 6 - push * 2.6,
            1.1 - push * 0.3,
            victim.z - 3 - push,
          );
          look = new THREE.Vector3(victim.x, 1.5 + push * 1.2, victim.z - 1);
          fov = 55 - push * 12;
        } else {
          goal = new THREE.Vector3(victim.x + 3.4, 0.7, victim.z - 4);
          look = new THREE.Vector3(victim.x, 2.2, victim.z - 1);
          fov = 40;
        }
        const follow = 1 - Math.exp(-5 * dt);
        if (t < 0.05) camera.position.copy(goal);
        else camera.position.lerp(goal, follow);
        // Shake while the monster roars and hard when the axe lands.
        const roar = t > CUTSCENE.catchAt && t < CUTSCENE.roarUntil ? 0.08 : 0;
        const slam = t >= CUTSCENE.slamAt ? Math.max(0, 0.5 - (t - CUTSCENE.slamAt)) * 0.9 : 0;
        const shake = roar + slam;
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
        camera.lookAt(look);
        if (Math.abs(camera.fov - fov) > 0.01) {
          camera.fov += (fov - camera.fov) * (1 - Math.exp(-6 * dt));
          camera.updateProjectionMatrix();
        }
      }
      return;
    }

    // If you are out of the match, watch through someone else's eyes.
    const mine = map.get(view.you);
    const point = mine ?? map.values().next().value;
    if (!point) return;
    const player = view.players.find((p) => p.id === view.you);
    const goal =
      player?.status === "downed"
        ? EYE_HEIGHT.downed
        : player?.hidden
          ? EYE_HEIGHT.hidden
          : player?.role === "monster"
            ? EYE_HEIGHT.monster
            : EYE_HEIGHT.survivor;
    eye.current += (goal - eye.current) * (1 - Math.exp(-8 * dt));
    walk.current += point.speed * dt * 3.4;
    const bob = Math.sin(walk.current) * Math.min(1, point.speed / 4) * 0.05;

    camera.position.set(point.x, eye.current + bob, point.z);
    camera.rotation.order = "YXZ";
    const pitch = Math.min(PITCH_LIMITS.max, Math.max(PITCH_LIMITS.min, angles.current.pitch));
    // When the monster is near, the view trembles, harder the closer it gets.
    const shake = Math.max(0, view.fear - 0.2) * 0.07;
    camera.rotation.set(
      pitch + (Math.random() - 0.5) * shake,
      angles.current.yaw + (Math.random() - 0.5) * shake,
      player?.status === "downed" ? 0.25 : (Math.random() - 0.5) * shake * 0.6,
    );
    const fov = Math.min(FOV_LIMITS.max, Math.max(FOV_LIMITS.min, angles.current.fov));
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-12 * dt));
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

/** Moonlight that travels with the camera, so shadows stay sharp wherever you are on the big map. */
function MoonLight({ blend }: { blend: RefObject<number> }) {
  const { profile } = useQuality();
  const light = useRef<THREE.DirectionalLight>(null);
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    const current = light.current;
    if (!current) return;
    scene.add(current.target);
    return () => {
      scene.remove(current.target);
    };
  }, [scene]);
  const tint = useRef(new THREE.Color());
  useFrame(({ camera }) => {
    const current = light.current;
    if (!current) return;
    current.color.set("#bcd2ff").lerp(tint.current.set("#ff4a2a"), blend.current);
    current.target.position.set(camera.position.x, 0, camera.position.z);
    current.position.set(camera.position.x - 16, 28, camera.position.z - 10);
  });
  const size = profile.shadowMap;
  return (
    <directionalLight
      ref={light}
      castShadow={profile.shadows}
      intensity={1.5}
      color="#bcd2ff"
      shadow-mapSize={[size, size]}
      shadow-camera-left={-26}
      shadow-camera-right={26}
      shadow-camera-top={26}
      shadow-camera-bottom={-26}
      shadow-camera-near={1}
      shadow-camera-far={90}
      shadow-bias={-0.0004}
    />
  );
}

export function World3D({ view, angles }: { view: MatchView; angles: RefObject<CameraAngles> }) {
  const viewRef = useRef(view);
  viewRef.current = view;
  const shown = useRef(new Map<string, Shown>());
  const { level, profile } = useQuality();
  const doomBlend = useRef(0);

  return (
    <Canvas
      // A new level rebuilds the canvas, because shadows and anti-aliasing are fixed when it is created.
      key={level}
      shadows={profile.shadows}
      dpr={profile.dpr}
      camera={{ position: [0, 1.65, 31], fov: 70, near: 0.1, far: 260 }}
      gl={{ antialias: profile.antialias, powerPreference: "high-performance" }}
      className="h-full w-full"
    >
      <PerformanceMonitor onDecline={reportSlow} />
      <Sky viewRef={viewRef} blend={doomBlend} />
      <MoonLight blend={doomBlend} />

      <Terrain />
      <SolidProps />
      <Bushes viewRef={viewRef} shown={shown} />
      <Walls />
      <Doors viewRef={viewRef} />
      <Chests viewRef={viewRef} />
      <ThrowEffects viewRef={viewRef} />
      <Traps viewRef={viewRef} />
      <CutsceneFx viewRef={viewRef} shown={shown} />
      <Torches viewRef={viewRef} />
      <Mechanisms viewRef={viewRef} />
      <Gate viewRef={viewRef} />
      {view.players.map((player, index) => (
        <Figure key={player.id} id={player.id} index={index} viewRef={viewRef} shown={shown} />
      ))}
      <FirstPersonCamera viewRef={viewRef} shown={shown} angles={angles} />
      <SoundScape viewRef={viewRef} shown={shown} angles={angles} />
    </Canvas>
  );
}
