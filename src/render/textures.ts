import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function addSubtleGrain(ctx: CanvasRenderingContext2D, size: number, amount = 12): void {
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

/** Stylized carved stone tile texture with faint bevel, subtle ancient etchings, and soft grain */
export function createStoneTexture(baseHex: string, edgeHex: string, variant = 0): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle corner shading for tactile depth
  const grad = ctx.createRadialGradient(size * 0.45, size * 0.42, size * 0.1, size * 0.5, size * 0.5, size * 0.72);
  grad.addColorStop(0, 'rgba(255,255,255,0.09)');
  grad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Carved inner border
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, size - 32, size - 32);

  // Subtle geometric ancient inlay pattern depending on variant
  ctx.strokeStyle = edgeHex;
  ctx.globalAlpha = 0.2;
  ctx.lineWidth = 2;
  if (variant % 3 === 1) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.16, 0, Math.PI * 2);
    ctx.stroke();
  } else if (variant % 3 === 2) {
    ctx.beginPath();
    ctx.moveTo(size / 2, size * 0.22);
    ctx.lineTo(size * 0.78, size / 2);
    ctx.lineTo(size / 2, size * 0.78);
    ctx.lineTo(size * 0.22, size / 2);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.strokeRect(size * 0.28, size * 0.28, size * 0.44, size * 0.44);
  }
  ctx.globalAlpha = 1;

  // Hairline stone crack
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (variant % 2 === 0) {
    ctx.moveTo(28, 178);
    ctx.lineTo(54, 162);
    ctx.lineTo(74, 171);
  } else {
    ctx.moveTo(195, 36);
    ctx.lineTo(176, 58);
    ctx.lineTo(188, 76);
  }
  ctx.stroke();

  addSubtleGrain(ctx, size, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Side masonry texture with horizontal ashlar blocks */
export function createMasonryTexture(baseHex: string): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.05)');
  grad.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 4;
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    const offset = row % 2 === 0 ? 64 : 128;
    ctx.beginPath();
    ctx.moveTo(offset, y);
    ctx.lineTo(offset, y + 64);
    ctx.stroke();
    if (row % 2 === 0) {
      ctx.beginPath();
      ctx.moveTo(offset + 128, y);
      ctx.lineTo(offset + 128, y + 64);
      ctx.stroke();
    }
  }

  addSubtleGrain(ctx, size, 12);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial glow sprite texture */
export function createGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)'): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, inner.replace(',1)', ',0.45)'));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Engraved plate symbol texture: diamond (amber), hourglass (cyan), crescent moon (violet) */
export function createPlateSymbolTexture(
  kind: 'plate' | 'echo_plate' | 'shadow_plate',
  active: boolean
): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);

  const bg =
    kind === 'echo_plate'
      ? active ? '#1e5b68' : '#25394f'
      : kind === 'shadow_plate'
        ? active ? '#412b6e' : '#25213e'
        : active ? '#734a26' : '#3a344c';

  const fg =
    kind === 'echo_plate'
      ? active ? '#7efcf2' : '#4ec3c7'
      : kind === 'shadow_plate'
        ? active ? '#ffd876' : '#b797f2'
        : active ? '#ffe28d' : '#d89b55';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  if (active) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, 128);
    g.addColorStop(0, kind === 'echo_plate' ? 'rgba(110,255,245,0.45)' : 'rgba(255,220,120,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 76, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.7;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = fg;
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;

  if (kind === 'plate') {
    // Diamond glyph
    ctx.beginPath();
    ctx.moveTo(size / 2, 72);
    ctx.lineTo(184, size / 2);
    ctx.lineTo(size / 2, 184);
    ctx.lineTo(72, size / 2);
    ctx.closePath();
    if (active) ctx.fill();
    else ctx.stroke();
  } else if (kind === 'echo_plate') {
    // Hourglass glyph
    ctx.beginPath();
    ctx.moveTo(86, 74);
    ctx.lineTo(170, 74);
    ctx.lineTo(128, 128);
    ctx.lineTo(170, 182);
    ctx.lineTo(86, 182);
    ctx.lineTo(128, 128);
    ctx.closePath();
    if (active) ctx.fill();
    else ctx.stroke();
  } else {
    // Crescent moon glyph
    ctx.beginPath();
    ctx.arc(size / 2 + 6, size / 2, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(size / 2 + 26, size / 2 - 12, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Clock face texture for background monumental clock towers */
export function createClockFaceTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#f2e8da';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3a334e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x1 = 128 + Math.cos(a) * 86;
    const y1 = 128 + Math.sin(a) * 86;
    const x2 = 128 + Math.cos(a) * 102;
    const y2 = 128 + Math.sin(a) * 102;
    ctx.lineWidth = i % 3 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Clock hands
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 - 44, 128 - 32);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + 38, 128 - 64);
  ctx.stroke();

  ctx.fillStyle = '#d4a652';
  ctx.beginPath();
  ctx.arc(128, 128, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Sky dome gradient equirect texture */
export function createSkyGradientTexture(top: string, mid: string, bottom: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, top);
  g.addColorStop(0.52, mid);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
