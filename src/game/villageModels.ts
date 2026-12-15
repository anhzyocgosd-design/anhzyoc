import * as THREE from 'three';
import { createDaytimeBuildingTexture } from './textures';

export interface VillageStructureSlot {
  root: THREE.Group;
  kind: 'house1f' | 'house2f' | 'building';
}

export interface VillagerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
}

export interface PedestrianAgent {
  id: number;
  side: -1 | 1;
  z: number;
  distFromEdge: number; // lateral meters outward from road edge (>= 1.35m, safely off asphalt)
  walkDirZ: -1 | 1; // -1 walks toward camera, +1 walks ahead along road
  driftDirX: number; // gentle lateral wandering (-0.35..+0.35)
  speed: number; // m/s
  walkPhase: number;
  pauseTimer: number; // >0 while briefly standing/looking around
  decisionTimer: number; // countdown until next random turn/pace change
  scale: number;
}

export interface VillageAssetBank {
  house1fPool: VillageStructureSlot[];
  house2fPool: VillageStructureSlot[];
  buildingPool: VillageStructureSlot[];
  pedestrianRigs: VillagerRig[];
  dispose: () => void;
}

const HOUSE_WALL_COLORS = [0xfef3c7, 0xdbeafe, 0xfed7aa, 0xd1fae5, 0xf8fafc, 0xfce7f3];
const ROOF_COLORS = [0xc2410c, 0x15803d, 0x1d4ed8, 0xb91c1c, 0x9a3412, 0x0f766e];
const SHIRT_COLORS = [0xf97316, 0x0ea5e9, 0xeab308, 0x10b981, 0xec4899, 0x6366f1, 0xf8fafc, 0xef4444];
const PANTS_COLORS = [0x1e293b, 0x334155, 0x475569, 0x78350f, 0x1e3a8a];
const SKIN_COLORS = [0xf5cba7, 0xe0ac69, 0xd49b6a, 0xfad7b8];
const AWNING_COLORS = [0xea580c, 0x0284c7, 0x16a34a, 0xdc2626];

