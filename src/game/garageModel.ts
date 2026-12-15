import * as THREE from 'three';

export interface GarageEnvironment {
  root: THREE.Group;
  setActive: (active: boolean) => void;
  updateAnimation: (timeSec: number, localCamZ: number) => void;
  dispose: () => void;
}

function drawTukTukSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Speed lines trailing behind
  for (const [lx, ly, lw] of [
    [52, -32, 34],
    [60, -14, 42],
    [54, 6, 30],
    [58, 24, 38],
  ] as Array<[number, number, number]>) {
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + lw, ly);
    ctx.stroke();
  }

  // Canopy roof
  ctx.beginPath();
  ctx.moveTo(-48, -22);
  ctx.quadraticCurveTo(-40, -56, 2, -56);
  ctx.lineTo(42, -52);
  ctx.quadraticCurveTo(56, -50, 56, -24);
  ctx.lineTo(44, -22);
  ctx.quadraticCurveTo(42, -40, 2, -40);
  ctx.lineTo(-34, -40);
  ctx.closePath();
  ctx.fill();

  // Windshield strut & lower front apron
  ctx.beginPath();
  ctx.moveTo(-44, -24);
  ctx.lineTo(-64, 18);
  ctx.quadraticCurveTo(-68, 36, -42, 42);
  ctx.lineTo(44, 42);
  ctx.quadraticCurveTo(56, 40, 56, 20);
  ctx.lineTo(54, -24);
  ctx.lineTo(40, -24);
  ctx.lineTo(40, 12);
  ctx.lineTo(-10, 12);
  ctx.lineTo(-10, -24);
  ctx.lineTo(-22, -24);
  ctx.lineTo(-28, 12);
  ctx.lineTo(-42, 12);
  ctx.closePath();
  ctx.fill();

  // Headlight circle
  ctx.beginPath();
  ctx.arc(-58, 4, 8, 0, Math.PI * 2);
  ctx.fill();

  // Front & rear wheels
  for (const [wx, wy, wr] of [
    [-46, 46, 16],
    [32, 46, 16],
  ] as Array<[number, number, number]>) {
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function createShutterDoorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.5, '#0ea5e9');
  grad.addColorStop(1, '#0369a1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 384);

  // Horizontal roll-up shutter ribs
  for (let y = 18; y < 384; y += 26) {
    ctx.fillStyle = 'rgba(7, 89, 133, 0.45)';
    ctx.fillRect(0, y, 512, 4);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.fillRect(0, y + 4, 512, 2);
  }

  // Crisp white Tuk-Tuk graphic centered on shutter door
  drawTukTukSilhouette(ctx, 256, 200, 1.55, 'rgba(255, 255, 255, 0.94)');

  // Outer shutter frame border
  ctx.strokeStyle = '#075985';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 374);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  return tex;
}

function createFeatherBannerTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.65, '#0ea5e9');
  grad.addColorStop(1, '#0369a1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Diagonal yellow racing stripes near bottom
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(0, 410);
  ctx.lineTo(256, 330);
  ctx.lineTo(256, 365);
  ctx.lineTo(0, 445);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 462);
  ctx.lineTo(256, 382);
  ctx.lineTo(256, 404);
  ctx.lineTo(0, 484);
  ctx.closePath();
  ctx.fill();

  // White Tuk-Tuk badge & crisp Tuk-Tuk lettering
  drawTukTukSilhouette(ctx, 128, 128, 0.96, '#ffffff');

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold italic 46px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
  ctx.shadowBlur = 6;
  ctx.fillText('Tuk-Tuk', 128, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  return tex;
}

function createHangingSignTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 240, 176);

  drawTukTukSilhouette(ctx, 128, 98, 1.18, '#1e293b');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  return tex;
}

function createCheckeredFlagTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  const cols = 6;
  const rows = 4;
  const cw = 256 / cols;
  const ch = 192 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
    }
  }
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.3)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 188);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  return tex;
}

function createGarageFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Smooth concrete bay floor with subtle warm sunlit gradient
  const floorGrad = ctx.createRadialGradient(256, 256, 40, 256, 256, 360);
  floorGrad.addColorStop(0, '#cbd5e1');
  floorGrad.addColorStop(0.65, '#94a3b8');
  floorGrad.addColorStop(1, '#78869b');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Clean concrete expansion joint seams
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
  ctx.lineWidth = 3;
  for (const pos of [128, 256, 384]) {
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(512, pos);
    ctx.stroke();
  }

  // Yellow parking bay corner brackets & diagonal approach lanes
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(118, 468);
  ctx.lineTo(154, 150);
  ctx.moveTo(394, 468);
  ctx.lineTo(358, 150);
  ctx.stroke();

  // Yellow/Black Circular Turntable Outer Hazard Ring
  const cx = 256;
  const cy = 248;
  const segments = 24;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? '#facc15' : '#1e293b';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, 118, a0, a1);
    ctx.stroke();
  }

  // Turntable brushed dark metal platter
  const platterGrad = ctx.createRadialGradient(cx, cy - 16, 12, cx, cy, 110);
  platterGrad.addColorStop(0, '#64748b');
  platterGrad.addColorStop(0.7, '#475569');
  platterGrad.addColorStop(1, '#334155');
  ctx.fillStyle = platterGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.3)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 102, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  return tex;
}

