import { useRef, useState, type RefObject } from "react";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { CUTSCENE } from "../../config";
import type { MatchView } from "../../match";
import type { Shown } from "./shared";

const SURVIVOR_COLORS = ["#38bdf8", "#facc15", "#a78bfa", "#34d399", "#fb7185", "#fb923c"];

/** The axe arm: held forward, raised overhead, then slammed down, following the ending's timing. */
function axeAngle(t: number | null): number {
  const rest = -1.1;
  const high = -2.8;
  const down = 0.5;
  if (t === null || t < CUTSCENE.roarUntil) return rest;
  if (t < CUTSCENE.raiseUntil) {
    return (
      rest + (high - rest) * ((t - CUTSCENE.roarUntil) / (CUTSCENE.raiseUntil - CUTSCENE.roarUntil))
    );
  }
  if (t < CUTSCENE.slamAt) return high;
  const swing = Math.min(1, (t - CUTSCENE.slamAt) / 0.2);
  return high + (down - high) * swing;
}

function turnToward(from: number, to: number, amount: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * amount;
}

function Survivor({ color, refs }: { color: string; refs: LimbRefs }) {
  return (
    <>
      <mesh castShadow position={[0, 1.15, 0]}>
        <boxGeometry args={[0.56, 0.72, 0.34]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      <mesh castShadow position={[0, 1.78, 0]}>
        <sphereGeometry args={[0.24, 14, 14]} />
        <meshStandardMaterial color="#e6be98" roughness={0.6} />
      </mesh>
      <mesh castShadow position={[0, 1.9, 0]}>
        <cylinderGeometry args={[0.25, 0.29, 0.16, 12]} />
        <meshStandardMaterial color="#5b3a1e" roughness={0.8} />
      </mesh>
      {([-1, 1] as const).map((side) => (
        <group
          key={`arm${side}`}
          ref={side < 0 ? refs.leftArm : refs.rightArm}
          position={[side * 0.38, 1.45, 0]}
        >
          <mesh castShadow position={[0, -0.28, 0]}>
            <boxGeometry args={[0.16, 0.58, 0.16]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
        </group>
      ))}
      {([-1, 1] as const).map((side) => (
        <group
          key={`leg${side}`}
          ref={side < 0 ? refs.leftLeg : refs.rightLeg}
          position={[side * 0.16, 0.8, 0]}
        >
          <mesh castShadow position={[0, -0.36, 0]}>
            <boxGeometry args={[0.2, 0.7, 0.2]} />
            <meshStandardMaterial color="#334155" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Monster({ refs, aura }: { refs: LimbRefs; aura: RefObject<THREE.Mesh | null> }) {
  return (
    <>
      {/* A faint red glow around the monster, so it can be seen through the fog. */}
      <mesh ref={aura} position={[0, 1.4, 0]}>
        <sphereGeometry args={[1.7, 16, 12]} />
        <meshBasicMaterial color="#ff2a2a" transparent opacity={0.1} depthWrite={false} />
      </mesh>
      <mesh castShadow position={[0, 1.4, 0]} rotation={[0.2, 0, 0]}>
        <boxGeometry args={[0.95, 1.1, 0.6]} />
        <meshStandardMaterial color="#3b1450" roughness={0.8} />
      </mesh>
      <mesh castShadow position={[0, 2.2, 0.12]}>
        <sphereGeometry args={[0.42, 14, 14]} />
        <meshStandardMaterial color="#4c1d63" roughness={0.7} />
      </mesh>
      <mesh position={[0, 2.05, 0.38]}>
        <boxGeometry args={[0.55, 0.22, 0.16]} />
        <meshStandardMaterial color="#1a0a22" roughness={0.9} />
      </mesh>
      {[-0.2, -0.07, 0.07, 0.2].map((x) => (
        <mesh key={x} position={[x, 2.1, 0.47]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.04, 0.12, 4]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.5} />
        </mesh>
      ))}
      {[-0.17, 0.17].map((x) => (
        <mesh key={`eye${x}`} position={[x, 2.34, 0.45]}>
          <sphereGeometry args={[0.08, 8, 8]} />
          <meshStandardMaterial color="#ff2a2a" emissive="#ff0000" emissiveIntensity={3} />
        </mesh>
      ))}
      {([-1, 1] as const).map((side) => (
        <group
          key={`arm${side}`}
          ref={side < 0 ? refs.leftArm : refs.rightArm}
          position={[side * 0.65, 1.85, 0]}
        >
          <mesh castShadow position={[0, -0.45, 0]}>
            <boxGeometry args={[0.24, 0.95, 0.24]} />
            <meshStandardMaterial color="#3b1450" roughness={0.8} />
          </mesh>
          {side > 0 && (
            <group position={[0, -0.95, 0]}>
              {/* A huge axe: a long handle with a heavy blade at the far end. */}
              <mesh castShadow position={[0, -0.7, 0]}>
                <cylinderGeometry args={[0.07, 0.07, 2.6, 8]} />
                <meshStandardMaterial color="#4a3426" roughness={0.9} />
              </mesh>
              <mesh castShadow position={[0, -1.85, 0.32]}>
                <boxGeometry args={[0.14, 0.95, 0.85]} />
                <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.35} />
              </mesh>
              <mesh position={[0, -1.85, 0.74]}>
                <boxGeometry args={[0.05, 0.95, 0.06]} />
                <meshStandardMaterial color="#e5e7eb" metalness={0.9} roughness={0.2} />
              </mesh>
            </group>
          )}
        </group>
      ))}
      {([-1, 1] as const).map((side) => (
        <group
          key={`leg${side}`}
          ref={side < 0 ? refs.leftLeg : refs.rightLeg}
          position={[side * 0.25, 0.9, 0]}
        >
          <mesh castShadow position={[0, -0.42, 0]}>
            <boxGeometry args={[0.3, 0.85, 0.3]} />
            <meshStandardMaterial color="#2a0e3a" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </>
  );
}

interface LimbRefs {
  leftArm: RefObject<THREE.Group | null>;
  rightArm: RefObject<THREE.Group | null>;
  leftLeg: RefObject<THREE.Group | null>;
  rightLeg: RefObject<THREE.Group | null>;
}

export function Figure({
  id,
  index,
  viewRef,
  shown,
}: {
  id: string;
  index: number;
  viewRef: RefObject<MatchView>;
  shown: RefObject<Map<string, Shown>>;
}) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const bar = useRef<THREE.Mesh>(null);
  const aura = useRef<THREE.Mesh>(null);
  const refs: LimbRefs = {
    leftArm: useRef<THREE.Group>(null),
    rightArm: useRef<THREE.Group>(null),
    leftLeg: useRef<THREE.Group>(null),
    rightLeg: useRef<THREE.Group>(null),
  };
  const cycle = useRef(0);
  const [labelShown, setLabelShown] = useState(false);
  const labelRef = useRef(false);

  const initial = viewRef.current?.players.find((p) => p.id === id);
  const isMonster = initial?.role === "monster";
  const name = initial?.name ?? "";

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const view = viewRef.current;
    const map = shown.current;
    const group = root.current;
    const inner = body.current;
    if (!view || !map || !group || !inner) return;
    const player = view.players.find((p) => p.id === id);
    const visible =
      !!player?.position && player.status !== "escaped" && player.status !== "captured";
    // You never see your own body: the camera is inside it.
    group.visible = visible && id !== view.you;
    if (!player || !player.position || !visible) {
      map.delete(id);
      if (labelRef.current) {
        labelRef.current = false;
        setLabelShown(false);
      }
      return;
    }

    const target = player.position;
    const current = map.get(id) ?? { x: target.x, z: target.z, heading: Math.PI, speed: 0 };
    const blend = 1 - Math.exp(-14 * dt);
    const nextX = current.x + (target.x - current.x) * blend;
    const nextZ = current.z + (target.z - current.z) * blend;
    const moved = Math.hypot(nextX - current.x, nextZ - current.z);
    const speed = dt > 0 ? current.speed + (moved / dt - current.speed) * 0.25 : current.speed;
    let heading = current.heading;
    if (moved > 0.002)
      heading = turnToward(heading, Math.atan2(nextX - current.x, nextZ - current.z), 0.25);
    map.set(id, { x: nextX, z: nextZ, heading, speed });

    group.position.set(nextX, 0, nextZ);
    inner.rotation.y = heading;

    // Names only show on teammates close by. They never show for the monster, and the monster
    // sees no names, because a floating label can be read through walls.
    const mine = map.get(view.you);
    const viewerIsSurvivor = view.players.find((p) => p.id === view.you)?.role === "survivor";
    const closeEnough =
      !!mine &&
      viewerIsSurvivor &&
      player.role === "survivor" &&
      id !== view.you &&
      Math.hypot(mine.x - nextX, mine.z - nextZ) < 8;
    if (labelRef.current !== closeEnough) {
      labelRef.current = closeEnough;
      setLabelShown(closeEnough);
    }

    const cut = view.cutscene;
    const struck = !!cut && cut.victimId === id && cut.t >= CUTSCENE.slamAt;
    const downed = player.status === "downed" || struck;
    cycle.current += speed * dt * 1.7;
    const swing = downed ? 0 : Math.sin(cycle.current) * Math.min(1, speed / 3) * 0.9;
    if (refs.leftLeg.current) refs.leftLeg.current.rotation.x = swing;
    if (refs.rightLeg.current) refs.rightLeg.current.rotation.x = -swing;
    if (refs.leftArm.current) refs.leftArm.current.rotation.x = -swing * 0.8;
    if (refs.rightArm.current) {
      // The monster holds the axe out in front; in the ending it lifts it high and brings it down.
      refs.rightArm.current.rotation.x = isMonster
        ? axeAngle(cut?.t ?? null) + swing * 0.3
        : swing * 0.8;
    }

    // Downed players lie on the ground, hidden players crouch in the bush.
    const scale = isMonster ? 1.25 : 1;
    inner.scale.set(scale, player.hidden ? scale * 0.55 : scale, scale);
    inner.rotation.x += ((downed ? -1.45 : 0) - inner.rotation.x) * (1 - Math.exp(-10 * dt));
    inner.position.y += ((downed ? 0.35 : 0) - inner.position.y) * (1 - Math.exp(-10 * dt));

    if (aura.current) {
      const pulse = 1 + Math.sin(performance.now() / 260) * 0.08;
      aura.current.scale.setScalar(pulse);
      const material = aura.current.material as THREE.MeshBasicMaterial;
      // A stunned monster glows blue instead.
      material.color.set(player.stunned ? "#60a5fa" : "#ff2a2a");
      material.opacity = player.stunned ? 0.22 : 0.1;
    }

    if (bar.current) {
      bar.current.visible = downed;
      bar.current.scale.x = Math.max(0.001, player.rescue);
    }
  });

  return (
    <group ref={root} visible={false}>
      <group ref={body}>
        {isMonster ? (
          <Monster refs={refs} aura={aura} />
        ) : (
          <Survivor color={SURVIVOR_COLORS[index % SURVIVOR_COLORS.length]!} refs={refs} />
        )}
      </group>
      <mesh ref={bar} position={[0, 2.8, 0]} visible={false}>
        <boxGeometry args={[1, 0.12, 0.12]} />
        <meshBasicMaterial color="#fbbf24" />
      </mesh>
      {labelShown && (
        <Html position={[0, isMonster ? 3.1 : 2.4, 0]} center style={{ pointerEvents: "none" }}>
          <span
            className={`whitespace-nowrap rounded bg-black/55 px-1.5 py-0.5 text-[11px] font-bold ${
              isMonster ? "text-red-400" : "text-sky-100"
            }`}
          >
            {name}
          </span>
        </Html>
      )}
    </group>
  );
}
