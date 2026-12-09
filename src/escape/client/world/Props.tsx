import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { COLLIDERS, HIDING_SPOTS, HOUSE_CENTRES, TEMPLE_MAP, type Collider } from "../../config";
import type { MatchView } from "../../match";
import { seededRandom } from "./random";
import type { Shown } from "./shared";

const STONE = "#8d9490";

function Pillar({ at, broken }: { at: Collider; broken: boolean }) {
  const height = broken ? 2.4 : 4.4;
  return (
    <group position={[at.x, 0, at.z]}>
      <mesh castShadow receiveShadow position={[0, 0.25, 0]}>
        <boxGeometry args={[2, 0.5, 2]} />
        <meshStandardMaterial color={STONE} roughness={0.95} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 0.5 + height / 2, 0]}>
        <cylinderGeometry args={[0.7, 0.8, height, 10]} />
        <meshStandardMaterial color="#9aa09b" roughness={0.9} />
      </mesh>
      {!broken && (
        <mesh castShadow position={[0, height + 0.8, 0]}>
          <boxGeometry args={[1.9, 0.5, 1.9]} />
          <meshStandardMaterial color={STONE} roughness={0.95} />
        </mesh>
      )}
      <mesh position={[0, 0.5 + height * 0.35, 0]} scale={[1.05, 0.5, 1.05]}>
        <cylinderGeometry args={[0.72, 0.82, height * 0.6, 10]} />
        <meshStandardMaterial color="#35602f" roughness={1} transparent opacity={0.55} />
      </mesh>
    </group>
  );
}

function Rock({ at, seed }: { at: Collider; seed: number }) {
  const random = seededRandom(seed);
  return (
    <group position={[at.x, 0, at.z]} rotation={[0, random() * 6, 0]}>
      <mesh
        castShadow
        receiveShadow
        position={[0, at.r * 0.6, 0]}
        scale={[at.r, at.r * 0.85, at.r]}
      >
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#6f7672" roughness={1} flatShading />
      </mesh>
      <mesh position={[0, at.r * 1.15, 0]} scale={[at.r * 0.75, at.r * 0.25, at.r * 0.75]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#3e6b36" roughness={1} flatShading />
      </mesh>
    </group>
  );
}

function Altar({ at }: { at: Collider }) {
  const gem = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!gem.current) return;
    gem.current.rotation.y = state.clock.elapsedTime * 1.2;
    gem.current.position.y = 1.9 + Math.sin(state.clock.elapsedTime * 1.8) * 0.1;
  });
  return (
    <group position={[at.x, 0, at.z]}>
      <mesh castShadow receiveShadow position={[0, 0.25, 0]}>
        <cylinderGeometry args={[1.6, 1.7, 0.5, 8]} />
        <meshStandardMaterial color={STONE} roughness={0.95} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 0.75, 0]}>
        <cylinderGeometry args={[1.1, 1.3, 0.5, 8]} />
        <meshStandardMaterial color="#9aa09b" roughness={0.9} />
      </mesh>
      <mesh ref={gem} position={[0, 1.9, 0]}>
        <octahedronGeometry args={[0.4, 0]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.5} />
      </mesh>
    </group>
  );
}

function SolidTree({ at, seed }: { at: Collider; seed: number }) {
  const random = seededRandom(seed);
  const size = 1.1 + random() * 0.5;
  return (
    <group position={[at.x, 0, at.z]} rotation={[0, random() * 6, 0]} scale={size}>
      <mesh castShadow receiveShadow position={[0, 1.7, 0]}>
        <cylinderGeometry args={[0.3, 0.5, 3.4, 7]} />
        <meshStandardMaterial color="#3b2a1c" roughness={1} flatShading />
      </mesh>
      <mesh castShadow position={[0, 4.4, 0]}>
        <coneGeometry args={[2, 3.8, 7]} />
        <meshStandardMaterial color="#1f4a2a" roughness={1} flatShading />
      </mesh>
      <mesh castShadow position={[0, 6.2, 0]}>
        <coneGeometry args={[1.5, 3, 7]} />
        <meshStandardMaterial color="#235230" roughness={1} flatShading />
      </mesh>
    </group>
  );
}

export function SolidProps() {
  return (
    <>
      {COLLIDERS.map((c, i) =>
        c.kind === "pillar" ? (
          <Pillar key={i} at={c} broken={i % 2 === 1} />
        ) : c.kind === "altar" ? (
          <Altar key={i} at={c} />
        ) : c.kind === "tree" ? (
          <SolidTree key={i} at={c} seed={i + 11} />
        ) : (
          <Rock key={i} at={c} seed={i + 3} />
        ),
      )}
    </>
  );
}

const LEAVES = [
  [0, 0.6, 0, 1.0],
  [0.7, 0.5, 0.2, 0.75],
  [-0.7, 0.5, -0.1, 0.8],
  [0.2, 0.55, 0.7, 0.75],
  [-0.2, 0.5, -0.7, 0.75],
  [0.5, 0.9, -0.4, 0.55],
  [-0.4, 0.95, 0.4, 0.55],
] as const;

