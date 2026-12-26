import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltRoadX: THREE.CanvasTexture;
  asphaltRoadZ: THREE.CanvasTexture;
  asphaltIntersection: THREE.CanvasTexture;
  cityGround: THREE.CanvasTexture;
  parkGrass: THREE.CanvasTexture;
  desertSand: THREE.CanvasTexture;
  waterTex: THREE.CanvasTexture;
  windowFacades: THREE.CanvasTexture[];
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(tex: THREE.CanvasTexture, anisotropy: number, repeat = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeRoadTexture(horizontal: boolean, anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Rich asphalt base
  ctx.fillStyle = '#333A45';
  ctx.fillRect(0, 0, size, size);

  // Subtle aggregate grain
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 42 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Sidewalk edges & curbs
  ctx.fillStyle = '#9BA4B0';
  if (horizontal) {
    ctx.fillRect(0, 0, size, 16);
    ctx.fillRect(0, size - 16, size, 16);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, 16, size, 4);
    ctx.fillRect(0, size - 20, size, 4);
    // Double yellow dashed center line
    ctx.fillStyle = '#FACC15';
    for (let x = 8; x < size; x += 64) {
      ctx.fillRect(x, size / 2 - 4, 34, 8);
    }
    // White edge lines
    ctx.fillStyle = 'rgba(241,245,249,0.75)';
    ctx.fillRect(0, 28, size, 3);
    ctx.fillRect(0, size - 31, size, 3);
  } else {
    ctx.fillRect(0, 0, 16, size);
    ctx.fillRect(size - 16, 0, 16, size);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(16, 0, 4, size);
    ctx.fillRect(size - 20, 0, 4, size);
    ctx.fillStyle = '#FACC15';
    for (let y = 8; y < size; y += 64) {
      ctx.fillRect(size / 2 - 4, y, 8, 34);
    }
    ctx.fillStyle = 'rgba(241,245,249,0.75)';
    ctx.fillRect(28, 0, 3, size);
    ctx.fillRect(size - 31, 0, 3, size);
  }

  return finalizeTexture(new THREE.CanvasTexture(c), anisotropy);
}

function makeIntersectionTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#333A45';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 42 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Corner sidewalk arcs
  ctx.fillStyle = '#9BA4B0';
  const corners = [
    [0, 0],
    [size - 20, 0],
    [0, size - 20],
    [size - 20, size - 20],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillRect(cx, cy, 20, 20);
  }

  // Crisp zebra crosswalks on all 4 sides
  ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  for (let p = 38; p < size - 44; p += 26) {
    ctx.fillRect(p, 10, 14, 24);
    ctx.fillRect(p, size - 34, 14, 24);
    ctx.fillRect(10, p, 24, 14);
    ctx.fillRect(size - 34, p, 24, 14);
  }

  return finalizeTexture(new THREE.CanvasTexture(c), anisotropy);
}

function makeGroundTexture(base: string, speck1: string, speck2: string, anisotropy: number, repeat = 2): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 2 + Math.random() * 5;
    ctx.fillStyle = i % 2 === 0 ? speck1 : speck2;
    ctx.fillRect(x, y, s, s);
  }

  // Subtle tile block grid feel for iconic low-poly look
  ctx.strokeStyle = 'rgba(0,0,0,0.06)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  return finalizeTexture(new THREE.CanvasTexture(c), anisotropy, repeat);
}

function makeWindowFacade(wallColor: string, windowLit: string, windowDark: string, anisotropy: number): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal concrete bands
  for (let y = 0; y < h; y += 32) {
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fillRect(0, y, w, 4);
  }

  const cols = 4;
  const rows = 8;
  const padX = 8;
  const padY = 8;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const lit = Math.random() < 0.25;
      ctx.fillStyle = lit ? windowLit : windowDark;
      ctx.fillRect(col * cellW + padX / 2, r * cellH + padY, cellW - padX, cellH - padY - 5);
      // Sky reflection diagonal stripe
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(col * cellW + padX / 2, r * cellH + padY, cellW - padX, 4);
    }
  }

  return finalizeTexture(new THREE.CanvasTexture(c), anisotropy);
}

function makeWaterTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0284C7';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.35)' : 'rgba(224, 242, 254, 0.22)';
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillRect(x, y, 28 + Math.random() * 24, 5);
  }
  return finalizeTexture(new THREE.CanvasTexture(c), anisotropy, 2);
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(10, 15, 28, 0.65)');
  grad.addColorStop(0.55, 'rgba(10, 15, 28, 0.28)');
  grad.addColorStop(1, 'rgba(10, 15, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const asphaltRoadX = makeRoadTexture(true, anisotropy);
  const asphaltRoadZ = makeRoadTexture(false, anisotropy);
  const asphaltIntersection = makeIntersectionTexture(anisotropy);
  const cityGround = makeGroundTexture('#B8C1CC', '#AAB4C0', '#C5CDD8', anisotropy, 1);
  const parkGrass = makeGroundTexture('#5DBB63', '#52AE58', '#6DC672', anisotropy, 1);
  const desertSand = makeGroundTexture('#E8C374', '#DDB35F', '#F0CF86', anisotropy, 1);
  const waterTex = makeWaterTexture(anisotropy);

  const windowFacades = [
    makeWindowFacade('#D6DCE5', '#FEF08A', '#334155', anisotropy),
    makeWindowFacade('#E2D9CE', '#FDE68A', '#475569', anisotropy),
    makeWindowFacade('#BFCBD8', '#BAE6FD', '#1E293B', anisotropy),
    makeWindowFacade('#D9A08B', '#FEF3C7', '#3F3F46', anisotropy),
    makeWindowFacade('#93A8B9', '#E0F2FE', '#1E293B', anisotropy),
    makeWindowFacade('#C9C3B8', '#FDE68A', '#334155', anisotropy),
  ];

  const contactShadow = makeContactShadowTexture();

  return {
    asphaltRoadX,
    asphaltRoadZ,
    asphaltIntersection,
    cityGround,
    parkGrass,
    desertSand,
    waterTex,
    windowFacades,
    contactShadow,
    dispose: () => {
      asphaltRoadX.dispose();
      asphaltRoadZ.dispose();
      asphaltIntersection.dispose();
      cityGround.dispose();
      parkGrass.dispose();
      desertSand.dispose();
      waterTex.dispose();
      windowFacades.forEach((t) => t.dispose());
      contactShadow.dispose();
    },
  };
}
