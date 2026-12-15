import * as THREE from 'three';

function applyAnisotropy(tex: THREE.CanvasTexture, maxAniso: number): void {
  tex.anisotropy = Math.min(16, Math.max(1, maxAniso));
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
}

export function createTukTukRoofTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Neutral white-silver stitched canopy canvas so roofMat.color tints cleanly to any color
  const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
  grad.addColorStop(0, '#dfe5ee');
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(1, '#d3dbe7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle fabric rib highlights & cross-stitched canopy ribs
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.fillRect(432, 0, 160, 1024);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.lineWidth = 6;
  for (let y = 128; y < 1024; y += 128) {
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(1000, y);
    ctx.stroke();
  }

  // Crisp bright outer canopy edge piping
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, 1008, 1008);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createUnderglowHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.42, 'rgba(255, 255, 255, 0.65)');
  grad.addColorStop(0.76, 'rgba(255, 255, 255, 0.18)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTaxiSignTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 178);

  ctx.fillStyle = '#ef233c';
  ctx.font = 'bold 108px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAXI', 256, 104);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createThailandPlateTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e11d48';
  ctx.fillRect(0, 0, 512, 176);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 14;
  ctx.strokeRect(9, 9, 494, 158);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 68px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('THAILAND', 256, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createThaiFlagTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  drawThaiTricolorFallback(ctx, 512, 384);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

function drawThaiTricolorFallback(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const unit = h / 6;
  ctx.fillStyle = '#ef233c';
  ctx.fillRect(0, 0, w, unit);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, unit, w, unit);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, unit * 2, w, unit * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, unit * 4, w, unit);
  ctx.fillStyle = '#ef233c';
  ctx.fillRect(0, unit * 5, w, unit);
}

export function updateFlagTextureFromCountryCode(
  tex: THREE.CanvasTexture,
  countryCode: string
): void {
  const canvas = tex.image as HTMLCanvasElement | undefined;
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cleanCode = (countryCode || 'th').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!cleanCode) return;

  const w = canvas.width || 512;
  const h = canvas.height || 384;

  const img = new Image();
  img.onload = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    // Subtle dark hairline outline so white-background flags (e.g. Japan, Finland) read crisply against sky
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    tex.needsUpdate = true;
  };
  img.onerror = () => {
    drawThaiTricolorFallback(ctx, w, h);
    tex.needsUpdate = true;
  };
  img.src = `/assets/flags/${cleanCode}.svg`;
}

export function createRoadTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  // Clean dark asphalt curb shoulder on outer road margins (2x HD resolution)
  ctx.fillStyle = '#312e34';
  ctx.fillRect(0, 0, S, S);

  // Subtle shoulder curb bevel & rich sunlit asphalt gradient
  const asphaltLeft = 68;
  const asphaltWidth = 888;
  const roadGrad = ctx.createLinearGradient(asphaltLeft, 0, asphaltLeft + asphaltWidth, 0);
  roadGrad.addColorStop(0, '#38343a');
  roadGrad.addColorStop(0.22, '#474147');
  roadGrad.addColorStop(0.5, '#544d52');
  roadGrad.addColorStop(0.78, '#474147');
  roadGrad.addColorStop(1, '#38343a');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(asphaltLeft, 0, asphaltWidth, S);

  // Subtle asphalt shoulder seam shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fillRect(asphaltLeft, 0, 8, S);
  ctx.fillRect(asphaltLeft + asphaltWidth - 8, 0, 8, S);

  // Warm sunlit golden tire-track sheen along lanes
  ctx.fillStyle = 'rgba(255, 224, 178, 0.08)';
  ctx.fillRect(184, 0, 148, S);
  ctx.fillRect(436, 0, 152, S);
  ctx.fillRect(692, 0, 148, S);

  // Crisp solid white outer edge lines
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(92, 0, 18, S);
  ctx.fillRect(914, 0, 18, S);

  // Crisp dashed white lane divider stripes (2 dividers -> 3 clean racing lanes)
  ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
  const dashLen = 224;
  const gapLen = 288;
  for (let y = 40; y < S; y += dashLen + gapLen) {
    ctx.fillRect(356, y, 20, dashLen);
    ctx.fillRect(648, y, 20, dashLen);
  }

  // Fine deterministic multi-scale asphalt aggregate texture
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 4200; i++) {
    const x = asphaltLeft + rand() * asphaltWidth;
    const y = rand() * S;
    const r = 1.2 + rand() * 2.2;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.075)' : 'rgba(12,16,24,0.16)';
    ctx.fillRect(x, y, r, r);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  applyAnisotropy(map, maxAniso);

  // High-detail asphalt bump map (512x512)
  const B = 512;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = B;
  bumpCanvas.height = B;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, B, B);
  for (let i = 0; i < 3200; i++) {
    const x = rand() * B;
    const y = rand() * B;
    const v = Math.floor(104 + rand() * 48);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 2, 2);
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  applyAnisotropy(bumpMap, maxAniso);

  return { map, bumpMap };
}

