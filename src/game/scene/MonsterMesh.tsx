import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import type { MonsterChaseEngine } from "../sim/engine";

interface MonsterMeshProps {
  engine: MonsterChaseEngine;
}

/**
 * Original procedural 3D Temple Stalker monster.
 * Smoothly tracks engine.monsterDistance (never teleports) and intensifies
 * its lunge/animation as it closes in on the player.
 */
export function MonsterMesh({ engine }: MonsterMeshProps) {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const jawRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const root = rootRef.current;
    const torso = torsoRef.current;
    if (!root || !torso) return;

    // Map monsterDistance (0..100) to Z behind player (+1.15 to +14.5)
    const zBehind = 1.15 + (engine.monsterDistance / 100) * 13.5;
    const threatBoost = 1 - engine.monsterDistance / 100;
    const stride = engine.monsterRunCycle;
    const bounce = Math.abs(Math.sin(stride)) * (0.22 + threatBoost * 0.16);

    root.position.set(engine.monsterX, bounce, zBehind);

    // Hunch forward more aggressively when close or capturing
    const lungePitch = engine.phase === "capturing" ? 0.42 : 0.16 + threatBoost * 0.18;
    torso.rotation.x = lungePitch;
    torso.rotation.z = Math.sin(stride) * 0.08;

    const armSwing = Math.sin(stride) * 0.95;
    if (leftArmRef.current) {
      leftArmRef.current.rotation.x =
        engine.phase === "capturing" ? -1.45 : -0.6 + armSwing;
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x =
        engine.phase === "capturing" ? -1.45 : -0.6 - armSwing;
    }
    if (leftLegRef.current) leftLegRef.current.rotation.x = -armSwing * 0.85;
    if (rightLegRef.current) rightLegRef.current.rotation.x = armSwing * 0.85;
    if (jawRef.current) {
      jawRef.current.rotation.x = 0.15 + Math.abs(Math.sin(stride * 0.5)) * 0.25 + threatBoost * 0.2;
    }
  });

  return (
    <group ref={rootRef} position={[0, 0, 10]}>
      <group ref={torsoRef} position={[0, 1.45, 0]}>
        {/* Massive hunched obsidian/bark torso */}
        <mesh castShadow position={[0, 0.4, 0]}>
          <dodecahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial color="#1a161b" roughness={0.85} metalness={0.15} />
        </mesh>
        {/* Spiked dorsal ridge */}
        <mesh castShadow position={[0, 0.95, 0.35]} rotation={[0.45, 0, 0]}>
          <coneGeometry args={[0.26, 0.85, 5]} />
          <meshStandardMaterial color="#2c1d24" roughness={0.75} />
        </mesh>
        <mesh castShadow position={[0, 0.55, 0.65]} rotation={[0.75, 0, 0]}>
          <coneGeometry args={[0.2, 0.7, 5]} />
          <meshStandardMaterial color="#2c1d24" roughness={0.75} />
        </mesh>

        {/* Head & Horns */}
        <group position={[0, 1.15, -0.45]}>
          <mesh castShadow>
            <octahedronGeometry args={[0.56, 0]} />
            <meshStandardMaterial color="#141016" roughness={0.7} />
          </mesh>
          {/* Left & Right Curved Horns */}
          <mesh castShadow position={[-0.45, 0.42, 0.1]} rotation={[0.2, 0, 0.55]}>
            <coneGeometry args={[0.14, 0.85, 6]} />
            <meshStandardMaterial color="#3b2c2a" roughness={0.6} />
          </mesh>
          <mesh castShadow position={[0.45, 0.42, 0.1]} rotation={[0.2, 0, -0.55]}>
            <coneGeometry args={[0.14, 0.85, 6]} />
            <meshStandardMaterial color="#3b2c2a" roughness={0.6} />
          </mesh>
          {/* Glowing Crimson Eyes */}
          <mesh position={[-0.2, 0.08, -0.44]}>
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshStandardMaterial
              color="#ff2a2a"
              emissive="#ff1a1a"
              emissiveIntensity={3.5}
            />
          </mesh>
          <mesh position={[0.2, 0.08, -0.44]}>
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshStandardMaterial
              color="#ff2a2a"
              emissive="#ff1a1a"
              emissiveIntensity={3.5}
            />
          </mesh>
          {/* Glowing Jaw / Maw */}
          <mesh ref={jawRef} position={[0, -0.25, -0.36]}>
            <boxGeometry args={[0.42, 0.18, 0.35]} />
            <meshStandardMaterial
              color="#22090d"
              emissive="#c81e1e"
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>

        {/* Left Clawed Arm */}
        <group ref={leftArmRef} position={[-1.05, 0.55, -0.1]}>
          <mesh castShadow position={[0, -0.55, 0]}>
            <boxGeometry args={[0.36, 1.3, 0.36]} />
            <meshStandardMaterial color="#1f1922" roughness={0.85} />
          </mesh>
          <mesh position={[0, -1.28, -0.1]} rotation={[0.5, 0, 0]}>
            <coneGeometry args={[0.14, 0.48, 4]} />
            <meshStandardMaterial color="#b91c1c" emissive="#7f1d1d" emissiveIntensity={0.8} />
          </mesh>
        </group>

        {/* Right Clawed Arm */}
        <group ref={rightArmRef} position={[1.05, 0.55, -0.1]}>
          <mesh castShadow position={[0, -0.55, 0]}>
            <boxGeometry args={[0.36, 1.3, 0.36]} />
            <meshStandardMaterial color="#1f1922" roughness={0.85} />
          </mesh>
          <mesh position={[0, -1.28, -0.1]} rotation={[0.5, 0, 0]}>
            <coneGeometry args={[0.14, 0.48, 4]} />
            <meshStandardMaterial color="#b91c1c" emissive="#7f1d1d" emissiveIntensity={0.8} />
          </mesh>
        </group>

        {/* Legs */}
        <mesh ref={leftLegRef} castShadow position={[-0.45, -0.78, 0.1]}>
          <boxGeometry args={[0.4, 1.15, 0.44]} />
          <meshStandardMaterial color="#18131a" roughness={0.9} />
        </mesh>
        <mesh ref={rightLegRef} castShadow position={[0.45, -0.78, 0.1]}>
          <boxGeometry args={[0.4, 1.15, 0.44]} />
          <meshStandardMaterial color="#18131a" roughness={0.9} />
        </mesh>

        {/* Red Menace Point Light */}
        <pointLight color="#ef4444" intensity={3.2} distance={9} position={[0, 1.0, -0.6]} />
      </group>
    </group>
  );
}