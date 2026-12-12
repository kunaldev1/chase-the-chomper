import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { MonsterChaseEngine } from "../sim/engine";
import { GAME_CONFIG } from "../sim/types";

const PIECES = 28;

/** A burst of ember and rubble at the moment the monster strikes, so the hit has weight. */
export function CaptureBurst({
  engine,
  reduceJumpscare,
}: {
  engine: MonsterChaseEngine;
  reduceJumpscare: boolean;
}) {
  const pieces = useRef<Array<THREE.Mesh | null>>([]);
  const velocity = useRef(Array.from({ length: PIECES }, () => new THREE.Vector3()));
  const age = useRef(-1);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const capturing = engine.phase === "capturing" || engine.phase === "gameover";
    if (!capturing) {
      age.current = -1;
      for (const piece of pieces.current) if (piece) piece.visible = false;
      return;
    }
    const struck = engine.captureTimer >= GAME_CONFIG.CAPTURE_DURATION * 0.36;
    if (struck && age.current < 0) {
      age.current = 0;
      const power = reduceJumpscare ? 0.45 : 1;
      pieces.current.forEach((piece, i) => {
        if (!piece) return;
        piece.position.set(engine.playerX, 0.9, 0);
        velocity.current[i]!.set(
          (Math.random() - 0.5) * 9 * power,
          (2 + Math.random() * 5) * power,
          (Math.random() - 0.3) * 8 * power,
        );
        piece.visible = true;
      });
    }
    if (age.current < 0) return;
    age.current += dt;
    pieces.current.forEach((piece, i) => {
      if (!piece) return;
      const v = velocity.current[i]!;
      v.y -= 15 * dt;
      piece.position.addScaledVector(v, dt);
      if (piece.position.y < 0.06) {
        piece.position.y = 0.06;
        v.multiplyScalar(0.35);
      }
      piece.rotation.x += dt * 8;
      piece.rotation.z += dt * 5;
      piece.scale.setScalar(Math.max(0.01, 1 - Math.max(0, age.current - 0.9) * 1.2));
    });
  });

  return (
    <>
      {Array.from({ length: PIECES }, (_, i) => (
        <mesh
          key={i}
          visible={false}
          ref={(el) => {
            pieces.current[i] = el;
          }}
        >
          <boxGeometry args={[0.16, 0.16, 0.16]} />
          <meshStandardMaterial
            color={i % 3 ? "#5b4636" : "#ff5a2a"}
            emissive={i % 3 ? "#000000" : "#ff3300"}
            emissiveIntensity={1.5}
          />
        </mesh>
      ))}
    </>
  );
}
