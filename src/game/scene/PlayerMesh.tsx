import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import type { MonsterChaseEngine } from "../sim/engine";

interface PlayerMeshProps {
  engine: MonsterChaseEngine;
}

export function PlayerMesh({ engine }: PlayerMeshProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const invRingRef = useRef<THREE.Mesh>(null);
  const magRingRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;

    const isSliding = engine.slideTimer > 0 && engine.playerY < 0.25;
    root.position.set(engine.playerX, engine.playerY, 0);

    // Lean into lane change
    const targetX = engine.targetLane * 2.6;
    const lean = Math.max(-0.28, Math.min(0.28, (engine.playerX - targetX) * 0.14));
    root.rotation.z = lean;

    // Slide crouch vs running bob
    const bob = engine.isJumping || isSliding ? 0 : Math.abs(Math.sin(engine.runCycle)) * 0.12;
    body.position.y = isSliding ? 0.45 : 0.92 + bob;
    body.rotation.x = isSliding ? -1.05 : engine.isJumping ? 0.18 : 0.12;

    const swing = engine.isJumping ? 0.55 : Math.sin(engine.runCycle) * 0.85;
    if (leftLegRef.current) leftLegRef.current.rotation.x = isSliding ? 0.2 : swing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = isSliding ? -0.4 : -swing;
    if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.8;
    if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.8;

    if (invRingRef.current) {
      invRingRef.current.visible = engine.powerups.invincibility > 0;
      invRingRef.current.rotation.y += 0.08;
    }
    if (magRingRef.current) {
      magRingRef.current.visible = engine.powerups.magnet > 0;
      magRingRef.current.rotation.z += 0.06;
    }
  });

  return (
    <group ref={rootRef}>
      <group ref={bodyRef} position={[0, 0.92, 0]}>
        {/* Torso / Explorer tunic */}
        <mesh castShadow position={[0, 0.28, 0]}>
          <boxGeometry args={[0.56, 0.72, 0.34]} />
          <meshStandardMaterial color="#d48c46" roughness={0.65} />
        </mesh>
        {/* Backpack */}
        <mesh castShadow position={[0, 0.32, 0.23]}>
          <boxGeometry args={[0.42, 0.52, 0.2]} />
          <meshStandardMaterial color="#5e3e28" roughness={0.85} />
        </mesh>
        {/* Head */}
        <mesh castShadow position={[0, 0.84, 0]}>
          <sphereGeometry args={[0.24, 14, 14]} />
          <meshStandardMaterial color="#e6be98" roughness={0.6} />
        </mesh>
        {/* Explorer Hood / Cap */}
        <mesh castShadow position={[0, 0.94, 0.02]}>
          <cylinderGeometry args={[0.25, 0.28, 0.18, 12]} />
          <meshStandardMaterial color="#3c5a4d" roughness={0.8} />
        </mesh>
        {/* Arms */}
        <mesh ref={leftArmRef} castShadow position={[-0.38, 0.26, 0]}>
          <boxGeometry args={[0.16, 0.58, 0.16]} />
          <meshStandardMaterial color="#c47a38" roughness={0.7} />
        </mesh>
        <mesh ref={rightArmRef} castShadow position={[0.38, 0.26, 0]}>
          <boxGeometry args={[0.16, 0.58, 0.16]} />
          <meshStandardMaterial color="#c47a38" roughness={0.7} />
        </mesh>
        {/* Legs */}
        <mesh ref={leftLegRef} castShadow position={[-0.16, -0.36, 0]}>
          <boxGeometry args={[0.2, 0.68, 0.2]} />
          <meshStandardMaterial color="#2f3b44" roughness={0.8} />
        </mesh>
        <mesh ref={rightLegRef} castShadow position={[0.16, -0.36, 0]}>
          <boxGeometry args={[0.2, 0.68, 0.2]} />
          <meshStandardMaterial color="#2f3b44" roughness={0.8} />
        </mesh>
      </group>

      {/* Invincibility Shield Aura */}
      <mesh ref={invRingRef} visible={false} position={[0, 1.0, 0]}>
        <icosahedronGeometry args={[1.15, 1]} />
        <meshStandardMaterial
          color="#f5c542"
          emissive="#f59e0b"
          emissiveIntensity={0.9}
          wireframe
          transparent
          opacity={0.7}
        />
      </mesh>

      {/* Magnet Ring */}
      <mesh ref={magRingRef} visible={false} position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.05, 0.05, 8, 24]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#0ea5e9"
          emissiveIntensity={1.2}
        />
      </mesh>
    </group>
  );
}