export function createVillageAssetBank(
  maxAniso: number,
  shadowTex: THREE.Texture,
  isSoftwareGl: boolean,
  counts: {
    house1f: number;
    house2f: number;
    building: number;
    pedestrians: number;
  }
): VillageAssetBank {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared Architectural Materials
  const plinthMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9, metalness: 0.02 }));
  const whiteTrimMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 }));
  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.14,
      roughness: 0.16,
      metalness: 0.25,
    })
  );
  const doorMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 }));
  const woodPostMat = track(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 }));
  const railMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.35 }));
  const hedgeMat = track(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.88, flatShading: true }));
  const tankMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.58 }));

  const wallMats = HOUSE_WALL_COLORS.map((c) =>
    track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, metalness: 0.0 }))
  );
  const roofMats = ROOF_COLORS.map((c) =>
    track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.58, metalness: 0.05, flatShading: true }))
  );
  const awningMats = AWNING_COLORS.map((c) =>
    track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.64, flatShading: true }))
  );

  const dayBuildingTex = track(createDaytimeBuildingTexture(maxAniso));
  const dayBuildingMat = track(
    new THREE.MeshStandardMaterial({
      map: dayBuildingTex,
      roughness: 0.56,
      metalness: 0.12,
    })
  );

  // Shared 1-Story House Geometries (bottom-center pivot at y=0, front faces +Z)
  const h1PlinthGeo = track(new THREE.BoxGeometry(6.4, 0.34, 5.2));
  h1PlinthGeo.translate(0, 0.17, 0.15);
  const h1BodyGeo = track(new THREE.BoxGeometry(5.6, 2.55, 4.4));
  h1BodyGeo.translate(0, 1.615, -0.1);
  const h1RoofGeo = track(new THREE.ConeGeometry(4.45, 1.85, 4));
  h1RoofGeo.rotateY(Math.PI / 4);
  h1RoofGeo.scale(1.12, 1.0, 0.94);
  h1RoofGeo.translate(0, 3.8, -0.05);
  const h1RidgeGeo = track(new THREE.BoxGeometry(1.4, 0.16, 0.24));
  h1RidgeGeo.translate(0, 4.72, -0.05);
  const h1PorchRoofGeo = track(new THREE.BoxGeometry(3.8, 0.16, 1.45));
  h1PorchRoofGeo.rotateX(0.16);
  h1PorchRoofGeo.translate(0, 2.58, 2.55);
  const h1PostGeo = track(new THREE.CylinderGeometry(0.085, 0.1, 2.25, 6));
  const h1DoorGeo = track(new THREE.BoxGeometry(0.92, 1.88, 0.1));
  h1DoorGeo.translate(-0.75, 1.28, 2.13);
  const h1WinFrameGeo = track(new THREE.BoxGeometry(1.38, 1.02, 0.12));
  const h1WinGlassGeo = track(new THREE.BoxGeometry(1.16, 0.8, 0.14));
  const h1HedgeGeo = track(new THREE.BoxGeometry(1.85, 0.46, 0.5));

  // Shared 2-Story House Geometries
  const h2PlinthGeo = track(new THREE.BoxGeometry(7.0, 0.36, 5.8));
  h2PlinthGeo.translate(0, 0.18, 0.2);
  const h2Floor1Geo = track(new THREE.BoxGeometry(6.2, 2.65, 5.0));
  h2Floor1Geo.translate(0, 1.685, 0);
  const h2Floor2Geo = track(new THREE.BoxGeometry(5.9, 2.5, 4.7));
  h2Floor2Geo.translate(0, 4.26, -0.1);
  const h2RoofGeo = track(new THREE.ConeGeometry(4.75, 2.1, 4));
  h2RoofGeo.rotateY(Math.PI / 4);
  h2RoofGeo.scale(1.12, 1.0, 0.96);
  h2RoofGeo.translate(0, 6.52, -0.1);
  const h2BalconySlabGeo = track(new THREE.BoxGeometry(4.1, 0.18, 1.25));
  h2BalconySlabGeo.translate(0, 3.04, 2.75);
  const h2BalconyRailGeo = track(new THREE.BoxGeometry(4.06, 0.1, 0.08));
  const h2BalconySideRailGeo = track(new THREE.BoxGeometry(0.08, 0.1, 1.2));
  const h2BalconyPostGeo = track(new THREE.BoxGeometry(0.08, 0.85, 0.08));
  const h2CarportRoofGeo = track(new THREE.BoxGeometry(2.6, 0.14, 3.3));
  h2CarportRoofGeo.rotateX(0.1);
  const h2EaveGeo = track(new THREE.BoxGeometry(6.5, 0.18, 0.85));
  h2EaveGeo.rotateX(0.24);
  const h2ChimneyGeo = track(new THREE.BoxGeometry(0.55, 1.2, 0.55));

  // Shared Small Town Building Geometries (3–5 story accent buildings)
  const bldgPlinthGeo = track(new THREE.BoxGeometry(7.6, 0.32, 7.0));
  bldgPlinthGeo.translate(0, 0.16, 0);
  const bldgTowerGeo = track(new THREE.BoxGeometry(7.0, 1.0, 6.4));
  bldgTowerGeo.translate(0, 0.5, 0);
  const bldgParapetGeo = track(new THREE.BoxGeometry(7.35, 0.45, 6.75));
  const bldgAwningGeo = track(new THREE.BoxGeometry(6.6, 0.24, 1.45));
  bldgAwningGeo.rotateX(0.22);
  const bldgPenthouseGeo = track(new THREE.BoxGeometry(2.6, 1.35, 2.3));
  const bldgTankGeo = track(new THREE.CylinderGeometry(0.48, 0.48, 1.1, 10));

  // Shared Villager Pedestrian Geometries & Materials
  const pedShadowGeo = track(new THREE.CircleGeometry(0.36, 10));
  pedShadowGeo.rotateX(-Math.PI / 2);
  const pedShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    })
  );
  const pedTorsoGeo = track(new THREE.BoxGeometry(0.42, 0.54, 0.24));
  const pedHeadGeo = track(new THREE.DodecahedronGeometry(0.17, 0));
  const pedHairGeo = track(new THREE.DodecahedronGeometry(0.18, 0));
  const pedHatBrimGeo = track(new THREE.CylinderGeometry(0.3, 0.34, 0.05, 8));
  const pedHatCrownGeo = track(new THREE.CylinderGeometry(0.14, 0.2, 0.14, 8));
  const pedArmGeo = track(new THREE.BoxGeometry(0.12, 0.44, 0.12));
  const pedLegGeo = track(new THREE.BoxGeometry(0.15, 0.62, 0.16));
  const pedShoeGeo = track(new THREE.BoxGeometry(0.16, 0.1, 0.22));
  const pedBagGeo = track(new THREE.BoxGeometry(0.12, 0.28, 0.22));

  const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, flatShading: true }));
  const hatMat = track(new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.78, flatShading: true }));
  const shoeMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }));
  const bagMat = track(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 }));
  const shirtMats = SHIRT_COLORS.map((c) =>
    track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true }))
  );
  const pantsMats = PANTS_COLORS.map((c) =>
    track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true }))
  );
  const skinMats = SKIN_COLORS.map((c) =>
    track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.74, flatShading: true }))
  );

  const makeHouse1F = (idx: number): VillageStructureSlot => {
    const root = new THREE.Group();
    const wallMat = wallMats[idx % wallMats.length];
    const roofMat = roofMats[(idx * 3 + 1) % roofMats.length];

    const plinth = new THREE.Mesh(h1PlinthGeo, plinthMat);
    const body = new THREE.Mesh(h1BodyGeo, wallMat);
    const roof = new THREE.Mesh(h1RoofGeo, roofMat);
    const ridge = new THREE.Mesh(h1RidgeGeo, whiteTrimMat);
    const porchRoof = new THREE.Mesh(h1PorchRoofGeo, roofMat);

    const postL = new THREE.Mesh(h1PostGeo, woodPostMat);
    postL.position.set(-1.65, 1.42, 3.05);
    const postR = new THREE.Mesh(h1PostGeo, woodPostMat);
    postR.position.set(1.65, 1.42, 3.05);

    const door = new THREE.Mesh(h1DoorGeo, doorMat);
    const winF = new THREE.Mesh(h1WinFrameGeo, whiteTrimMat);
    winF.position.set(1.15, 1.65, 2.13);
    const winG = new THREE.Mesh(h1WinGlassGeo, glassMat);
    winG.position.set(1.15, 1.65, 2.14);

    // Side window on road-approach face
    const sideWinF = new THREE.Mesh(h1WinFrameGeo, whiteTrimMat);
    sideWinF.rotation.y = Math.PI / 2;
    sideWinF.position.set(2.82, 1.65, -0.1);
    const sideWinG = new THREE.Mesh(h1WinGlassGeo, glassMat);
    sideWinG.rotation.y = Math.PI / 2;
    sideWinG.position.set(2.83, 1.65, -0.1);

    const hedge = new THREE.Mesh(h1HedgeGeo, hedgeMat);
    hedge.position.set(1.65, 0.23, 2.95);

    if (!isSoftwareGl) {
      body.castShadow = true;
      roof.castShadow = true;
      plinth.receiveShadow = true;
    }

    root.add(
      plinth,
      body,
      roof,
      ridge,
      porchRoof,
      postL,
      postR,
      door,
      winF,
      winG,
      sideWinF,
      sideWinG,
      hedge
    );
    return { root, kind: 'house1f' };
  };

  const makeHouse2F = (idx: number): VillageStructureSlot => {
    const root = new THREE.Group();
    const wallMat1 = wallMats[idx % wallMats.length];
    const wallMat2 = wallMats[(idx + 2) % wallMats.length];
    const roofMat = roofMats[(idx * 2 + 2) % roofMats.length];

    const plinth = new THREE.Mesh(h2PlinthGeo, plinthMat);
    const floor1 = new THREE.Mesh(h2Floor1Geo, wallMat1);
    const floor2 = new THREE.Mesh(h2Floor2Geo, wallMat2);
    const roof = new THREE.Mesh(h2RoofGeo, roofMat);

    const eave = new THREE.Mesh(h2EaveGeo, roofMat);
    eave.position.set(0, 2.95, 2.65);

    const balconySlab = new THREE.Mesh(h2BalconySlabGeo, plinthMat);
    const railFront = new THREE.Mesh(h2BalconyRailGeo, railMat);
    railFront.position.set(0, 3.92, 3.32);
    const railL = new THREE.Mesh(h2BalconySideRailGeo, railMat);
    railL.position.set(-2.0, 3.92, 2.75);
    const railR = new THREE.Mesh(h2BalconySideRailGeo, railMat);
    railR.position.set(2.0, 3.92, 2.75);

    for (const px of [-2.0, -0.68, 0.68, 2.0]) {
      const p = new THREE.Mesh(h2BalconyPostGeo, railMat);
      p.position.set(px, 3.52, 3.32);
      root.add(p);
    }

    // Ground door + Ground window + Upper balcony glass door
    const door1 = new THREE.Mesh(h1DoorGeo, doorMat);
    door1.position.set(-0.25, 0, 0.4);
    const win1F = new THREE.Mesh(h1WinFrameGeo, whiteTrimMat);
    win1F.position.set(1.45, 1.65, 2.52);
    const win1G = new THREE.Mesh(h1WinGlassGeo, glassMat);
    win1G.position.set(1.45, 1.65, 2.53);

    const upperGlassF = new THREE.Mesh(h1WinFrameGeo, whiteTrimMat);
    upperGlassF.scale.set(1.4, 1.45, 1);
    upperGlassF.position.set(-0.35, 4.15, 2.26);
    const upperGlassG = new THREE.Mesh(h1WinGlassGeo, glassMat);
    upperGlassG.scale.set(1.4, 1.45, 1);
    upperGlassG.position.set(-0.35, 4.15, 2.27);

    const upperWinF = new THREE.Mesh(h1WinFrameGeo, whiteTrimMat);
    upperWinF.position.set(1.65, 4.25, 2.26);
    const upperWinG = new THREE.Mesh(h1WinGlassGeo, glassMat);
    upperWinG.position.set(1.65, 4.25, 2.27);

    // Side carport awning
    const carportRoof = new THREE.Mesh(h2CarportRoofGeo, roofMat);
    carportRoof.position.set(-4.2, 2.45, 0.25);
    const carPost = new THREE.Mesh(h1PostGeo, woodPostMat);
    carPost.position.set(-5.3, 1.24, 1.55);

    // Chimney / roof accent
    const chimney = new THREE.Mesh(h2ChimneyGeo, roofMat);
    chimney.position.set(1.5, 6.75, -0.8);

    if (!isSoftwareGl) {
      floor1.castShadow = true;
      floor2.castShadow = true;
      roof.castShadow = true;
      plinth.receiveShadow = true;
    }

    root.add(
      plinth,
      floor1,
      floor2,
      roof,
      eave,
      balconySlab,
      railFront,
      railL,
      railR,
      door1,
      win1F,
      win1G,
      upperGlassF,
      upperGlassG,
      upperWinF,
      upperWinG,
      carportRoof,
      carPost,
      chimney
    );
    return { root, kind: 'house2f' };
  };

  const makeTownBuilding = (idx: number): VillageStructureSlot => {
    const root = new THREE.Group();
    const floorsHeight = 10.5 + (idx % 3) * 2.8; // 3–5 story small/mid daytime buildings
    const awningMat = awningMats[idx % awningMats.length];

    const plinth = new THREE.Mesh(bldgPlinthGeo, plinthMat);
    const tower = new THREE.Mesh(bldgTowerGeo, dayBuildingMat);
    tower.scale.y = floorsHeight;
    tower.position.y = 0.32;

    const parapet = new THREE.Mesh(bldgParapetGeo, plinthMat);
    parapet.position.set(0, 0.32 + floorsHeight + 0.16, 0);

    const awning = new THREE.Mesh(bldgAwningGeo, awningMat);
    awning.position.set(0, 2.95, 3.65);

    const penthouse = new THREE.Mesh(bldgPenthouseGeo, plinthMat);
    penthouse.position.set(-1.3, 0.32 + floorsHeight + 0.85, -0.8);

    const tank = new THREE.Mesh(bldgTankGeo, tankMat);
    tank.position.set(1.75, 0.32 + floorsHeight + 0.8, 0.8);

    if (!isSoftwareGl) {
      tower.castShadow = true;
      plinth.receiveShadow = true;
    }

    root.add(plinth, tower, parapet, awning, penthouse, tank);
    return { root, kind: 'building' };
  };

  const makeVillagerRig = (idx: number): VillagerRig => {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    const head = new THREE.Group();
    const armL = new THREE.Group();
    const armR = new THREE.Group();
    const legL = new THREE.Group();
    const legR = new THREE.Group();

    const shirtMat = shirtMats[idx % shirtMats.length];
    const pantsMat = pantsMats[(idx * 2 + 1) % pantsMats.length];
    const skinMat = skinMats[idx % skinMats.length];

    const shadow = new THREE.Mesh(pedShadowGeo, pedShadowMat);
    shadow.position.y = 0.03;

    // Legs pivoted at hip y=0.68 -> foot sole sits cleanly at y=0
    legL.position.set(-0.11, 0.68, 0);
    const legLMesh = new THREE.Mesh(pedLegGeo, pantsMat);
    legLMesh.position.y = -0.31;
    const shoeL = new THREE.Mesh(pedShoeGeo, shoeMat);
    shoeL.position.set(0, -0.63, 0.03);
    legL.add(legLMesh, shoeL);

    legR.position.set(0.11, 0.68, 0);
    const legRMesh = new THREE.Mesh(pedLegGeo, pantsMat);
    legRMesh.position.y = -0.31;
    const shoeR = new THREE.Mesh(pedShoeGeo, shoeMat);
    shoeR.position.set(0, -0.63, 0.03);
    legR.add(legRMesh, shoeR);

    // Torso & arms
    const torso = new THREE.Mesh(pedTorsoGeo, shirtMat);
    torso.position.y = 0.96;

    armL.position.set(-0.28, 1.18, 0);
    const armLUpper = new THREE.Mesh(pedArmGeo, shirtMat);
    armLUpper.position.y = -0.18;
    const handL = new THREE.Mesh(pedShoeGeo, skinMat);
    handL.scale.set(0.65, 0.85, 0.5);
    handL.position.set(0, -0.42, 0);
    armL.add(armLUpper, handL);

    armR.position.set(0.28, 1.18, 0);
    const armRUpper = new THREE.Mesh(pedArmGeo, shirtMat);
    armRUpper.position.y = -0.18;
    const handR = new THREE.Mesh(pedShoeGeo, skinMat);
    handR.scale.set(0.65, 0.85, 0.5);
    handR.position.set(0, -0.42, 0);
    armR.add(armRUpper, handR);

    // Optional casual sling bag or backpack
    if (idx % 3 === 0) {
      const bag = new THREE.Mesh(pedBagGeo, bagMat);
      bag.position.set(0.24, 0.86, -0.02);
      bodyPivot.add(bag);
    }

    // Head + hair + optional sun hat
    head.position.set(0, 1.38, 0);
    const headMesh = new THREE.Mesh(pedHeadGeo, skinMat);
    head.add(headMesh);
    const hair = new THREE.Mesh(pedHairGeo, hairMat);
    hair.scale.set(1.04, 0.72, 1.04);
    hair.position.set(0, 0.07, -0.02);
    head.add(hair);

    if (idx % 2 === 0) {
      const brim = new THREE.Mesh(pedHatBrimGeo, hatMat);
      brim.position.y = 0.11;
      const crown = new THREE.Mesh(pedHatCrownGeo, hatMat);
      crown.position.y = 0.18;
      head.add(brim, crown);
    }

    if (!isSoftwareGl) {
      torso.castShadow = true;
      headMesh.castShadow = true;
    }

    bodyPivot.add(torso, head, armL, armR, legL, legR);
    root.add(shadow, bodyPivot);
    return { root, bodyPivot, head, armL, armR, legL, legR };
  };

  const house1fPool = Array.from({ length: counts.house1f }, (_, i) => makeHouse1F(i));
  const house2fPool = Array.from({ length: counts.house2f }, (_, i) => makeHouse2F(i));
  const buildingPool = Array.from({ length: counts.building }, (_, i) => makeTownBuilding(i));
  const pedestrianRigs = Array.from({ length: counts.pedestrians }, (_, i) => makeVillagerRig(i));

  return {
    house1fPool,
    house2fPool,
    buildingPool,
    pedestrianRigs,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function createVillagePedestrians(
  count: number,
  startZ: number,
  randFn: () => number = Math.random
): PedestrianAgent[] {
  const list: PedestrianAgent[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i + randFn() * 0.7) / Math.max(1, count);
    list.push({
      id: i,
      side: randFn() < 0.5 ? -1 : 1,
      z: startZ + 12 + t * 172,
      distFromEdge: 1.5 + randFn() * 3.1,
      walkDirZ: randFn() < 0.5 ? 1 : -1,
      driftDirX: (randFn() - 0.5) * 0.48,
      speed: 1.25 + randFn() * 1.45,
      walkPhase: randFn() * Math.PI * 2,
      pauseTimer: randFn() < 0.14 ? 0.5 + randFn() * 1.2 : 0,
      decisionTimer: 1.8 + randFn() * 3.4,
      scale: 0.92 + randFn() * 0.18,
    });
  }
  return list;
}

