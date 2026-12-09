import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { CHESTS, DOORS, WALLS, type Box } from "../../config";
import type { MatchView } from "../../match";
import { seededRandom } from "./random";

/** The stone rooms: ruined walls of slightly different heights. */
export function Walls() {
  const heights = useMemo(() => {
    const random = seededRandom(77);
    return WALLS.map(() => 2.6 + random() * 0.9);
  }, []);
  return (
    <>
      {WALLS.map((wall, i) => (
        <mesh key={i} castShadow receiveShadow position={[wall.x, heights[i]! / 2, wall.z]}>
          <boxGeometry args={[wall.w, heights[i]!, wall.d]} />
          <meshStandardMaterial color={i % 2 ? "#7f8782" : "#899089"} roughness={0.95} />
        </mesh>
      ))}
    </>
  );
}

function Door({ box, index, viewRef }: { box: Box; index: number; viewRef: RefObject<MatchView> }) {
  const hinge = useRef<THREE.Group>(null);
  const swing = useRef(0);
  useFrame((_, dt) => {
    const open = viewRef.current?.doors[index]?.open ? 1 : 0;
    swing.current += (open - swing.current) * (1 - Math.exp(-6 * Math.min(dt, 0.1)));
    // The door swings inward, into the room.
    if (hinge.current) hinge.current.rotation.y = swing.current * (Math.PI / 2);
  });
  return (
    <group ref={hinge} position={[box.x - box.w / 2, 0, box.z]}>
      <mesh castShadow position={[box.w / 2, 1.4, 0]}>
        <boxGeometry args={[box.w, 2.8, 0.3]} />
        <meshStandardMaterial color="#5f4a35" roughness={0.9} />
      </mesh>
      {[0.5, 1.4, 2.3].map((y) => (
        <mesh key={y} position={[box.w / 2, y, 0.16]}>
          <boxGeometry args={[box.w * 0.96, 0.12, 0.05]} />
          <meshStandardMaterial color="#2c2c30" roughness={0.6} metalness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

export function Doors({ viewRef }: { viewRef: RefObject<MatchView> }) {
  return (
    <>
      {DOORS.map((box, index) => (
        <Door key={index} box={box} index={index} viewRef={viewRef} />
      ))}
    </>
  );
}

function Chest({
  at,
  index,
  viewRef,
}: {
  at: { x: number; z: number };
  index: number;
  viewRef: RefObject<MatchView>;
}) {
  const root = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const angle = useRef(0);
  useFrame((state, dt) => {
    const chest = viewRef.current?.chests[index];
    if (root.current) root.current.visible = chest?.present ?? false;
    const goal = chest?.looted ? 1.25 : (chest?.progress ?? 0) * 0.35;
    angle.current += (goal - angle.current) * (1 - Math.exp(-8 * Math.min(dt, 0.1)));
    if (lid.current) lid.current.rotation.x = -angle.current;
    if (glow.current) {
      glow.current.visible = !chest?.looted;
      glow.current.position.y = 0.95 + Math.sin(state.clock.elapsedTime * 2 + index) * 0.05;
    }
  });
  return (
    <group ref={root} position={[at.x, 0, at.z]}>
      <mesh castShadow receiveShadow position={[0, 0.3, 0]}>
        <boxGeometry args={[1.2, 0.6, 0.76]} />
        <meshStandardMaterial color="#6b4a2b" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.34, 0.39]}>
        <boxGeometry args={[1.22, 0.1, 0.04]} />
        <meshStandardMaterial color="#3a3a40" roughness={0.5} metalness={0.6} />
      </mesh>
      <group ref={lid} position={[0, 0.6, -0.38]}>
        <mesh castShadow position={[0, 0.12, 0.38]}>
          <boxGeometry args={[1.2, 0.24, 0.76]} />
          <meshStandardMaterial color="#7a5632" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.1, 0.78]}>
          <boxGeometry args={[0.16, 0.2, 0.05]} />
          <meshStandardMaterial color="#e5b73b" emissive="#b8860b" emissiveIntensity={0.6} />
        </mesh>
      </group>
      <mesh ref={glow} position={[0, 0.95, 0]}>
        <octahedronGeometry args={[0.12, 0]} />
        <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={2} />
      </mesh>
    </group>
  );
}

export function Chests({ viewRef }: { viewRef: RefObject<MatchView> }) {
  return (
    <>
      {CHESTS.map((spot, index) => (
        <Chest key={index} at={spot} index={index} viewRef={viewRef} />
      ))}
    </>
  );
}
