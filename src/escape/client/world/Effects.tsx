import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { ESCAPE_CONFIG as C } from "../../config";
import type { MatchView } from "../../match";

const POOL = 8;
const FLIGHT_SECONDS = 0.6;

/** Thrown stones flying through the air, and the ripple where they land. */
export function ThrowEffects({ viewRef }: { viewRef: RefObject<MatchView> }) {
  const stones = useRef<Array<THREE.Mesh | null>>([]);
  const rings = useRef<Array<THREE.Mesh | null>>([]);

  useFrame(() => {
    const noises = viewRef.current?.noises ?? [];
    for (let i = 0; i < POOL; i += 1) {
      const noise = noises[i];
      const stone = stones.current[i];
      const ring = rings.current[i];
      if (!stone || !ring) continue;

      if (!noise) {
        stone.visible = false;
        ring.visible = false;
        continue;
      }

      const from = noise.from;
      const flying = from !== null && noise.age < FLIGHT_SECONDS;
      stone.visible = flying;
      if (from !== null && flying) {
        const t = noise.age / FLIGHT_SECONDS;
        stone.position.set(
          from.x + (noise.x - from.x) * t,
          1.5 * (1 - t) + 3.2 * t * (1 - t),
          from.z + (noise.z - from.z) * t,
        );
      }

      const landed = from === null || noise.age >= FLIGHT_SECONDS;
      ring.visible = landed;
      if (landed) {
        const since = from === null ? noise.age : noise.age - FLIGHT_SECONDS;
        const life = Math.max(0, 1 - since / (C.NOISE_SECONDS - 1));
        ring.position.set(noise.x, 0.08, noise.z);
        ring.scale.setScalar(0.4 + since * 3.2);
        const material = ring.material as THREE.MeshBasicMaterial;
        material.opacity = life * 0.6;
        material.color.set(noise.hit ? "#f87171" : "#fde68a");
      }
    }
  });

  return (
    <>
      {Array.from({ length: POOL }, (_, i) => (
        <group key={i}>
          <mesh
            ref={(el) => {
              stones.current[i] = el;
            }}
            visible={false}
          >
            <dodecahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial color="#8d9490" roughness={1} flatShading />
          </mesh>
          <mesh
            ref={(el) => {
              rings.current[i] = el;
            }}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}
          >
            <ringGeometry args={[0.85, 1, 40]} />
            <meshBasicMaterial transparent opacity={0.5} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}