export function stepVillagePedestrians(
  peds: PedestrianAgent[],
  dt: number,
  refZ: number,
  randFn: () => number = Math.random
): void {
  const clampedDt = Math.min(0.1, Math.max(0, dt));
  const minZ = refZ - 18;
  const maxZ = refZ + 195;

  for (let i = 0; i < peds.length; i++) {
    const p = peds[i];

    // Recycle out-of-window villagers ahead on a random side and roadside offset
    if (p.z < minZ || p.z > maxZ) {
      p.z = refZ + 135 + randFn() * 52;
      p.side = randFn() < 0.5 ? -1 : 1;
      p.distFromEdge = 1.45 + randFn() * 3.2;
      p.walkDirZ = randFn() < 0.5 ? 1 : -1;
      p.driftDirX = (randFn() - 0.5) * 0.5;
      p.speed = 1.25 + randFn() * 1.45;
      p.pauseTimer = randFn() < 0.12 ? 0.5 + randFn() * 1.1 : 0;
      p.decisionTimer = 1.8 + randFn() * 3.4;
    }

    p.decisionTimer -= clampedDt;
    if (p.decisionTimer <= 0) {
      p.decisionTimer = 2.0 + randFn() * 3.6;
      const roll = randFn();
      if (roll < 0.22) {
        p.pauseTimer = 0.6 + randFn() * 1.3;
      } else if (roll < 0.55) {
        p.walkDirZ = p.walkDirZ === 1 ? -1 : 1;
        p.driftDirX = (randFn() - 0.5) * 0.52;
      } else {
        p.speed = 1.2 + randFn() * 1.55;
        p.driftDirX = (randFn() - 0.5) * 0.48;
      }
    }

    if (p.pauseTimer > 0) {
      p.pauseTimer = Math.max(0, p.pauseTimer - clampedDt);
      continue;
    }

    p.z += p.walkDirZ * p.speed * clampedDt;
    p.distFromEdge += p.driftDirX * p.speed * clampedDt;

    if (p.distFromEdge < 1.35) {
      p.distFromEdge = 1.35;
      p.driftDirX = Math.abs(p.driftDirX) + 0.12;
    } else if (p.distFromEdge > 4.75) {
      p.distFromEdge = 4.75;
      p.driftDirX = -Math.abs(p.driftDirX) - 0.12;
    }

    p.walkPhase += clampedDt * (p.speed * 4.4);
  }
}
