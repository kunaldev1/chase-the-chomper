import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { reportSlow, useQuality } from "@/lib/quality";
import * as THREE from "three";
import { MonsterChaseEngine, getMonsterThreat } from "../sim/engine";
import {
  GAME_CONFIG,
  type CoinEntity,
  type GameSettings,
  type HudSnapshot,
  type ObstacleEntity,
  type PowerupEntity,
  type PowerupKind,
} from "../sim/types";
import { playSimulationEvents, soundEngine } from "../audio/sound";
import { getCameraShakeAmplitude } from "./camera";
import { createRuinStoneTexture, createTempleFloorTexture } from "./textures";
import { PlayerMesh } from "./PlayerMesh";
import { MonsterMesh } from "./MonsterMesh";
import { CaptureBurst } from "./CaptureBurst";

const POWERUP_COLORS: Record<PowerupKind, string> = {
  invincibility: "#f5c542",
  repellent: "#34d399",
  magnet: "#38bdf8",
  multiplier: "#fb923c",
  speedBoost: "#a855f7",
};

interface SceneContentProps {
  engine: MonsterChaseEngine;
  settings: GameSettings;
  onHudSync: (snapshot: HudSnapshot) => void;
  onReady: () => void;
}

function TempleTrack({
  engine,
  floorTex,
  wallTex,
}: {
  engine: MonsterChaseEngine;
  floorTex: THREE.CanvasTexture;
  wallTex: THREE.CanvasTexture;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const segLen = GAME_CONFIG.TRACK_SEGMENT_LENGTH;
  const count = GAME_CONFIG.TRACK_SEGMENT_COUNT;

  const segments = useMemo(() => Array.from({ length: count }, (_, i) => i), [count]);

  useFrame(() => {
    if (!groupRef.current) return;
    groupRef.current.position.z = engine.trackOffset;
  });

  return (
    <group ref={groupRef}>
      {segments.map((i) => {
        const z = -i * segLen + segLen;
        return (
          <group key={i} position={[0, 0, z]}>
            {/* Main temple stone floor */}
            <mesh receiveShadow position={[0, -0.25, 0]}>
              <boxGeometry args={[9.4, 0.5, segLen]} />
              <meshStandardMaterial map={floorTex} roughness={0.88} metalness={0.08} />
            </mesh>

            {/* Left & Right Ruin Parapet Walls */}
            <mesh receiveShadow castShadow position={[-5.1, 0.75, 0]}>
              <boxGeometry args={[0.9, 1.8, segLen]} />
              <meshStandardMaterial map={wallTex} roughness={0.92} />
            </mesh>
            <mesh receiveShadow castShadow position={[5.1, 0.75, 0]}>
              <boxGeometry args={[0.9, 1.8, segLen]} />
              <meshStandardMaterial map={wallTex} roughness={0.92} />
            </mesh>

            {/* Tall Temple Pillars + Flickering Torches */}
            {[-1, 1].map((side) => (
              <group key={side} position={[side * 5.2, 0, -segLen * 0.25]}>
                <mesh castShadow position={[0, 3.2, 0]}>
                  <boxGeometry args={[1.1, 6.4, 1.1]} />
                  <meshStandardMaterial map={wallTex} roughness={0.9} />
                </mesh>
                {/* Torch sconce */}
                <mesh position={[-side * 0.65, 3.2, 0]}>
                  <cylinderGeometry args={[0.08, 0.14, 0.7, 6]} />
                  <meshStandardMaterial color="#3b2b20" roughness={0.8} />
                </mesh>
                {/* Glowing flame */}
                <mesh position={[-side * 0.65, 3.7, 0]}>
                  <octahedronGeometry args={[0.24, 0]} />
                  <meshStandardMaterial
                    color="#ffb347"
                    emissive="#ff6b1a"
                    emissiveIntensity={3.0}
                  />
                </mesh>
                {i % 2 === 0 && (
                  <pointLight
                    color="#ff8a3d"
                    intensity={4.2}
                    distance={14}
                    position={[-side * 0.9, 3.7, 0]}
                  />
                )}
                {/* Overgrown jungle tree / canopy outside walls */}
                <mesh position={[side * 3.2, 4.2, -4]}>
                  <coneGeometry args={[2.6, 5.2, 7]} />
                  <meshStandardMaterial color="#132a20" roughness={0.95} />
                </mesh>
                <mesh position={[side * 3.2, 1.4, -4]}>
                  <cylinderGeometry args={[0.4, 0.55, 3.2, 6]} />
                  <meshStandardMaterial color="#2b211a" roughness={0.95} />
                </mesh>
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
}

/**
 * The engine moves entities every frame, but React only re-renders about 15 times a second.
 * Copying positions here keeps their on-screen motion in step with the frame rate.
 */
function Follow({
  entity,
  x,
  children,
}: {
  entity: { x?: number; y?: number; z: number; collected?: boolean };
  x?: number;
  children: ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  const place = (group: THREE.Group) => {
    group.position.set(x ?? entity.x ?? 0, entity.y ?? 0, entity.z);
    group.visible = !entity.collected;
  };
  useLayoutEffect(() => {
    if (ref.current) place(ref.current);
  });
  useFrame(() => {
    if (ref.current) place(ref.current);
  });
  return <group ref={ref}>{children}</group>;
}

function Spin({ phase, tilt, children }: { phase: number; tilt: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    ref.current?.rotation.set(tilt, state.clock.elapsedTime * 2.1 + phase, 0);
  });
  return <group ref={ref}>{children}</group>;
}

function ObstacleView({ obs }: { obs: ObstacleEntity }) {
  switch (obs.kind) {
    case "barrier":
      return (
        <group>
          <mesh castShadow position={[0, 1.1, 0]}>
            <boxGeometry args={[2.0, 2.2, 0.7]} />
            <meshStandardMaterial color="#4a4f55" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.25, 0]}>
            <boxGeometry args={[2.15, 0.22, 0.85]} />
            <meshStandardMaterial color="#8f5b3c" roughness={0.75} />
          </mesh>
        </group>
      );
    case "rock":
      return (
        <mesh castShadow position={[0, 0.65, 0]}>
          <dodecahedronGeometry args={[0.82, 0]} />
          <meshStandardMaterial color="#575d63" roughness={0.92} />
        </mesh>
      );
    case "log":
      return (
        <mesh castShadow position={[0, 0.42, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.38, 0.42, 2.2, 9]} />
          <meshStandardMaterial color="#4f3624" roughness={0.9} />
        </mesh>
      );
    case "gap":
      return (
        <group position={[0, 0.02, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.25, 3.1]} />
            <meshStandardMaterial color="#05070a" roughness={1} />
          </mesh>
          <mesh position={[0, 0.02, 1.55]}>
            <boxGeometry args={[2.25, 0.08, 0.18]} />
            <meshStandardMaterial color="#b45309" emissive="#92400e" emissiveIntensity={0.6} />
          </mesh>
        </group>
      );
    case "overhead":
      return (
        <group>
          {/* Side posts */}
          <mesh castShadow position={[-1.05, 1.55, 0]}>
            <boxGeometry args={[0.25, 3.1, 0.35]} />
            <meshStandardMaterial color="#3c4248" roughness={0.9} />
          </mesh>
          <mesh castShadow position={[1.05, 1.55, 0]}>
            <boxGeometry args={[0.25, 3.1, 0.35]} />
            <meshStandardMaterial color="#3c4248" roughness={0.9} />
          </mesh>
          {/* Low beam you must slide under */}
          <mesh castShadow position={[0, 2.05, 0]}>
            <boxGeometry args={[2.35, 1.25, 0.65]} />
            <meshStandardMaterial color="#5b4338" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.42, 0.34]}>
            <boxGeometry args={[2.2, 0.14, 0.08]} />
            <meshStandardMaterial color="#eab308" emissive="#ca8a04" emissiveIntensity={0.7} />
          </mesh>
        </group>
      );
    case "moving":
      return (
        <group position={[0, 0.95, 0]}>
          <mesh castShadow>
            <octahedronGeometry args={[0.92, 0]} />
            <meshStandardMaterial
              color="#7f1d1d"
              emissive="#dc2626"
              emissiveIntensity={0.95}
              roughness={0.4}
            />
          </mesh>
        </group>
      );
    case "fire":
      return (
        <group>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.85, 0.95, 0.3, 8]} />
            <meshStandardMaterial color="#2c2422" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <coneGeometry args={[0.62, 1.15, 7]} />
            <meshStandardMaterial color="#ff9922" emissive="#ff4500" emissiveIntensity={2.6} />
          </mesh>
        </group>
      );
  }
}

function DriftingEmbers() {
  const ref = useRef<THREE.Points>(null);
  const count = 90;
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = ((i * 37) % 18) - 9;
      arr[i * 3 + 1] = 0.6 + ((i * 19) % 55) * 0.1;
      arr[i * 3 + 2] = -((i * 29) % 90);
    }
    return arr;
  }, []);

  useFrame((_, dt) => {
    if (!ref.current) return;
    ref.current.position.z = (ref.current.position.z + dt * 4.5) % 25;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#fbbf24" size={0.14} transparent opacity={0.75} />
    </points>
  );
}

function SceneContent({ engine, settings, onHudSync, onReady }: SceneContentProps) {
  const { camera } = useThree();
  const { profile } = useQuality();
  const [, setRenderTick] = useState(0);
  const hudAccumRef = useRef(0);
  const readyFiredRef = useRef(false);

  const floorTex = useMemo(() => createTempleFloorTexture(), []);
  const wallTex = useMemo(() => createRuinStoneTexture(), []);

  useEffect(() => {
    return () => {
      floorTex.dispose();
      wallTex.dispose();
    };
  }, [floorTex, wallTex]);

  // Single master stepper: advances sim, audio, camera, and throttled HUD snapshots
  useFrame((_, rawDt) => {
    if (!readyFiredRef.current) {
      readyFiredRef.current = true;
      onReady();
    }

    const dt = Math.min(rawDt, 0.05);
    const events = engine.step(dt);

    playSimulationEvents(events);

    if (engine.phase === "playing") {
      soundEngine.updatePursuitAudio(
        dt,
        getMonsterThreat(engine.monsterDistance),
        engine.monsterDistance,
      );
    } else {
      soundEngine.resetPursuit();
    }

    // One scale covers collision, proximity, and capture shake; follow motion is unchanged.
    const rawShake =
      engine.phase === "playing" || engine.phase === "capturing" ? engine.cameraShake : 0;
    const shake = getCameraShakeAmplitude(rawShake, settings.reduceShake);
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * 0.6 : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake * 0.45 : 0;
    // While the monster strikes, the camera swings to the side and low, punches in on impact and tilts.
    const capturing = engine.phase === "capturing" || engine.phase === "gameover";
    const strike = capturing ? Math.min(1, engine.captureTimer / GAME_CONFIG.CAPTURE_DURATION) : 0;
    const swing = settings.reduceJumpscare ? 0.35 : 1;
    const ease = strike * strike * (3 - 2 * strike);
    const impact = capturing ? Math.max(0, 1 - Math.abs(strike - 0.38) / 0.22) * swing : 0;
    const targetCamX = engine.playerX * 0.55 + sx + ease * 2.2 * swing;
    const targetCamY = (capturing ? 4.35 - ease * 1.9 * swing : 4.35) + engine.playerY * 0.35 + sy;
    const targetCamZ = capturing ? 7.6 - ease * 3.4 * swing : 7.6;
    const targetFov = 56 - impact * 9;

    camera.position.x += (targetCamX - camera.position.x) * (1 - Math.exp(-8 * dt));
    camera.position.y += (targetCamY - camera.position.y) * (1 - Math.exp(-8 * dt));
    camera.position.z += (targetCamZ - camera.position.z) * (1 - Math.exp(-6 * dt));
    // Look from the runner towards the monster as it closes in.
    const lookZ = -9 + ease * 9.5;
    camera.lookAt(engine.playerX * 0.35, 1.35 + engine.playerY * 0.2 - ease * 0.3, lookZ);
    if (capturing) camera.rotateZ(ease * 0.12 * swing);
    const perspective = camera as THREE.PerspectiveCamera;
    if (Math.abs(perspective.fov - targetFov) > 0.05) {
      perspective.fov += (targetFov - perspective.fov) * (1 - Math.exp(-14 * dt));
      perspective.updateProjectionMatrix();
    }

    // Sync entity list & HUD at ~15Hz (keeps React light while entities move smoothly)
    hudAccumRef.current += dt;
    if (hudAccumRef.current >= 0.065) {
      hudAccumRef.current = 0;
      onHudSync(engine.getHudSnapshot());
      setRenderTick((t) => (t + 1) & 0xffff);
    }
  });

  // Snapshot arrays for rendering
  const obstacles: ObstacleEntity[] = engine.obstacles;
  const coins: CoinEntity[] = engine.coinEntities;
  const powerups: PowerupEntity[] = engine.powerupEntities;

  return (
    <>
      <color attach="background" args={["#0b111c"]} />
      <fogExp2 attach="fog" args={["#0b111c", 0.017]} />

      {/* Local IBL Environment (no external CDN HDR) */}
      {profile.environment && (
        <Environment>
          <Lightformer
            intensity={1.8}
            color="#93c5fd"
            position={[0, 12, -10]}
            scale={[24, 12, 1]}
          />
          <Lightformer
            intensity={1.1}
            color="#f59e0b"
            position={[-8, 3, -5]}
            rotation-y={Math.PI / 2}
            scale={[16, 4, 1]}
          />
          <Lightformer
            intensity={1.1}
            color="#f59e0b"
            position={[8, 3, -5]}
            rotation-y={-Math.PI / 2}
            scale={[16, 4, 1]}
          />
        </Environment>
      )}

      {/* Moonlight + subtle ambient fill */}
      <ambientLight intensity={0.45} color="#7c96b8" />
      <directionalLight
        castShadow={profile.shadows}
        position={[10, 18, 8]}
        intensity={1.55}
        color="#b8d4f4"
        shadow-mapSize-width={profile.shadowMap}
        shadow-mapSize-height={profile.shadowMap}
      />

      {/* Glowing Moon in the night sky */}
      <mesh position={[14, 24, -85]}>
        <sphereGeometry args={[4.5, 16, 16]} />
        <meshBasicMaterial color="#dbeafe" />
      </mesh>

      <TempleTrack engine={engine} floorTex={floorTex} wallTex={wallTex} />
      <PlayerMesh engine={engine} />
      <MonsterMesh engine={engine} reduceJumpscare={settings.reduceJumpscare} />
      <CaptureBurst engine={engine} reduceJumpscare={settings.reduceJumpscare} />
      <DriftingEmbers />

      {/* Obstacles */}
      {obstacles.map((obs) => (
        <Follow key={obs.id} entity={obs}>
          <ObstacleView obs={obs} />
        </Follow>
      ))}

      {/* Coins */}
      {coins.map((c) => (
        <Follow key={c.id} entity={c}>
          <Spin phase={c.id * 0.3} tilt={0}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.38, 0.38, 0.1, 12]} />
              <meshStandardMaterial
                color="#fbbf24"
                emissive="#d97706"
                emissiveIntensity={0.85}
                metalness={0.75}
                roughness={0.25}
              />
            </mesh>
          </Spin>
        </Follow>
      ))}

      {/* Power-ups */}
      {powerups.map((p) => {
        const col = POWERUP_COLORS[p.kind];
        return (
          <Follow key={p.id} entity={p} x={p.lane * GAME_CONFIG.LANE_WIDTH}>
            <Spin phase={p.id} tilt={0.5}>
              <mesh>
                <octahedronGeometry args={[0.52, 0]} />
                <meshStandardMaterial
                  color={col}
                  emissive={col}
                  emissiveIntensity={1.6}
                  roughness={0.2}
                />
              </mesh>
            </Spin>
          </Follow>
        );
      })}
    </>
  );
}

export interface WorldSceneProps {
  engine: MonsterChaseEngine;
  settings: GameSettings;
  onHudSync: (snapshot: HudSnapshot) => void;
  onReady: () => void;
}

export function WorldScene({ engine, settings, onHudSync, onReady }: WorldSceneProps) {
  // Quality starts from the saved choice (or a guess for this device) and Auto lowers it if the game stutters.
  const { level, profile } = useQuality();

  return (
    <Canvas
      key={level}
      shadows={profile.shadows}
      dpr={profile.dpr}
      camera={{ position: [0, 4.35, 7.6], fov: 56, near: 0.2, far: 160 }}
      gl={{ antialias: profile.antialias, powerPreference: "high-performance" }}
      className="h-full w-full"
    >
      <PerformanceMonitor onDecline={reportSlow} />
      <SceneContent engine={engine} settings={settings} onHudSync={onHudSync} onReady={onReady} />
    </Canvas>
  );
}
