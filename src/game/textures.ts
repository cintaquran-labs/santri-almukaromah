import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

interface StageTrackPalette {
  baseDay: string;
  baseNight: string;
  midDay: string;
  midNight: string;
  gridDay: string;
  gridNight: string;
  lineDay: string;
  lineNight: string;
  motifDay: string;
  motifNight: string;
  curbDay: string;
  curbNight: string;
  wallDay: string;
  wallNight: string;
  archDay: string;
  archNight: string;
  motifKind: 'diamond' | 'brick' | 'garden' | 'star';
}

const STAGE_PALETTES: StageTrackPalette[] = [
  {
    // Stage 1: Halaman Masjid (Classic limestone & gold)
    baseDay: '#e6dfd3',
    baseNight: '#1b2b34',
    midDay: '#eee8dd',
    midNight: '#213540',
    gridDay: 'rgba(92, 82, 68, 0.14)',
    gridNight: 'rgba(148, 180, 196, 0.14)',
    lineDay: 'rgba(166, 130, 74, 0.48)',
    lineNight: 'rgba(226, 190, 118, 0.45)',
    motifDay: 'rgba(16, 120, 92, 0.2)',
    motifNight: 'rgba(110, 196, 168, 0.24)',
    curbDay: '#cfc5b4',
    curbNight: '#15222a',
    wallDay: '#ded6c7',
    wallNight: '#192a34',
    archDay: '#c9bfa9',
    archNight: '#112029',
    motifKind: 'diamond',
  },
  {
    // Stage 2: Koridor Asrama (Warm terracotta sandstone brick)
    baseDay: '#d9b89c',
    baseNight: '#2b1e1c',
    midDay: '#e3c7ad',
    midNight: '#362522',
    gridDay: 'rgba(112, 68, 42, 0.2)',
    gridNight: 'rgba(218, 160, 122, 0.15)',
    lineDay: 'rgba(140, 68, 32, 0.5)',
    lineNight: 'rgba(244, 178, 108, 0.48)',
    motifDay: 'rgba(130, 60, 30, 0.22)',
    motifNight: 'rgba(235, 168, 110, 0.22)',
    curbDay: '#b88e6e',
    curbNight: '#211513',
    wallDay: '#d4b399',
    wallNight: '#2a1c19',
    archDay: '#b89477',
    archNight: '#1d1210',
    motifKind: 'brick',
  },
  {
    // Stage 3: Taman Kurma (Botanical sage-moss stone garden path)
    baseDay: '#cad6c3',
    baseNight: '#132a24',
    midDay: '#d6e0cf',
    midNight: '#19352d',
    gridDay: 'rgba(54, 88, 66, 0.16)',
    gridNight: 'rgba(124, 210, 180, 0.14)',
    lineDay: 'rgba(32, 118, 92, 0.5)',
    lineNight: 'rgba(72, 214, 180, 0.45)',
    motifDay: 'rgba(24, 104, 78, 0.24)',
    motifNight: 'rgba(94, 234, 212, 0.22)',
    curbDay: '#a4b59c',
    curbNight: '#0d1f1a',
    wallDay: '#cad4c2',
    wallNight: '#162f28',
    archDay: '#b0bfa6',
    archNight: '#0f231e',
    motifKind: 'garden',
  },
  {
    // Stage 4: Alun-Alun Emas (Ivory marble & regal midnight gold)
    baseDay: '#f0e8d4',
    baseNight: '#1f2336',
    midDay: '#f7f1e1',
    midNight: '#262b42',
    gridDay: 'rgba(148, 122, 68, 0.18)',
    gridNight: 'rgba(234, 200, 118, 0.18)',
    lineDay: 'rgba(190, 145, 52, 0.62)',
    lineNight: 'rgba(250, 204, 96, 0.6)',
    motifDay: 'rgba(176, 132, 42, 0.28)',
    motifNight: 'rgba(252, 211, 77, 0.28)',
    curbDay: '#d4c39c',
    curbNight: '#161928',
    wallDay: '#e8dec6',
    wallNight: '#21253b',
    archDay: '#d1c29f',
    archNight: '#171b2d',
    motifKind: 'star',
  },
];

