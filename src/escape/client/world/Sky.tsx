import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import * as THREE from "three";
import type { MatchView } from "../../match";

const NIGHT = { sky: new THREE.Color("#070d17"), fog: new THREE.Color("#0b1422") };
const DOOM = { sky: new THREE.Color("#3d0505"), fog: new THREE.Color("#5a0a08") };
const FEAR = new THREE.Color("#4a0f0f");

/** True once the towers have failed: the sky turns red for the final chase. */
export const isDoom = (view: MatchView) => view.phase === "doom" || view.phase === "cutscene";

/**
 * The night sky, moon and fog. When the monster is near the fog reddens, and when the towers
 * fail the whole sky slowly turns red. `blend` is shared so the lights can follow.
 */
export function Sky({
  viewRef,
  blend,
}: {
  viewRef: RefObject<MatchView>;
  blend: RefObject<number>;
}) {
  const hemisphere = useRef<THREE.HemisphereLight>(null);
  const moon = useRef<THREE.MeshBasicMaterial>(null);
  const stars = useRef<THREE.Group>(null);
  const mix = useRef(new THREE.Color());

  useFrame((state, rawDt) => {
    const view = viewRef.current;
    if (!view) return;
    const dt = Math.min(rawDt, 0.1);
    const target = isDoom(view) ? 1 : 0;
    blend.current += (target - blend.current) * (1 - Math.exp(-0.9 * dt));
    const b = blend.current;

    mix.current.copy(NIGHT.sky).lerp(DOOM.sky, b);
    if (state.scene.background instanceof THREE.Color) state.scene.background.copy(mix.current);
    const fog = state.scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color
        .copy(NIGHT.fog)
        .lerp(DOOM.fog, b)
        .lerp(FEAR, Math.min(1, view.fear) * 0.7);
      // The red sky closes in.
      fog.far = 75 - b * 25;
    }
    if (hemisphere.current) {
      hemisphere.current.color.set("#8fb0d8").lerp(new THREE.Color("#ff5a3c"), b);
      hemisphere.current.intensity = 0.75 - b * 0.15;
    }
    if (moon.current) moon.current.color.set("#e8f0ff").lerp(new THREE.Color("#ff2a1a"), b);
    if (stars.current) stars.current.visible = b < 0.6;
  });

  return (
    <>
      <color attach="background" args={["#070d17"]} />
      <fog attach="fog" args={["#0b1422", 14, 75]} />
      <hemisphereLight ref={hemisphere} args={["#8fb0d8", "#243a25", 0.75]} />
      <group ref={stars}>
        <Stars radius={130} depth={30} count={1400} factor={4} fade />
      </group>
      <mesh position={[-40, 45, -110]}>
        <sphereGeometry args={[5, 24, 24]} />
        <meshBasicMaterial ref={moon} color="#e8f0ff" fog={false} />
      </mesh>
    </>
  );
}
