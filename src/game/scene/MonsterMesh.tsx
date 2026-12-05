import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import type { MonsterChaseEngine } from "../sim/engine";
import { getMonsterCosmeticPalette } from "../sim/shop";

interface MonsterMeshProps {
  engine: MonsterChaseEngine;
  reduceJumpscare: boolean;
}

/** Procedural transform animation only; no external animation assets are required. */
export function MonsterMesh({ engine, reduceJumpscare }: MonsterMeshProps) {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const jawRef = useRef<THREE.Mesh>(null);
  const palette = getMonsterCosmeticPalette(engine.getProfile().equippedMonsterCosmetic);

  useFrame(() => {
    const root = rootRef.current;
    const torso = torsoRef.current;
    if (!root || !torso) return;

    const zBehind = 1.15 + (engine.monsterDistance / 100) * 13.5;
    const threatBoost = 1 - engine.monsterDistance / 100;
    const stride = engine.monsterRunCycle;
    const bounce = Math.abs(Math.sin(stride)) * (0.22 + threatBoost * 0.16);
    const capturing = engine.phase === "capturing" || engine.phase === "gameover";
    const progress = capturing ? Math.min(1, engine.captureTimer / 1.75) : 0;
    const intensity = reduceJumpscare ? 0.3 : 1;
    const lunge = Math.sin((Math.min(1, progress / 0.62) * Math.PI) / 2);
    const late = Math.max(0, (progress - 0.48) / 0.52);

    root.position.set(
      engine.monsterX,
      bounce,
      capturing ? zBehind + lunge * 2.5 * intensity : zBehind,
    );
    root.rotation.set(0, 0, 0);
    root.scale.setScalar(capturing ? 1 + lunge * 0.28 * intensity : 1);
    if (capturing && engine.captureVariant === "shadowDevour") {
      root.position.z -= late * 2.1;
      root.rotation.x = late * 0.16;
    } else if (capturing) {
      root.position.x += late * 0.8;
      root.rotation.z = -late * 0.22;
    }

    const lungePitch = capturing ? 0.42 + lunge * 0.28 : 0.16 + threatBoost * 0.18;
    torso.rotation.x = lungePitch;
    torso.rotation.z = Math.sin(stride) * 0.08;

    const armSwing = Math.sin(stride) * 0.95;
    if (leftArmRef.current)
      leftArmRef.current.rotation.x = capturing ? -1.45 - lunge * 0.45 : -0.6 + armSwing;
    if (rightArmRef.current)
      rightArmRef.current.rotation.x = capturing ? -1.45 - lunge * 0.45 : -0.6 - armSwing;
    if (leftLegRef.current) leftLegRef.current.rotation.x = -armSwing * 0.85;
    if (rightLegRef.current) rightLegRef.current.rotation.x = armSwing * 0.85;
    if (jawRef.current)
      jawRef.current.rotation.x =
        0.15 +
        Math.abs(Math.sin(stride * 0.5)) * 0.25 +
        threatBoost * 0.2 +
        (capturing ? lunge * 0.65 : 0);
  });

  return (
    <group ref={rootRef} position={[0, 0, 10]}>
      <group ref={torsoRef} position={[0, 1.45, 0]}>
        <mesh castShadow position={[0, 0.4, 0]}>
          <dodecahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial color={palette.primary} roughness={0.85} metalness={0.15} />
        </mesh>
        <mesh castShadow position={[0, 0.95, 0.35]} rotation={[0.45, 0, 0]}>
          <coneGeometry args={[0.26, 0.85, 5]} />
          <meshStandardMaterial color={palette.secondary} roughness={0.75} />
        </mesh>
        <mesh castShadow position={[0, 0.55, 0.65]} rotation={[0.75, 0, 0]}>
          <coneGeometry args={[0.2, 0.7, 5]} />
          <meshStandardMaterial color={palette.secondary} roughness={0.75} />
        </mesh>
        <group position={[0, 1.15, -0.45]}>
          <mesh castShadow>
            <octahedronGeometry args={[0.56, 0]} />
            <meshStandardMaterial color={palette.primary} roughness={0.7} />
          </mesh>
          <mesh castShadow position={[-0.45, 0.42, 0.1]} rotation={[0.2, 0, 0.55]}>
            <coneGeometry args={[0.14, 0.85, 6]} />
            <meshStandardMaterial color={palette.secondary} roughness={0.6} />
          </mesh>
          <mesh castShadow position={[0.45, 0.42, 0.1]} rotation={[0.2, 0, -0.55]}>
            <coneGeometry args={[0.14, 0.85, 6]} />
            <meshStandardMaterial color={palette.secondary} roughness={0.6} />
          </mesh>
          <mesh position={[-0.2, 0.08, -0.44]}>
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshStandardMaterial
              color={palette.glow}
              emissive={palette.glow}
              emissiveIntensity={3.5}
            />
          </mesh>
          <mesh position={[0.2, 0.08, -0.44]}>
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshStandardMaterial
              color={palette.glow}
              emissive={palette.glow}
              emissiveIntensity={3.5}
            />
          </mesh>
          <mesh ref={jawRef} position={[0, -0.25, -0.36]}>
            <boxGeometry args={[0.42, 0.18, 0.35]} />
            <meshStandardMaterial
              color={palette.secondary}
              emissive={palette.accent}
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>
        <group ref={leftArmRef} position={[-1.05, 0.55, -0.1]}>
          <mesh castShadow position={[0, -0.55, 0]}>
            <boxGeometry args={[0.36, 1.3, 0.36]} />
            <meshStandardMaterial color={palette.primary} roughness={0.85} />
          </mesh>
          <mesh position={[0, -1.28, -0.1]} rotation={[0.5, 0, 0]}>
            <coneGeometry args={[0.14, 0.48, 4]} />
            <meshStandardMaterial
              color={palette.accent}
              emissive={palette.glow}
              emissiveIntensity={0.8}
            />
          </mesh>
        </group>
        <group ref={rightArmRef} position={[1.05, 0.55, -0.1]}>
          <mesh castShadow position={[0, -0.55, 0]}>
            <boxGeometry args={[0.36, 1.3, 0.36]} />
            <meshStandardMaterial color={palette.primary} roughness={0.85} />
          </mesh>
          <mesh position={[0, -1.28, -0.1]} rotation={[0.5, 0, 0]}>
            <coneGeometry args={[0.14, 0.48, 4]} />
            <meshStandardMaterial
              color={palette.accent}
              emissive={palette.glow}
              emissiveIntensity={0.8}
            />
          </mesh>
        </group>
        <mesh ref={leftLegRef} castShadow position={[-0.45, -0.78, 0.1]}>
          <boxGeometry args={[0.4, 1.15, 0.44]} />
          <meshStandardMaterial color={palette.primary} roughness={0.9} />
        </mesh>
        <mesh ref={rightLegRef} castShadow position={[0.45, -0.78, 0.1]}>
          <boxGeometry args={[0.4, 1.15, 0.44]} />
          <meshStandardMaterial color={palette.primary} roughness={0.9} />
        </mesh>
        <pointLight color={palette.glow} intensity={3.2} distance={9} position={[0, 1.0, -0.6]} />
      </group>
    </group>
  );
}
