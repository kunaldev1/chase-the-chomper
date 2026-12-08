import { useEffect, useMemo } from "react";
import { ESCAPE_CONFIG as C } from "../../config";
import { Instances, type Item } from "./Instances";
import { seededRandom } from "./random";
import { makeGrassTexture, makeStoneTexture } from "./textures";

const COURTYARD = { halfWidth: 13, halfDepth: 10 };
const STONE_PATCHES = [
  { x: 0, z: 0, width: COURTYARD.halfWidth * 2, depth: COURTYARD.halfDepth * 2 },
  { x: 0, z: 12.6, width: 6, depth: 5.2 },
  { x: 0, z: -12.6, width: 6, depth: 5.2 },
  { x: -16, z: -6, width: 7, depth: 6 },
  { x: 16, z: -6, width: 7, depth: 6 },
];

const inStone = (x: number, z: number, margin: number) =>
  STONE_PATCHES.some(
    (p) => Math.abs(x - p.x) < p.width / 2 + margin && Math.abs(z - p.z) < p.depth / 2 + margin,
  );

function buildGrass(): Item[] {
  const random = seededRandom(5);
  const items: Item[] = [];
  while (items.length < 3200) {
    const x = (random() - 0.5) * 54;
    const z = (random() - 0.5) * 42;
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

function buildWalls(): Item[] {
  const random = seededRandom(9);
  const items: Item[] = [];
  const segment = 2.8;
  const halfX = C.MAP_HALF_WIDTH + 1.6;
  const halfZ = C.MAP_HALF_DEPTH + 1.6;
  const add = (x: number, z: number, alongX: boolean) => {
    if (random() < 0.12) return; // Broken gaps make it look ruined.
    const height = 0.7 + random() * 1.7;
    const shade = 90 + random() * 40;
    items.push({
      position: [x, height / 2, z],
      scale: alongX ? [segment, height, 0.9] : [0.9, height, segment],
      color: `rgb(${shade} ${shade + 3} ${shade})`,
    });
  };
  for (let x = -halfX + segment / 2; x < halfX; x += segment) {
    add(x, -halfZ, true);
    if (Math.abs(x) > 4) add(x, halfZ, true); // Keep the area behind the gate open.
  }
  for (let z = -halfZ + segment / 2; z < halfZ; z += segment) {
    add(-halfX, z, false);
    add(halfX, z, false);
  }
  return items;
}

function buildTrees(): { trunks: Item[]; crowns: Item[]; upper: Item[] } {
  const random = seededRandom(31);
  const trunks: Item[] = [];
  const crowns: Item[] = [];
  const upper: Item[] = [];
  while (trunks.length < 90) {
    const x = (random() - 0.5) * 100;
    const z = (random() - 0.5) * 80;
    if (Math.abs(x) < 25 && Math.abs(z) < 19.5) continue;
    const size = 0.8 + random() * 1.0;
    const green = `hsl(${105 + random() * 30} 40% ${12 + random() * 10}%)`;
    trunks.push({ position: [x, 1.6 * size, z], scale: [size, size, size], color: "#3b2a1c" });
    crowns.push({ position: [x, 4.2 * size, z], scale: [size, size, size], color: green });
    upper.push({
      position: [x, 6 * size, z],
      scale: [size * 0.7, size * 0.8, size * 0.7],
      color: green,
    });
  }
  return { trunks, crowns, upper };
}

export function Terrain() {
  const grassTexture = useMemo(makeGrassTexture, []);
  const stoneTexture = useMemo(makeStoneTexture, []);
  const grass = useMemo(buildGrass, []);
  const walls = useMemo(buildWalls, []);
  const trees = useMemo(buildTrees, []);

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
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial map={grassTexture} roughness={1} />
      </mesh>
      {STONE_PATCHES.map((p) => (
        <mesh
          key={`${p.x},${p.z}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[p.x, 0.03, p.z]}
          receiveShadow
        >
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

      <Instances items={trees.trunks} castShadow>
        <cylinderGeometry args={[0.25, 0.4, 3.2, 6]} />
        <meshStandardMaterial roughness={1} />
      </Instances>
      <Instances items={trees.crowns} castShadow>
        <coneGeometry args={[1.9, 3.8, 7]} />
        <meshStandardMaterial roughness={1} />
      </Instances>
      <Instances items={trees.upper}>
        <coneGeometry args={[1.5, 3, 7]} />
        <meshStandardMaterial roughness={1} />
      </Instances>
    </>
  );
}
