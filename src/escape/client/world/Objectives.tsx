import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { TEMPLE_MAP } from "../../config";
import type { MatchView } from "../../match";

function Mechanism({
  at,
  index,
  viewRef,
}: {
  at: { x: number; z: number };
  index: number;
  viewRef: RefObject<MatchView>;
}) {
  const ring = useRef<THREE.Mesh>(null);
  const beam = useRef<THREE.Mesh>(null);
  const crystal = useRef<THREE.Mesh>(null);
  const shaft = useRef<THREE.Mesh>(null);
  const sparks = useRef<THREE.Group>(null);
  const last = useRef(0);
  const working = useRef(0);
  const hits = useRef(0);
  const smashed = useRef(0);
  const red = useRef(new THREE.Color("#ef4444"));
  const amber = useRef(new THREE.Color("#f59e0b"));
  const green = useRef(new THREE.Color("#22c55e"));

  useFrame((state, dt) => {
    const progress = viewRef.current?.mechanisms[index] ?? 0;
    // Progress rising means someone is working here right now.
    working.current = progress > last.current + 1e-4 ? 0.3 : Math.max(0, working.current - dt);
    last.current = progress;
    const active = working.current > 0;
    const done = progress >= 1;
    const t = state.clock.elapsedTime;
    // The monster smashed the tower: it flashes red and shakes for a moment.
    const hitCount = viewRef.current?.towerHits[index] ?? 0;
    if (hitCount > hits.current) smashed.current = 1;
    hits.current = hitCount;
    smashed.current = Math.max(0, smashed.current - dt * 1.2);
    const color = smashed.current > 0.05 ? red.current : done ? green.current : amber.current;
    if (shaft.current) shaft.current.position.x = (Math.random() - 0.5) * 0.25 * smashed.current;

    if (ring.current) {
      ring.current.rotation.z += dt * (active ? 5 : done ? 0.6 : 1);
      const material = ring.current.material as THREE.MeshStandardMaterial;
      material.emissive.copy(color);
      material.emissiveIntensity = 0.6 + progress * 1.6;
    }
    if (beam.current) {
      const height = Math.max(0.01, progress * 14);
      beam.current.scale.y = height;
      beam.current.position.y = 6.4 + height / 2;
      const material = beam.current.material as THREE.MeshStandardMaterial;
      material.emissive.copy(color);
      material.emissiveIntensity = 1.5 + (active ? Math.sin(t * 30) * 0.5 : 0);
      beam.current.visible = progress > 0.01;
    }
    if (crystal.current) {
      crystal.current.rotation.y = t * (active ? 4 : 1);
      crystal.current.position.y = 5.8 + Math.sin(t * 2) * 0.1;
      const material = crystal.current.material as THREE.MeshStandardMaterial;
      material.emissive.copy(color);
    }
    if (sparks.current) {
      sparks.current.visible = active;
      sparks.current.children.forEach((spark, i) => {
        const phase = (t * 1.6 + i / 6) % 1;
        const angle = t * 3 + (i / 6) * Math.PI * 2;
        spark.position.set(
          Math.cos(angle) * (1.2 - phase * 0.8),
          0.4 + phase * 2.2,
          Math.sin(angle) * (1.2 - phase * 0.8),
        );
        spark.scale.setScalar(1 - phase);
      });
    }
  });

  return (
    <group position={[at.x, 0, at.z]}>
      <mesh receiveShadow position={[0, 0.1, 0]}>
        <cylinderGeometry args={[2.4, 2.5, 0.2, 20]} />
        <meshStandardMaterial color="#7d8581" roughness={0.95} />
      </mesh>
      {/* The tower: a stone shaft with a glowing crystal at the top. */}
      <mesh ref={shaft} castShadow receiveShadow position={[0, 2.8, 0]}>
        <cylinderGeometry args={[0.7, 1.05, 5.2, 8]} />
        <meshStandardMaterial color="#8f9692" roughness={0.95} />
      </mesh>
      <mesh castShadow position={[0, 5.55, 0]}>
        <cylinderGeometry args={[1.0, 0.75, 0.4, 8]} />
        <meshStandardMaterial color="#9aa09b" roughness={0.9} />
      </mesh>
      <mesh ref={ring} position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.7, 0.08, 8, 40]} />
        <meshStandardMaterial color="#444" emissive="#f59e0b" emissiveIntensity={0.6} />
      </mesh>
      <mesh ref={crystal} position={[0, 5.8, 0]}>
        <octahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial color="#ffffff" emissive="#f59e0b" emissiveIntensity={1.4} />
      </mesh>
      <mesh ref={beam} position={[0, 6.4, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 1, 8]} />
        <meshStandardMaterial color="#ffffff" emissive="#f59e0b" transparent opacity={0.7} />
      </mesh>
      <group ref={sparks} visible={false}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.08, 6, 6]} />
            <meshBasicMaterial color="#fde68a" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function Mechanisms({ viewRef }: { viewRef: RefObject<MatchView> }) {
  return (
    <>
      {TEMPLE_MAP.mechanisms.map((spot, index) => (
        <Mechanism key={index} at={spot} index={index} viewRef={viewRef} />
      ))}
    </>
  );
}

export function Gate({ viewRef }: { viewRef: RefObject<MatchView> }) {
  const left = useRef<THREE.Mesh>(null);
  const right = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const open = useRef(0);

  useFrame((_, dt) => {
    const target = viewRef.current?.gateOpen ? 1 : 0;
    open.current += (target - open.current) * (1 - Math.exp(-2.5 * dt));
    if (left.current) left.current.position.x = -1 - open.current * 1.35;
    if (right.current) right.current.position.x = 1 + open.current * 1.35;
    if (glow.current) glow.current.visible = open.current > 0.05;
    if (light.current) light.current.intensity = open.current * 22;
  });

  const stone = <meshStandardMaterial color="#8f9692" roughness={0.95} />;
  return (
    <group position={[TEMPLE_MAP.gate.x, 0, TEMPLE_MAP.gate.z]}>
      <mesh castShadow position={[-2.3, 2, 0]}>
        <boxGeometry args={[1, 4, 1.2]} />
        {stone}
      </mesh>
      <mesh castShadow position={[2.3, 2, 0]}>
        <boxGeometry args={[1, 4, 1.2]} />
        {stone}
      </mesh>
      <mesh castShadow position={[0, 4.3, 0]}>
        <boxGeometry args={[5.6, 0.7, 1.3]} />
        {stone}
      </mesh>
      <mesh ref={left} castShadow position={[-1, 1.8, 0]}>
        <boxGeometry args={[1.9, 3.6, 0.5]} />
        <meshStandardMaterial color="#5f4a35" roughness={0.9} />
      </mesh>
      <mesh ref={right} castShadow position={[1, 1.8, 0]}>
        <boxGeometry args={[1.9, 3.6, 0.5]} />
        <meshStandardMaterial color="#5f4a35" roughness={0.9} />
      </mesh>
      <mesh ref={glow} position={[0, 1.8, 0.9]} visible={false}>
        <planeGeometry args={[3.8, 3.6]} />
        <meshBasicMaterial color="#fde68a" transparent opacity={0.55} />
      </mesh>
      <pointLight ref={light} position={[0, 2, 1.5]} color="#fbbf24" distance={14} intensity={0} />
    </group>
  );
}
