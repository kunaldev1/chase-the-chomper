import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CUTSCENE, ESCAPE_CONFIG as C } from "../../config";
import type { MatchView } from "../../match";
import type { Shown } from "./shared";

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

const TRAP_POOL = 8;

/** Steel-jaw traps. Survivors only see the ones close to them; the monster sees its own. */
export function Traps({ viewRef }: { viewRef: RefObject<MatchView> }) {
  const group = useRef<Array<THREE.Group | null>>([]);
  useFrame(() => {
    const traps = viewRef.current?.traps ?? [];
    for (let i = 0; i < TRAP_POOL; i += 1) {
      const node = group.current[i];
      if (!node) continue;
      const trap = traps[i];
      node.visible = !!trap;
      if (trap) node.position.set(trap.x, 0.05, trap.z);
    }
  });
  return (
    <>
      {Array.from({ length: TRAP_POOL }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            group.current[i] = el;
          }}
          visible={false}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.3, 0.55, 14]} />
            <meshStandardMaterial color="#4b5563" metalness={0.7} roughness={0.4} />
          </mesh>
          {Array.from({ length: 8 }, (_, k) => (
            <mesh
              key={k}
              position={[
                Math.cos((k / 8) * Math.PI * 2) * 0.42,
                0.1,
                Math.sin((k / 8) * Math.PI * 2) * 0.42,
              ]}
            >
              <coneGeometry args={[0.05, 0.22, 4]} />
              <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

const DUST = 28;
const DEBRIS = 36;

/**
 * Effects for the ending: dust kicked up behind the runner and the monster, and when the axe
 * lands a burst of debris, a shockwave ring and a red flash of light.
 */
export function CutsceneFx({
  viewRef,
  shown,
}: {
  viewRef: RefObject<MatchView>;
  shown: RefObject<Map<string, Shown>>;
}) {
  const dust = useRef<Array<THREE.Mesh | null>>([]);
  const debris = useRef<Array<THREE.Mesh | null>>([]);
  const ring = useRef<THREE.Mesh>(null);
  const flash = useRef<THREE.PointLight>(null);
  const life = useRef(new Float32Array(DUST));
  const velocity = useRef(Array.from({ length: DEBRIS }, () => new THREE.Vector3()));
  const burst = useRef(-1);
  const next = useRef(0);
  const clock = useRef(0);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const view = viewRef.current;
    const t = view?.cutscene?.t ?? -1;
    const victim = shown.current?.get(view?.cutscene?.victimId ?? "");
    const monster = shown.current?.get(view?.players.find((p) => p.role === "monster")?.id ?? "");

    // Dust puffs behind both runners until the catch.
    clock.current += dt;
    if (t >= 0 && t < CUTSCENE.catchAt + 0.4 && clock.current > 0.045) {
      clock.current = 0;
      for (const who of [victim, monster]) {
        if (!who) continue;
        const i = next.current++ % DUST;
        const puff = dust.current[i];
        if (!puff) continue;
        puff.position.set(who.x + (Math.random() - 0.5) * 0.6, 0.15, who.z - 0.6);
        life.current[i] = 1;
      }
    }
    dust.current.forEach((puff, i) => {
      if (!puff) return;
      life.current[i] = Math.max(0, life.current[i]! - dt * 1.4);
      const l = life.current[i]!;
      puff.visible = l > 0;
      puff.position.y += dt * 0.7;
      puff.scale.setScalar(0.25 + (1 - l) * 0.9);
      (puff.material as THREE.MeshBasicMaterial).opacity = l * 0.45;
    });

    // The axe lands.
    if (t >= CUTSCENE.slamAt && burst.current < 0 && victim) {
      burst.current = 0;
      debris.current.forEach((piece, i) => {
        if (!piece) return;
        piece.position.set(victim.x, 0.2, victim.z - 1);
        velocity.current[i]!.set(
          (Math.random() - 0.5) * 7,
          2 + Math.random() * 5,
          (Math.random() - 0.5) * 7,
        );
      });
    }
    if (t < CUTSCENE.slamAt) burst.current = -1;
    if (burst.current >= 0) {
      burst.current += dt;
      debris.current.forEach((piece, i) => {
        if (!piece) return;
        const v = velocity.current[i]!;
        v.y -= 14 * dt;
        piece.position.addScaledVector(v, dt);
        if (piece.position.y < 0.05) {
          piece.position.y = 0.05;
          v.multiplyScalar(0.3);
        }
        piece.visible = burst.current < 2.2;
      });
      if (ring.current && victim) {
        ring.current.visible = burst.current < 0.8;
        ring.current.position.set(victim.x, 0.1, victim.z - 1);
        ring.current.scale.setScalar(0.5 + burst.current * 9);
        (ring.current.material as THREE.MeshBasicMaterial).opacity = Math.max(
          0,
          0.8 - burst.current,
        );
      }
      if (flash.current && victim) {
        flash.current.position.set(victim.x, 1.2, victim.z - 1);
        flash.current.intensity = Math.max(0, 1 - burst.current * 3) * 120;
      }
    } else {
      debris.current.forEach((piece) => piece && (piece.visible = false));
      if (ring.current) ring.current.visible = false;
      if (flash.current) flash.current.intensity = 0;
    }
  });

  return (
    <>
      {Array.from({ length: DUST }, (_, i) => (
        <mesh
          key={`d${i}`}
          visible={false}
          ref={(el) => {
            dust.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.5, 8, 6]} />
          <meshBasicMaterial color="#8a7d6c" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}
      {Array.from({ length: DEBRIS }, (_, i) => (
        <mesh
          key={`b${i}`}
          visible={false}
          ref={(el) => {
            debris.current[i] = el;
          }}
        >
          <boxGeometry args={[0.14, 0.14, 0.14]} />
          <meshStandardMaterial
            color={i % 3 ? "#6b645a" : "#ff5a2a"}
            emissive={i % 3 ? "#000" : "#ff3300"}
          />
        </mesh>
      ))}
      <mesh ref={ring} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.8, 1, 32]} />
        <meshBasicMaterial color="#ff4a2a" transparent opacity={0.8} side={THREE.DoubleSide} />
      </mesh>
      <pointLight ref={flash} color="#ff3a1a" distance={20} intensity={0} />
    </>
  );
}