export function createTrackTexture(
  maxAniso: number,
  isNight: boolean,
  stageIndex = 0,
): THREE.CanvasTexture {
  const pal = STAGE_PALETTES[stageIndex % STAGE_PALETTES.length];
  const [canvas, ctx] = createCanvas(512, 512);

  ctx.fillStyle = isNight ? pal.baseNight : pal.baseDay;
  ctx.fillRect(0, 0, 512, 512);

  // Center lane tonal variation
  const laneW = 512 / 3;
  ctx.fillStyle = isNight ? pal.midNight : pal.midDay;
  ctx.fillRect(laneW, 0, laneW, 512);

  // Tile pattern varies per stage
  ctx.strokeStyle = isNight ? pal.gridNight : pal.gridDay;
  ctx.lineWidth = 2;
  if (pal.motifKind === 'brick') {
    for (let y = 0; y <= 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const offset = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = offset; x <= 512; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }
  } else {
    for (let y = 0; y <= 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    if (pal.motifKind === 'star') {
      for (let x = 0; x <= 512; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }
    }
  }

  // Lane divider lines
  ctx.strokeStyle = isNight ? pal.lineNight : pal.lineDay;
  ctx.lineWidth = pal.motifKind === 'star' ? 4 : 3;
  if (pal.motifKind !== 'star') {
    ctx.setLineDash(pal.motifKind === 'garden' ? [16, 18] : [28, 20]);
  }
  [laneW, laneW * 2].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Center lane motifs distinct per stage
  ctx.strokeStyle = isNight ? pal.motifNight : pal.motifDay;
  ctx.lineWidth = 2.2;
  for (let lane = 0; lane < 3; lane++) {
    const cx = laneW * lane + laneW * 0.5;
    for (let cy = 64; cy < 512; cy += 128) {
      if (pal.motifKind === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 16);
        ctx.lineTo(cx + 16, cy);
        ctx.lineTo(cx, cy + 16);
        ctx.lineTo(cx - 16, cy);
        ctx.closePath();
        ctx.stroke();
      } else if (pal.motifKind === 'brick') {
        ctx.strokeRect(cx - 22, cy - 10, 44, 20);
      } else if (pal.motifKind === 'garden') {
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // 8-point geometric star outline
        ctx.beginPath();
        for (let p = 0; p < 8; p++) {
          const ang = (p / 8) * Math.PI * 2;
          const rad = p % 2 === 0 ? 22 : 11;
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          if (p === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  }

  // Outer stone curb border
  ctx.fillStyle = isNight ? pal.curbNight : pal.curbDay;
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(494, 0, 18, 512);
  ctx.fillStyle = isNight ? pal.lineNight : pal.lineDay;
  ctx.fillRect(18, 0, 4, 512);
  ctx.fillRect(490, 0, 4, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  grad.addColorStop(0, 'rgba(6, 12, 18, 0.55)');
  grad.addColorStop(0.55, 'rgba(6, 12, 18, 0.22)');
  grad.addColorStop(1, 'rgba(6, 12, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBannerTexture(variant: number, maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 192);
  const bg = variant % 2 === 0 ? '#114b46' : '#6f2e3b';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#e6c687';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 168);

  ctx.strokeStyle = 'rgba(230, 198, 135, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 464, 144);

  ctx.fillStyle = '#e6c687';
  [
    [32, 32],
    [480, 32],
    [32, 160],
    [480, 160],
  ].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 8, cy);
    ctx.lineTo(cx, cy + 8);
    ctx.lineTo(cx - 8, cy);
    ctx.closePath();
    ctx.fill();
  });

  const lines =
    variant % 2 === 0 ? ['AYO MENGAJI', 'TUNDUK & LEWAT'] : ['JAGA KEBERSIHAN', 'PESANTREN ASRI'];
  ctx.fillStyle = '#f8f2e4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 40px "Outfit", sans-serif';
  ctx.fillText(lines[0], 256, 82);
  ctx.fillStyle = '#e6c687';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(lines[1], 256, 130);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function createPlaidSarungTexture(baseHex: string, maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 256; i += 32) {
    ctx.fillRect(i, 0, 8, 256);
    ctx.fillRect(0, i, 256, 8);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 16; i < 256; i += 64) {
    ctx.fillRect(i, 0, 4, 256);
    ctx.fillRect(0, i, 256, 4);
  }
  ctx.fillStyle = 'rgba(235, 200, 125, 0.25)';
  ctx.fillRect(0, 124, 256, 3);
  ctx.fillRect(124, 0, 3, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

export function createWallArchTexture(
  maxAniso: number,
  isNight: boolean,
  stageIndex = 0,
): THREE.CanvasTexture {
  const pal = STAGE_PALETTES[stageIndex % STAGE_PALETTES.length];
  const [canvas, ctx] = createCanvas(256, 128);
  ctx.fillStyle = isNight ? pal.wallNight : pal.wallDay;
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = isNight ? pal.archNight : pal.archDay;
  for (let i = 0; i < 4; i++) {
    const cx = i * 64 + 32;
    ctx.beginPath();
    ctx.arc(cx, 66, 20, Math.PI, 0);
    ctx.lineTo(cx + 20, 114);
    ctx.lineTo(cx - 20, 114);
    ctx.closePath();
    ctx.fill();

    if (isNight && i % 2 === 0) {
      ctx.fillStyle = 'rgba(245, 198, 108, 0.52)';
      ctx.beginPath();
      ctx.arc(cx, 66, 11, Math.PI, 0);
      ctx.lineTo(cx + 11, 102);
      ctx.lineTo(cx - 11, 102);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.archNight;
    }
  }

  ctx.fillStyle = isNight ? pal.lineNight : pal.lineDay;
  ctx.fillRect(0, 0, 256, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

/**
 * Linear bump map giving courtyard stone tiles real chamfered relief & micro-grain.
 */
export function createTrackBumpTexture(
  maxAniso: number,
  stageIndex = 0,
): THREE.CanvasTexture {
  const pal = STAGE_PALETTES[stageIndex % STAGE_PALETTES.length];
  const [canvas, ctx] = createCanvas(512, 512);

  // Neutral raised stone face
  ctx.fillStyle = '#d4d4d4';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle natural stone surface noise (deterministic pseudo-random look)
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 512;
    const y = (i * 151 + (i % 7) * 31) % 512;
    const r = 6 + (i % 14);
    const v = 195 + (i % 45);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Recessed mortar joints matching diffuse pattern
  ctx.strokeStyle = '#3c3c3c';
  ctx.lineWidth = pal.motifKind === 'brick' ? 5 : 4;
  if (pal.motifKind === 'brick') {
    for (let y = 0; y <= 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const offset = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = offset; x <= 512; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }
  } else {
    for (let y = 0; y <= 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    if (pal.motifKind === 'star') {
      for (let x = 0; x <= 512; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }
    }
  }

  // Slightly raised decorative curb borders
  ctx.fillStyle = '#efefef';
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(494, 0, 18, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Linear roughness map: polished marble/stone centers vs matte mortar grooves
 * so sunlight and night lanterns cast authentic specular shimmer along the track.
 */
export function createTrackRoughnessTexture(
  maxAniso: number,
  stageIndex = 0,
): THREE.CanvasTexture {
  const pal = STAGE_PALETTES[stageIndex % STAGE_PALETTES.length];
  const [canvas, ctx] = createCanvas(512, 512);

  // Darker = smoother/shinier; brighter = rougher/matte
  const baseRough = pal.motifKind === 'star' ? '#5a5a5a' : pal.motifKind === 'brick' ? '#b0b0b0' : '#787878';
  ctx.fillStyle = baseRough;
  ctx.fillRect(0, 0, 512, 512);

  // Center lane slightly more worn & polished from footsteps
  const laneW = 512 / 3;
  ctx.fillStyle = pal.motifKind === 'star' ? '#424242' : '#5e5e5e';
  ctx.fillRect(laneW, 0, laneW, 512);

  // Matte stone blotches for organic reflection breakup
  for (let i = 0; i < 240; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    const r = 10 + (i % 18);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(200,200,200,0.16)' : 'rgba(55,55,55,0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rough mortar lines
  ctx.strokeStyle = '#ebebeb';
  ctx.lineWidth = pal.motifKind === 'brick' ? 5 : 4;
  if (pal.motifKind === 'brick') {
    for (let y = 0; y <= 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  } else {
    for (let y = 0; y <= 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Warm subsurface-inspired character skin texture with soft cheek blush,
 * gentle forehead luminance, and fine natural micro-grain.
 */
export function createSkinTexture(tone: 'youth' | 'elder' = 'youth'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const base = tone === 'youth' ? '#e3ae85' : '#cfa078';
  const warm = tone === 'youth' ? '#f0c4a0' : '#deb28d';

  const grad = ctx.createRadialGradient(128, 108, 16, 128, 128, 150);
  grad.addColorStop(0, warm);
  grad.addColorStop(0.65, base);
  grad.addColorStop(1, '#b8825a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle rosy subsurface cheek warmth (symmetrical around face center)
  [82, 174].forEach((cx) => {
    const blush = ctx.createRadialGradient(cx, 138, 4, cx, 138, 34);
    blush.addColorStop(0, tone === 'youth' ? 'rgba(225, 118, 96, 0.28)' : 'rgba(195, 108, 86, 0.16)');
    blush.addColorStop(1, 'rgba(225, 118, 96, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 38, 100, 76, 76);
  });

  // Extremely fine organic skin micro-variation
  for (let i = 0; i < 600; i++) {
    const x = (i * 59) % 256;
    const y = (i * 113) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 232, 210, 0.05)' : 'rgba(130, 82, 52, 0.05)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tactile woven linen/cotton bump map for robes, hijabs, and turbans.
 */
export function createFabricBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? '#9c9c9c' : '#6e6e6e';
    ctx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(190,190,190,0.45)' : 'rgba(80,80,80,0.45)';
    ctx.fillRect(x, 0, 2, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

/**
 * Warm procedural teak wood grain texture for desks, kitab shelves, and lantern posts.
 */
export function createWoodGrainTexture(baseHex: string, maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    const wave = Math.sin(y * 0.08) * 6;
    ctx.strokeStyle = y % 9 === 0 ? 'rgba(28, 14, 6, 0.22)' : 'rgba(255, 224, 185, 0.09)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + wave, 170, y - wave, 256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

/**
 * Atmospheric sky dome gradient for golden-hour day and lush sapphire twilight night.
 */
export function createSkyDomeTexture(isNight: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);

  if (isNight) {
    grad.addColorStop(0.0, '#040b14');
    grad.addColorStop(0.28, '#0b1e34');
    grad.addColorStop(0.46, '#14334d');
    grad.addColorStop(0.55, '#2b475c');
    grad.addColorStop(0.62, '#1d2d3d');
    grad.addColorStop(1.0, '#08121a');
  } else {
    grad.addColorStop(0.0, '#4f8fc0');
    grad.addColorStop(0.28, '#87c0df');
    grad.addColorStop(0.46, '#d9e8ee');
    grad.addColorStop(0.54, '#f8dfc0');
    grad.addColorStop(0.62, '#ecd2b3');
    grad.addColorStop(1.0, '#c8b69e');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft atmospheric sun/moon glow band near horizon
  const glow = ctx.createRadialGradient(256, 260, 12, 256, 260, 180);
  if (isNight) {
    glow.addColorStop(0, 'rgba(245, 200, 120, 0.16)');
    glow.addColorStop(0.5, 'rgba(84, 150, 198, 0.10)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    glow.addColorStop(0, 'rgba(255, 240, 202, 0.55)');
    glow.addColorStop(0.5, 'rgba(255, 212, 150, 0.2)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft radial additive halo texture for lantern glows, moon aura, and drifting motes.
 */
export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(255, 248, 220, 1.0)');
  grad.addColorStop(0.28, 'rgba(252, 211, 118, 0.65)');
  grad.addColorStop(0.65, 'rgba(245, 158, 11, 0.18)');
  grad.addColorStop(1.0, 'rgba(245, 158, 11, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Architectural facade artwork for even-stage flanking pesantren buildings.
 * variant 0: Asrama Santri (warm cream & teak wood, terracotta trim, hanging lanterns)
 * variant 1: Masjid Agung (ivory marble, emerald/gold star medallions, stained glass arches)
 * variant 2: Madrasah & Perpustakaan (cool sandstone & teal, visible kitab bookshelves)
 */
export function createPesantrenFacadeTexture(
  maxAniso: number,
  variant: 0 | 1 | 2,
  isNight: boolean,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);

  if (variant === 0) {
    // Warm cream plaster & dark teak timber frame
    ctx.fillStyle = isNight ? '#3d2c22' : '#efe1c9';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle horizontal plaster texture streaks
    ctx.fillStyle = isNight ? 'rgba(255,220,175,0.03)' : 'rgba(130,90,50,0.05)';
    for (let y = 0; y < 512; y += 14) {
      ctx.fillRect(0, y, 512, 2);
    }

    // Lower terracotta wainscot base
    ctx.fillStyle = isNight ? '#4a261c' : '#a85d40';
    ctx.fillRect(0, 396, 512, 116);
    ctx.fillStyle = isNight ? '#75412e' : '#c9855a';
    ctx.fillRect(0, 386, 512, 12);

    // Teak wooden pillars & horizontal gallery beam
    ctx.fillStyle = isNight ? '#2b1810' : '#5e3622';
    [0, 164, 336, 488].forEach((px) => ctx.fillRect(px, 0, 24, 512));
    ctx.fillRect(0, 224, 512, 20);
    ctx.fillRect(0, 0, 512, 24);

    // Decorative green-and-gold banner signboard
    ctx.fillStyle = '#0f5c47';
    ctx.fillRect(72, 210, 368, 46);
    ctx.strokeStyle = '#e5b95b';
    ctx.lineWidth = 4;
    ctx.strokeRect(76, 214, 360, 38);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ASRAMA SANTRI', 256, 241);

    // Upper & lower arched wooden-shutter windows
    const drawAsramaWin = (cx: number, topY: number, w: number, h: number) => {
      // Dark wood recess
      ctx.fillStyle = isNight ? '#26140c' : '#4a2b18';
      ctx.beginPath();
      ctx.roundRect(cx - w / 2 - 8, topY - 8, w + 16, h + 16, [w / 2 + 8, w / 2 + 8, 6, 6]);
      ctx.fill();
      // Interior warm light glow
      const winGrad = ctx.createLinearGradient(0, topY, 0, topY + h);
      if (isNight) {
        winGrad.addColorStop(0, '#ffe49e');
        winGrad.addColorStop(0.55, '#f59e0b');
        winGrad.addColorStop(1, '#b45309');
      } else {
        winGrad.addColorStop(0, '#5a3a28');
        winGrad.addColorStop(0.5, '#3b2416');
        winGrad.addColorStop(1, '#29170d');
      }
      ctx.fillStyle = winGrad;
      ctx.beginPath();
      ctx.roundRect(cx - w / 2, topY, w, h, [w / 2, w / 2, 4, 4]);
      ctx.fill();
      // Lattice muntins
      ctx.strokeStyle = isNight ? '#4a2310' : '#78482c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.lineTo(cx, topY + h);
      ctx.moveTo(cx - w / 2, topY + h * 0.45);
      ctx.lineTo(cx + w / 2, topY + h * 0.45);
      ctx.moveTo(cx - w / 2, topY + h * 0.72);
      ctx.lineTo(cx + w / 2, topY + h * 0.72);
      ctx.stroke();
    };

    [94, 256, 418].forEach((cx) => {
      drawAsramaWin(cx, 62, 74, 128);
    });
    // Lower porch arches & center door
    [94, 418].forEach((cx) => drawAsramaWin(cx, 286, 68, 86));
    // Double carved wooden entrance door
    ctx.fillStyle = isNight ? '#24140d' : '#4f2c19';
    ctx.beginPath();
    ctx.roundRect(210, 284, 92, 228, [46, 46, 0, 0]);
    ctx.fill();
    ctx.strokeStyle = '#d4a359';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (variant === 1) {
    // Ivory marble mosque wall with emerald & gold Islamic geometric ornaments
    ctx.fillStyle = isNight ? '#1b2638' : '#f4eee0';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle marble stone courses
    ctx.strokeStyle = isNight ? 'rgba(226, 200, 140, 0.08)' : 'rgba(148, 128, 92, 0.14)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Top emerald & gold ornate frieze band
    ctx.fillStyle = '#0c5e47';
    ctx.fillRect(0, 0, 512, 56);
    ctx.fillStyle = '#e5b94c';
    ctx.fillRect(0, 54, 512, 8);
    // Repeated diamond frieze motifs
    for (let x = 24; x < 512; x += 48) {
      ctx.fillStyle = '#f8df8c';
      ctx.beginPath();
      ctx.moveTo(x, 12);
      ctx.lineTo(x + 12, 28);
      ctx.lineTo(x, 44);
      ctx.lineTo(x - 12, 28);
      ctx.closePath();
      ctx.fill();
    }

    // Emerald marble base plinth
    ctx.fillStyle = isNight ? '#0a2e28' : '#115e48';
    ctx.fillRect(0, 424, 512, 88);
    ctx.fillStyle = '#d4a74a';
    ctx.fillRect(0, 420, 512, 6);

    // 8-point Islamic star medallions between arches
    const drawStar = (cx: number, cy: number, r: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#0f6a50';
      for (let i = 0; i < 2; i++) {
        ctx.rotate((Math.PI / 4) * i);
        ctx.fillRect(-r, -r, r * 2, r * 2);
      }
      ctx.fillStyle = '#ecc964';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawStar(86, 118, 22);
    drawStar(426, 118, 22);

    // Grand central stained-glass horseshoe arch
    const drawArchGlass = (cx: number, topY: number, w: number, h: number) => {
      ctx.fillStyle = '#d9b155';
      ctx.beginPath();
      ctx.roundRect(cx - w / 2 - 10, topY - 10, w + 20, h + 16, [w / 2 + 10, w / 2 + 10, 4, 4]);
      ctx.fill();
      const g = ctx.createLinearGradient(0, topY, 0, topY + h);
      if (isNight) {
        g.addColorStop(0, '#fef08a');
        g.addColorStop(0.5, '#f59e0b');
        g.addColorStop(1, '#0f766e');
      } else {
        g.addColorStop(0, '#0f766e');
        g.addColorStop(0.55, '#115e59');
        g.addColorStop(1, '#1e3a5f');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(cx - w / 2, topY, w, h, [w / 2, w / 2, 2, 2]);
      ctx.fill();
      // Gold tracery lattice
      ctx.strokeStyle = 'rgba(250, 224, 140, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, topY + w * 0.5, w * 0.34, 0, Math.PI * 2);
      ctx.moveTo(cx, topY);
      ctx.lineTo(cx, topY + h);
      ctx.moveTo(cx - w / 2, topY + h * 0.55);
      ctx.lineTo(cx + w / 2, topY + h * 0.55);
      ctx.stroke();
    };

    drawArchGlass(256, 128, 126, 286);
    drawArchGlass(90, 200, 74, 198);
    drawArchGlass(422, 200, 74, 198);

    // Subtle golden header inscription plaque
    ctx.fillStyle = '#0e4f3c';
    ctx.fillRect(156, 76, 200, 34);
    ctx.strokeStyle = '#eac462';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(158, 78, 196, 30);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MASJID AGUNG', 256, 99);
  } else {
    // Cool sandstone & sapphire-teal Madrasah & Perpustakaan Kitab
    ctx.fillStyle = isNight ? '#152930' : '#dfeae8';
    ctx.fillRect(0, 0, 512, 512);

    // Teal ceramic tile dado & cornice frieze
    ctx.fillStyle = isNight ? '#0e4752' : '#12707a';
    ctx.fillRect(0, 0, 512, 46);
    ctx.fillRect(0, 412, 512, 100);

    // Geometric tile strip along cornice
    for (let x = 16; x < 512; x += 32) {
      ctx.fillStyle = x % 64 === 0 ? '#7ad4d8' : '#e8c474';
      ctx.fillRect(x - 6, 14, 12, 18);
    }

    // Sandstone pilasters
    ctx.fillStyle = isNight ? '#243a40' : '#c6d5d1';
    [0, 168, 324, 492].forEach((px) => ctx.fillRect(px, 46, 20, 366));

    // Signboard banner
    ctx.fillStyle = '#154d59';
    ctx.fillRect(92, 68, 328, 42);
    ctx.strokeStyle = '#7ad4d8';
    ctx.lineWidth = 3;
    ctx.strokeRect(96, 72, 320, 34);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MADRASAH & KITAB', 256, 95);

    // Tall library windows revealing colorful rows of kitab (books)
    const drawBookWin = (cx: number, topY: number, w: number, h: number) => {
      ctx.fillStyle = isNight ? '#112228' : '#1e424a';
      ctx.beginPath();
      ctx.roundRect(cx - w / 2 - 7, topY - 7, w + 14, h + 14, [w / 2 + 7, w / 2 + 7, 4, 4]);
      ctx.fill();
      ctx.fillStyle = isNight ? '#1e353c' : '#2a5660';
      ctx.beginPath();
      ctx.roundRect(cx - w / 2, topY, w, h, [w / 2, w / 2, 2, 2]);
      ctx.fill();

      // Warm study light inside
      const bg = ctx.createLinearGradient(0, topY, 0, topY + h);
      if (isNight) {
        bg.addColorStop(0, '#bae6fd');
        bg.addColorStop(0.45, '#fde68a');
        bg.addColorStop(1, '#d97706');
      } else {
        bg.addColorStop(0, '#67b0bd');
        bg.addColorStop(0.55, '#2d6370');
        bg.addColorStop(1, '#1a3840');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(cx - w / 2 + 6, topY + 26, w - 12, h - 32);

      // Silhouetted book rows on shelves
      const shelfColors = ['#0f766e', '#b45309', '#1e40af', '#7f1d1d', '#047857'];
      for (let sy = topY + 64; sy < topY + h - 18; sy += 46) {
        ctx.fillStyle = isNight ? '#3d2412' : '#57361e';
        ctx.fillRect(cx - w / 2 + 6, sy, w - 12, 6);
        for (let bx = cx - w / 2 + 10; bx < cx + w / 2 - 14; bx += 11) {
          const bh = 22 + ((bx * 7 + sy) % 12);
          ctx.fillStyle = shelfColors[(bx + sy) % shelfColors.length];
          ctx.fillRect(bx, sy - bh, 8, bh);
        }
      }
    };

    drawBookWin(92, 138, 102, 248);
    drawBookWin(256, 138, 110, 248);
    drawBookWin(420, 138, 102, 248);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

/**
 * Roof tile texture matching each even-stage pesantren building variant.
 */
export function createPesantrenRoofTexture(
  maxAniso: number,
  variant: 0 | 1 | 2,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const base = variant === 0 ? '#9c4328' : variant === 1 ? '#0f6a50' : '#135a6b';
  const alt = variant === 0 ? '#b85434' : variant === 1 ? '#188867' : '#1d788d';
  const line = variant === 0 ? 'rgba(60,20,10,0.4)' : 'rgba(236,204,116,0.38)';

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 10; row++) {
    const y = row * 26;
    const offset = row % 2 === 0 ? 0 : 16;
    for (let x = -16; x < 280; x += 32) {
      ctx.fillStyle = (x + row * 11) % 64 === 0 ? alt : base;
      ctx.fillRect(x + offset, y, 30, 24);
      ctx.strokeStyle = line;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + offset, y, 30, 24);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}


