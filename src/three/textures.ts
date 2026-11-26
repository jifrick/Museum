import * as THREE from 'three';
import type { FrameSlot, GraphicsQuality } from '../types/museum';

export interface TextureBundle {
  limestone: THREE.CanvasTexture;
  marble: THREE.CanvasTexture;
  herringboneOak: THREE.CanvasTexture;
  paleOak: THREE.CanvasTexture;
  obsidianTile: THREE.CanvasTexture;
  birchHerringbone: THREE.CanvasTexture;
  glassSail: THREE.CanvasTexture;
  skylight: THREE.CanvasTexture;
  skyDome: THREE.CanvasTexture;
  plazaSign: THREE.CanvasTexture;
  totemPoster: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createTiledTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

function drawNoiseSpeckles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  lightColor: string,
  darkColor: string
): void {
  for (let i = 0; i < count; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * w;
    const py = Math.abs(y) * h;
    ctx.fillStyle = i % 2 === 0 ? lightColor : darkColor;
    ctx.fillRect(px, py, 2, 2);
  }
}

function drawLimestoneCanvas(size: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#e5dec9';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      const shade = ((r * 3 + c * 5) % 4) * 3 - 5;
      ctx.fillStyle = `rgb(${229 + shade}, ${222 + shade}, ${201 + shade})`;
      ctx.fillRect(c * step + 1, r * step + 1, step - 2, step - 2);
    }
  }

  drawNoiseSpeckles(
    ctx,
    size,
    size,
    size * 3,
    'rgba(255,252,244,0.22)',
    'rgba(160,148,125,0.16)'
  );

  ctx.strokeStyle = 'rgba(155, 144, 124, 0.45)';
  ctx.lineWidth = Math.max(1, size / 256);
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  return canvas;
}

function drawMarbleCanvas(size: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#f4f0e8';
  ctx.fillRect(0, 0, size, size);

  // Subtle organic marble veins
  for (let v = 0; v < 14; v++) {
    ctx.beginPath();
    let y = (v / 14) * size;
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += size / 16) {
      y += Math.sin(x * 0.02 + v * 1.7) * (size * 0.035);
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle =
      v % 3 === 0 ? 'rgba(205, 185, 145, 0.24)' : 'rgba(175, 170, 162, 0.22)';
    ctx.lineWidth = Math.max(1, (size / 512) * (v % 2 === 0 ? 2.2 : 1.1));
    ctx.stroke();
  }

  // Polished tile borders
  ctx.strokeStyle = 'rgba(195, 187, 173, 0.36)';
  ctx.lineWidth = Math.max(1, size / 256);
  const half = size / 2;
  ctx.strokeRect(0, 0, half, half);
  ctx.strokeRect(half, 0, half, half);
  ctx.strokeRect(0, half, half, half);
  ctx.strokeRect(half, half, half, half);
  return canvas;
}

