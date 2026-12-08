import * as THREE from "three";
import { seededRandom } from "./random";

function makeTexture(
  size: number,
  repeatX: number,
  repeatY: number,
  paint: (ctx: CanvasRenderingContext2D, size: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) paint(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function makeGrassTexture(): THREE.CanvasTexture {
  return makeTexture(256, 70, 70, (ctx, size) => {
    const random = seededRandom(11);
    ctx.fillStyle = "#2d5428";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 5000; i += 1) {
      const light = 18 + random() * 22;
      ctx.fillStyle = `hsl(${88 + random() * 40} 45% ${light}%)`;
      ctx.fillRect(random() * size, random() * size, 1 + random() * 2, 2 + random() * 4);
    }
  });
}

export function makeStoneTexture(): THREE.CanvasTexture {
  return makeTexture(256, 6, 5, (ctx, size) => {
    const random = seededRandom(23);
    const tiles = 4;
    const step = size / tiles;
    for (let row = 0; row < tiles; row += 1) {
      for (let col = 0; col < tiles; col += 1) {
        const shade = 88 + random() * 36;
        ctx.fillStyle = `rgb(${shade} ${shade + 4} ${shade + 2})`;
        ctx.fillRect(col * step, row * step, step, step);
      }
    }
    for (let i = 0; i < 1400; i += 1) {
      const shade = 60 + random() * 80;
      ctx.fillStyle = `rgba(${shade} ${shade} ${shade} 0.35)`;
      ctx.fillRect(random() * size, random() * size, 1 + random() * 2, 1 + random() * 2);
    }
    // Moss in a few tiles, then dark grout lines.
    for (let i = 0; i < 90; i += 1) {
      ctx.fillStyle = `rgba(60 ${90 + random() * 40} 50 0.3)`;
      ctx.fillRect(random() * size, random() * size, 2 + random() * 5, 2 + random() * 5);
    }
    ctx.fillStyle = "#2b2f2d";
    for (let i = 0; i <= tiles; i += 1) {
      ctx.fillRect(i * step - 1, 0, 2, size);
      ctx.fillRect(0, i * step - 1, size, 2);
    }
  });
}