export function buildGarageEnvironment(
  maxAniso: number,
  isSoftwareGl: boolean
): GarageEnvironment {
  const root = new THREE.Group();
  root.visible = false;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Bright Colorful Cartoon-PBR Garage Palette matching reference image
  const yellowSteelMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.14,
      roughness: 0.28,
      metalness: 0.18,
      clearcoat: 0.5,
    })
  );
  const blueRoofMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.16,
      roughness: 0.26,
      metalness: 0.18,
      clearcoat: 0.65,
    })
  );
  const royalBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.34,
      metalness: 0.28,
    })
  );
  const wallGrayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe3ee,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  const wallTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.62,
      metalness: 0.2,
    })
  );
  const darkRoofUnderMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.72,
      metalness: 0.18,
    })
  );
  const silverMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.24,
      metalness: 0.78,
    })
  );
  const darkGripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.68,
      metalness: 0.16,
    })
  );
  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.88,
      metalness: 0.06,
    })
  );
  const redChestMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xef233c,
      roughness: 0.28,
      metalness: 0.22,
      clearcoat: 0.55,
    })
  );
  const orangeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.42,
      metalness: 0.12,
    })
  );
  const whiteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.42,
      metalness: 0.05,
    })
  );
  const greenPaintMat = track(
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.36, metalness: 0.15 })
  );
  const warmBulbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfde047,
      emissiveIntensity: 1.55,
      roughness: 0.2,
    })
  );
  const lampShadeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.55,
    })
  );

  // Textures
  const floorTex = track(createGarageFloorTexture(maxAniso));
  const shutterTex = track(createShutterDoorTexture(maxAniso));
  const featherTex = track(createFeatherBannerTexture(maxAniso));
  const signTex = track(createHangingSignTexture(maxAniso));
  const flagTex = track(createCheckeredFlagTexture(maxAniso));

  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      color: 0xffffff,
      roughness: 0.68,
      metalness: 0.08,
    })
  );
  const shutterMat = track(
    new THREE.MeshStandardMaterial({
      map: shutterTex,
      color: 0xffffff,
      roughness: 0.4,
      metalness: 0.18,
    })
  );
  const featherMat = track(
    new THREE.MeshStandardMaterial({
      map: featherTex,
      color: 0xffffff,
      roughness: 0.52,
      side: THREE.DoubleSide,
    })
  );
  const signMat = track(
    new THREE.MeshStandardMaterial({
      map: signTex,
      color: 0xffffff,
      roughness: 0.36,
    })
  );
  const flagMat = track(
    new THREE.MeshStandardMaterial({
      map: flagTex,
      color: 0xffffff,
      roughness: 0.55,
      side: THREE.DoubleSide,
    })
  );

  // =========================================================================
  // 1. Concrete Floor & Central Yellow-Ringed Turntable Platform (Y = 0.04)
  // =========================================================================
  const floorBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(13.6, 0.06, 9.6)),
    floorMat
  );
  floorBase.position.set(0, 0.012, 0.3);
  floorBase.receiveShadow = !isSoftwareGl;
  root.add(floorBase);

  // Slight raised turntable bevel edge right around Tuk-Tuk
  const turntableRim = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.58, 2.66, 0.045, 36)),
    darkGripMat
  );
  turntableRim.position.set(0, 0.024, 0.12);
  turntableRim.receiveShadow = !isSoftwareGl;
  root.add(turntableRim);

  const turntableRing = new THREE.Mesh(
    track(new THREE.RingGeometry(2.42, 2.62, 36)),
    yellowSteelMat
  );
  turntableRing.rotation.x = -Math.PI / 2;
  turntableRing.position.set(0, 0.048, 0.12);
  root.add(turntableRing);

  // =========================================================================
  // 2. Sunny-Yellow Structural Columns, Side Bays & Curved Blue Roof Pavilion
  //    Front open clearance: x = -6.1 .. +6.1, z = -3.7 (so front-45° camera has zero blockage)
  // =========================================================================
  const colPositions: Array<[number, number]> = [
    [-6.1, -3.6],
    [6.1, -3.6],
    [-6.1, 4.6],
    [6.1, 4.6],
  ];
  const colGeo = track(new THREE.BoxGeometry(0.46, 4.35, 0.46));
  const plinthGeo = track(new THREE.BoxGeometry(0.62, 0.24, 0.62));
  for (const [cx, cz] of colPositions) {
    const col = new THREE.Mesh(colGeo, yellowSteelMat);
    col.position.set(cx, 2.18, cz);
    col.castShadow = !isSoftwareGl;
    const plinth = new THREE.Mesh(plinthGeo, wallTrimMat);
    plinth.position.set(cx, 0.12, cz);
    root.add(col, plinth);
  }

  // Yellow Perimeter Beams (front header, side beams)
  const frontBeam = new THREE.Mesh(
    track(new THREE.BoxGeometry(12.66, 0.36, 0.42)),
    yellowSteelMat
  );
  frontBeam.position.set(0, 4.3, -3.6);
  root.add(frontBeam);

  const sideBeamGeo = track(new THREE.BoxGeometry(0.36, 0.34, 8.4));
  for (const sx of [-6.1, 6.1]) {
    const sb = new THREE.Mesh(sideBeamGeo, yellowSteelMat);
    sb.position.set(sx, 4.3, 0.5);
    root.add(sb);
  }

  // Low-profile Side Dwarf Walls (keep countryside sky & hills visible!)
  const dwarfWallGeo = track(new THREE.BoxGeometry(0.24, 1.35, 7.8));
  for (const sx of [-6.1, 6.1]) {
    const dw = new THREE.Mesh(dwarfWallGeo, wallGrayMat);
    dw.position.set(sx, 0.7, 0.5);
    root.add(dw);
  }

  // Curved Arched Blue Pavilion Roof + Underside Rafters
  const roofWidth = 13.6;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-roofWidth * 0.5, 0);
  roofShape.quadraticCurveTo(0, 1.48, roofWidth * 0.5, 0);
  roofShape.lineTo(roofWidth * 0.5, 0.38);
  roofShape.quadraticCurveTo(0, 1.92, -roofWidth * 0.5, 0.38);
  roofShape.closePath();

  const roofGeo = track(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: 9.2,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.12,
      bevelSegments: 2,
      curveSegments: 16,
    })
  );
  const roofMesh = new THREE.Mesh(roofGeo, blueRoofMat);
  roofMesh.position.set(0, 4.32, -4.1);
  roofMesh.castShadow = !isSoftwareGl;
  root.add(roofMesh);

  // Dark gray steel interior rafters inside roof ceiling
  const rafterGeo = track(new THREE.BoxGeometry(12.0, 0.12, 0.22));
  for (const rz of [-2.4, -0.4, 1.6, 3.6]) {
    const rf = new THREE.Mesh(rafterGeo, darkRoofUnderMat);
    rf.position.set(0, 4.55, rz);
    root.add(rf);
  }

  // Yellow racing trim fascia along roof front eave
  const fasciaShape = new THREE.Shape();
  fasciaShape.moveTo(-6.7, 0);
  fasciaShape.quadraticCurveTo(0, 1.44, 6.7, 0);
  fasciaShape.lineTo(6.7, 0.14);
  fasciaShape.quadraticCurveTo(0, 1.58, -6.7, 0.14);
  fasciaShape.closePath();
  const fasciaMesh = new THREE.Mesh(
    track(new THREE.ExtrudeGeometry(fasciaShape, { depth: 0.12, bevelEnabled: false, curveSegments: 16 })),
    yellowSteelMat
  );
  fasciaMesh.position.set(0, 4.24, -4.22);
  root.add(fasciaMesh);

  // =========================================================================
  // 3. Rooftop Gear & Crossed Wrench/Screwdriver Emblem + Checkered Racing Flag
  // =========================================================================
  const rooftopEmblem = new THREE.Group();
  rooftopEmblem.position.set(0, 6.18, -3.72);

  // Large Bright Yellow Gear Cogwheel
  const gearHub = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.95, 0.95, 0.26, 20)).rotateX(Math.PI / 2),
    yellowSteelMat
  );
  rooftopEmblem.add(gearHub);
  const toothGeo = track(new THREE.BoxGeometry(0.32, 0.36, 0.28));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const tooth = new THREE.Mesh(toothGeo, yellowSteelMat);
    tooth.position.set(Math.cos(a) * 1.02, Math.sin(a) * 1.02, 0);
    tooth.rotation.z = a + Math.PI * 0.5;
    rooftopEmblem.add(tooth);
  }

  // Crossed Silver Wrench (tilted -38 deg) & Screwdriver (tilted +38 deg)
  const wrenchGroup = new THREE.Group();
  wrenchGroup.rotation.z = -0.68;
  wrenchGroup.position.z = -0.22;
  const wHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 1.75, 0.12)), silverMetalMat);
  const wHeadTop = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.25, 0.085, 8, 16, Math.PI * 1.45)),
    silverMetalMat
  );
  wHeadTop.position.y = 0.92;
  wHeadTop.rotation.z = 2.15;
  const wHeadBot = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.22, 0.075, 8, 16, Math.PI * 1.45)),
    silverMetalMat
  );
  wHeadBot.position.y = -0.9;
  wHeadBot.rotation.z = -1.0;
  wrenchGroup.add(wHandle, wHeadTop, wHeadBot);

  const driverGroup = new THREE.Group();
  driverGroup.rotation.z = 0.68;
  driverGroup.position.z = -0.26;
  const sdGrip = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.16, 0.14, 0.72, 10)),
    darkGripMat
  );
  sdGrip.position.y = -0.48;
  const sdShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.065, 0.065, 1.12, 8)),
    silverMetalMat
  );
  sdShaft.position.y = 0.36;
  const sdTip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.22, 0.24, 0.08)),
    silverMetalMat
  );
  sdTip.position.y = 0.96;
  driverGroup.add(sdGrip, sdShaft, sdTip);

  rooftopEmblem.add(wrenchGroup, driverGroup);
  root.add(rooftopEmblem);

  // Rooftop Checkered Flag on Left Roof Pedestal
  const flagPedestal = new THREE.Group();
  flagPedestal.position.set(-4.3, 4.92, -3.1);
  const flagMount = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.26, 0.24, 12)),
    whiteMat
  );
  const flagPole = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.045, 0.05, 2.05, 8)),
    silverMetalMat
  );
  flagPole.position.y = 1.02;
  const checkeredFlagGeo = track(new THREE.PlaneGeometry(1.78, 1.18, 8, 4));
  checkeredFlagGeo.translate(0.9, 0, 0);
  const checkeredFlagMesh = new THREE.Mesh(checkeredFlagGeo, flagMat);
  checkeredFlagMesh.position.set(0, 1.44, 0);
  checkeredFlagMesh.rotation.y = -0.18;
  flagPedestal.add(flagMount, flagPole, checkeredFlagMesh);
  root.add(flagPedestal);

  // =========================================================================
  // 4. Back Wall + Bright Blue Shutter Door (auto-hides if camera orbits behind!)
  // =========================================================================
  const backWallGroup = new THREE.Group();
  backWallGroup.position.set(0, 0, 4.62);

  const wallSideGeo = track(new THREE.BoxGeometry(3.4, 4.32, 0.28));
  const wallLeft = new THREE.Mesh(wallSideGeo, wallGrayMat);
  wallLeft.position.set(-4.45, 2.16, 0);
  const wallRight = new THREE.Mesh(wallSideGeo, wallGrayMat);
  wallRight.position.set(4.45, 2.16, 0);
  const wallHeader = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.85, 0.28)), wallGrayMat);
  wallHeader.position.set(0, 3.92, 0);

  // Bright Blue Roll-Up Garage Shutter Door with White Tuk-Tuk Silhouette
  const shutterDoor = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.3, 3.45, 0.16)),
    [wallTrimMat, wallTrimMat, wallTrimMat, wallTrimMat, shutterMat, shutterMat]
  );
  shutterDoor.position.set(0, 1.76, -0.02);

  const shutterFrameTop = new THREE.Mesh(track(new THREE.BoxGeometry(5.55, 0.18, 0.28)), wallTrimMat);
  shutterFrameTop.position.set(0, 3.52, -0.04);

  backWallGroup.add(wallLeft, wallRight, wallHeader, shutterDoor, shutterFrameTop);
  root.add(backWallGroup);

  // =========================================================================
  // 5. Three Warm Ceiling Dome Pendant Lights + Side Workshop Lights
  // =========================================================================
  const pendantStemGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 6));
  const domeShadeGeo = track(
    new THREE.SphereGeometry(0.4, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)
  );
  const bulbDiscGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 14));
  for (const lx of [-2.7, 0, 2.7]) {
    const pendant = new THREE.Group();
    pendant.position.set(lx, 4.7, -2.55);
    const stem = new THREE.Mesh(pendantStemGeo, lampShadeMat);
    stem.position.y = -0.3;
    const dome = new THREE.Mesh(domeShadeGeo, lampShadeMat);
    dome.position.y = -0.66;
    const bulb = new THREE.Mesh(bulbDiscGeo, warmBulbMat);
    bulb.position.y = -0.68;
    pendant.add(stem, dome, bulb);
    root.add(pendant);
  }

  // Side Rectangular Work Lamps near front corners
  const workLampHousingGeo = track(new THREE.BoxGeometry(0.9, 0.22, 0.52));
  const workLampGlowGeo = track(new THREE.BoxGeometry(0.76, 0.06, 0.4));
  for (const lx of [-5.1, 5.1]) {
    const box = new THREE.Mesh(workLampHousingGeo, lampShadeMat);
    box.position.set(lx, 4.18, -2.3);
    const glow = new THREE.Mesh(workLampGlowGeo, warmBulbMat);
    glow.position.set(lx, 4.06, -2.3);
    root.add(box, glow);
  }

  // Warm interior PointLight to illuminate the Tuk-Tuk inside the workshop
  const bayLight = new THREE.PointLight(0xfff1c9, isSoftwareGl ? 3.5 : 8.5, 16, 1.4);
  bayLight.position.set(0, 3.85, 0.2);
  root.add(bayLight);

  // =========================================================================
  // 6. Left Bay Props: Feather Flag, Cones, Tire/Paint Shelves, Red Chest, Compressor
  // =========================================================================
  // Curved Blue Teardrop "Tuk-Tuk" Feather Flag (front-left)
  const featherGroup = new THREE.Group();
  featherGroup.position.set(-5.75, 0.04, -4.15);
  const fBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 12)), silverMetalMat);
  fBase.position.y = 0.04;
  const fPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.045, 3.35, 8)), silverMetalMat);
  fPole.position.y = 1.68;
  const fBanner = new THREE.Mesh(track(new THREE.PlaneGeometry(0.95, 2.45)), featherMat);
  fBanner.position.set(0.49, 2.0, 0);
  fBanner.rotation.y = 0.22;
  featherGroup.add(fBase, fPole, fBanner);
  root.add(featherGroup);

  // Orange & White Traffic Cones helper
  const coneBodyGeo = track(new THREE.ConeGeometry(0.2, 0.68, 10));
  const coneBaseGeo = track(new THREE.BoxGeometry(0.48, 0.07, 0.48));
  const coneBandGeo = track(new THREE.CylinderGeometry(0.11, 0.145, 0.16, 10));
  const makeCone = (x: number, z: number) => {
    const c = new THREE.Group();
    c.position.set(x, 0.04, z);
    const b = new THREE.Mesh(coneBaseGeo, orangeMat);
    b.position.y = 0.035;
    const body = new THREE.Mesh(coneBodyGeo, orangeMat);
    body.position.y = 0.37;
    const band = new THREE.Mesh(coneBandGeo, whiteMat);
    band.position.y = 0.43;
    c.add(b, body, band);
    root.add(c);
  };
  makeCone(-6.45, -4.45);
  makeCone(-5.3, -4.25);
  makeCone(5.4, -4.2);

  // Left Wall Tire & Wheel Storage Rack (stacked tires + silver rims)
  const makeShelfUnit = (x: number, z: number, width: number, levels: number[]) => {
    const rack = new THREE.Group();
    rack.position.set(x, 0.04, z);
    const postGeo = track(new THREE.BoxGeometry(0.08, 2.95, 0.08));
    for (const px of [-width * 0.5, width * 0.5]) {
      for (const pz of [-0.32, 0.32]) {
        const post = new THREE.Mesh(postGeo, royalBlueMat);
        post.position.set(px, 1.47, pz);
        rack.add(post);
      }
    }
    const boardGeo = track(new THREE.BoxGeometry(width + 0.08, 0.07, 0.72));
    for (const ly of levels) {
      const board = new THREE.Mesh(boardGeo, royalBlueMat);
      board.position.y = ly;
      rack.add(board);
    }
    root.add(rack);
    return rack;
  };

  // Tire rack along left rear wall
  makeShelfUnit(-4.65, 2.1, 1.75, [0.95, 1.95, 2.88]);
  const storedTireGeo = track(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 16)).rotateZ(Math.PI / 2);
  const storedRimGeo = track(new THREE.CylinderGeometry(0.21, 0.21, 0.23, 12)).rotateZ(Math.PI / 2);
  for (const ry of [1.34, 2.34]) {
    for (const tx of [-5.2, -4.92, -4.64, -4.36, -4.08]) {
      const t = new THREE.Mesh(storedTireGeo, tireMat);
      t.position.set(tx, ry, 2.1);
      const r = new THREE.Mesh(storedRimGeo, darkGripMat);
      r.position.set(tx, ry, 2.1);
      root.add(t, r);
    }
  }

  // Paint & Alloy Rim Rack next to shutter door (back-left)
  makeShelfUnit(-3.65, 3.92, 1.85, [0.68, 1.38, 2.08, 2.75]);
  // Two bright silver wheel rims on top shelf
  for (const rx of [-4.1, -3.2]) {
    const rim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.28, 0.075, 10, 18)),
      silverMetalMat
    );
    rim.position.set(rx, 2.42, 3.85);
    const hub = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 12)).rotateX(Math.PI / 2),
      darkGripMat
    );
    hub.position.set(rx, 2.42, 3.85);
    root.add(rim, hub);
  }
  // Colorful paint cans across shelves
  const canGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 10));
  const paintMats = [yellowSteelMat, redChestMat, greenPaintMat, blueRoofMat, orangeMat];
  for (let row = 0; row < 3; row++) {
    const sy = [0.85, 1.55, 2.25][row];
    for (let col = 0; col < 5; col++) {
      const can = new THREE.Mesh(canGeo, paintMats[(row * 2 + col) % paintMats.length]);
      can.position.set(-4.3 + col * 0.32, sy, 3.88);
      root.add(can);
    }
  }

  // Red Rolling Mechanic Tool Chest (left front interior)
  const toolChest = new THREE.Group();
  toolChest.position.set(-4.85, 0.04, 0.1);
  toolChest.rotation.y = Math.PI * 0.5;
  const chestBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.38, 1.02, 0.68)), redChestMat);
  chestBody.position.y = 0.62;
  const chestTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.06, 0.72)), darkGripMat);
  chestTop.position.y = 1.15;
  const drawerStripGeo = track(new THREE.BoxGeometry(1.2, 0.05, 0.04));
  for (const dy of [0.32, 0.52, 0.72, 0.92]) {
    const strip = new THREE.Mesh(drawerStripGeo, silverMetalMat);
    strip.position.set(0, dy, 0.35);
    toolChest.add(strip);
  }
  const casterGeo = track(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 8)).rotateZ(Math.PI / 2);
  for (const [cx, cz] of [
    [-0.56, -0.26],
    [0.56, -0.26],
    [-0.56, 0.26],
    [0.56, 0.26],
  ]) {
    const wh = new THREE.Mesh(casterGeo, darkGripMat);
    wh.position.set(cx, 0.07, cz);
    toolChest.add(wh);
  }
  toolChest.add(chestBody, chestTop);
  root.add(toolChest);

  // Orange Air Compressor + Coiled Yellow Air Hose (front-left beside pillar)
  const compressor = new THREE.Group();
  compressor.position.set(-5.05, 0.04, -2.05);
  const tank = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.28, 0.28, 0.88, 14)).rotateZ(Math.PI / 2),
    orangeMat
  );
  tank.position.set(0, 0.38, 0);
  const motorHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.34, 0.34)), darkGripMat);
  motorHead.position.set(0.05, 0.78, 0);
  const compWheelGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10)).rotateX(Math.PI / 2);
  for (const cz of [-0.22, 0.22]) {
    const cw = new THREE.Mesh(compWheelGeo, tireMat);
    cw.position.set(-0.28, 0.14, cz);
    compressor.add(cw);
  }
  const coiledHose = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.22, 0.032, 8, 18)).rotateX(Math.PI / 2),
    yellowSteelMat
  );
  coiledHose.position.set(0.1, 0.04, 0.45);
  compressor.add(tank, motorHead, coiledHose);
  root.add(compressor);

  // =========================================================================
  // 7. Right Bay Props: 2-Post Blue Lift, Red Stool, Blue Service Cart, Yellow Sign
  // =========================================================================
  // Bright Blue 2-Post Hydraulic Car Lift with Yellow Arms (right rear bay)
  const liftGroup = new THREE.Group();
  liftGroup.position.set(4.15, 0.04, 1.45);
  liftGroup.rotation.y = -0.18;
  const postLiftGeo = track(new THREE.BoxGeometry(0.32, 3.25, 0.34));
  const footPlateGeo = track(new THREE.BoxGeometry(0.56, 0.06, 0.56));
  const liftArmGeo = track(new THREE.BoxGeometry(0.86, 0.11, 0.14));
  for (const pz of [-1.25, 1.25]) {
    const lp = new THREE.Mesh(postLiftGeo, royalBlueMat);
    lp.position.set(0, 1.62, pz);
    const fp = new THREE.Mesh(footPlateGeo, darkGripMat);
    fp.position.set(0, 0.03, pz);
    const arm = new THREE.Mesh(liftArmGeo, yellowSteelMat);
    arm.position.set(-0.46, 0.48, pz + (pz < 0 ? 0.18 : -0.18));
    arm.rotation.y = pz < 0 ? -0.35 : 0.35;
    liftGroup.add(lp, fp, arm);
  }
  root.add(liftGroup);

  // Right Back Shelf Unit with Storage Bins
  makeShelfUnit(3.85, 3.85, 1.95, [0.75, 1.55, 2.35]);
  const binGeo = track(new THREE.BoxGeometry(0.46, 0.34, 0.42));
  for (let i = 0; i < 6; i++) {
    const bin = new THREE.Mesh(binGeo, i % 2 === 0 ? yellowSteelMat : royalBlueMat);
    bin.position.set(3.25 + (i % 3) * 0.58, i < 3 ? 0.96 : 1.76, 3.82);
    root.add(bin);
  }

  // Red Cushioned Rolling Mechanic Stool (front-right beside turntable)
  const stool = new THREE.Group();
  stool.position.set(3.65, 0.04, -1.05);
  const stoolPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.06, 0.52, 8)), silverMetalMat);
  stoolPost.position.y = 0.34;
  const stoolSeat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.26, 0.12, 14)), redChestMat);
  stoolSeat.position.y = 0.64;
  const stoolBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 10)), darkGripMat);
  stoolBase.position.y = 0.08;
  stool.add(stoolPost, stoolSeat, stoolBase);
  root.add(stool);

  // Blue Rolling Shop Tool Cart + Colored Bottles (front-right corner)
  const blueCart = new THREE.Group();
  blueCart.position.set(4.85, 0.04, -2.55);
  blueCart.rotation.y = -0.38;
  const cartTrayGeo = track(new THREE.BoxGeometry(1.05, 0.1, 0.58));
  for (const ty of [0.22, 0.62, 1.02]) {
    const tray = new THREE.Mesh(cartTrayGeo, royalBlueMat);
    tray.position.y = ty;
    blueCart.add(tray);
  }
  const cartLegGeo = track(new THREE.BoxGeometry(0.07, 0.96, 0.07));
  for (const [cx, cz] of [
    [-0.48, -0.24],
    [0.48, -0.24],
    [-0.48, 0.24],
    [0.48, 0.24],
  ]) {
    const leg = new THREE.Mesh(cartLegGeo, royalBlueMat);
    leg.position.set(cx, 0.56, cz);
    blueCart.add(leg);
  }
  const bottleGeo = track(new THREE.CylinderGeometry(0.07, 0.08, 0.28, 8));
  for (const [bx, mat] of [
    [-0.25, redChestMat],
    [0, yellowSteelMat],
    [0.25, blueRoofMat],
  ] as Array<[number, THREE.Material]>) {
    const bt = new THREE.Mesh(bottleGeo, mat);
    bt.position.set(bx, 1.2, 0);
    blueCart.add(bt);
  }
  root.add(blueCart);

  // Hanging Yellow "Tuk-Tuk" Shop Sign off Front-Right Pillar
  const signRig = new THREE.Group();
  signRig.position.set(6.1, 3.65, -3.55);
  const signBracket = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.035, 0.035, 1.48, 8)).rotateZ(Math.PI / 2),
    darkGripMat
  );
  signBracket.position.set(0.74, 0.22, 0);
  const signBoard = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.38, 1.0, 0.08)),
    [yellowSteelMat, yellowSteelMat, yellowSteelMat, yellowSteelMat, signMat, signMat]
  );
  signBoard.position.set(0.78, -0.45, 0);
  signRig.add(signBracket, signBoard);
  root.add(signRig);

  // Spare stacked tires outside front-right corner
  const flatTireGeo = track(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 14));
  for (let i = 0; i < 3; i++) {
    const ft = new THREE.Mesh(flatTireGeo, tireMat);
    ft.position.set(6.05, 0.14 + i * 0.22, -4.3);
    root.add(ft);
  }

  return {
    root,
    setActive: (active: boolean) => {
      root.visible = active;
    },
    updateAnimation: (timeSec: number, localCamZ: number) => {
      // Gentle breeze ripple on rooftop checkered racing flag & hanging sign
      checkeredFlagMesh.rotation.y = -0.18 + Math.sin(timeSec * 3.8) * 0.14;
      checkeredFlagMesh.rotation.z = Math.cos(timeSec * 2.9) * 0.04;
      signBoard.rotation.x = Math.sin(timeSec * 1.9) * 0.04;
      fBanner.rotation.y = 0.22 + Math.sin(timeSec * 2.8) * 0.08;

      // Auto-hide the back wall when camera orbits around behind (+Z) so 360° view stays clear!
      backWallGroup.visible = localCamZ <= 2.3;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
