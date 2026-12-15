import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roadCenterSlopeX, roadCenterX, roadElevationY, ROAD_HALF_WIDTH } from './trackMath';
import type { GamePhase, GraphicsQuality, StageNumber, TimeOfDay } from './types';

function makeCanvasTexture(
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  maxAniso = 4,
  repeat = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  paint(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, Math.max(1, maxAniso));
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

export interface StageDecorBank {
  root: THREE.Group;
  setStage: (stage: StageNumber, timeOfDay?: TimeOfDay) => void;
  update: (
    baseZ: number,
    roadRefZ: number,
    rawDt: number,
    tSec: number,
    speed: number,
    phase: GamePhase,
    quality: GraphicsQuality
  ) => void;
  dispose: () => void;
}

export function createStageDecorBank(
  maxAniso: number,
  isSoftwareGl: boolean
): StageDecorBank {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Helper vectors/matrices (zero GC inside frame loop)
  const _mat4 = new THREE.Matrix4();
  const _quat = new THREE.Quaternion();
  const _euler = new THREE.Euler();
  const _pos = new THREE.Vector3();
  const _scale = new THREE.Vector3();
  const _color = new THREE.Color();

  // --- Shared Procedural Textures (2x Crisp Resolution) ---
  const redWhiteCurbTex = track(
    makeCanvasTexture(
      256,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(0, 0, w / 2, h);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
        ctx.fillRect(0, h - 12, w, 12);
      },
      maxAniso,
      true
    )
  );
  const redWhiteChevronTex = track(
    makeCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ef4444';
      for (let x = -64; x < w + 64; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 44, 0);
        ctx.lineTo(x + 76, h / 2);
        ctx.lineTo(x + 44, h);
        ctx.lineTo(x, h);
        ctx.lineTo(x + 32, h / 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    }, maxAniso)
  );
  const rallyBannerTex = track(
    makeCanvasTexture(256, 512, (ctx, w, h) => {
      // Top black/white checkered header, bottom bright golden yellow
      const cell = 64;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#111827' : '#ffffff';
          ctx.fillRect(c * cell, r * cell, cell, cell);
        }
      }
      const grad = ctx.createLinearGradient(0, 128, 0, h);
      grad.addColorStop(0, '#fde047');
      grad.addColorStop(0.55, '#facc15');
      grad.addColorStop(1, '#ea580c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 128, w, h - 128);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 134, w - 16, h - 142);
    }, maxAniso)
  );
  const awningStripeTex = track(
    makeCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f97316';
      for (let x = 0; x < w; x += 64) {
        ctx.fillRect(x, 0, 32, h);
      }
      ctx.fillStyle = 'rgba(124, 45, 18, 0.14)';
      ctx.fillRect(0, h - 14, w, 14);
    }, maxAniso)
  );
  const umbrellaStripeTex = track(
    makeCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ef4444';
      for (let x = 0; x < w; x += 64) {
        ctx.fillRect(x, 0, 32, h);
      }
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(0, h - 12, w, 12);
    }, maxAniso)
  );
  const lighthouseStripeTex = track(
    makeCanvasTexture(128, 512, (ctx, w, h) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(0, 0, w, 104);
      ctx.fillRect(0, 216, w, 108);
      ctx.fillRect(0, 424, w, 88);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
      ctx.fillRect(0, 104, w, 6);
      ctx.fillRect(0, 324, w, 6);
    }, maxAniso)
  );
  const auroraTex = track(
    makeCanvasTexture(1024, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const vGrad = ctx.createLinearGradient(0, h, 0, 0);
      vGrad.addColorStop(0, 'rgba(16, 185, 129, 0)');
      vGrad.addColorStop(0.18, 'rgba(52, 211, 153, 0.9)');
      vGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.72)');
      vGrad.addColorStop(0.84, 'rgba(168, 85, 247, 0.35)');
      vGrad.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, w, h);

      // Crisp vertical aurora curtains & shimmer rays
      for (let x = 0; x < w; x += 18) {
        const rayAlpha = 0.14 + Math.abs(Math.sin(x * 0.025)) * 0.4;
        const rGrad = ctx.createLinearGradient(x, h * 0.92, x, h * 0.08);
        rGrad.addColorStop(0, 'rgba(110, 231, 183, 0)');
        rGrad.addColorStop(0.28, `rgba(110, 231, 183, ${rayAlpha})`);
        rGrad.addColorStop(0.68, `rgba(56, 189, 248, ${rayAlpha * 0.72})`);
        rGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = rGrad;
        ctx.fillRect(x, 0, 10, h);
      }

      ctx.globalCompositeOperation = 'destination-in';
      const horizMask = ctx.createLinearGradient(0, 0, w, 0);
      horizMask.addColorStop(0, 'rgba(255,255,255,0)');
      horizMask.addColorStop(0.16, 'rgba(255,255,255,1)');
      horizMask.addColorStop(0.84, 'rgba(255,255,255,1)');
      horizMask.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = horizMask;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }, maxAniso)
  );

  // =========================================================================
  // 1. ROADSIDE RED & WHITE CURBS (Shared for Stages 6, 7, 8)
  // =========================================================================
  const CURB_COUNT = 160; // 80 pairs
  const curbGeo = track(new THREE.BoxGeometry(0.46, 0.22, 3.05));
  curbGeo.translate(0, 0.11, 0);
  const curbMat = track(
    new THREE.MeshStandardMaterial({
      map: redWhiteCurbTex,
      color: 0xffffff,
      roughness: 0.58,
      metalness: 0.05,
    })
  );
  const curbMesh = new THREE.InstancedMesh(curbGeo, curbMat, CURB_COUNT);
  curbMesh.frustumCulled = false;
  curbMesh.visible = false;
  root.add(curbMesh);

  // =========================================================================
  // 2. STAGE 6: SUNNY BEACH COASTAL HIGHWAY PROPS
  // =========================================================================
  const beachGroup = new THREE.Group();
  beachGroup.visible = false;
  root.add(beachGroup);

  const woodWarmMat = track(new THREE.MeshStandardMaterial({ color: 0xb4723c, roughness: 0.82, flatShading: true }));
  const redRoofMat = track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.65, flatShading: true }));
  const whiteMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, flatShading: true }));
  const silverMetalMat = track(new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.35, metalness: 0.7 }));
  const darkPostMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.3 }));
  const umbrellaStripeMat = track(new THREE.MeshStandardMaterial({ map: umbrellaStripeTex, color: 0xffffff, roughness: 0.65 }));
  const awningStripeMat = track(new THREE.MeshStandardMaterial({ map: awningStripeTex, color: 0xffffff, roughness: 0.65 }));
  const beachWallMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78, flatShading: true }));
  const beachGlassMat = track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.22, metalness: 0.35 }));
  const beachSurfYellowMat = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }));
  const beachSurfCyanMat = track(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.35 }));
  const beachSurfRedMat = track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }));
  const chevronRedMat = track(new THREE.MeshStandardMaterial({ map: redWhiteChevronTex, color: 0xffffff, roughness: 0.5 }));
  const rallyBannerMat = track(new THREE.MeshStandardMaterial({ map: rallyBannerTex, color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide }));

  // 2a. Right-side Metal Guardrail + Red/White Chevron Plaques
  const GUARD_COUNT = 80;
  const guardRailGeo = track(new THREE.BoxGeometry(0.14, 0.32, 3.05));
  guardRailGeo.translate(0, 0.58, 0);
  const guardPostGeo = track(new THREE.BoxGeometry(0.14, 0.76, 0.14));
  guardPostGeo.translate(0, 0.38, 0);
  const guardRails = new THREE.InstancedMesh(guardRailGeo, silverMetalMat, GUARD_COUNT);
  const guardPosts = new THREE.InstancedMesh(guardPostGeo, silverMetalMat, GUARD_COUNT);
  guardRails.frustumCulled = false;
  guardPosts.frustumCulled = false;
  beachGroup.add(guardRails, guardPosts);

  const BEACH_CHEVRON_COUNT = 16;
  const beachChevronGeo = track(new THREE.BoxGeometry(1.5, 0.72, 0.12));
  beachChevronGeo.translate(0, 1.05, 0);
  const beachChevrons = new THREE.InstancedMesh(beachChevronGeo, chevronRedMat, BEACH_CHEVRON_COUNT);
  beachChevrons.frustumCulled = false;
  beachGroup.add(beachChevrons);

  // 2b. Tall Checkered/Yellow Rally Banner Flags along Right Guardrail
  const RALLY_FLAG_COUNT = 14;
  const flagPoleGeo = track(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 6));
  flagPoleGeo.translate(0, 2.3, 0);
  const flagClothGeo = track(new THREE.PlaneGeometry(0.95, 2.5));
  flagClothGeo.translate(0.52, 3.25, 0);
  const rallyFlagPoles = new THREE.InstancedMesh(flagPoleGeo, darkPostMat, RALLY_FLAG_COUNT);
  const rallyFlagCloths = new THREE.InstancedMesh(flagClothGeo, rallyBannerMat, RALLY_FLAG_COUNT);
  rallyFlagPoles.frustumCulled = false;
  rallyFlagCloths.frustumCulled = false;
  rallyFlagCloths.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  beachGroup.add(rallyFlagPoles, rallyFlagCloths);

  // 2c. Red/White Beach Umbrellas + Twin Lounge Chairs w/ Beach Towels (Left Sand Beach)
  const UMBRELLA_COUNT = 10;
  const beachUmbrellas: THREE.Group[] = [];
  const uPoleGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 2.55, 8));
  const uCanopyGeo = track(new THREE.ConeGeometry(1.95, 0.72, 12));
  const uFinialGeo = track(new THREE.SphereGeometry(0.09, 8, 6));
  const uTableGeo = track(new THREE.CylinderGeometry(0.32, 0.28, 0.44, 8));
  const loungerBaseGeo = track(new THREE.BoxGeometry(0.76, 0.13, 1.75));
  const loungerBackGeo = track(new THREE.BoxGeometry(0.76, 0.58, 0.13));
  const loungerTowelGeo = track(new THREE.BoxGeometry(0.64, 0.04, 1.38));
  const towelAquaMat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.72 }));
  const towelCoralMat = track(new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.72 }));
  for (let i = 0; i < UMBRELLA_COUNT; i++) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(uPoleGeo, woodWarmMat);
    pole.position.y = 1.28;
    const canopy = new THREE.Mesh(uCanopyGeo, umbrellaStripeMat);
    canopy.position.y = 2.55;
    const finial = new THREE.Mesh(uFinialGeo, whiteMat);
    finial.position.y = 2.94;
    if (!isSoftwareGl) canopy.castShadow = true;
    const sideTable = new THREE.Mesh(uTableGeo, woodWarmMat);
    sideTable.position.set(0, 0.22, 0.15);
    g.add(pole, canopy, finial, sideTable);

    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const sx = sIdx === 0 ? -0.82 : 0.82;
      const seat = new THREE.Mesh(loungerBaseGeo, woodWarmMat);
      seat.position.set(sx, 0.24, 0.25);
      const back = new THREE.Mesh(loungerBackGeo, woodWarmMat);
      back.position.set(sx, 0.46, -0.49);
      back.rotation.x = -0.52;
      const towel = new THREE.Mesh(loungerTowelGeo, sIdx === 0 ? towelAquaMat : towelCoralMat);
      towel.position.set(sx, 0.32, 0.28);
      g.add(seat, back, towel);
    }
    beachGroup.add(g);
    beachUmbrellas.push(g);
  }

  // 2d. Wooden Lifeguard Towers + Ladder + Peak Pennant + Lifebuoy Ring + Upright Surfboards (Left Sand Beach)
  const LIFEGUARD_COUNT = 4;
  const lifeguardTowers: THREE.Group[] = [];
  const lgLegGeo = track(new THREE.BoxGeometry(0.2, 2.78, 0.2));
  const lgDeckGeo = track(new THREE.BoxGeometry(2.65, 0.18, 2.65));
  const lgRailGeo = track(new THREE.BoxGeometry(2.55, 0.58, 0.12));
  const lgCabinGeo = track(new THREE.BoxGeometry(1.96, 1.5, 1.96));
  const lgRoofGeo = track(new THREE.ConeGeometry(2.05, 1.12, 4));
  const lgLadderRailGeo = track(new THREE.BoxGeometry(0.08, 2.85, 0.08));
  const lgLadderRungGeo = track(new THREE.BoxGeometry(0.76, 0.07, 0.09));
  const lgFlagPoleGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6));
  const lgFlagGeo = track(new THREE.BoxGeometry(0.55, 0.32, 0.04));
  const lifebuoyGeo = track(new THREE.TorusGeometry(0.44, 0.13, 10, 18));
  const surfboardGeo = track(new THREE.CapsuleGeometry(0.29, 1.62, 6, 12));
  surfboardGeo.scale(1.0, 1.0, 0.2);
  const surfStripeGeo = track(new THREE.BoxGeometry(0.11, 1.95, 0.14));
  for (let i = 0; i < LIFEGUARD_COUNT; i++) {
    const g = new THREE.Group();
    for (const [lx, lz] of [
      [-1.04, -1.04],
      [1.04, -1.04],
      [-1.04, 1.04],
      [1.04, 1.04],
    ]) {
      const leg = new THREE.Mesh(lgLegGeo, woodWarmMat);
      leg.position.set(lx, 1.38, lz);
      leg.rotation.z = lx > 0 ? 0.08 : -0.08;
      leg.rotation.x = lz > 0 ? -0.08 : 0.08;
      g.add(leg);
    }
    const deck = new THREE.Mesh(lgDeckGeo, woodWarmMat);
    deck.position.y = 2.7;
    const cabin = new THREE.Mesh(lgCabinGeo, beachGlassMat);
    cabin.position.y = 3.52;
    const rail = new THREE.Mesh(lgRailGeo, woodWarmMat);
    rail.position.set(0, 3.1, 1.24);
    const railSide = new THREE.Mesh(lgRailGeo, woodWarmMat);
    railSide.rotation.y = Math.PI / 2;
    railSide.position.set(1.24, 3.1, 0);
    const roof = new THREE.Mesh(lgRoofGeo, redRoofMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.y = 4.76;
    if (!isSoftwareGl) roof.castShadow = true;

    const flagPole = new THREE.Mesh(lgFlagPoleGeo, whiteMat);
    flagPole.position.set(0, 5.55, 0);
    const flagPennant = new THREE.Mesh(lgFlagGeo, beachSurfRedMat);
    flagPennant.position.set(0.28, 5.82, 0);

    // Front access ladder
    for (const lx of [-0.36, 0.36]) {
      const lRail = new THREE.Mesh(lgLadderRailGeo, woodWarmMat);
      lRail.position.set(lx, 1.35, 1.28);
      lRail.rotation.x = -0.14;
      g.add(lRail);
    }
    for (let r = 0; r < 6; r++) {
      const rung = new THREE.Mesh(lgLadderRungGeo, woodWarmMat);
      rung.position.set(0, 0.38 + r * 0.4, 1.42 - r * 0.056);
      g.add(rung);
    }

    const ring = new THREE.Mesh(lifebuoyGeo, umbrellaStripeMat);
    ring.position.set(1.1, 2.2, 0.72);
    ring.rotation.y = Math.PI * 0.38;

    const boardA = new THREE.Mesh(surfboardGeo, beachSurfCyanMat);
    boardA.position.set(1.62, 1.08, 0.56);
    boardA.rotation.z = -0.14;
    const stripeA = new THREE.Mesh(surfStripeGeo, whiteMat);
    boardA.add(stripeA);

    const boardB = new THREE.Mesh(surfboardGeo, beachSurfYellowMat);
    boardB.position.set(2.08, 0.98, 0.9);
    boardB.rotation.z = -0.22;
    const stripeB = new THREE.Mesh(surfStripeGeo, beachSurfRedMat);
    boardB.add(stripeB);

    g.add(deck, cabin, rail, railSide, roof, flagPole, flagPennant, ring, boardA, boardB);
    beachGroup.add(g);
    lifeguardTowers.push(g);
  }

  // 2e. Beach Café Shacks with Warm Glowing Interior, Upper Balcony, Awning & Terrace Umbrella (Right Side)
  const CAFE_COUNT = 4;
  const beachCafes: THREE.Group[] = [];
  const cafeWindowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.22,
      metalness: 0.35,
    })
  );
  const beachFernMat = track(
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.76, flatShading: true })
  );
  const cafeBaseGeo = track(new THREE.BoxGeometry(5.8, 3.25, 4.5));
  const cafeUpperGeo = track(new THREE.BoxGeometry(5.3, 2.25, 4.1));
  const cafeRoofGeo = track(new THREE.BoxGeometry(6.3, 0.36, 5.2));
  const cafeAwningGeo = track(new THREE.BoxGeometry(5.9, 0.24, 1.9));
  const cafeWinPaneGeo = track(new THREE.BoxGeometry(3.8, 1.45, 0.14));
  const cafePostGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 2.55, 6));
  const cafeRailGeo = track(new THREE.BoxGeometry(5.8, 0.12, 0.12));
  const beachFernGeo = track(new THREE.DodecahedronGeometry(0.65, 0));
  for (let i = 0; i < CAFE_COUNT; i++) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(cafeBaseGeo, beachWallMat);
    base.position.set(0, 1.62, 0);
    const upper = new THREE.Mesh(cafeUpperGeo, cafeWindowMat);
    upper.position.set(0, 4.28, 0);
    const groundWin = new THREE.Mesh(cafeWinPaneGeo, cafeWindowMat);
    groundWin.position.set(0, 1.55, 2.28);
    const roof = new THREE.Mesh(cafeRoofGeo, woodWarmMat);
    roof.position.set(0, 5.55, 0);
    const balcony = new THREE.Mesh(cafeRoofGeo, woodWarmMat);
    balcony.position.set(0, 3.3, 0.45);
    const balcRail = new THREE.Mesh(cafeRailGeo, woodWarmMat);
    balcRail.position.set(0, 4.05, 2.95);
    const awning = new THREE.Mesh(cafeAwningGeo, awningStripeMat);
    awning.position.set(0, 2.68, 2.85);
    awning.rotation.x = 0.28;
    for (const px of [-2.6, 2.6]) {
      const post = new THREE.Mesh(cafePostGeo, woodWarmMat);
      post.position.set(px, 1.28, 2.85);
      g.add(post);
    }
    // Patio umbrella, wood table & dual-stripe surfboard in front
    const patioPole = new THREE.Mesh(uPoleGeo, woodWarmMat);
    patioPole.position.set(-1.75, 1.25, 4.35);
    const patioCap = new THREE.Mesh(uCanopyGeo, umbrellaStripeMat);
    patioCap.position.set(-1.75, 2.52, 4.35);
    const patioFinial = new THREE.Mesh(uFinialGeo, whiteMat);
    patioFinial.position.set(-1.75, 2.9, 4.35);
    const patioTable = new THREE.Mesh(uTableGeo, woodWarmMat);
    patioTable.scale.set(1.5, 1.55, 1.5);
    patioTable.position.set(-1.75, 0.34, 4.35);
    const sBoard = new THREE.Mesh(surfboardGeo, beachSurfRedMat);
    sBoard.position.set(2.55, 1.08, 3.6);
    sBoard.rotation.set(0.15, -0.4, -0.18);
    sBoard.add(new THREE.Mesh(surfStripeGeo, whiteMat));
    g.add(
      base,
      upper,
      groundWin,
      roof,
      balcony,
      balcRail,
      awning,
      patioPole,
      patioCap,
      patioFinial,
      patioTable,
      sBoard
    );
    beachGroup.add(g);
    beachCafes.push(g);
  }

  // Roadside tropical fern tufts along right green coastal hillside
  const BEACH_FERN_COUNT = 44;
  const beachFerns = new THREE.InstancedMesh(beachFernGeo, beachFernMat, BEACH_FERN_COUNT);
  beachFerns.frustumCulled = false;
  beachGroup.add(beachFerns);

  // 2f. Distant Sailboats & Red-and-White Striped Coastal Lighthouse on Green Headland
  const SAILBOAT_COUNT = 4;
  const sailboats: THREE.Group[] = [];
  const hullGeo = track(new THREE.ConeGeometry(0.95, 3.8, 6));
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.scale(1.0, 0.45, 1.0);
  const sailGeo = track(new THREE.ConeGeometry(1.55, 4.1, 3));
  const jibGeo = track(new THREE.ConeGeometry(0.95, 3.0, 3));
  const hullStripeMat = track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 }));
  for (let i = 0; i < SAILBOAT_COUNT; i++) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(hullGeo, whiteMat);
    hull.position.y = 0.26;
    const hullBand = new THREE.Mesh(hullGeo, hullStripeMat);
    hullBand.scale.set(1.02, 0.35, 0.92);
    hullBand.position.y = 0.32;
    const mast = new THREE.Mesh(uPoleGeo, woodWarmMat);
    mast.scale.y = 1.75;
    mast.position.y = 2.15;
    const mainSail = new THREE.Mesh(sailGeo, whiteMat);
    mainSail.scale.set(0.14, 1.0, 1.0);
    mainSail.position.set(0, 2.5, -0.35);
    const jibSail = new THREE.Mesh(jibGeo, whiteMat);
    jibSail.scale.set(0.12, 1.0, 1.0);
    jibSail.position.set(0, 1.95, 0.85);
    g.add(hull, hullBand, mast, mainSail, jibSail);
    g.scale.setScalar(1.42);
    beachGroup.add(g);
    sailboats.push(g);
  }

  const lighthouseGroup = new THREE.Group();
  const headlandMat = track(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85, flatShading: true }));
  const cliffMat = track(new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9, flatShading: true }));
  const headlandCliff = new THREE.Mesh(track(new THREE.ConeGeometry(17.5, 11.5, 8)), cliffMat);
  headlandCliff.scale.set(1.55, 1.0, 1.25);
  headlandCliff.position.set(0, 4.5, 0);
  const headlandCap = new THREE.Mesh(track(new THREE.DodecahedronGeometry(12.2, 1)), headlandMat);
  headlandCap.scale.set(1.45, 0.44, 1.18);
  headlandCap.position.set(0, 8.9, 0);
  const headlandKnoll = new THREE.Mesh(track(new THREE.DodecahedronGeometry(6.8, 1)), headlandMat);
  headlandKnoll.scale.set(1.3, 0.55, 1.05);
  headlandKnoll.position.set(-8.5, 6.4, 2.2);
  const lhMat = track(new THREE.MeshStandardMaterial({ map: lighthouseStripeTex, color: 0xffffff, roughness: 0.52 }));
  const lhTower = new THREE.Mesh(track(new THREE.CylinderGeometry(1.15, 1.92, 10.2, 12)), lhMat);
  lhTower.position.set(0, 15.6, 0);
  const lhGallery = new THREE.Mesh(track(new THREE.CylinderGeometry(1.62, 1.48, 0.42, 12)), darkPostMat);
  lhGallery.position.set(0, 20.55, 0);
  const lhLantern = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.18, 1.18, 1.45, 10)),
    track(new THREE.MeshBasicMaterial({ color: 0xfef08a }))
  );
  lhLantern.position.set(0, 21.35, 0);
  const lhDome = new THREE.Mesh(track(new THREE.ConeGeometry(1.52, 1.65, 10)), redRoofMat);
  lhDome.position.set(0, 22.8, 0);
  const lhBeamPivot = new THREE.Group();
  lhBeamPivot.position.set(0, 21.35, 0);
  lhBeamPivot.visible = false;
  const lhBeamGeo = track(new THREE.ConeGeometry(6.4, 44, 12, 1, true));
  lhBeamGeo.translate(0, -22, 0);
  lhBeamGeo.rotateX(Math.PI / 2);
  const lhBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    })
  );
  const lhBeamCone = new THREE.Mesh(lhBeamGeo, lhBeamMat);
  lhBeamPivot.add(lhBeamCone);
  lighthouseGroup.add(headlandCliff, headlandCap, headlandKnoll, lhTower, lhGallery, lhLantern, lhDome, lhBeamPivot);
  beachGroup.add(lighthouseGroup);

  // =========================================================================
  // 3. STAGE 7: CHRISTMAS WONDERLAND PROPS (Aurora, Garlands, Gingerbread, Santa)
  // =========================================================================
  const xmasGroup = new THREE.Group();
  xmasGroup.visible = false;
  root.add(xmasGroup);

  // 3a. Glowing Aurora Borealis Ribbon Arc in Northern Sky
  const auroraMat = track(
    new THREE.MeshBasicMaterial({
      map: auroraTex,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
  );
  const auroraGeoA = track(new THREE.CylinderGeometry(155, 165, 58, 28, 1, true, Math.PI * 0.65, Math.PI * 0.72));
  const auroraMeshA = new THREE.Mesh(auroraGeoA, auroraMat);
  auroraMeshA.position.set(0, 52, -16);
  auroraMeshA.rotation.x = 0.24;
  const auroraMeshB = new THREE.Mesh(auroraGeoA, auroraMat);
  auroraMeshB.scale.set(0.84, 0.78, 0.84);
  auroraMeshB.position.set(-14, 62, -26);
  auroraMeshB.rotation.set(0.32, 0.28, 0.08);
  xmasGroup.add(auroraMeshA, auroraMeshB);

  // 3b. Christmas Fence Garlands (Pine swags + fairy bulbs + Big Red Ribbon Bows)
  const XMAS_GARLAND_COUNT = 80;
  const garlandPineGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 4.4, 6));
  garlandPineGeo.rotateX(Math.PI / 2);
  garlandPineGeo.translate(0, 0.78, 0);
  const garlandPineMat = track(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78, flatShading: true }));
  const xmasGarlands = new THREE.InstancedMesh(garlandPineGeo, garlandPineMat, XMAS_GARLAND_COUNT);
  xmasGarlands.frustumCulled = false;

  const fairyBulbGeo = track(new THREE.SphereGeometry(0.11, 6, 5));
  const fairyBulbMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const xmasBulbs = new THREE.InstancedMesh(fairyBulbGeo, fairyBulbMat, XMAS_GARLAND_COUNT * 2);
  xmasBulbs.frustumCulled = false;

  // Big Red Ribbon Bow Geo (two loops + center knot)
  const bowLoopL = new THREE.TorusGeometry(0.16, 0.055, 6, 10);
  bowLoopL.translate(-0.15, 0.92, 0.12);
  const bowLoopR = new THREE.TorusGeometry(0.16, 0.055, 6, 10);
  bowLoopR.translate(0.15, 0.92, 0.12);
  const bowCenter = new THREE.SphereGeometry(0.09, 6, 6);
  bowCenter.translate(0, 0.92, 0.12);
  const redBowGeo = track(mergeGeometries([bowLoopL, bowLoopR, bowCenter], false) || new THREE.BoxGeometry(0.4, 0.25, 0.12));
  bowLoopL.dispose();
  bowLoopR.dispose();
  bowCenter.dispose();
  const redBowMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, flatShading: true }));
  const xmasBows = new THREE.InstancedMesh(redBowGeo, redBowMat, XMAS_GARLAND_COUNT);
  xmasBows.frustumCulled = false;
  xmasGroup.add(xmasGarlands, xmasBulbs, xmasBows);

  // 3c. Cozy Snow-Roofed Gingerbread Cottages (Glowing warm golden windows)
  const COTTAGE_COUNT = 12;
  const cottages: THREE.Group[] = [];
  const gbWallMat = track(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85, flatShading: true }));
  const gbSnowMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65, flatShading: true }));
  const warmWinMat = track(new THREE.MeshBasicMaterial({ color: 0xfde047 }));
  const gbWallGeo = track(new THREE.BoxGeometry(4.8, 3.1, 4.4));
  const gbRoofLGeo = track(new THREE.BoxGeometry(3.4, 0.34, 5.1));
  const gbWinGeo = track(new THREE.BoxGeometry(1.15, 1.15, 0.15));
  const gbDoorGeo = track(new THREE.BoxGeometry(1.05, 1.8, 0.15));
  const gbChimneyGeo = track(new THREE.BoxGeometry(0.8, 1.8, 0.8));
  for (let i = 0; i < COTTAGE_COUNT; i++) {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(gbWallGeo, gbWallMat);
    wall.position.y = 1.55;
    const roofL = new THREE.Mesh(gbRoofLGeo, gbSnowMat);
    roofL.position.set(-1.35, 3.65, 0);
    roofL.rotation.z = 0.62;
    const roofR = new THREE.Mesh(gbRoofLGeo, gbSnowMat);
    roofR.position.set(1.35, 3.65, 0);
    roofR.rotation.z = -0.62;
    const gable = new THREE.Mesh(track(new THREE.ConeGeometry(2.6, 1.8, 4)), gbWallMat);
    gable.rotation.y = Math.PI * 0.25;
    gable.position.y = 3.95;

    const winFront = new THREE.Mesh(gbWinGeo, warmWinMat);
    winFront.position.set(1.1, 1.8, 2.22);
    const door = new THREE.Mesh(gbDoorGeo, warmWinMat);
    door.position.set(-0.9, 0.9, 2.22);
    const winSide = new THREE.Mesh(gbWinGeo, warmWinMat);
    winSide.rotation.y = Math.PI / 2;
    winSide.position.set(2.42, 1.75, 0);
    const chimney = new THREE.Mesh(gbChimneyGeo, redBowMat);
    chimney.position.set(-1.2, 4.6, -0.8);

    // Fairy lights along eaves
    for (let b = -2; b <= 2; b++) {
      const bulb = new THREE.Mesh(fairyBulbGeo, warmWinMat);
      bulb.position.set(b * 1.1, 2.95, 2.38);
      g.add(bulb);
    }
    g.add(wall, gable, roofL, roofR, winFront, door, winSide, chimney);
    xmasGroup.add(g);
    cottages.push(g);
  }

  // 3d. Giant Decorated Christmas Trees with Star Topper & Gift Boxes
  const XMAS_TREE_COUNT = 6;
  const xmasTrees: THREE.Group[] = [];
  const xmasGreenMat = track(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75, flatShading: true }));
  const giftColors = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e];
  const giftMats = giftColors.map((c) => track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 })));
  const starGoldMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const ornColors = [0xef4444, 0xfacc15, 0x38bdf8, 0xf472b6];
  const ornMats = ornColors.map((c) => track(new THREE.MeshBasicMaterial({ color: c })));
  for (let i = 0; i < XMAS_TREE_COUNT; i++) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.55, 1.8, 7)), woodWarmMat);
    trunk.position.y = 0.9;
    g.add(trunk);
    const tiers = [
      { r: 3.1, h: 3.6, y: 2.9 },
      { r: 2.4, h: 3.2, y: 5.0 },
      { r: 1.7, h: 2.8, y: 6.9 },
      { r: 1.0, h: 2.2, y: 8.5 },
    ];
    for (let t = 0; t < tiers.length; t++) {
      const cone = new THREE.Mesh(track(new THREE.ConeGeometry(tiers[t].r, tiers[t].h, 8)), xmasGreenMat);
      cone.position.y = tiers[t].y;
      g.add(cone);
      for (let o = 0; o < 5; o++) {
        const ang = (o / 5) * Math.PI * 2 + t * 0.6;
        const orb = new THREE.Mesh(fairyBulbGeo, ornMats[(o + t) % ornMats.length]);
        orb.scale.setScalar(1.8);
        orb.position.set(
          Math.cos(ang) * (tiers[t].r * 0.72),
          tiers[t].y - tiers[t].h * 0.22,
          Math.sin(ang) * (tiers[t].r * 0.72)
        );
        g.add(orb);
      }
    }
    const starTop = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.68, 0)), starGoldMat);
    starTop.position.y = 9.95;
    g.add(starTop);
    for (let b = 0; b < 4; b++) {
      const gift = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.85, 0.95)), giftMats[b]);
      const ang = (b / 4) * Math.PI * 2 + 0.4;
      gift.position.set(Math.cos(ang) * 1.9, 0.42, Math.sin(ang) * 1.9);
      g.add(gift);
    }
    xmasGroup.add(g);
    xmasTrees.push(g);
  }

  // 3e. Giant Cheerful Waving Santa Claus Landmark
  const SANTA_COUNT = 3;
  const santas: Array<{ root: THREE.Group; armL: THREE.Group; armR: THREE.Group }> = [];
  const santaRedMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6, flatShading: true }));
  const santaSkinMat = track(new THREE.MeshStandardMaterial({ color: 0xfde2c8, roughness: 0.72, flatShading: true }));
  const santaGreenMittenMat = track(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65, flatShading: true }));
  const santaBlackMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 }));
  const santaGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.25 }));
  for (let i = 0; i < SANTA_COUNT; i++) {
    const g = new THREE.Group();
    const belly = new THREE.Mesh(track(new THREE.SphereGeometry(2.15, 12, 10)), santaRedMat);
    belly.scale.set(1.05, 1.12, 0.95);
    belly.position.y = 2.05;
    const belt = new THREE.Mesh(track(new THREE.CylinderGeometry(2.16, 2.18, 0.42, 12)), santaBlackMat);
    belt.position.y = 1.65;
    const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.52, 0.22)), santaGoldMat);
    buckle.position.set(0, 1.65, 2.08);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(1.12, 10, 8)), santaSkinMat);
    head.position.y = 4.35;
    const beard = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.18, 0)), gbSnowMat);
    beard.scale.set(1.05, 0.95, 0.78);
    beard.position.set(0, 3.65, 0.55);
    const hatBase = new THREE.Mesh(track(new THREE.CylinderGeometry(1.18, 1.24, 0.35, 10)), gbSnowMat);
    hatBase.position.y = 5.1;
    const hatCone = new THREE.Mesh(track(new THREE.ConeGeometry(1.12, 1.75, 10)), santaRedMat);
    hatCone.position.set(0.15, 5.95, -0.1);
    hatCone.rotation.z = -0.22;
    const pom = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 8, 6)), gbSnowMat);
    pom.position.set(0.4, 6.75, -0.15);
    const nose = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 8, 6)), redRoofMat);
    nose.position.set(0, 4.35, 1.1);
    const eyeGeo = track(new THREE.SphereGeometry(0.11, 6, 6));
    const eyeL = new THREE.Mesh(eyeGeo, santaBlackMat);
    eyeL.position.set(-0.34, 4.62, 0.98);
    const eyeR = new THREE.Mesh(eyeGeo, santaBlackMat);
    eyeR.position.set(0.34, 4.62, 0.98);

    const armGeo = track(new THREE.CylinderGeometry(0.42, 0.48, 1.85, 8));
    const mittenGeo = track(new THREE.SphereGeometry(0.52, 8, 6));
    const armL = new THREE.Group();
    armL.position.set(-1.95, 3.1, 0);
    const sleeveL = new THREE.Mesh(armGeo, santaRedMat);
    sleeveL.position.set(-0.45, 0.55, 0);
    sleeveL.rotation.z = 0.72;
    const mitL = new THREE.Mesh(mittenGeo, santaGreenMittenMat);
    mitL.position.set(-1.05, 1.22, 0);
    armL.add(sleeveL, mitL);

    const armR = new THREE.Group();
    armR.position.set(1.95, 3.1, 0);
    const sleeveR = new THREE.Mesh(armGeo, santaRedMat);
    sleeveR.position.set(0.45, 0.55, 0);
    sleeveR.rotation.z = -0.72;
    const mitR = new THREE.Mesh(mittenGeo, santaGreenMittenMat);
    mitR.position.set(1.05, 1.22, 0);
    armR.add(sleeveR, mitR);

    // Big red gift box beside Santa
    const gift = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 1.25, 1.45)), giftMats[0]);
    gift.position.set(-2.35, 0.62, 1.2);
    g.add(belly, belt, buckle, head, beard, hatBase, hatCone, pom, nose, eyeL, eyeR, armL, armR, gift);
    xmasGroup.add(g);
    santas.push({ root: g, armL, armR });
  }

  // =========================================================================
  // 4. STAGE 8: JAPANESE SAKURA PROPS (Red Rails, Lanterns, Torii, Shops, Pagoda, Petals)
  // =========================================================================
  const sakuraGroup = new THREE.Group();
  sakuraGroup.visible = false;
  root.add(sakuraGroup);

  const toriiRedMat = track(new THREE.MeshStandardMaterial({ color: 0xef233c, roughness: 0.46, flatShading: true }));
  const darkTileMat = track(new THREE.MeshStandardMaterial({ color: 0x26324d, roughness: 0.62, flatShading: true }));
  const jpWoodMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85, flatShading: true }));
  const jpCreamMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.82, flatShading: true }));
  const lanternGlowMat = track(new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  const blossomMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, flatShading: true }));
  const sakuraTrunkMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9, flatShading: true }));

  // 4a. Red Japanese Bridge Guardrails along both sides
  const JP_RAIL_COUNT = 160; // 80 per side
  const jpPostGeo = track(new THREE.BoxGeometry(0.28, 1.15, 0.28));
  jpPostGeo.translate(0, 0.58, 0);
  const jpBeamGeo = track(new THREE.BoxGeometry(0.14, 0.16, 4.55));
  jpBeamGeo.translate(0, 0.84, 0);
  const jpRailPosts = new THREE.InstancedMesh(jpPostGeo, toriiRedMat, JP_RAIL_COUNT);
  const jpRailBeams = new THREE.InstancedMesh(jpBeamGeo, toriiRedMat, JP_RAIL_COUNT);
  jpRailPosts.frustumCulled = false;
  jpRailBeams.frustumCulled = false;
  sakuraGroup.add(jpRailPosts, jpRailBeams);

  // 4b. Glowing Red Hanging Chochin Lanterns on Dark Lamp Posts
  const JP_LANTERN_COUNT = 26;
  const jpPoleGeo = track(new THREE.CylinderGeometry(0.08, 0.11, 4.1, 6));
  jpPoleGeo.translate(0, 2.05, 0);
  const jpArmGeo = track(new THREE.BoxGeometry(0.95, 0.09, 0.09));
  jpArmGeo.translate(0.45, 3.95, 0);
  const jpLampPoleGeo = track(mergeGeometries([jpPoleGeo, jpArmGeo], false) || jpPoleGeo);
  jpPoleGeo.dispose();
  jpArmGeo.dispose();
  const jpLanternBodyGeo = track(new THREE.CapsuleGeometry(0.28, 0.42, 4, 8));
  jpLanternBodyGeo.translate(0.86, 3.35, 0);
  const jpLampPoles = new THREE.InstancedMesh(jpLampPoleGeo, darkPostMat, JP_LANTERN_COUNT);
  const jpLanterns = new THREE.InstancedMesh(jpLanternBodyGeo, lanternGlowMat, JP_LANTERN_COUNT);
  jpLampPoles.frustumCulled = false;
  jpLanterns.frustumCulled = false;
  sakuraGroup.add(jpLampPoles, jpLanterns);

  // 4c. Giant Red Torii Gates Spanning Across the Highway
  const TORII_COUNT = 3;
  const toriiGates: THREE.Group[] = [];
  const toriiPillarGeo = track(new THREE.CylinderGeometry(0.42, 0.52, 7.2, 8));
  const toriiBaseGeo = track(new THREE.CylinderGeometry(0.6, 0.68, 0.85, 8));
  const toriiNukiGeo = track(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 4.4, 0.46, 0.48));
  const toriiKasagiGeo = track(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 6.4, 0.62, 0.76));
  const toriiCapGeo = track(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 6.9, 0.28, 0.88));
  const toriiPlaqueGeo = track(new THREE.BoxGeometry(1.15, 1.25, 0.58));
  const toriiEdgeX = ROAD_HALF_WIDTH + 1.45;
  for (let i = 0; i < TORII_COUNT; i++) {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) {
      const pillar = new THREE.Mesh(toriiPillarGeo, toriiRedMat);
      pillar.position.set(sx * toriiEdgeX, 3.6, 0);
      const base = new THREE.Mesh(toriiBaseGeo, darkPostMat);
      base.position.set(sx * toriiEdgeX, 0.42, 0);
      g.add(pillar, base);
    }
    const nuki = new THREE.Mesh(toriiNukiGeo, toriiRedMat);
    nuki.position.y = 5.65;
    const kasagi = new THREE.Mesh(toriiKasagiGeo, toriiRedMat);
    kasagi.position.y = 7.0;
    const topCap = new THREE.Mesh(toriiCapGeo, darkTileMat);
    topCap.position.y = 7.36;
    const plaque = new THREE.Mesh(toriiPlaqueGeo, darkTileMat);
    plaque.position.y = 6.32;
    const plaqueGold = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.82, 0.92, 0.62)),
      santaGoldMat
    );
    plaqueGold.position.y = 6.32;
    g.add(nuki, kasagi, topCap, plaque, plaqueGold);
    sakuraGroup.add(g);
    toriiGates.push(g);
  }

  // 4d. Pink Sakura Cherry Blossom Trees (Instanced trunks + multi-puff blossom crowns)
  const SAKURA_TREE_COUNT = 84;
  const sTrunkBase = new THREE.CylinderGeometry(0.24, 0.42, 3.6, 6);
  sTrunkBase.translate(0, 1.8, 0);
  const sBranchA = new THREE.CylinderGeometry(0.14, 0.22, 2.2, 5);
  sBranchA.rotateZ(0.55);
  sBranchA.translate(-0.75, 3.6, 0);
  const sBranchB = new THREE.CylinderGeometry(0.14, 0.22, 2.1, 5);
  sBranchB.rotateZ(-0.52);
  sBranchB.translate(0.75, 3.5, 0.15);
  const sakuraTrunkGeo = track(mergeGeometries([sTrunkBase, sBranchA, sBranchB], false) || sTrunkBase);
  sTrunkBase.dispose();
  sBranchA.dispose();
  sBranchB.dispose();

  const bPuffA = new THREE.DodecahedronGeometry(2.15, 1);
  bPuffA.scale(1.15, 0.8, 1.1);
  bPuffA.translate(0, 5.1, 0);
  const bPuffB = new THREE.DodecahedronGeometry(1.65, 1);
  bPuffB.scale(1.1, 0.78, 1.05);
  bPuffB.translate(-1.55, 4.4, 0.35);
  const bPuffC = new THREE.DodecahedronGeometry(1.55, 1);
  bPuffC.scale(1.1, 0.78, 1.05);
  bPuffC.translate(1.5, 4.5, -0.35);
  const sakuraBlossomGeo = track(mergeGeometries([bPuffA, bPuffB, bPuffC], false) || bPuffA);
  bPuffA.dispose();
  bPuffB.dispose();
  bPuffC.dispose();

  const sakuraTrunks = new THREE.InstancedMesh(sakuraTrunkGeo, sakuraTrunkMat, SAKURA_TREE_COUNT);
  const sakuraBlossoms = new THREE.InstancedMesh(sakuraBlossomGeo, blossomMat, SAKURA_TREE_COUNT);
  sakuraTrunks.frustumCulled = false;
  sakuraBlossoms.frustumCulled = false;
  if (!isSoftwareGl) sakuraBlossoms.castShadow = true;
  sakuraGroup.add(sakuraTrunks, sakuraBlossoms);

  // 4e. Traditional Japanese Shops + Multi-Tiered Pagodas on Right Hillside
  const JP_SHOP_COUNT = 8;
  const jpShops: THREE.Group[] = [];
  const jpShopBodyGeo = track(new THREE.BoxGeometry(5.6, 3.1, 4.6));
  const jpShopRoofGeo = track(new THREE.ConeGeometry(4.4, 1.85, 4));
  const jpShojiGeo = track(new THREE.BoxGeometry(1.65, 1.7, 0.14));
  for (let i = 0; i < JP_SHOP_COUNT; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(jpShopBodyGeo, jpWoodMat);
    body.position.y = 1.55;
    const creamFront = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 2.7, 0.14)), jpCreamMat);
    creamFront.position.set(0, 1.55, 2.28);
    const shojiL = new THREE.Mesh(jpShojiGeo, warmWinMat);
    shojiL.position.set(-1.35, 1.25, 2.38);
    const shojiR = new THREE.Mesh(jpShojiGeo, warmWinMat);
    shojiR.position.set(1.35, 1.25, 2.38);
    const roof = new THREE.Mesh(jpShopRoofGeo, darkTileMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.scale.set(1.18, 1.0, 1.02);
    roof.position.y = 3.95;
    const lantern = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.28, 0.42, 4, 8)), lanternGlowMat);
    lantern.position.set(2.3, 2.45, 2.65);
    g.add(body, creamFront, shojiL, shojiR, roof, lantern);
    sakuraGroup.add(g);
    jpShops.push(g);
  }

  const PAGODA_COUNT = 3;
  const pagodas: THREE.Group[] = [];
  for (let i = 0; i < PAGODA_COUNT; i++) {
    const g = new THREE.Group();
    for (let tier = 0; tier < 4; tier++) {
      const s = 1 - tier * 0.18;
      const yBase = tier * 3.1;
      const core = new THREE.Mesh(track(new THREE.BoxGeometry(4.6 * s, 2.1, 4.6 * s)), jpWoodMat);
      core.position.y = yBase + 1.05;
      const glowBand = new THREE.Mesh(track(new THREE.BoxGeometry(4.72 * s, 0.72, 4.72 * s)), warmWinMat);
      glowBand.position.y = yBase + 1.15;
      const eaves = new THREE.Mesh(track(new THREE.ConeGeometry(4.8 * s, 1.45, 4)), darkTileMat);
      eaves.rotation.y = Math.PI * 0.25;
      eaves.position.y = yBase + 2.65;
      g.add(core, glowBand, eaves);
    }
    const spire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.26, 3.6, 6)), santaGoldMat);
    spire.position.y = 13.6;
    g.add(spire);
    g.scale.setScalar(1.32);
    sakuraGroup.add(g);
    pagodas.push(g);
  }

  // 4f. Falling Drifting Pink Sakura Petals
  const PETAL_COUNT = 220;
  const petalGeo = track(new THREE.CircleGeometry(0.17, 5));
  petalGeo.scale(1.45, 0.85, 1);
  const petalMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf9a8d4,
      side: THREE.DoubleSide,
    })
  );
  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT);
  petalMesh.frustumCulled = false;
  petalMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sakuraGroup.add(petalMesh);
  const petalSeeds = Array.from({ length: PETAL_COUNT }, (_, i) => {
    const hash = Math.abs(Math.sin(i * 41.3 + 9.2) * 29183.1) % 1;
    _color.setHex(i % 3 === 0 ? 0xfbcfe8 : i % 2 === 0 ? 0xf9a8d4 : 0xf472b6);
    petalMesh.setColorAt(i, _color);
    return {
      x: (((i * 43) % 100) / 100 - 0.5) * 44,
      y: ((i * 61) % 100) / 100 * 16 + 1,
      z: (((i * 79) % 100) / 100) * 58 - 8,
      vy: 1.6 + hash * 1.4,
      vx: (hash - 0.5) * 2.4 + 0.9,
      spin: 2.2 + hash * 3.5,
      sc: 0.72 + (i % 4) * 0.2,
    };
  });
  if (petalMesh.instanceColor) petalMesh.instanceColor.needsUpdate = true;

  let activeStage: StageNumber = 1;
  let activeTimeOfDay: TimeOfDay = 'day';

  // Grid-step dirty caches for static road-snapped props
  let cachedCurbBase = Number.NaN;
  let cachedGuardBase = Number.NaN;
  let cachedChevBase = Number.NaN;
  let cachedFlagBase = Number.NaN;
  let cachedUmbBase = Number.NaN;
  let cachedLgBase = Number.NaN;
  let cachedCafeBase = Number.NaN;
  let cachedFernBase = Number.NaN;
  let cachedXmasFenceBase = Number.NaN;
  let cachedCotBase = Number.NaN;
  let cachedXmasTreeBase = Number.NaN;
  let cachedSantaBase = Number.NaN;
  let cachedJpRailBase = Number.NaN;
  let cachedJpLampBase = Number.NaN;
  let cachedToriiBase = Number.NaN;
  let cachedSkBase = Number.NaN;
  let cachedShopBase = Number.NaN;
  let cachedPagBase = Number.NaN;

  const setStage = (stage: StageNumber, timeOfDay: TimeOfDay = 'day') => {
    activeStage = stage;
    activeTimeOfDay = timeOfDay;
    curbMesh.visible = stage === 6 || stage === 7 || stage === 8;
    beachGroup.visible = stage === 6;
    xmasGroup.visible = stage === 7;
    sakuraGroup.visible = stage === 8;

    cachedCurbBase = Number.NaN;
    cachedGuardBase = Number.NaN;
    cachedChevBase = Number.NaN;
    cachedFlagBase = Number.NaN;
    cachedUmbBase = Number.NaN;
    cachedLgBase = Number.NaN;
    cachedCafeBase = Number.NaN;
    cachedFernBase = Number.NaN;
    cachedXmasFenceBase = Number.NaN;
    cachedCotBase = Number.NaN;
    cachedXmasTreeBase = Number.NaN;
    cachedSantaBase = Number.NaN;
    cachedJpRailBase = Number.NaN;
    cachedJpLampBase = Number.NaN;
    cachedToriiBase = Number.NaN;
    cachedSkBase = Number.NaN;
    cachedShopBase = Number.NaN;
    cachedPagBase = Number.NaN;

    const isDark = timeOfDay === 'evening' || timeOfDay === 'night';
    lhBeamPivot.visible = isDark;
    if (isDark) {
      cafeWindowMat.color.setHex(0xfde047);
      cafeWindowMat.emissive.setHex(0xf59e0b);
      cafeWindowMat.emissiveIntensity = timeOfDay === 'night' ? 1.25 : 0.72;
    } else {
      cafeWindowMat.color.setHex(0x0284c7);
      cafeWindowMat.emissive.setHex(0x000000);
      cafeWindowMat.emissiveIntensity = 0;
    }
  };

  const update = (
    baseZ: number,
    roadRefZ: number,
    rawDt: number,
    tSec: number,
    speed: number,
    phase: GamePhase,
    quality: GraphicsQuality
  ) => {
    // Curbs (Stages 6, 7, 8)
    if (curbMesh.visible) {
      const curbStep = 3.0;
      const curbBase = Math.floor((baseZ - 18) / curbStep) * curbStep;
      if (curbBase !== cachedCurbBase) {
        cachedCurbBase = curbBase;
        const halfCurbs = CURB_COUNT / 2;
        for (let i = 0; i < halfCurbs; i++) {
          const cz = curbBase + i * curbStep;
          const cx = roadCenterX(cz);
          const cy = roadElevationY(cz);
          const yaw = -Math.atan(roadCenterSlopeX(cz));
          for (let side = 0; side < 2; side++) {
            const idx = i * 2 + side;
            const px = cx + (side === 0 ? -ROAD_HALF_WIDTH - 0.22 : ROAD_HALF_WIDTH + 0.22);
            _euler.set(0, yaw, 0);
            _quat.setFromEuler(_euler);
            _scale.set(1, 1, 1);
            _pos.set(px, cy, -cz);
            _mat4.compose(_pos, _quat, _scale);
            curbMesh.setMatrixAt(idx, _mat4);
          }
        }
        curbMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Stage 6: Sunny Beach
    if (beachGroup.visible) {
      const gStep = 3.0;
      const gBase = Math.floor((baseZ - 18) / gStep) * gStep;
      if (gBase !== cachedGuardBase) {
        cachedGuardBase = gBase;
        for (let i = 0; i < GUARD_COUNT; i++) {
          const gz = gBase + i * gStep;
          const gx = roadCenterX(gz) + ROAD_HALF_WIDTH + 0.72;
          const gy = roadElevationY(gz);
          const yaw = -Math.atan(roadCenterSlopeX(gz));
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(1, 1, 1);
          _pos.set(gx, gy, -gz);
          _mat4.compose(_pos, _quat, _scale);
          guardRails.setMatrixAt(i, _mat4);
          guardPosts.setMatrixAt(i, _mat4);
        }
        guardRails.instanceMatrix.needsUpdate = true;
        guardPosts.instanceMatrix.needsUpdate = true;
      }

      const chevStep = 15.0;
      const chevBase = Math.floor((baseZ - 12) / chevStep) * chevStep;
      if (chevBase !== cachedChevBase) {
        cachedChevBase = chevBase;
        for (let i = 0; i < BEACH_CHEVRON_COUNT; i++) {
          const cz = chevBase + i * chevStep;
          const cx = roadCenterX(cz) + ROAD_HALF_WIDTH + 1.05;
          const cy = roadElevationY(cz);
          const yaw = -Math.atan(roadCenterSlopeX(cz)) + 0.35;
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(1, 1, 1);
          _pos.set(cx, cy, -cz);
          _mat4.compose(_pos, _quat, _scale);
          beachChevrons.setMatrixAt(i, _mat4);
        }
        beachChevrons.instanceMatrix.needsUpdate = true;
      }

      const flagStep = 17.5;
      const flagBase = Math.floor((baseZ - 12) / flagStep) * flagStep;
      const updateFlagPoles = flagBase !== cachedFlagBase;
      if (updateFlagPoles) cachedFlagBase = flagBase;
      for (let i = 0; i < RALLY_FLAG_COUNT; i++) {
        const fz = flagBase + i * flagStep;
        const fx = roadCenterX(fz) + ROAD_HALF_WIDTH + 1.35;
        const fy = roadElevationY(fz);
        const yaw = -Math.atan(roadCenterSlopeX(fz));
        _scale.set(1, 1, 1);
        _pos.set(fx, fy, -fz);
        if (updateFlagPoles) {
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _mat4.compose(_pos, _quat, _scale);
          rallyFlagPoles.setMatrixAt(i, _mat4);
        }

        const flutter = Math.sin(tSec * 7.2 + i * 1.1) * 0.16;
        _euler.set(0, yaw + flutter, 0);
        _quat.setFromEuler(_euler);
        _mat4.compose(_pos, _quat, _scale);
        rallyFlagCloths.setMatrixAt(i, _mat4);
      }
      if (updateFlagPoles) rallyFlagPoles.instanceMatrix.needsUpdate = true;
      rallyFlagCloths.instanceMatrix.needsUpdate = true;

      const umbStep = 21.0;
      const umbBase = Math.floor((baseZ - 15) / umbStep) * umbStep;
      if (umbBase !== cachedUmbBase) {
        cachedUmbBase = umbBase;
        for (let i = 0; i < UMBRELLA_COUNT; i++) {
          const uz = umbBase + i * umbStep;
          const hash = Math.abs(Math.sin(uz * 13.7 + i) * 19412.3) % 1;
          const dist = 2.6 + hash * 3.8;
          const ux = roadCenterX(uz) - ROAD_HALF_WIDTH - dist;
          const uy = roadElevationY(uz) - dist * 0.04;
          beachUmbrellas[i].position.set(ux, uy, -uz);
          beachUmbrellas[i].rotation.y = hash * Math.PI * 2;
        }
      }

      const lgStep = 58.0;
      const lgBase = Math.floor((baseZ - 18) / lgStep) * lgStep;
      if (lgBase !== cachedLgBase) {
        cachedLgBase = lgBase;
        for (let i = 0; i < LIFEGUARD_COUNT; i++) {
          const lz = lgBase + i * lgStep + 18;
          const lx = roadCenterX(lz) - ROAD_HALF_WIDTH - 4.8;
          const ly = roadElevationY(lz) - 0.15;
          lifeguardTowers[i].position.set(lx, ly, -lz);
          lifeguardTowers[i].rotation.y = -Math.atan(roadCenterSlopeX(lz)) + Math.PI * 0.42;
        }
      }

      const cafeStep = 56.0;
      const cafeBase = Math.floor((baseZ - 18) / cafeStep) * cafeStep;
      if (cafeBase !== cachedCafeBase) {
        cachedCafeBase = cafeBase;
        for (let i = 0; i < CAFE_COUNT; i++) {
          const cz = cafeBase + i * cafeStep + 24;
          const cx = roadCenterX(cz) + ROAD_HALF_WIDTH + 6.4;
          const cy = roadElevationY(cz) + 0.28;
          beachCafes[i].position.set(cx, cy, -cz);
          beachCafes[i].rotation.y = -Math.atan(roadCenterSlopeX(cz)) - Math.PI * 0.46;
        }
      }

      const sailStep = 52.0;
      const sailBase = Math.floor((baseZ - 12) / sailStep) * sailStep;
      for (let i = 0; i < SAILBOAT_COUNT; i++) {
        const sz = sailBase + i * sailStep + 22;
        const sx = roadCenterX(sz) - ROAD_HALF_WIDTH - 34 - (i % 2) * 18;
        const sy = roadElevationY(sz) + 0.16 + Math.sin(tSec * 2.2 + i) * 0.14;
        sailboats[i].position.set(sx, sy, -sz);
        sailboats[i].rotation.z = Math.sin(tSec * 1.8 + i * 0.7) * 0.08;
      }

      // Tropical green fern bushes along right coastal hillside
      const fernStep = 5.4;
      const fernBase = Math.floor((baseZ - 18) / fernStep) * fernStep;
      if (fernBase !== cachedFernBase) {
        cachedFernBase = fernBase;
        for (let i = 0; i < BEACH_FERN_COUNT; i++) {
          const fz = fernBase + i * fernStep;
          const hash = Math.abs(Math.sin(fz * 21.3 + i * 13.7) * 29843.1) % 1;
          const distOut = ROAD_HALF_WIDTH + 1.85 + hash * 12.5;
          const fx = roadCenterX(fz) + distOut;
          const fy = roadElevationY(fz) + (distOut - ROAD_HALF_WIDTH) * 0.045;
          const sc = 0.75 + hash * 0.75;
          _euler.set(0, hash * Math.PI * 2, 0);
          _quat.setFromEuler(_euler);
          _scale.set(sc * 1.3, sc * 0.75, sc * 1.3);
          _pos.set(fx, fy, -fz);
          _mat4.compose(_pos, _quat, _scale);
          beachFerns.setMatrixAt(i, _mat4);
          _color.setHSL(0.28 + (hash - 0.5) * 0.04, 0.76, 0.36 + (hash - 0.5) * 0.09);
          beachFerns.setColorAt(i, _color);
        }
        beachFerns.instanceMatrix.needsUpdate = true;
        if (beachFerns.instanceColor) beachFerns.instanceColor.needsUpdate = true;
      }

      // Coastal Lighthouse Headland fixed ~145m ahead on the left ocean horizon
      const lhZ = baseZ + 148;
      const lhX = roadCenterX(lhZ) - ROAD_HALF_WIDTH - 48;
      const lhY = roadElevationY(lhZ) - 1.2;
      lighthouseGroup.position.set(lhX, lhY, -lhZ);
      if (lhBeamPivot.visible) {
        lhBeamPivot.rotation.y = tSec * 1.15;
      }
    }

    // Stage 7: Christmas Wonderland
    if (xmasGroup.visible) {
      // Shimmering Aurora (brightest at night/evening, softer in morning/day)
      const refX = roadCenterX(roadRefZ);
      const refY = roadElevationY(roadRefZ);
      auroraMeshA.position.set(refX, refY + 52, -roadRefZ - 16);
      auroraMeshA.rotation.y = Math.sin(tSec * 0.18) * 0.12;
      auroraMeshB.position.set(refX - 14, refY + 62, -roadRefZ - 26);
      auroraMeshB.rotation.y = 0.28 + Math.cos(tSec * 0.22) * 0.14;
      const auroraBaseOpacity =
        activeTimeOfDay === 'night'
          ? 0.82
          : activeTimeOfDay === 'evening'
            ? 0.68
            : activeTimeOfDay === 'morning'
              ? 0.34
              : 0.22;
      auroraMat.opacity = auroraBaseOpacity + Math.sin(tSec * 1.1) * 0.1;

      const fStep = 4.5;
      const fBase = Math.floor((baseZ - 18) / fStep) * fStep;
      if (fBase !== cachedXmasFenceBase) {
        cachedXmasFenceBase = fBase;
        const halfG = XMAS_GARLAND_COUNT / 2;
        for (let i = 0; i < halfG; i++) {
          const fz = fBase + i * fStep;
          const cx = roadCenterX(fz);
          const cy = roadElevationY(fz);
          const yaw = -Math.atan(roadCenterSlopeX(fz));
          for (let side = 0; side < 2; side++) {
            const idx = i * 2 + side;
            const px = cx + (side === 0 ? -ROAD_HALF_WIDTH - 0.55 : ROAD_HALF_WIDTH + 0.55);
            _euler.set(0, yaw, 0);
            _quat.setFromEuler(_euler);
            _scale.set(1, 1, 1);
            _pos.set(px, cy, -fz - fStep * 0.5);
            _mat4.compose(_pos, _quat, _scale);
            xmasGarlands.setMatrixAt(idx, _mat4);

            _pos.set(px + (side === 0 ? 0.08 : -0.08), cy, -fz);
            _mat4.compose(_pos, _quat, _scale);
            xmasBows.setMatrixAt(idx, _mat4);

            // 2 glowing bulbs per span
            for (let b = 0; b < 2; b++) {
              _pos.set(px, cy + 0.85, -fz - (b + 0.65) * 1.45);
              _mat4.compose(_pos, _quat, _scale);
              xmasBulbs.setMatrixAt(idx * 2 + b, _mat4);
            }
          }
        }
        xmasGarlands.instanceMatrix.needsUpdate = true;
        xmasBows.instanceMatrix.needsUpdate = true;
        xmasBulbs.instanceMatrix.needsUpdate = true;
      }

      const cotStep = 32.0;
      const cotBase = Math.floor((baseZ - 18) / cotStep) * cotStep;
      if (cotBase !== cachedCotBase) {
        cachedCotBase = cotBase;
        for (let i = 0; i < COTTAGE_COUNT; i++) {
          const slotZ = cotBase + Math.floor(i / 2) * cotStep + (i % 2 === 0 ? 0 : 14);
          const side = i % 2 === 0 ? -1 : 1;
          const cx = roadCenterX(slotZ) + side * (ROAD_HALF_WIDTH + 6.4);
          const cy = roadElevationY(slotZ) + 0.45;
          cottages[i].position.set(cx, cy, -slotZ);
          cottages[i].rotation.y =
            -Math.atan(roadCenterSlopeX(slotZ)) + (side < 0 ? Math.PI * 0.44 : -Math.PI * 0.44);
        }
      }

      const treeStep = 34.0;
      const treeBase = Math.floor((baseZ - 16) / treeStep) * treeStep;
      if (treeBase !== cachedXmasTreeBase) {
        cachedXmasTreeBase = treeBase;
        for (let i = 0; i < XMAS_TREE_COUNT; i++) {
          const tz = treeBase + i * treeStep + 18;
          const side = i % 2 === 0 ? -1 : 1;
          const tx = roadCenterX(tz) + side * (ROAD_HALF_WIDTH + 4.4);
          const ty = roadElevationY(tz) + 0.25;
          xmasTrees[i].position.set(tx, ty, -tz);
        }
      }

      const santaStep = 72.0;
      const santaBase = Math.floor((baseZ - 16) / santaStep) * santaStep;
      const updateSantaPos = santaBase !== cachedSantaBase;
      if (updateSantaPos) cachedSantaBase = santaBase;
      for (let i = 0; i < SANTA_COUNT; i++) {
        if (updateSantaPos) {
          const sz = santaBase + i * santaStep + 34;
          const sx = roadCenterX(sz) + ROAD_HALF_WIDTH + 4.8;
          const sy = roadElevationY(sz) + 0.25;
          santas[i].root.position.set(sx, sy, -sz);
          santas[i].root.rotation.y = -Math.atan(roadCenterSlopeX(sz)) - 0.35;
        }
        const wave = Math.sin(tSec * 4.5 + i * 1.4) * 0.22;
        santas[i].armL.rotation.z = wave;
        santas[i].armR.rotation.z = -wave;
      }
    }

    // Stage 8: Japanese Sakura
    if (sakuraGroup.visible) {
      const rStep = 4.5;
      const rBase = Math.floor((baseZ - 18) / rStep) * rStep;
      if (rBase !== cachedJpRailBase) {
        cachedJpRailBase = rBase;
        const halfJp = JP_RAIL_COUNT / 2;
        for (let i = 0; i < halfJp; i++) {
          const rz = rBase + i * rStep;
          const cx = roadCenterX(rz);
          const cy = roadElevationY(rz);
          const yaw = -Math.atan(roadCenterSlopeX(rz));
          for (let side = 0; side < 2; side++) {
            const idx = i * 2 + side;
            const px = cx + (side === 0 ? -ROAD_HALF_WIDTH - 0.56 : ROAD_HALF_WIDTH + 0.56);
            _euler.set(0, yaw, 0);
            _quat.setFromEuler(_euler);
            _scale.set(1, 1, 1);
            _pos.set(px, cy, -rz);
            _mat4.compose(_pos, _quat, _scale);
            jpRailPosts.setMatrixAt(idx, _mat4);

            _pos.set(px, cy, -rz - rStep * 0.5);
            _mat4.compose(_pos, _quat, _scale);
            jpRailBeams.setMatrixAt(idx, _mat4);
          }
        }
        jpRailPosts.instanceMatrix.needsUpdate = true;
        jpRailBeams.instanceMatrix.needsUpdate = true;
      }

      const lStep = 16.0;
      const lBase = Math.floor((baseZ - 16) / lStep) * lStep;
      if (lBase !== cachedJpLampBase) {
        cachedJpLampBase = lBase;
        for (let i = 0; i < JP_LANTERN_COUNT; i++) {
          const lz = lBase + Math.floor(i / 2) * lStep;
          const side = i % 2 === 0 ? -1 : 1;
          const lx = roadCenterX(lz) + side * (ROAD_HALF_WIDTH + 1.05);
          const ly = roadElevationY(lz);
          const yaw = -Math.atan(roadCenterSlopeX(lz)) + (side < 0 ? 0 : Math.PI);
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(1, 1, 1);
          _pos.set(lx, ly, -lz);
          _mat4.compose(_pos, _quat, _scale);
          jpLampPoles.setMatrixAt(i, _mat4);
          jpLanterns.setMatrixAt(i, _mat4);
        }
        jpLampPoles.instanceMatrix.needsUpdate = true;
        jpLanterns.instanceMatrix.needsUpdate = true;
      }

      const toriiStep = 86.0;
      const toriiBase = Math.floor((baseZ - 12) / toriiStep) * toriiStep;
      if (toriiBase !== cachedToriiBase) {
        cachedToriiBase = toriiBase;
        for (let i = 0; i < TORII_COUNT; i++) {
          const tz = toriiBase + i * toriiStep + 46;
          toriiGates[i].position.set(roadCenterX(tz), roadElevationY(tz), -tz);
          toriiGates[i].rotation.y = -Math.atan(roadCenterSlopeX(tz));
        }
      }

      const skStep = 5.2;
      const skBase = Math.floor((baseZ - 18) / skStep) * skStep;
      if (skBase !== cachedSkBase) {
        cachedSkBase = skBase;
        const halfSk = SAKURA_TREE_COUNT / 2;
        for (let i = 0; i < SAKURA_TREE_COUNT; i++) {
          const slotZ = skBase + (i % halfSk) * skStep;
          const side = i < halfSk ? -1 : 1;
          const hash = Math.abs(Math.sin(slotZ * 17.7 + side * 63.1) * 34219.4) % 1;
          const distOut = ROAD_HALF_WIDTH + 3.4 + hash * 19.5;
          const tx = roadCenterX(slotZ) + side * distOut;
          const ty = roadElevationY(slotZ) + (distOut - ROAD_HALF_WIDTH) * 0.14;
          const sc = 0.85 + hash * 0.58;
          _euler.set(0, hash * Math.PI * 2, 0);
          _quat.setFromEuler(_euler);
          _scale.setScalar(sc);
          _pos.set(tx, ty, -slotZ);
          _mat4.compose(_pos, _quat, _scale);
          sakuraTrunks.setMatrixAt(i, _mat4);
          sakuraBlossoms.setMatrixAt(i, _mat4);
          _color.setHSL(0.92 + (hash - 0.5) * 0.03, 0.84, 0.72 + (hash - 0.5) * 0.12);
          sakuraBlossoms.setColorAt(i, _color);
        }
        sakuraTrunks.instanceMatrix.needsUpdate = true;
        sakuraBlossoms.instanceMatrix.needsUpdate = true;
        if (sakuraBlossoms.instanceColor) sakuraBlossoms.instanceColor.needsUpdate = true;
      }

      const shopStep = 28.0;
      const shopBase = Math.floor((baseZ - 18) / shopStep) * shopStep;
      if (shopBase !== cachedShopBase) {
        cachedShopBase = shopBase;
        for (let i = 0; i < JP_SHOP_COUNT; i++) {
          const sz = shopBase + i * shopStep + 10;
          const sx = roadCenterX(sz) + ROAD_HALF_WIDTH + 5.8;
          const sy = roadElevationY(sz) + 0.35;
          jpShops[i].position.set(sx, sy, -sz);
          jpShops[i].rotation.y = -Math.atan(roadCenterSlopeX(sz)) - Math.PI * 0.45;
        }
      }

      const pagStep = 76.0;
      const pagBase = Math.floor((baseZ - 14) / pagStep) * pagStep;
      if (pagBase !== cachedPagBase) {
        cachedPagBase = pagBase;
        for (let i = 0; i < PAGODA_COUNT; i++) {
          const pz = pagBase + i * pagStep + 42;
          const px = roadCenterX(pz) + ROAD_HALF_WIDTH + 21.5;
          const py = roadElevationY(pz) + 3.4;
          pagodas[i].position.set(px, py, -pz);
          pagodas[i].rotation.y = -0.3;
        }
      }

      // Drifting Falling Pink Sakura Petals
      const refX = roadCenterX(roadRefZ);
      const refY = roadElevationY(roadRefZ);
      const stride = quality === 'low' ? 2 : 1;
      for (let i = 0; i < PETAL_COUNT; i++) {
        if (i % stride !== 0) {
          _scale.set(0, 0, 0);
          _pos.set(0, -100, 0);
          _quat.identity();
          _mat4.compose(_pos, _quat, _scale);
          petalMesh.setMatrixAt(i, _mat4);
          continue;
        }
        const pt = petalSeeds[i];
        pt.y -= pt.vy * rawDt;
        pt.x += (pt.vx + Math.sin(tSec * 2.2 + i) * 1.1) * rawDt;
        pt.z -= (phase === 'playing' ? speed * 0.32 : 7.5) * rawDt;
        if (pt.y < -0.5) pt.y += 17;
        if (pt.x > 22) pt.x -= 44;
        if (pt.x < -22) pt.x += 44;
        if (pt.z < -8) pt.z += 58;
        _euler.set(tSec * pt.spin + i, tSec * (pt.spin * 0.7), Math.sin(tSec * 2.5 + i) * 0.9);
        _quat.setFromEuler(_euler);
        _scale.setScalar(pt.sc);
        _pos.set(refX + pt.x, refY + pt.y, -roadRefZ - pt.z);
        _mat4.compose(_pos, _quat, _scale);
        petalMesh.setMatrixAt(i, _mat4);
      }
      petalMesh.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    root,
    setStage,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
