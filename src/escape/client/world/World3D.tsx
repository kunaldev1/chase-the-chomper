import { useRef, useState, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { PerformanceMonitor, Stars } from "@react-three/drei";
import type { MatchView } from "../../match";
import { Figure } from "./Figures";
import { Gate, Mechanisms } from "./Objectives";
import { Bushes, SolidProps, Torches } from "./Props";
import { PITCH_LIMITS, type CameraAngles, type Shown } from "./shared";
import { Terrain } from "./Terrain";

const CAMERA_DISTANCE = 12;

/** Orbits around your player. Drag to turn it; movement keys follow where it faces. */
function ChaseCamera({
  viewRef,
  shown,
  angles,
}: {
  viewRef: RefObject<MatchView>;
  shown: RefObject<Map<string, Shown>>;
  angles: RefObject<CameraAngles>;
}) {
  const ready = useRef(false);
  useFrame((state, dt) => {
    const me = viewRef.current ? shown.current?.get(viewRef.current.you) : undefined;
    if (!me) return;
    const { yaw } = angles.current;
    const pitch = Math.min(PITCH_LIMITS.max, Math.max(PITCH_LIMITS.min, angles.current.pitch));
    const reach = Math.cos(pitch) * CAMERA_DISTANCE;
    const goalX = me.x + Math.sin(yaw) * reach;
    const goalY = Math.sin(pitch) * CAMERA_DISTANCE;
    const goalZ = me.z + Math.cos(yaw) * reach;
    const blend = ready.current ? 1 - Math.exp(-9 * Math.min(dt, 0.1)) : 1;
    ready.current = true;
    const camera = state.camera;
    camera.position.x += (goalX - camera.position.x) * blend;
    camera.position.y += (goalY - camera.position.y) * blend;
    camera.position.z += (goalZ - camera.position.z) * blend;
    // Look a little ahead of the player so they sit lower on the screen.
    camera.lookAt(me.x - Math.sin(yaw) * 3, 0.8, me.z - Math.cos(yaw) * 3);
  });
  return null;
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
      camera={{ position: [0, 9.5, 21], fov: 52, near: 0.3, far: 200 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      className="h-full w-full"
    >
      <PerformanceMonitor onDecline={() => setLowResolution(true)} />
      <color attach="background" args={["#070d17"]} />
      <fog attach="fog" args={["#0b1422", 25, 85]} />
      <hemisphereLight args={["#8fb0d8", "#243a25", 0.75]} />
      <directionalLight
        castShadow
        position={[-16, 28, -10]}
        intensity={1.5}
        color="#bcd2ff"
        shadow-mapSize={[lowResolution ? 512 : 1024, lowResolution ? 512 : 1024]}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-bias={-0.0004}
      />
      <Stars radius={110} depth={30} count={1400} factor={4} fade />
      <mesh position={[-40, 45, -95]}>
        <sphereGeometry args={[5, 24, 24]} />
        <meshBasicMaterial color="#e8f0ff" fog={false} />
      </mesh>

      <Terrain />
      <SolidProps />
      <Bushes viewRef={viewRef} shown={shown} />
      <Torches />
      <Mechanisms viewRef={viewRef} />
      <Gate viewRef={viewRef} />
      {view.players.map((player, index) => (
        <Figure key={player.id} id={player.id} index={index} viewRef={viewRef} shown={shown} />
      ))}
      <ChaseCamera viewRef={viewRef} shown={shown} angles={angles} />
    </Canvas>
  );
}