function drawHerringboneCanvas(
  size: number,
  baseHex: string,
  grainRgba: string,
  darkHex: string,
  lightHex: string
): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const plankW = size / 8;
  const plankH = size / 4;

  for (let row = -2; row < 10; row++) {
    for (let col = -2; col < 10; col++) {
      const idx = Math.abs(row * 7 + col * 11) % 3;
      ctx.save();
      const cx = col * plankW;
      const cy = row * plankW;
      ctx.translate(cx, cy);
      ctx.rotate((row + col) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
      ctx.fillStyle = idx === 0 ? baseHex : idx === 1 ? lightHex : darkHex;
      ctx.fillRect(-plankW * 0.5, -plankH * 0.5, plankW - 1.5, plankH - 1.5);
      ctx.strokeStyle = grainRgba;
      ctx.lineWidth = 1;
      for (let g = 1; g < 4; g++) {
        const gx = -plankW * 0.5 + (plankW * g) / 4;
        ctx.beginPath();
        ctx.moveTo(gx, -plankH * 0.45);
        ctx.lineTo(gx, plankH * 0.45);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(20, 12, 6, 0.16)';
      ctx.strokeRect(-plankW * 0.5, -plankH * 0.5, plankW - 1.5, plankH - 1.5);
      ctx.restore();
    }
  }
  return canvas;
}

function drawPaleOakCanvas(size: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#d8b496';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const h = size / rows;
  for (let r = 0; r < rows; r++) {
    const shade = ((r * 5) % 3) * 4 - 4;
    ctx.fillStyle = `rgb(${216 + shade}, ${180 + shade}, ${150 + shade})`;
    ctx.fillRect(0, r * h, size, h - 1);
    ctx.strokeStyle = 'rgba(155, 112, 82, 0.14)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 4; g++) {
      const gy = r * h + (h * (g + 0.5)) / 4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(size, gy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(125, 88, 62, 0.24)';
    ctx.fillRect(0, (r + 1) * h - 1.2, size, 1.2);
  }
  return canvas;
}

function drawObsidianCanvas(size: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#0e111a';
  ctx.fillRect(0, 0, size, size);
  drawNoiseSpeckles(
    ctx,
    size,
    size,
    size * 2,
    'rgba(90, 115, 160, 0.08)',
    'rgba(5, 6, 12, 0.22)'
  );
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.09)';
  ctx.lineWidth = 1;
  const half = size / 2;
  ctx.strokeRect(0, 0, half, half);
  ctx.strokeRect(half, half, half, half);
  return canvas;
}

function drawGlassSailCanvas(size: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(205, 226, 245, 0.72)');
  grad.addColorStop(0.5, 'rgba(232, 242, 252, 0.52)');
  grad.addColorStop(1, 'rgba(182, 210, 236, 0.68)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 8;
  ctx.strokeStyle = 'rgba(72, 86, 104, 0.68)';
  ctx.lineWidth = Math.max(1.5, size / 220);
  for (let i = 0; i <= cols; i++) {
    const x = (i / cols) * size;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    const y = (j / rows) * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Subtle architectural white highlight glint
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.2);
  ctx.lineTo(size, size * 0.8);
  ctx.stroke();

  return canvas;
}

function drawSkylightCanvas(size: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.08,
    size * 0.5,
    size * 0.5,
    size * 0.72
  );
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.6, '#f4f8fc');
  grad.addColorStop(1, '#dce8f5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const cells = 6;
  const step = size / cells;
  ctx.strokeStyle = '#c8c2b6';
  ctx.lineWidth = Math.max(2, size / 96);
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  return canvas;
}

function drawSkyDomeCanvas(w: number, h: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#4c8ed9');
  grad.addColorStop(0.32, '#85b9eb');
  grad.addColorStop(0.55, '#cfe4f7');
  grad.addColorStop(0.68, '#f6efe3');
  grad.addColorStop(1.0, '#e5dec9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit cirrus puffs
  for (let i = 0; i < 42; i++) {
    const cx = ((Math.sin(i * 45.12) * 0.5 + 0.5) * w);
    const cy = h * (0.18 + (i % 7) * 0.045);
    const r = (0.06 + (i % 5) * 0.025) * h;
    const cloud = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    cloud.addColorStop(0, 'rgba(255, 255, 255, 0.38)');
    cloud.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 2.2, r * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

function drawPlazaSignCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(1536, 256);
  const bg = ctx.createLinearGradient(0, 0, 1536, 256);
  bg.addColorStop(0, '#1e212b');
  bg.addColorStop(0.5, '#292d3a');
  bg.addColorStop(1, '#1e212b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1536, 256);

  // Brushed brass border
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 1512, 232);

  // Metallic gold text gradient
  const gold = ctx.createLinearGradient(0, 60, 0, 196);
  gold.addColorStop(0, '#fff2c2');
  gold.addColorStop(0.45, '#e2bf63');
  gold.addColorStop(1, '#b68928');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = gold;
  ctx.font = '600 66px Georgia, "Times New Roman", serif';
  ctx.fillText('THE MUSEUM OF MY MEMORIES', 768, 126);

  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(226, 191, 99, 0.72)';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('CURATED PERSONAL ARCHIVES  •  ESTABLISHED FOR ETERNAL MOMENTS', 768, 196);

  return canvas;
}

function drawTotemPosterCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(512, 768);
  ctx.fillStyle = '#f8f5ef';
  ctx.fillRect(0, 0, 512, 768);

  ctx.fillStyle = '#1d222e';
  ctx.fillRect(28, 28, 456, 360);

  // Architectural glass-sail emblem
  const grad = ctx.createLinearGradient(60, 60, 440, 360);
  grad.addColorStop(0, '#d4af37');
  grad.addColorStop(0.5, '#e8b4b8');
  grad.addColorStop(1, '#00f0ff');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(90, 340);
  ctx.quadraticCurveTo(170, 80, 360, 110);
  ctx.quadraticCurveTo(280, 260, 420, 340);
  ctx.stroke();

  ctx.fillStyle = '#1b1d24';
  ctx.font = '700 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE MUSEUM OF', 256, 468);
  ctx.fillText('MY MEMORIES', 256, 510);

  ctx.fillStyle = '#7b6c55';
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('FOUR CURATED WINGS', 256, 578);
  ctx.fillText('FAMILY  •  LOVE  •  FRIENDS  •  JOURNEY', 256, 614);

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 732);

  return canvas;
}