export function createGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#56a61c';
  ctx.fillRect(0, 0, S, S);

  let seed = 101;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 1600; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(132, 214, 34, 0.36)' : 'rgba(38, 102, 16, 0.34)';
    ctx.fillRect(x, y, 4 + rand() * 11, 3 + rand() * 8);
  }
  // Fine grass blade strokes for crisp close-up texture
  ctx.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(163, 230, 53, 0.34)' : 'rgba(34, 90, 14, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 4, y - 4 - rand() * 6);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createSavannaGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  // Sun-baked warm brown African savanna ground (2x HD)
  ctx.fillStyle = '#8b622c';
  ctx.fillRect(0, 0, S, S);

  let seed = 313;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 1800; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const roll = rand();
    ctx.fillStyle =
      roll > 0.62
        ? 'rgba(196, 148, 72, 0.44)'
        : roll > 0.25
          ? 'rgba(110, 74, 28, 0.42)'
          : 'rgba(218, 174, 96, 0.34)';
    ctx.fillRect(x, y, 4 + rand() * 11, 3 + rand() * 7);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createBeachSandTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  // Sun-kissed golden tropical beach sand (2x HD with subtle wind ripples & quartz flecks)
  ctx.fillStyle = '#ebd09a';
  ctx.fillRect(0, 0, S, S);

  // Subtle seamless horizontal sand ripple bands
  for (let y = 0; y < S; y += 32) {
    ctx.fillStyle = 'rgba(255, 248, 225, 0.14)';
    ctx.fillRect(0, y, S, 10);
    ctx.fillStyle = 'rgba(198, 160, 102, 0.12)';
    ctx.fillRect(0, y + 14, S, 8);
  }

  let seed = 521;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 2100; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const roll = rand();
    ctx.fillStyle =
      roll > 0.65
        ? 'rgba(252, 238, 202, 0.44)'
        : roll > 0.25
          ? 'rgba(194, 158, 104, 0.32)'
          : 'rgba(255, 251, 235, 0.34)';
    ctx.fillRect(x, y, 2 + rand() * 7, 2 + rand() * 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createOceanWaterTexture(maxAniso: number): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Gradient across U (0 = deep sapphire horizon ocean -> 1 = frothy aquamarine surf at sandy beach!)
  const seaGrad = ctx.createLinearGradient(0, 0, W, 0);
  seaGrad.addColorStop(0, '#0268b8');
  seaGrad.addColorStop(0.55, '#0284c7');
  seaGrad.addColorStop(0.78, '#06b6d4');
  seaGrad.addColorStop(0.91, '#22d3ee');
  seaGrad.addColorStop(0.96, '#a5f3fc');
  seaGrad.addColorStop(1, '#f8fafc');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, W, H);

  // Seamless repeating wave shimmer lines & sunlit ocean glints
  let seed = 787;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 180; i++) {
    const x = rand() * (W * 0.9);
    const y = rand() * H;
    const lenY = 14 + rand() * 34;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(255, 255, 255, 0.24)' : 'rgba(186, 230, 253, 0.34)';
    ctx.fillRect(x, y, 2 + rand() * 3, lenY);
    if (y + lenY > H) {
      ctx.fillRect(x, y - H, 2 + rand() * 3, lenY);
    }
  }

  // Secondary breaking surf line parallel to the beach edge (seamless along V)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let y = 0; y <= H; y += 8) {
    const waveX = W * 0.945 + Math.sin((y / H) * Math.PI * 6) * 5.5;
    if (y === 0) ctx.moveTo(waveX, y);
    else ctx.lineTo(waveX, y);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(224, 247, 250, 0.58)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let y = 0; y <= H; y += 8) {
    const waveX = W * 0.895 + Math.cos((y / H) * Math.PI * 4) * 6;
    if (y === 0) ctx.moveTo(waveX, y);
    else ctx.lineTo(waveX, y);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createGateBannerTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const cols = 16;
  const rows = 4;
  const cellW = 1024 / cols;
  const cellH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
    }
  }

  // Gold metallic racing trim lines at top and bottom
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 1024, 20);
  ctx.fillRect(0, 236, 1024, 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createFinishBannerTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 288;
  const ctx = canvas.getContext('2d')!;

  const cols = 16;
  const rows = 4;
  const cellW = 1024 / cols;
  const cellH = 288 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f172a';
      ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
    }
  }

  ctx.fillStyle = 'rgba(12, 21, 38, 0.9)';
  ctx.fillRect(116, 44, 792, 200);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 12;
  ctx.strokeRect(116, 44, 792, 200);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 96px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH · 3,000M', 512, 148);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createCoinTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(216, 192, 36, 256, 256, 252);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.55, '#facc15');
  grad.addColorStop(1, '#ca8a04');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.arc(256, 256, 208, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(256, 256, 172, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fef9c3';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 14;
  ctx.font = 'bold 248px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('฿', 256, 268);
  ctx.fillText('฿', 256, 268);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createSunGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.18, 'rgba(255, 248, 214, 0.96)');
  grad.addColorStop(0.42, 'rgba(253, 224, 130, 0.56)');
  grad.addColorStop(0.72, 'rgba(251, 191, 36, 0.18)');
  grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSunRaysTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  // Soft golden starburst rays
  const rayCount = 16;
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2;
    const widthAngle = i % 2 === 0 ? 0.085 : 0.045;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const rGrad = ctx.createLinearGradient(0, 0, 248, 0);
    rGrad.addColorStop(0, 'rgba(255, 252, 230, 0.72)');
    rGrad.addColorStop(0.35, 'rgba(253, 224, 110, 0.34)');
    rGrad.addColorStop(0.82, 'rgba(251, 191, 36, 0.06)');
    rGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(248, -Math.tan(widthAngle) * 248);
    ctx.lineTo(248, Math.tan(widthAngle) * 248);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Smooth circular fade mask so edges never clip
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(cx, cy, 10, cx, cy, 250);
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.65, 'rgba(255,255,255,0.65)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 512, 512);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLensFlareTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 248, 220, 0.05)');
  grad.addColorStop(0.62, 'rgba(253, 224, 130, 0.28)');
  grad.addColorStop(0.84, 'rgba(251, 191, 36, 0.42)');
  grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSunbeamShaftTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 512);
  ctx.save();
  const beamGrad = ctx.createLinearGradient(0, 0, 0, 512);
  beamGrad.addColorStop(0, 'rgba(255, 250, 224, 0)');
  beamGrad.addColorStop(0.18, 'rgba(255, 245, 200, 0.72)');
  beamGrad.addColorStop(0.55, 'rgba(253, 224, 130, 0.36)');
  beamGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');

  ctx.fillStyle = beamGrad;
  ctx.fillRect(48, 0, 160, 512);

  // Soft horizontal feather mask so beam edges vanish cleanly
  ctx.globalCompositeOperation = 'destination-in';
  const horiz = ctx.createLinearGradient(0, 0, 256, 0);
  horiz.addColorStop(0, 'rgba(255,255,255,0)');
  horiz.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  horiz.addColorStop(0.5, 'rgba(255,255,255,1)');
  horiz.addColorStop(0.72, 'rgba(255,255,255,0.65)');
  horiz.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = horiz;
  ctx.fillRect(0, 0, 256, 512);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChevronSignTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 240, 240);

  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(72, 48);
  ctx.lineTo(132, 48);
  ctx.lineTo(196, 128);
  ctx.lineTo(132, 208);
  ctx.lineTo(72, 208);
  ctx.lineTo(136, 128);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createBarrierStripeTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#ef4444';
  for (let x = -128; x < 640; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 64, 0);
    ctx.lineTo(x + 128, 128);
    ctx.lineTo(x + 64, 128);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 120);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.58)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintPlushFurStrokes(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  seedInit: number,
  palette: [string, string, string]
): void {
  let seed = seedInit;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 4 + rand() * 8;
    const tilt = (rand() - 0.5) * 3.4;
    const r = rand();
    ctx.strokeStyle = r > 0.52 ? palette[0] : r > 0.18 ? palette[1] : palette[2];
    ctx.lineWidth = 1.2 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + tilt, y + len);
    ctx.stroke();
  }
}

