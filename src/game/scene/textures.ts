import * as THREE from "three";

export function createTempleFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#262d2b";
    ctx.fillRect(0, 0, 512, 512);

    // Carved stone tiles
    const tileW = 128;
    const tileH = 128;
    for (let y = 0; y < 512; y += tileH) {
      for (let x = 0; x < 512; x += tileW) {
        const shade = 34 + ((x * 7 + y * 13) % 16);
        ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 4})`;
        ctx.fillRect(x + 3, y + 3, tileW - 6, tileH - 6);

        // Subtle mossy cracks
        ctx.strokeStyle = "rgba(42, 74, 48, 0.55)";
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, tileW - 4, tileH - 4);
      }
    }

    // Lane divider inlaid gold/stone strips
    ctx.fillStyle = "rgba(180, 145, 88, 0.35)";
    ctx.fillRect(166, 0, 8, 512);
    ctx.fillRect(338, 0, 8, 512);

    // Organic moss patches
    for (let i = 0; i < 40; i++) {
      const mx = (i * 97) % 512;
      const my = (i * 151) % 512;
      ctx.fillStyle = "rgba(48, 86, 52, 0.32)";
      ctx.beginPath();
      ctx.arc(mx, my, 10 + (i % 14), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRuinStoneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#2b3135";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      const offset = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = -32; x < 256; x += 64) {
        const v = 42 + ((x * 5 + y * 11) & 15);
        ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 6})`;
        ctx.fillRect(x + offset + 2, y + 2, 60, 28);
      }
    }
    // Moss drips
    ctx.fillStyle = "rgba(44, 82, 49, 0.38)";
    ctx.fillRect(0, 0, 256, 26);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
