import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import type { MonsterChaseEngine } from "../sim/engine";
import { getPlayerCosmeticPalette } from "../sim/shop";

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
  const palette = getPlayerCosmeticPalette(engine.getProfile().equippedPlayerCosmetic);

  useFrame(() => {
    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;

    const isSliding = engine.slideTimer > 0 && engine.playerY < 0.25;
    const captureProgress =
      engine.phase === "capturing" || engine.phase === "gameover"
        ? Math.min(1, engine.captureTimer / 1.75)
        : 0;
    const captureLate = Math.max(0, (captureProgress - 0.42) / 0.58);
    root.position.set(engine.playerX, engine.playerY, 0);
    root.rotation.x = 0;
    root.scale.setScalar(1);
    body.scale.set(1, 1, 1);

    const targetX = engine.targetLane * 2.6;
    const lean = Math.max(-0.28, Math.min(0.28, (engine.playerX - targetX) * 0.14));
    root.rotation.z = lean;

    if (captureProgress > 0 && engine.captureVariant === "bridgeThrow") {
      root.rotation.z = lean + captureLate * 1.35;
      root.rotation.x = captureLate * 0.75;
      root.position.y -= captureLate * captureLate * 4.2;
      root.position.z = -captureLate * 2.8;
    } else if (captureProgress > 0) {
      root.rotation.z = lean + Math.sin(captureLate * Math.PI) * 0.35;
      body.scale.set(1 - captureLate * 0.2, 1 - captureLate * 0.5, 1 - captureLate * 0.2);
    }

    const bob =
      engine.isJumping || isSliding || captureProgress > 0
        ? 0
        : Math.abs(Math.sin(engine.runCycle)) * 0.12;
    body.position.y = isSliding ? 0.45 : 0.92 + bob;
    body.rotation.x = isSliding
      ? -1.05
      : engine.isJumping
        ? 0.18
        : captureProgress > 0
          ? -0.25
          : 0.12;

    const swing = engine.isJumping ? 0.55 : Math.sin(engine.runCycle) * 0.85;
    if (leftLegRef.current) leftLegRef.current.rotation.x = isSliding ? 0.2 : swing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = isSliding ? -0.4 : -swing;
    if (leftArmRef.current)
      leftArmRef.current.rotation.x = captureProgress > 0 ? -1.3 : -swing * 0.8;
    if (rightArmRef.current)
      rightArmRef.current.rotation.x = captureProgress > 0 ? -1.3 : swing * 0.8;

    if (invRingRef.current) {
      invRingRef.current.visible = engine.powerups.invincibility > 0 || engine.shieldCharges > 0;
      invRingRef.current.rotation.y += 0.08;
      invRingRef.current.scale.setScalar(engine.powerups.invincibility > 0 ? 1 : 0.88);
    }
    if (magRingRef.current) {
      magRingRef.current.visible = engine.powerups.magnet > 0;
      magRingRef.current.rotation.z += 0.06;
    }
  });

  return (
    <group ref={rootRef}>
      <group ref={bodyRef} position={[0, 0.92, 0]}>
        <mesh castShadow position={[0, 0.28, 0]}>
          <boxGeometry args={[0.56, 0.72, 0.34]} />
          <meshStandardMaterial color={palette.primary} roughness={0.65} />
        </mesh>
        <mesh castShadow position={[0, 0.32, 0.23]}>
          <boxGeometry args={[0.42, 0.52, 0.2]} />
          <meshStandardMaterial color={palette.secondary} roughness={0.85} />
        </mesh>
        <mesh castShadow position={[0, 0.84, 0]}>
          <sphereGeometry args={[0.24, 14, 14]} />
          <meshStandardMaterial color="#e6be98" roughness={0.6} />
        </mesh>
        <mesh castShadow position={[0, 0.94, 0.02]}>
          <cylinderGeometry args={[0.25, 0.28, 0.18, 12]} />
          <meshStandardMaterial color={palette.secondary} roughness={0.8} />
        </mesh>
        <mesh ref={leftArmRef} castShadow position={[-0.38, 0.26, 0]}>
          <boxGeometry args={[0.16, 0.58, 0.16]} />
          <meshStandardMaterial color={palette.primary} roughness={0.7} />
        </mesh>
        <mesh ref={rightArmRef} castShadow position={[0.38, 0.26, 0]}>
          <boxGeometry args={[0.16, 0.58, 0.16]} />
          <meshStandardMaterial color={palette.primary} roughness={0.7} />
        </mesh>
        <mesh ref={leftLegRef} castShadow position={[-0.16, -0.36, 0]}>
          <boxGeometry args={[0.2, 0.68, 0.2]} />
          <meshStandardMaterial color={palette.accent} roughness={0.8} />
        </mesh>
        <mesh ref={rightLegRef} castShadow position={[0.16, -0.36, 0]}>
          <boxGeometry args={[0.2, 0.68, 0.2]} />
          <meshStandardMaterial color={palette.accent} roughness={0.8} />
        </mesh>
      </group>
      <mesh ref={invRingRef} visible={false} position={[0, 1.0, 0]}>
        <icosahedronGeometry args={[1.15, 1]} />
        <meshStandardMaterial
          color={palette.glow}
          emissive={palette.glow}
          emissiveIntensity={0.9}
          wireframe
          transparent
          opacity={0.7}
        />
      </mesh>
      <mesh ref={magRingRef} visible={false} position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.05, 0.05, 8, 24]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}