export function createCatFurTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ff6a08';
  ctx.fillRect(0, 0, 1024, 1024);

  paintPlushFurStrokes(ctx, 1024, 1024, 12800, 777, [
    'rgba(255, 148, 42, 0.55)',
    'rgba(232, 82, 4, 0.44)',
    'rgba(255, 196, 108, 0.42)',
  ]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createCatFurBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 1024, 1024);

  paintPlushFurStrokes(ctx, 1024, 1024, 13200, 913, [
    'rgba(235, 235, 235, 0.52)',
    'rgba(45, 45, 45, 0.48)',
    'rgba(185, 185, 185, 0.42)',
  ]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  applyAnisotropy(tex, maxAniso);
  return tex;
}

/**
 * Exact spherical UV-mapped plush orange cat head texture with the iconic
 * cream-white goggle/mask face marking matching the character turnaround:
 * - Two chunky vertical rectangular top tabs above the brows
 * - Recessed horizontal bridge between the tabs
 * - TWO horizontal outer side bars on each side separated by an orange gap
 * - Two plump rounded semi-circular cheek lobes at the bottom meeting in a center cleft
 */
export function createCatHeadMaskTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const sdBox = (px: number, py: number, cx: number, cy: number, hx: number, hy: number, r: number): number => {
    const dx = Math.abs(px - cx) - hx + r;
    const dy = Math.abs(py - cy) - hy + r;
    const ox = Math.max(dx, 0);
    const oy = Math.max(dy, 0);
    return Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - r;
  };
  const sdCircle = (px: number, py: number, cx: number, cy: number, r: number): number => {
    return Math.hypot(px - cx, py - cy) - r;
  };

  // Exact proportions matching front_340f470d.png & back_d9e90fe9.png:
  // - Flat-topped chunky vertical top tabs (ax in [0.165, 0.435], ay in [0.22, 0.47])
  // - Crisp recessed horizontal top bridge between tabs (ay top at ~0.245)
  // - Two parallel horizontal outer cheek bars protruding left/right with crisp orange gap
  // - Two plump rounded-U bottom cheek lobes meeting in a crisp center cleft
  const maskSdf = (ax: number, ay: number): number => {
    let d = sdBox(ax, ay, 0.218, 0.042, 0.218, 0.203, 0.026);
    d = Math.min(d, sdBox(ax, ay, 0.30, 0.345, 0.135, 0.125, 0.018));
    d = Math.min(d, sdBox(ax, ay, 0.67, 0.145, 0.285, 0.062, 0.016));
    d = Math.min(d, sdBox(ax, ay, 0.67, -0.075, 0.285, 0.062, 0.016));
    d = Math.min(d, sdCircle(ax, ay, 0.21, -0.175, 0.245));
    return d;
  };

  const img = ctx.createImageData(w, h);
  const data = img.data;

  for (let py = 0; py < h; py++) {
    const theta = ((py + 0.5) / h) * Math.PI;
    const sinTheta = Math.sin(theta);
    const ny = Math.cos(theta);
    const ay = ny * 0.95;

    for (let px = 0; px < w; px++) {
      const phi = ((px + 0.5) / w) * Math.PI * 2;
      const nx = -Math.cos(phi) * sinTheta;
      const nz = Math.sin(phi) * sinTheta;

      // Rich plush tangerine orange (#ff6a08) with subtle plush depth gradient
      const crownShade = 0.94 + Math.max(0, ny) * 0.06;
      let r = Math.min(255, Math.round(255 * crownShade));
      let g = Math.min(255, Math.round(106 * crownShade));
      let b = Math.min(255, Math.round(8 * crownShade));

      if (nz < -0.08) {
        const ax = Math.abs(nx) * 1.18;
        const tuftNoise =
          Math.sin(ax * 112 + ay * 68) * 0.0085 +
          Math.cos(ax * 165 - ay * 124) * 0.006;
        const d = maskSdf(ax, ay) + tuftNoise;
        if (d < 0.012) {
          const blend = Math.max(0, Math.min(1, (0.012 - d) / 0.023));
          // Plush warm cream-white mask (#faf6ef)
          r = Math.round(r + (250 - r) * blend);
          g = Math.round(g + (246 - g) * blend);
          b = Math.round(b + (239 - b) * blend);
        }
      }

      const idx = (py * w + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  paintPlushFurStrokes(ctx, w, h, 10500, 1409, [
    'rgba(255, 152, 58, 0.25)',
    'rgba(218, 72, 4, 0.18)',
    'rgba(255, 250, 240, 0.2)',
  ]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

/**
 * Exact spherical UV-mapped plush orange torso texture with the large
 * cream-white teardrop belly patch on the front (-Z) matching the turnaround.
 */
export function createCatTorsoFurTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const img = ctx.createImageData(w, h);
  const data = img.data;

  for (let py = 0; py < h; py++) {
    const theta = ((py + 0.5) / h) * Math.PI;
    const sinTheta = Math.sin(theta);
    const ny = Math.cos(theta);

    for (let px = 0; px < w; px++) {
      const phi = ((px + 0.5) / w) * Math.PI * 2;
      const nx = -Math.cos(phi) * sinTheta;
      const nz = Math.sin(phi) * sinTheta;

      let r = 255;
      let g = 106;
      let b = 8;

      if (nz < -0.06) {
        // Broad cream-white belly patch matching turnaround: chest collar -> wide belly -> crisp inverted V bottom
        const halfWidth =
          ny > 0.08
            ? 0.49 - (ny - 0.08) * 0.22
            : 0.49 * Math.max(0, 1 - Math.pow((-ny + 0.08) / 0.88, 1.48));
        const distFromEdge =
          Math.abs(nx) - halfWidth + Math.sin(ny * 82 + nx * 102) * 0.017;
        if (ny < 0.92 && ny > -0.78 && distFromEdge < 0.025) {
          const blend = Math.max(0, Math.min(1, (0.025 - distFromEdge) / 0.05));
          r = Math.round(r + (250 - r) * blend);
          g = Math.round(g + (246 - g) * blend);
          b = Math.round(b + (239 - b) * blend);
        }
      }

      const idx = (py * w + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  paintPlushFurStrokes(ctx, w, h, 5200, 2041, [
    'rgba(255, 152, 58, 0.22)',
    'rgba(218, 72, 4, 0.16)',
    'rgba(255, 250, 240, 0.18)',
  ]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

/**
 * Orange and cream-white striped plush tail texture matching the turnaround:
 * Orange base -> White -> Orange -> White -> Orange rounded tip.
 */
export function createCatTailFurTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bands: Array<[number, number, string]> = [
    [0, 0.21, '#ff6a08'],
    [0.21, 0.41, '#faf6ef'],
    [0.41, 0.62, '#ff6a08'],
    [0.62, 0.82, '#faf6ef'],
    [0.82, 1.0, '#ff6a08'],
  ];
  for (const [start, end, col] of bands) {
    ctx.fillStyle = col;
    ctx.fillRect(Math.floor(start * w), 0, Math.ceil((end - start) * w) + 2, h);
  }

  let seed = 3311;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (const seam of [0.22, 0.42, 0.63, 0.83]) {
    const sx = seam * w;
    for (let i = 0; i < 280; i++) {
      const y = rand() * h;
      const dx = (rand() - 0.5) * 22;
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(255, 106, 8, 0.7)' : 'rgba(250, 246, 239, 0.76)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx - 8, y);
      ctx.lineTo(sx + dx, y + (rand() - 0.5) * 4);
      ctx.stroke();
    }
  }

  paintPlushFurStrokes(ctx, w, h, 2800, 3499, [
    'rgba(255, 152, 58, 0.2)',
    'rgba(218, 72, 4, 0.16)',
    'rgba(255, 250, 240, 0.18)',
  ]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createCityBuildingTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle vertical architectural ribs & floor ledges
  ctx.fillStyle = '#1e293b';
  for (let x = 0; x < 512; x += 128) {
    ctx.fillRect(x, 0, 12, 1024);
  }
  ctx.fillStyle = '#0f172a';
  for (let y = 24; y < 900; y += 48) {
    ctx.fillRect(0, y, 512, 4);
  }

  let seed = 9091;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Lit skyscraper windows with crisp mullions
  const cols = 6;
  const rows = 18;
  const padX = 24;
  const padY = 24;
  const cellW = (512 - padX * 2) / cols;
  const cellH = (896 - padY * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = padX + c * cellW + 8;
      const wy = 32 + r * cellH + 6;
      const ww = cellW - 16;
      const wh = cellH - 14;
      const litRoll = rand();
      if (litRoll > 0.32) {
        if (litRoll > 0.86) ctx.fillStyle = '#38bdf8';
        else if (litRoll > 0.62) ctx.fillStyle = '#fde047';
        else ctx.fillStyle = '#fef3c7';
      } else {
        ctx.fillStyle = '#0f172a';
      }
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fillRect(wx + ww * 0.5 - 1.5, wy, 3, wh);
    }
  }

  // Ground-floor glowing urban neon storefront band
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(16, 936, 480, 24);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(32, 972, 448, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createDaytimeBuildingTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Clean sunlit light plaster / concrete facade
  const wallGrad = ctx.createLinearGradient(0, 0, 0, 1024);
  wallGrad.addColorStop(0, '#f1f5f9');
  wallGrad.addColorStop(0.75, '#e2e8f0');
  wallGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, 512, 1024);

  // Architectural pilaster columns & crisp horizontal floor bands
  ctx.fillStyle = '#cbd5e1';
  for (let x = 0; x < 512; x += 128) {
    ctx.fillRect(x, 0, 14, 1024);
  }
  ctx.fillStyle = '#94a3b8';
  for (let y = 144; y < 880; y += 148) {
    ctx.fillRect(0, y, 512, 10);
  }

  let seed = 4159;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Bright daytime sky-reflective windows with crisp white frames & glass panes
  const cols = 4;
  const rows = 5;
  const padX = 32;
  const cellW = (512 - padX * 2) / cols;
  const cellH = 148;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = padX + c * cellW + 10;
      const wy = 36 + r * cellH;
      const ww = cellW - 20;
      const wh = 80;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

      const glass = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (rand() > 0.25) {
        glass.addColorStop(0, '#7dd3fc');
        glass.addColorStop(0.55, '#38bdf8');
        glass.addColorStop(1, '#0284c7');
      } else {
        glass.addColorStop(0, '#bae6fd');
        glass.addColorStop(1, '#475569');
      }
      ctx.fillStyle = glass;
      ctx.fillRect(wx, wy, ww, wh);

      // Subtle diagonal sky specular highlight & mullion
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
      ctx.fillRect(wx, wy + wh * 0.5 - 2, ww, 4);

      ctx.fillStyle = '#64748b';
      ctx.fillRect(wx - 6, wy + wh + 2, ww + 12, 8);
    }
  }

  // Ground floor local shopfront glass & warm awning trim
  ctx.fillStyle = '#334155';
  ctx.fillRect(24, 824, 464, 184);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(44, 848, 192, 144);
  ctx.fillRect(276, 848, 192, 144);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(24, 792, 464, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createStarSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const cx = 64;
  const cy = 64;

  // Soft circular radial starlight halo
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 58);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.22, 'rgba(240, 249, 255, 0.82)');
  grad.addColorStop(0.5, 'rgba(186, 230, 253, 0.28)');
  grad.addColorStop(0.82, 'rgba(147, 197, 253, 0.06)');
  grad.addColorStop(1, 'rgba(147, 197, 253, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle 4-point crisp glint rays
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.moveTo(cx, 12);
  ctx.lineTo(cx + 5, cy - 5);
  ctx.lineTo(116, cy);
  ctx.lineTo(cx + 5, cy + 5);
  ctx.lineTo(cx, 116);
  ctx.lineTo(cx - 5, cy + 5);
  ctx.lineTo(12, cy);
  ctx.lineTo(cx - 5, cy - 5);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEmberTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 250, 220, 1)');
  grad.addColorStop(0.32, 'rgba(255, 196, 80, 0.85)');
  grad.addColorStop(0.68, 'rgba(255, 120, 20, 0.25)');
  grad.addColorStop(1, 'rgba(255, 100, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnowEarthTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Rich warm stylized soil base matching reference snow-over-earth hills
  ctx.fillStyle = '#6c5028';
  ctx.fillRect(0, 0, 1024, 1024);

  let seed = 4207;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Broad earthy soil patches (wrapped for seamless tiling)
  for (let i = 0; i < 16; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const rx = 112 + rand() * 136;
    const ry = 54 + rand() * 68;
    ctx.fillStyle = rand() > 0.5 ? '#5e4420' : '#7b5b30';
    for (const ox of [-1024, 0, 1024]) {
      for (const oy of [-1024, 0, 1024]) {
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, rx, ry, 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Broad smooth snowdrift islands with cool-shadow edge & crisp snowy cap
  const drifts = Array.from({ length: 12 }, () => ({
    x: rand() * 1024,
    y: rand() * 1024,
    rx: 170 + rand() * 184,
    ry: 90 + rand() * 104,
    rot: (rand() - 0.5) * 0.35,
  }));

  for (const d of drifts) {
    ctx.fillStyle = '#dce8f8';
    for (const ox of [-1024, 0, 1024]) {
      for (const oy of [-1024, 0, 1024]) {
        ctx.beginPath();
        ctx.ellipse(d.x + ox, d.y + oy + 12, d.rx + 10, d.ry + 8, d.rot, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (const d of drifts) {
    ctx.fillStyle = '#f8faff';
    for (const ox of [-1024, 0, 1024]) {
      for (const oy of [-1024, 0, 1024]) {
        ctx.beginPath();
        ctx.ellipse(d.x + ox, d.y + oy, d.rx, d.ry, d.rot, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.35, 1.35);
  applyAnisotropy(tex, maxAniso);
  return tex;
}

export function createPlasticDollSashTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Royal-blue glossy sash base with crisp yellow & white edge borders
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#1e3a8a');
  grad.addColorStop(0.5, '#1d4ed8');
  grad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Top & bottom yellow/white racing trim stripes
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 6, 512, 8);
  ctx.fillRect(0, 114, 512, 8);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 14, 512, 8);
  ctx.fillRect(0, 106, 512, 8);

  // Subtle mini figure emblem + crisp bold white stylized lettering across sash
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(82, 52, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(72, 65, 20, 22);

  ctx.font = '900 44px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TUK-TUK', 298, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyAnisotropy(tex, maxAniso);
  return tex;
}
