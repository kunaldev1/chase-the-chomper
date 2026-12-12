import { useEffect, useMemo } from "react";
import { useQuality } from "@/lib/quality";
import { BUILDINGS, ESCAPE_CONFIG as C, TEMPLE_MAP } from "../../config";
import { Instances, type Item } from "./Instances";
import { seededRandom } from "./random";
import { makeGrassTexture, makeStoneTexture } from "./textures";

const STONE_PATCHES = [
  // The temple courtyard, the paths to the gate and to the monster's den.
  { x: 0, z: 0, width: 50, depth: 34 },
  { x: 0, z: 27.5, width: 6, depth: 21 },
  { x: 0, z: -23.5, width: 6, depth: 13 },
  { x: 0, z: -30, width: 10, depth: 8 },
  // Each tower stands on a stone pad, and each building has a stone floor.
  ...TEMPLE_MAP.mechanisms.map((m) => ({ x: m.x, z: m.z, width: 10, depth: 9 })),
  ...BUILDINGS.map((b) => ({ x: b.x, z: b.z, width: b.hw * 2 + 1, depth: b.hd * 2 + 1 })),
];

const inStone = (x: number, z: number, margin: number) =>
  STONE_PATCHES.some(
    (p) => Math.abs(x - p.x) < p.width / 2 + margin && Math.abs(z - p.z) < p.depth / 2 + margin,
  );

function buildGrass(detail: number): Item[] {
  const random = seededRandom(5);
  const items: Item[] = [];
  while (items.length < Math.round(12000 * detail)) {
    const x = (random() - 0.5) * C.MAP_HALF_WIDTH * 2;
    const z = (random() - 0.5) * C.MAP_HALF_DEPTH * 2;
    if (inStone(x, z, 0.3)) continue;
    const height = 0.7 + random() * 1.1;
    items.push({
      position: [x, 0, z],
      scale: [0.8 + random() * 0.6, height, 0.8 + random() * 0.6],
      rotationY: random() * Math.PI,
      color: `hsl(${85 + random() * 40} 50% ${20 + random() * 18}%)`,
    });
  }
  return items;
}

/** The tall outer wall. Together with the dome it closes the arena in. */
function buildWalls(): Item[] {
  const random = seededRandom(9);
  const items: Item[] = [];
  const segment = 2.8;
  const halfX = C.MAP_HALF_WIDTH + 1.6;
  const halfZ = C.MAP_HALF_DEPTH + 1.6;
  const add = (x: number, z: number, alongX: boolean) => {
    const height = 8 + random() * 1.6;
    const shade = 62 + random() * 28;
    const scale: [number, number, number] = alongX
      ? [segment, height, 1.4]
      : [1.4, height, segment];
    items.push({
      position: [x, height / 2, z],
      scale,
      color: `rgb(${shade} ${shade + 3} ${shade})`,
    });
    // Crenellations along the top.
    if (random() < 0.6) {
      const cap: [number, number, number] = alongX
        ? [segment * 0.45, 1, 1.6]
        : [1.6, 1, segment * 0.45];
      items.push({
        position: [x, height + 0.5, z],
        scale: cap,
        color: `rgb(${shade - 8} ${shade - 5} ${shade - 8})`,
      });
    }
  };
  for (let x = -halfX + segment / 2; x < halfX; x += segment) {
    add(x, -halfZ, true);
    if (Math.abs(x) > 4) add(x, halfZ, true); // The gate stands in the gap on the south side.
  }
  for (let z = -halfZ + segment / 2; z < halfZ; z += segment) {
    add(-halfX, z, false);
    add(halfX, z, false);
  }
  return items;
}

export function Terrain() {
  const grassTexture = useMemo(makeGrassTexture, []);
  const stoneTexture = useMemo(makeStoneTexture, []);
  const { profile } = useQuality();
  const grass = useMemo(() => buildGrass(profile.detail), [profile.detail]);
  const walls = useMemo(buildWalls, []);

  useEffect(
    () => () => {
      grassTexture.dispose();
      stoneTexture.dispose();
    },
    [grassTexture, stoneTexture],
  );

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[240, 200]} />
        <meshStandardMaterial map={grassTexture} roughness={1} />
      </mesh>
      {STONE_PATCHES.map((p, index) => (
        <mesh key={index} rotation={[-Math.PI / 2, 0, 0]} position={[p.x, 0.03, p.z]} receiveShadow>
          <planeGeometry args={[p.width, p.depth]} />
          <meshStandardMaterial map={stoneTexture} roughness={0.95} />
        </mesh>
      ))}

      <Instances items={grass} receiveShadow>
        <coneGeometry args={[0.09, 0.8, 3]} />
        <meshStandardMaterial roughness={1} />
      </Instances>

      <Instances items={walls} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.95} />
      </Instances>
    </>
  );
}
