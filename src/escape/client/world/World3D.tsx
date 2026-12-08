import { useEffect, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type * as THREE from "three";
import { PerformanceMonitor, Stars } from "@react-three/drei";
import type { MatchView } from "../../match";
import { Figure } from "./Figures";
import { ThrowEffects } from "./Effects";
import { Gate, Mechanisms } from "./Objectives";
import { Bushes, SolidProps, Torches } from "./Props";
import { FOV_LIMITS, PITCH_LIMITS, type CameraAngles, type Shown } from "./shared";
import { SoundScape } from "./SoundScape";
import { Chests, Doors, Walls } from "./Structures";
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

    const camera = state.camera as THREE.PerspectiveCamera;
    camera.position.set(point.x, eye.current + bob, point.z);
    camera.rotation.order = "YXZ";
    const pitch = Math.min(PITCH_LIMITS.max, Math.max(PITCH_LIMITS.min, angles.current.pitch));
    // When the monster is near, the view trembles and the fog turns red.
    const fear = view.fear;
    const shake = Math.max(0, fear - 0.45) * 0.02;
    camera.rotation.set(
      pitch + (Math.random() - 0.5) * shake,
      angles.current.yaw + (Math.random() - 0.5) * shake,
      player?.status === "downed" ? 0.25 : 0,
    );
    const fog = state.scene.fog as THREE.Fog | null;
    if (fog)
      fog.color.setRGB(0.043 + fear * 0.3, 0.078 * (1 - fear * 0.7), 0.133 * (1 - fear * 0.7));
    const fov = Math.min(FOV_LIMITS.max, Math.max(FOV_LIMITS.min, angles.current.fov));
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-12 * dt));
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

/** Moonlight that travels with the camera, so shadows stay sharp wherever you are on the big map. */
function MoonLight({ lowResolution }: { lowResolution: boolean }) {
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
  useFrame(({ camera }) => {
    const current = light.current;
    if (!current) return;
    current.target.position.set(camera.position.x, 0, camera.position.z);
    current.position.set(camera.position.x - 16, 28, camera.position.z - 10);
  });
  const size = lowResolution ? 512 : 1024;
  return (
    <directionalLight
      ref={light}
      castShadow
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
  const [lowResolution, setLowResolution] = useState(false);

  return (
    <Canvas
      shadows
      dpr={lowResolution ? 1 : [1, 1.5]}
      camera={{ position: [0, 1.65, 19], fov: 70, near: 0.1, far: 220 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      className="h-full w-full"
    >
      <PerformanceMonitor onDecline={() => setLowResolution(true)} />
      <color attach="background" args={["#070d17"]} />
      <fog attach="fog" args={["#0b1422", 14, 75]} />
      <hemisphereLight args={["#8fb0d8", "#243a25", 0.75]} />
      <MoonLight lowResolution={lowResolution} />
      <Stars radius={110} depth={30} count={1400} factor={4} fade />
      <mesh position={[-40, 45, -95]}>
        <sphereGeometry args={[5, 24, 24]} />
        <meshBasicMaterial color="#e8f0ff" fog={false} />
      </mesh>

      <Terrain />
      <SolidProps />
      <Bushes viewRef={viewRef} shown={shown} />
      <Walls />
      <Doors viewRef={viewRef} />
      <Chests viewRef={viewRef} />
      <ThrowEffects viewRef={viewRef} />
      <Torches />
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