export function createWingSignTexture(
  title: string,
  subtitle: string,
  accentHex: string
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 224);
  ctx.fillStyle = '#1e1c1a';
  ctx.fillRect(0, 0, 1024, 224);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 1004, 204);

  ctx.fillStyle = '#f8f4eb';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 44px Georgia, "Times New Roman", serif';
  ctx.fillText(title, 512, 92);

  ctx.fillStyle = accentHex;
  ctx.font = '500 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 512, 156);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEmptySlotCanvasTexture(slot: FrameSlot): THREE.CanvasTexture {
  const aspect = slot.height / Math.max(0.1, slot.width);
  const w = 640;
  const h = Math.max(360, Math.min(900, Math.round(640 * aspect)));
  const [canvas, ctx] = makeCanvas(w, h);

  const isDarkWing = slot.wing === 'friends';
  ctx.fillStyle = isDarkWing ? '#ebe8ee' : '#f4efe6';
  ctx.fillRect(0, 0, w, h);

  // Subtle woven linen micro-pattern
  ctx.strokeStyle = isDarkWing ? 'rgba(60,65,85,0.045)' : 'rgba(130,115,92,0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Archival inner mat bevel
  const padOuter = 36;
  const padInner = 48;
  ctx.strokeStyle = 'rgba(120, 108, 92, 0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(padOuter, padOuter, w - padOuter * 2, h - padOuter * 2);

  ctx.strokeStyle = 'rgba(165, 148, 122, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(padInner, padInner, w - padInner * 2, h - padInner * 2);

  const cx = w * 0.5;
  const cy = h * 0.5;

  // Minimalist centered museum frame icon
  ctx.save();
  ctx.translate(cx, cy - 52);
  ctx.strokeStyle = '#9a8c76';
  ctx.lineWidth = 3;
  ctx.strokeRect(-40, -30, 80, 60);
  ctx.beginPath();
  ctx.arc(-15, -9, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-32, 22);
  ctx.lineTo(-9, -2);
  ctx.lineTo(8, 13);
  ctx.lineTo(22, 2);
  ctx.lineTo(34, 22);
  ctx.stroke();
  ctx.restore();

  // Typography
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5f5547';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${slot.slotLabel} • Ready for Memory`, cx, cy + 34);

  const hasCustomMetadata =
    slot.story.trim().length > 0 || slot.date.trim().length > 0;
  ctx.fillStyle = '#8b7d6b';
  ctx.font = '500 19px Georgia, serif';
  ctx.fillText(
    hasCustomMetadata ? slot.title : 'Click frame to inspect or upload',
    cx,
    cy + 74
  );

  if (slot.date.trim()) {
    ctx.fillStyle = '#9b8d7a';
    ctx.font = '500 16px system-ui, sans-serif';
    ctx.fillText(slot.date, cx, cy + 108);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTextureBundle(quality: GraphicsQuality): TextureBundle {
  const texSize = quality === 'high' ? 512 : 256;
  const maxAniso = quality === 'high' ? 8 : 2;

  const limestone = createTiledTexture(drawLimestoneCanvas(texSize), 18, 14, maxAniso);
  const marble = createTiledTexture(drawMarbleCanvas(texSize), 7, 6, maxAniso);
  const herringboneOak = createTiledTexture(
    drawHerringboneCanvas(
      texSize,
      '#7a4e2d',
      'rgba(48, 26, 12, 0.25)',
      '#684023',
      '#8b5a34'
    ),
    6,
    6,
    maxAniso
  );
  const paleOak = createTiledTexture(drawPaleOakCanvas(texSize), 5, 5, maxAniso);
  const obsidianTile = createTiledTexture(drawObsidianCanvas(texSize), 8, 9, maxAniso);
  const birchHerringbone = createTiledTexture(
    drawHerringboneCanvas(
      texSize,
      '#e4c69c',
      'rgba(165, 122, 74, 0.22)',
      '#d8b688',
      '#eed5b0'
    ),
    6,
    6,
    maxAniso
  );
  const glassSail = createTiledTexture(drawGlassSailCanvas(texSize), 3, 3, maxAniso);
  const skylight = createTiledTexture(drawSkylightCanvas(texSize), 2, 2, maxAniso);
  const skyDome = new THREE.CanvasTexture(drawSkyDomeCanvas(1024, 512));
  skyDome.colorSpace = THREE.SRGBColorSpace;

  const plazaSign = new THREE.CanvasTexture(drawPlazaSignCanvas());
  plazaSign.colorSpace = THREE.SRGBColorSpace;
  plazaSign.anisotropy = maxAniso;

  const totemPoster = new THREE.CanvasTexture(drawTotemPosterCanvas());
  totemPoster.colorSpace = THREE.SRGBColorSpace;

  return {
    limestone,
    marble,
    herringboneOak,
    paleOak,
    obsidianTile,
    birchHerringbone,
    glassSail,
    skylight,
    skyDome,
    plazaSign,
    totemPoster,
    dispose: () => {
      limestone.dispose();
      marble.dispose();
      herringboneOak.dispose();
      paleOak.dispose();
      obsidianTile.dispose();
      birchHerringbone.dispose();
      glassSail.dispose();
      skylight.dispose();
      skyDome.dispose();
      plazaSign.dispose();
      totemPoster.dispose();
    }
  };
}