/** A bush players can hide in. It rustles when someone moves close to it. */
function Bush({
  at,
  viewRef,
  shown,
}: {
  at: { x: number; z: number };
  viewRef: RefObject<MatchView>;
  shown: RefObject<Map<string, Shown>>;
}) {
  const group = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!group.current || !viewRef.current || !shown.current) return;
    let rustle = 0;
    for (const player of viewRef.current.players) {
      const point = shown.current.get(player.id);
      if (!point || player.hidden) continue;
      const near = Math.hypot(point.x - at.x, point.z - at.z) < 1.8;
      if (near) rustle = Math.max(rustle, Math.min(1, point.speed / 4));
    }
    const t = state.clock.elapsedTime;
    group.current.rotation.z = Math.sin(t * 18) * 0.06 * rustle;
    group.current.scale.y = 1 + Math.sin(t * 14) * 0.05 * rustle;
  });
  return (
    <group ref={group} position={[at.x, 0, at.z]}>
      {LEAVES.map(([x, y, z, r], i) => (
        <mesh key={i} castShadow position={[x, y, z]} scale={r * 1.25}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={i % 2 ? "#2f6b2c" : "#3b7d33"} roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  );
}

export function Bushes({
  viewRef,
  shown,
}: {
  viewRef: RefObject<MatchView>;
  shown: RefObject<Map<string, Shown>>;
}) {
  return (
    <>
      {HIDING_SPOTS.map((spot) => (
        <Bush key={`${spot.x},${spot.z}`} at={spot} viewRef={viewRef} shown={shown} />
      ))}
    </>
  );
}

const TORCHES: ReadonlyArray<{ x: number; z: number }> = [
  { x: -3.6, z: TEMPLE_MAP.gate.z - 1.5 },
  { x: 3.6, z: TEMPLE_MAP.gate.z - 1.5 },
  { x: -5, z: TEMPLE_MAP.survivorSpawn.z - 2 },
  { x: 5, z: TEMPLE_MAP.survivorSpawn.z - 2 },
  { x: -5, z: TEMPLE_MAP.monsterSpawn.z + 2 },
  { x: 5, z: TEMPLE_MAP.monsterSpawn.z + 2 },
  { x: -15, z: 3 },
  { x: 15, z: 3 },
  { x: -15, z: -11 },
  { x: 15, z: -11 },
  ...TEMPLE_MAP.mechanisms.flatMap((m) => [
    { x: m.x - 3.5, z: m.z + 3.5 },
    { x: m.x + 3.5, z: m.z + 3.5 },
  ]),
  // One beside each building door.
  ...HOUSE_CENTRES.map((c) => ({ x: c.x + 2.4, z: c.z + 4.2 })),
];
/** Real light is expensive, so only a few lights exist and they move to the torches nearest to you. */
const LIGHT_COUNT = 4;

export function Torches() {
  const flames = useRef<Array<THREE.Mesh | null>>([]);
  const lights = useRef<Array<THREE.PointLight | null>>([]);
  const offsets = useMemo(() => TORCHES.map((_, i) => i * 1.7), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const flicker = (i: number) =>
      0.85 + Math.sin(t * 11 + offsets[i]!) * 0.1 + Math.sin(t * 23 + i) * 0.05;
    TORCHES.forEach((_, i) => {
      const f = flicker(i);
      flames.current[i]?.scale.set(f, 0.9 + f * 0.3, f);
    });
    const { x, z } = state.camera.position;
    const nearest = TORCHES.map((torch, i) => ({ i, d: Math.hypot(torch.x - x, torch.z - z) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, LIGHT_COUNT);
    nearest.forEach(({ i }, slot) => {
      const light = lights.current[slot];
      if (!light) return;
      light.position.set(TORCHES[i]!.x, 2.4, TORCHES[i]!.z);
      light.intensity = 14 * flicker(i);
    });
  });

  return (
    <>
      {TORCHES.map((torch, i) => (
        <group key={i} position={[torch.x, 0, torch.z]}>
          <mesh castShadow position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.08, 0.12, 1.8, 6]} />
            <meshStandardMaterial color="#4a3426" roughness={1} />
          </mesh>
          <mesh position={[0, 1.85, 0]}>
            <cylinderGeometry args={[0.28, 0.14, 0.25, 8]} />
            <meshStandardMaterial color="#2a2a2a" roughness={0.8} />
          </mesh>
          <mesh
            ref={(el) => {
              flames.current[i] = el;
            }}
            position={[0, 2.2, 0]}
          >
            <coneGeometry args={[0.2, 0.6, 7]} />
            <meshStandardMaterial color="#ffb347" emissive="#ff7a1a" emissiveIntensity={2.5} />
          </mesh>
        </group>
      ))}
      {Array.from({ length: LIGHT_COUNT }, (_, slot) => (
        <pointLight
          key={slot}
          ref={(el) => {
            lights.current[slot] = el;
          }}
          color="#ff9a3c"
          distance={16}
          decay={2}
          intensity={0}
        />
      ))}
    </>
  );
}
