import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ESCAPE_CONFIG as C } from "../../config";
import type { MatchView } from "../../match";

const NIGHT = { sky: new THREE.Color("#070d17"), fog: new THREE.Color("#0b1422") };
const DOOM = { sky: new THREE.Color("#3d0505"), fog: new THREE.Color("#5a0a08") };
const FEAR = new THREE.Color("#4a0f0f");

/** True once the towers have failed: the sky turns red for the final chase. */
export const isDoom = (view: MatchView) => view.phase === "doom" || view.phase === "cutscene";

/** Painted sky for the dome: a dark gradient, stars, and stone ribs that meet overhead. */
function makeDomeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const g = canvas.getContext("2d")!;
  const gradient = g.createLinearGradient(0, 512, 0, 0);
  gradient.addColorStop(0, "#1a2233");
  gradient.addColorStop(0.5, "#0b1220");
  gradient.addColorStop(1, "#05080f");
  g.fillStyle = gradient;
  g.fillRect(0, 0, 1024, 512);
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 700; i += 1) {
    g.fillStyle = `rgba(255,255,255,${0.35 + random() * 0.65})`;
    const size = random() < 0.1 ? 2.2 : 1.2;
    g.fillRect(random() * 1024, random() * 440, size, size);
  }
  g.strokeStyle = "rgba(60,66,78,0.95)";
  g.lineWidth = 9;
  for (let i = 0; i < 16; i += 1) {
    g.beginPath();
    g.moveTo((i / 16) * 1024, 512);
    g.lineTo((i / 16) * 1024, 0);
    g.stroke();
  }
  for (const y of [120, 260, 400]) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(1024, y);
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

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
  const dome = useRef<THREE.MeshBasicMaterial>(null);
  const texture = useMemo(makeDomeTexture, []);
  useEffect(() => () => texture.dispose(), [texture]);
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
    if (dome.current) dome.current.color.set("#ffffff").lerp(new THREE.Color("#ff4b3a"), b * 0.85);
  });

  return (
    <>
      <color attach="background" args={["#070d17"]} />
      <fog attach="fog" args={["#0b1422", 14, 75]} />
      <hemisphereLight ref={hemisphere} args={["#8fb0d8", "#243a25", 0.75]} />
      {/* A stone dome closes the arena in; the walls carry it. */}
      <mesh position={[0, 8, 0]} scale={[C.MAP_HALF_WIDTH + 6, 44, C.MAP_HALF_DEPTH + 6]}>
        <sphereGeometry args={[1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshBasicMaterial ref={dome} map={texture} side={THREE.BackSide} fog={false} />
      </mesh>
    </>
  );
}
