import { useRef, type RefObject } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { BUILDINGS, CHESTS, DOORS, WALLS, type Box, type Building } from "../../config";
import type { MatchView } from "../../match";

/** Building walls and ruined walls, each with its own height. Buildings get a roof with a hole where a tower stands. */
export function Walls() {
  return (
    <>
      {WALLS.map((wall, i) => (
        <mesh key={i} castShadow receiveShadow position={[wall.x, wall.height / 2, wall.z]}>
          <boxGeometry args={[wall.w, wall.height, wall.d]} />
          <meshStandardMaterial
            color={wall.ruin ? (i % 2 ? "#6f7773" : "#79807b") : i % 2 ? "#8a6f55" : "#7e644c"}
            roughness={0.95}
          />
        </mesh>
      ))}
      {BUILDINGS.map((b, i) => (
        <Roof key={i} building={b} />
      ))}
    </>
  );
}

/** Two sloping halves; a tower building leaves the middle open so the tower can rise through. */
function Roof({ building: b }: { building: Building }) {
  const width = b.hw * 2 + 1.4;
  const depth = b.hd * 2 + 1.4;
  const rise = b.kind === "barn" ? 2.4 : 1.5;
  const color = b.kind === "barn" ? "#5a2f2a" : b.kind === "garage" ? "#4d5258" : "#3f3a36";
  const slope = Math.atan2(rise, depth / 2);
  const slant = Math.hypot(rise, depth / 2);
  const gap = b.tower ? 0.34 : 0;
  const centre = depth / 4 + (gap * depth) / 4;
  const y = b.height + rise * (1 - centre / (depth / 2));
  const piece = (side: 1 | -1) => (
    <mesh castShadow position={[0, y, side * centre]} rotation={[side * slope, 0, 0]}>
      <boxGeometry args={[width, 0.25, slant * (1 - gap)]} />
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  );
  return (
    <group position={[b.x, 0, b.z]}>
      {piece(1)}
      {piece(-1)}
    </group>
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

const COIN_COUNT = 10;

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
  const coins = useRef<Array<THREE.Mesh | null>>([]);
  const velocity = useRef(Array.from({ length: COIN_COUNT }, () => new THREE.Vector3()));
  const wasLooted = useRef(false);
  const flight = useRef(-1);
  useFrame((state, dt) => {
    const chest = viewRef.current?.chests[index];
    // When the chest is opened its loot bursts out: coins spin up and fall back.
    if (chest?.looted && !wasLooted.current) {
      flight.current = 0;
      coins.current.forEach((coin, i) => {
        if (!coin) return;
        coin.position.set(0, 0.8, 0);
        velocity.current[i]!.set(
          (Math.random() - 0.5) * 2.4,
          3 + Math.random() * 2.5,
          (Math.random() - 0.5) * 2.4,
        );
      });
    }
    wasLooted.current = chest?.looted ?? false;
    if (flight.current >= 0) {
      flight.current += Math.min(dt, 0.1);
      coins.current.forEach((coin, i) => {
        if (!coin) return;
        const v = velocity.current[i]!;
        v.y -= 11 * Math.min(dt, 0.1);
        coin.position.addScaledVector(v, Math.min(dt, 0.1));
        coin.rotation.x += dt * 9;
        coin.rotation.z += dt * 6;
        if (coin.position.y < 0.1) coin.position.y = 0.1;
        coin.visible = flight.current < 1.6;
        coin.scale.setScalar(Math.max(0.01, 1 - Math.max(0, flight.current - 1.1) * 2));
      });
      if (flight.current >= 1.6) flight.current = -1;
    }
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
      {Array.from({ length: COIN_COUNT }, (_, i) => (
        <mesh
          key={i}
          visible={false}
          ref={(el) => {
            coins.current[i] = el;
          }}
        >
          <cylinderGeometry args={[0.1, 0.1, 0.03, 12]} />
          <meshStandardMaterial
            color="#fcd34d"
            emissive="#f59e0b"
            emissiveIntensity={1.2}
            metalness={0.6}
          />
        </mesh>
      ))}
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
