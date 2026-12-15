import * as THREE from 'three';
import type { AnimalKind } from './types';
import {
  DEFAULT_EQUIPPED_LOADOUT,
  DEFAULT_PAINT_CONFIG,
  sanitizePaintConfig,
  type EquippedLoadout,
  type TukTukPaintConfig,
} from './garageItems';
import { computePassengerSlotTransform } from './trackMath';
import { buildCrossingAnimalRig, type CrossingAnimalRig } from './wildlifeModels';
import {
  createTukTukRoofTexture,
  createUnderglowHaloTexture,
  createTaxiSignTexture,
  createThailandPlateTexture,
  createThaiFlagTexture,
  createContactShadowTexture,
  createCatFurTexture,
  createCatFurBumpTexture,
  createCatHeadMaskTexture,
  createCatTorsoFurTexture,
  createCatTailFurTexture,
  createPlasticDollSashTexture,
} from './textures';

export interface TukTukBuildOptions {
  bodyColorHex?: number;
  paintConfig?: TukTukPaintConfig;
  disableSpotLight?: boolean;
  lightweight?: boolean;
}

export interface OverheadNameplateRig {
  sprite: THREE.Sprite;
  setLabel: (
    name: string,
    options?: {
      isBot?: boolean;
      isLocal?: boolean;
      countryCode?: string;
      accentHex?: number;
      rank?: number;
    }
  ) => void;
  dispose: () => void;
}

export function buildOverheadNameplate(): OverheadNameplateRig {
  const canvas = document.createElement('canvas');
  canvas.width = 896;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;

  const spriteMat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    opacity: 0.98,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(spriteMat);
  // Positioned to the right flank of the Tuk-Tuk with a leader line pointing back to the vehicle
  sprite.position.set(2.38, 1.72, 0.14);
  sprite.scale.set(3.25, 0.7, 1);
  sprite.renderOrder = 100;

  let lastKey = '';
  const LOGICAL_W = 448;
  const LOGICAL_H = 96;

  const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  const setLabel: OverheadNameplateRig['setLabel'] = (rawName, options) => {
    const cleanName = (rawName || 'Racer').trim().slice(0, 14) || 'Racer';
    const isBot = Boolean(options?.isBot);
    const isLocal = Boolean(options?.isLocal);
    const country = (options?.countryCode || 'th').toUpperCase().slice(0, 2);
    const accentHex = options?.accentHex ?? (isLocal ? 0xfbbf24 : 0x38bdf8);
    const rank = options?.rank && options.rank > 0 ? options.rank : 0;

    const key = `${cleanName}|${isBot ? 1 : 0}|${isLocal ? 1 : 0}|${country}|${accentHex}|${rank}`;
    if (key === lastKey) return;
    lastKey = key;

    const accentStr = `#${accentHex.toString(16).padStart(6, '0')}`;
    const lineColor = isLocal ? '#facc15' : accentStr;

    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Leader line + anchor dot on the left pointing toward the Tuk-Tuk flank
    const dotX = 12;
    const dotY = 64;
    const elbowX = 48;
    const elbowY = 48;
    const cardX = 72;
    const cardY = 8;
    const cardW = LOGICAL_W - cardX - 6;
    const cardH = LOGICAL_H - 16;

    // Dark outline behind leader line for crisp readability against bright sky/sand/snow
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(dotX, dotY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(cardX + 2, elbowY);
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(dotX, dotY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(cardX + 2, elbowY);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = lineColor;
    ctx.stroke();

    // Anchor dot
    ctx.beginPath();
    ctx.arc(dotX, dotY, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dotX, dotY, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = lineColor;
    ctx.fill();

    // Side Callout Tag card
    drawRoundedRect(cardX, cardY, cardW, cardH, 20);
    ctx.fillStyle = isLocal ? 'rgba(11, 24, 56, 0.90)' : 'rgba(8, 17, 38, 0.84)';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = isLocal ? 'rgba(250, 204, 21, 0.95)' : `${accentStr}ee`;
    ctx.stroke();

    // Left Rank Badge (#1, #2, ...)
    const rankBoxX = cardX + 10;
    const rankBoxY = cardY + 10;
    const rankBoxW = 68;
    const rankBoxH = cardH - 20;
    const rankBg =
      rank === 1
        ? 'rgba(250, 204, 21, 0.96)'
        : rank === 2
          ? 'rgba(226, 232, 240, 0.94)'
          : rank === 3
            ? 'rgba(251, 146, 60, 0.95)'
            : 'rgba(30, 64, 175, 0.88)';
    const rankInk = rank >= 1 && rank <= 3 ? '#0f172a' : '#ffffff';

    drawRoundedRect(rankBoxX, rankBoxY, rankBoxW, rankBoxH, 13);
    ctx.fillStyle = rankBg;
    ctx.fill();

    ctx.font = '900 30px "JetBrains Mono", "Plus Jakarta Sans", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rankInk;
    ctx.fillText(rank > 0 ? `#${rank}` : '--', rankBoxX + rankBoxW / 2, LOGICAL_H / 2 + 1);

    // Right role / country pill (YOU / BOT / Country)
    const tagLabel = isBot ? 'BOT' : isLocal ? 'YOU' : country;
    const tagW = 48;
    const tagH = 30;
    const tagX = cardX + cardW - 10 - tagW;
    const tagY = (LOGICAL_H - tagH) / 2;
    drawRoundedRect(tagX, tagY, tagW, tagH, 9);
    ctx.fillStyle = isBot
      ? 'rgba(2, 132, 199, 0.88)'
      : isLocal
        ? 'rgba(245, 158, 11, 0.94)'
        : 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.font = '900 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = isLocal ? '#0f172a' : '#f8fafc';
    ctx.fillText(tagLabel, tagX + tagW / 2, tagY + tagH / 2 + 1);

    // Crisp player name
    const nameStartX = rankBoxX + rankBoxW + 10;
    const availableNameW = tagX - 8 - nameStartX;
    ctx.font = '800 27px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    let display = cleanName;
    while (display.length > 2 && ctx.measureText(display).width > availableNameW) {
      display = `${display.slice(0, -2)}…`;
    }
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.94)';
    ctx.strokeText(display, nameStartX, LOGICAL_H / 2 + 1);
    ctx.fillStyle = isLocal ? '#fef08a' : '#ffffff';
    ctx.fillText(display, nameStartX, LOGICAL_H / 2 + 1);

    ctx.restore();
    tex.needsUpdate = true;
  };

  return {
    sprite,
    setLabel,
    dispose: () => {
      spriteMat.dispose();
      tex.dispose();
    },
  };
}

export interface TukTukRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontWheelGroup: THREE.Group;
  frontWheelSpin: THREE.Mesh;
  rearLeftWheel: THREE.Group;
  rearRightWheel: THREE.Group;
  handleBar: THREE.Group;
  driverGroup: THREE.Group;
  driverHead: THREE.Group;
  driverArmL: THREE.Group;
  driverArmR: THREE.Group;
  driverSmile: THREE.Group;
  driverTail: THREE.Group;
  passengerGroup: THREE.Group;
  mountCollectedAnimal: (species: AnimalKind, skipAnimation?: boolean) => number;
  clearCollectedAnimals: () => void;
  setEquippedLoadout: (loadout: EquippedLoadout) => void;
  setBombCount: (count: number) => void;
  setBodyColor: (colorHex: number) => void;
  setPaintConfig: (config: TukTukPaintConfig) => void;
  setWheelieFactor: (factor: number) => void;
  setFirstPersonView: (enabled: boolean) => void;
  updateAccessoriesAnimation: (
    timeSec: number,
    speedMs: number,
    sirenActive: boolean,
    dt?: number
  ) => void;
  thaiFlag: THREE.Mesh;
  flagTexture: THREE.CanvasTexture;
  contactShadow: THREE.Mesh;
  nitroFlames: THREE.Group;
  taillightMat: THREE.MeshStandardMaterial;
  headlightSpot: THREE.SpotLight;
  headlightCones: THREE.Group;
  dispose: () => void;
}

function addOutlineEdges(mesh: THREE.Mesh, threshold = 26, colorHex = 0x0f172a, opacity = 0.42): THREE.LineSegments {
  const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity })
  );
  mesh.add(line);
  return line;
}

export function buildTukTukModel(
  maxAniso: number,
  options?: TukTukBuildOptions
): TukTukRig {
  const isLightweight = Boolean(options?.lightweight);
  const addOutline = (
    mesh: THREE.Mesh,
    threshold = 26,
    colorHex = 0x0f172a,
    opacity = 0.42
  ) => {
    if (isLightweight) return;
    addOutlineEdges(mesh, threshold, colorHex, opacity);
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const initialPaint = sanitizePaintConfig(
    options?.paintConfig ??
      (options?.bodyColorHex !== undefined
        ? { ...DEFAULT_PAINT_CONFIG, body: options.bodyColorHex }
        : DEFAULT_PAINT_CONFIG)
  );
  const initialBodyHex = options?.bodyColorHex ?? initialPaint.body;
  const initialEmissive = new THREE.Color(initialBodyHex).multiplyScalar(0.32);

  // Vivid Royal Blue (or customized paint), Sunshine Yellow & Scarlet Red Thai Tuk-Tuk PBR materials
  const blueBodyMat = track(
    isLightweight
      ? new THREE.MeshStandardMaterial({
          color: initialBodyHex,
          emissive: initialEmissive,
          emissiveIntensity: 0.24,
          roughness: 0.26,
          metalness: 0.16,
        })
      : new THREE.MeshPhysicalMaterial({
          color: initialBodyHex,
          emissive: initialEmissive,
          emissiveIntensity: 0.24,
          roughness: 0.22,
          metalness: 0.16,
          clearcoat: 0.88,
          clearcoatRoughness: 0.12,
          envMapIntensity: 1.35,
        })
  );
  const yellowAccentMat = track(
    isLightweight
      ? new THREE.MeshStandardMaterial({
          color: initialPaint.trim,
          emissive: new THREE.Color(initialPaint.trim).multiplyScalar(0.65),
          emissiveIntensity: 0.15,
          roughness: 0.26,
          metalness: 0.1,
        })
      : new THREE.MeshPhysicalMaterial({
          color: initialPaint.trim,
          emissive: new THREE.Color(initialPaint.trim).multiplyScalar(0.65),
          emissiveIntensity: 0.15,
          roughness: 0.22,
          metalness: 0.1,
          clearcoat: 0.72,
          clearcoatRoughness: 0.14,
        })
  );
  const darkStepMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.15,
    })
  );
  const darkTireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x14171c,
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  const silverRimMat = track(
    new THREE.MeshStandardMaterial({
      color: initialPaint.wheels,
      roughness: 0.22,
      metalness: 0.65,
      envMapIntensity: 1.35,
    })
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.15,
      metalness: 0.88,
      envMapIntensity: 1.4,
    })
  );
  const seatRedMat = track(
    new THREE.MeshStandardMaterial({
      color: initialPaint.seat,
      emissive: new THREE.Color(initialPaint.seat).multiplyScalar(0.55),
      emissiveIntensity: 0.12,
      roughness: 0.48,
      metalness: 0.05,
    })
  );
  const whiteBoxMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.05,
    })
  );
  const glassMat = track(
    isLightweight
      ? new THREE.MeshStandardMaterial({
          color: 0xbae6fd,
          roughness: 0.12,
          metalness: 0.05,
          transparent: true,
          opacity: 0.45,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xbae6fd,
          roughness: 0.08,
          metalness: 0.05,
          clearcoat: 0.9,
          transparent: true,
          opacity: 0.45,
        })
  );
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfef08a,
      emissiveIntensity: 0.9,
      roughness: 0.18,
    })
  );
  const taillightRedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff2438,
      emissive: 0xdc2626,
      emissiveIntensity: 0.85,
      roughness: 0.22,
    })
  );

  const roofTex = track(createTukTukRoofTexture(maxAniso));
  const roofMat = track(
    new THREE.MeshStandardMaterial({
      map: roofTex,
      color: initialPaint.roof,
      roughness: 0.52,
      metalness: 0.05,
      side: THREE.DoubleSide,
    })
  );

  const taxiTex = track(createTaxiSignTexture(maxAniso));
  const taxiMat = track(
    new THREE.MeshStandardMaterial({
      map: taxiTex,
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.22,
      roughness: 0.3,
    })
  );

  const plateTex = track(createThailandPlateTexture(maxAniso));
  const plateMat = track(
    new THREE.MeshStandardMaterial({
      map: plateTex,
      color: 0xffffff,
      emissive: 0xe11d48,
      emissiveIntensity: 0.15,
      roughness: 0.35,
    })
  );

  const flagTex = track(createThaiFlagTexture(maxAniso));
  const flagMat = track(
    new THREE.MeshStandardMaterial({
      map: flagTex,
      color: 0xffffff,
      roughness: 0.55,
      side: THREE.DoubleSide,
    })
  );

  // Contact shadow disc grounded at Y=0.03
  const shadowTex = track(createContactShadowTexture());
  const shadowGeo = track(new THREE.PlaneGeometry(3.1, 4.2));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  // Chassis Underglow Neon Kit (4 underbody LED bars + soft additive road light pool)
  const underglowGroup = new THREE.Group();
  const underglowBarMat = track(
    new THREE.MeshBasicMaterial({
      color: initialPaint.underglow || 0x22d3ee,
      toneMapped: false,
    })
  );
  const underglowHaloTex = track(createUnderglowHaloTexture());
  const underglowHaloMat = track(
    new THREE.MeshBasicMaterial({
      map: underglowHaloTex,
      color: initialPaint.underglow || 0x22d3ee,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const ugSideGeo = track(new THREE.BoxGeometry(0.065, 0.045, 2.38));
  const ugFrontGeo = track(new THREE.BoxGeometry(1.18, 0.045, 0.065));
  const ugRearGeo = track(new THREE.BoxGeometry(1.48, 0.045, 0.065));
  const ugLeftBar = new THREE.Mesh(ugSideGeo, underglowBarMat);
  ugLeftBar.position.set(-0.77, 0.27, 0.08);
  const ugRightBar = new THREE.Mesh(ugSideGeo, underglowBarMat);
  ugRightBar.position.set(0.77, 0.27, 0.08);
  const ugFrontBar = new THREE.Mesh(ugFrontGeo, underglowBarMat);
  ugFrontBar.position.set(0, 0.27, -1.16);
  const ugRearBar = new THREE.Mesh(ugRearGeo, underglowBarMat);
  ugRearBar.position.set(0, 0.27, 1.44);
  const ugGroundHalo = new THREE.Mesh(
    track(new THREE.PlaneGeometry(3.45, 4.6)),
    underglowHaloMat
  );
  ugGroundHalo.rotation.x = -Math.PI / 2;
  ugGroundHalo.position.set(0, 0.036, 0.08);
  underglowGroup.add(ugLeftBar, ugRightBar, ugFrontBar, ugRearBar, ugGroundHalo);
  underglowGroup.visible = initialPaint.underglow > 0;
  bodyGroup.add(underglowGroup);

  // Wheel helper (tire + bright rally yellow rim + chrome hubcap)
  const tireGeo = track(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 18));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 14));
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 0.27, 10));
  hubGeo.rotateZ(Math.PI / 2);

  const makeWheel = () => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, darkTireMat);
    if (!isLightweight) tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, silverRimMat);
    const hub = new THREE.Mesh(hubGeo, chromeMat);
    g.add(tire, rim, hub);
    return { group: g, tire };
  };

  // Front Wheel Assembly (at Z = -1.28)
  const frontWheelGroup = new THREE.Group();
  frontWheelGroup.position.set(0, 0.38, -1.28);
  const frontWheelObj = makeWheel();
  frontWheelGroup.add(frontWheelObj.group);

  // Vivid Royal Blue front mudguard + Sunshine Yellow twin fork struts
  const fenderGeo = track(
    new THREE.CylinderGeometry(0.45, 0.45, 0.32, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84)
  );
  fenderGeo.rotateZ(Math.PI / 2);
  const frontFender = new THREE.Mesh(fenderGeo, blueBodyMat);
  frontFender.position.set(0, 0.08, 0);
  addOutline(frontFender, 32, 0x0f172a, 0.45);
  frontWheelGroup.add(frontFender);

  const forkGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 0.62, 8));
  const forkL = new THREE.Mesh(forkGeo, yellowAccentMat);
  forkL.position.set(-0.18, 0.34, 0.08);
  forkL.rotation.x = 0.16;
  const forkR = new THREE.Mesh(forkGeo, yellowAccentMat);
  forkR.position.set(0.18, 0.34, 0.08);
  forkR.rotation.x = 0.16;
  frontWheelGroup.add(forkL, forkR);
  bodyGroup.add(frontWheelGroup);

  // Rear Wheels (at Z = +1.02, X = ±0.88)
  const rearL = makeWheel();
  rearL.group.position.set(-0.88, 0.38, 1.02);
  const rearR = makeWheel();
  rearR.group.position.set(0.88, 0.38, 1.02);
  bodyGroup.add(rearL.group, rearR.group);

  // Chassis Floor & Bright Blue/Yellow Side Skirt Trim
  const floorGeo = track(new THREE.BoxGeometry(1.62, 0.16, 2.7));
  const floorMesh = new THREE.Mesh(floorGeo, darkStepMat);
  floorMesh.position.set(0, 0.36, 0.08);
  if (!isLightweight) floorMesh.castShadow = true;
  addOutline(floorMesh, 26, 0x0f172a, 0.32);
  bodyGroup.add(floorMesh);

  const skirtGeo = track(new THREE.BoxGeometry(0.08, 0.12, 2.66));
  const skirtL = new THREE.Mesh(skirtGeo, blueBodyMat);
  skirtL.position.set(-0.82, 0.38, 0.08);
  const skirtR = new THREE.Mesh(skirtGeo, blueBodyMat);
  skirtR.position.set(0.82, 0.38, 0.08);
  bodyGroup.add(skirtL, skirtR);

  // Front Sculpted Vivid Royal Blue Cowling + Bright Yellow Inner Apron Panels
  const cowlingGeo = track(new THREE.BoxGeometry(1.38, 0.78, 0.76));
  const cowling = new THREE.Mesh(cowlingGeo, blueBodyMat);
  cowling.position.set(0, 0.82, -1.04);
  if (!isLightweight) cowling.castShadow = true;
  addOutline(cowling, 26, 0x0f172a, 0.42);
  bodyGroup.add(cowling);

  // Bright Yellow side footwell cowl panels (matching side view of Thai Tuk-Tuk!)
  const sideApronGeo = track(new THREE.BoxGeometry(0.14, 0.62, 0.48));
  const sideApronL = new THREE.Mesh(sideApronGeo, yellowAccentMat);
  sideApronL.position.set(-0.68, 0.74, -0.52);
  const sideApronR = new THREE.Mesh(sideApronGeo, yellowAccentMat);
  sideApronR.position.set(0.68, 0.74, -0.52);
  bodyGroup.add(sideApronL, sideApronR);

  // Front nose shield taper (Vivid Royal Blue)
  const noseGeo = track(new THREE.BoxGeometry(0.88, 0.68, 0.32));
  const nose = new THREE.Mesh(noseGeo, blueBodyMat);
  nose.position.set(0, 0.86, -1.45);
  nose.rotation.x = -0.14;
  addOutline(nose, 26, 0x0f172a, 0.42);
  bodyGroup.add(nose);

  // Central Headlight + Twin Side Turn Lights + Bright Yellow Trim Strip
  const headGeo = track(new THREE.CylinderGeometry(0.15, 0.17, 0.14, 14));
  headGeo.rotateX(Math.PI / 2);
  const headChrome = new THREE.Mesh(headGeo, chromeMat);
  headChrome.position.set(0, 0.94, -1.62);
  const headLens = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 14)).rotateX(Math.PI / 2),
    headlightMat
  );
  headLens.position.set(0, 0.94, -1.69);

  const sideLampGeo = track(new THREE.SphereGeometry(0.085, 10, 10));
  const sideLampL = new THREE.Mesh(sideLampGeo, headlightMat);
  sideLampL.position.set(-0.56, 0.88, -1.46);
  const sideLampR = new THREE.Mesh(sideLampGeo, headlightMat);
  sideLampR.position.set(0.56, 0.88, -1.46);

  const plateGeo = track(new THREE.BoxGeometry(0.54, 0.18, 0.04));
  const frontPlate = new THREE.Mesh(plateGeo, yellowAccentMat);
  frontPlate.position.set(0, 1.15, -1.56);
  bodyGroup.add(headChrome, headLens, sideLampL, sideLampR, frontPlate);

  // Rally Yellow Windshield Frame & Tinted Glass
  const pillarGeo = track(new THREE.BoxGeometry(0.11, 0.86, 0.12));
  const pillarL = new THREE.Mesh(pillarGeo, yellowAccentMat);
  pillarL.position.set(-0.62, 1.56, -0.96);
  pillarL.rotation.x = 0.22;
  const pillarR = new THREE.Mesh(pillarGeo, yellowAccentMat);
  pillarR.position.set(0.62, 1.56, -0.96);
  pillarR.rotation.x = 0.22;

  const windshieldGeo = track(new THREE.BoxGeometry(1.16, 0.78, 0.04));
  const windshield = new THREE.Mesh(windshieldGeo, glassMat);
  windshield.position.set(0, 1.56, -0.98);
  windshield.rotation.x = 0.22;

  const dashGeo = track(new THREE.BoxGeometry(1.24, 0.12, 0.22));
  const dashBar = new THREE.Mesh(dashGeo, yellowAccentMat);
  dashBar.position.set(0, 1.18, -0.92);
  bodyGroup.add(pillarL, pillarR, windshield, dashBar);

  // Driver Handlebars (Chrome T-bar with black grips)
  const handleBar = new THREE.Group();
  handleBar.position.set(0, 1.12, -0.74);
  const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.04, 0.28, 8)), chromeMat);
  const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.66, 8)).rotateZ(Math.PI / 2), chromeMat);
  bar.position.y = 0.14;
  const gripGeo = track(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 8)).rotateZ(Math.PI / 2);
  const gripL = new THREE.Mesh(gripGeo, darkTireMat);
  gripL.position.set(-0.3, 0.14, 0);
  const gripR = new THREE.Mesh(gripGeo, darkTireMat);
  gripR.position.set(0.3, 0.14, 0);
  handleBar.add(stem, bar, gripL, gripR);

  // Left-Handlebar Tactical Bomb Rack (mounted on left side of steering handlebar)
  const bombRackGroup = new THREE.Group();
  bombRackGroup.position.set(-0.37, 0.13, -0.04);
  bombRackGroup.visible = false;

  const rackMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.65,
    })
  );
  const bombIronMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x18181b,
      roughness: 0.28,
      metalness: 0.52,
      clearcoat: 0.45,
    })
  );
  const bombBrassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.3,
      metalness: 0.78,
    })
  );
  const bombEmberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff6b00,
      emissive: 0xff4500,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    })
  );

  const clampArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.036, 0.06)), rackMetalMat);
  clampArm.position.set(0.05, 0.01, 0.04);
  const cradleRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.115, 0.014, 8, 16)), rackMetalMat);
  cradleRing.rotation.x = Math.PI / 2;
  cradleRing.position.set(-0.02, -0.03, -0.01);
  const cradleBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.06, 0.03, 12)), rackMetalMat);
  cradleBase.position.set(-0.02, -0.11, -0.01);
  bombRackGroup.add(clampArm, cradleRing, cradleBase);

  const bombSphereGeo = track(new THREE.SphereGeometry(0.078, 12, 10));
  const bombCollarGeo = track(new THREE.CylinderGeometry(0.026, 0.032, 0.032, 10));
  const bombFuseGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 0.045, 6));
  const bombSparkGeo = track(new THREE.SphereGeometry(0.019, 8, 6));

  const createRackBombMesh = (ox: number, oy: number, oz: number, tiltZ: number) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(ox, oy, oz);
    bGroup.rotation.z = tiltZ;
    const body = new THREE.Mesh(bombSphereGeo, bombIronMat);
    addOutline(body, 32, 0xf97316, 0.3);
    const collar = new THREE.Mesh(bombCollarGeo, bombBrassMat);
    collar.position.y = 0.072;
    const fuse = new THREE.Mesh(bombFuseGeo, cordMatInline);
    fuse.position.set(0.01, 0.105, 0);
    fuse.rotation.z = -0.35;
    const ember = new THREE.Mesh(bombSparkGeo, bombEmberMat);
    ember.position.set(0.022, 0.125, 0);
    bGroup.add(body, collar, fuse, ember);
    return bGroup;
  };
  const cordMatInline = track(
    new THREE.MeshStandardMaterial({
      color: 0xe7d8b1,
      roughness: 0.9,
    })
  );

  const bombVisualSlots: THREE.Group[] = [
    createRackBombMesh(-0.02, -0.02, -0.01, 0.12),
    createRackBombMesh(-0.08, 0.045, 0.045, 0.25),
    createRackBombMesh(0.04, 0.045, -0.055, -0.16),
  ];
  bombVisualSlots.forEach((slot) => bombRackGroup.add(slot));
  handleBar.add(bombRackGroup);

  bodyGroup.add(handleBar);

  // Driver Seat (Customized Seat Color, sleek low bolster so cat back & centered striped tail stay unobstructed)
  const driverSeat = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.11, 0.44)), seatRedMat);
  driverSeat.position.set(0, 0.60, -0.22);
  const driverBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.40, 0.20, 0.09)), seatRedMat);
  driverBack.position.set(0, 0.72, 0.03);
  bodyGroup.add(driverSeat, driverBack);

  // =========================================================================
  // FLUFFY ORANGE CAT MASCOT DRIVER (exact front & back turnaround match)
  // =========================================================================
  const catFurTex = track(createCatFurTexture(maxAniso));
  const catFurBump = track(createCatFurBumpTexture(maxAniso));
  const catHeadMaskTex = track(createCatHeadMaskTexture(maxAniso));
  const catTorsoTex = track(createCatTorsoFurTexture(maxAniso));
  const catTailTex = track(createCatTailFurTexture(maxAniso));

  const makePlushCatMat = (map: THREE.Texture) =>
    track(
      isLightweight
        ? new THREE.MeshStandardMaterial({
            map,
            color: 0xffffff,
            emissive: 0xff5a00,
            emissiveIntensity: 0.1,
            roughness: 0.9,
            metalness: 0.0,
          })
        : new THREE.MeshPhysicalMaterial({
            map,
            bumpMap: catFurBump,
            bumpScale: 0.026,
            color: 0xffffff,
            emissive: 0xff5a00,
            emissiveIntensity: 0.1,
            roughness: 0.9,
            metalness: 0.0,
            sheen: 0.62,
            sheenRoughness: 0.76,
            sheenColor: new THREE.Color(0xffbe7b),
          })
    );

  const catOrangeMat = makePlushCatMat(catFurTex);
  const catHeadMat = makePlushCatMat(catHeadMaskTex);
  const catTorsoMat = makePlushCatMat(catTorsoTex);
  const catTailMat = makePlushCatMat(catTailTex);

  const catEyeBrownMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3f1705,
      roughness: 0.46,
      metalness: 0.02,
    })
  );

  const driverCatGroup = new THREE.Group();
  driverCatGroup.position.set(0, 0.66, -0.22);
  driverCatGroup.rotation.x = -0.06;
  driverCatGroup.scale.setScalar(1.12);

  // Chubby Pear-Shaped Plush Orange Torso with Seamless Cream-White Belly Patch & Pure Orange Back
  const torsoGeo = track(new THREE.SphereGeometry(0.245, isLightweight ? 18 : 28, isLightweight ? 14 : 22));
  torsoGeo.scale(1.08, 1.12, 0.92);
  const catTorso = new THREE.Mesh(torsoGeo, catTorsoMat);
  catTorso.position.set(0, 0.25, 0);
  if (!isLightweight) catTorso.castShadow = true;
  driverCatGroup.add(catTorso);

  // Chubby Plush Orange Arms + Sculpted Rounded Paws with Finger/Toe Bumps
  const armGeo = track(new THREE.CapsuleGeometry(0.072, 0.20, 6, 12));
  const pawPalmGeo = track(new THREE.SphereGeometry(0.064, 12, 10));
  const pawFingerGeo = track(new THREE.SphereGeometry(0.024, 8, 8));

  const buildPlushArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.225, 0.355, -0.03);

    const armMesh = new THREE.Mesh(armGeo, catOrangeMat);
    armMesh.position.set(side * 0.015, -0.04, -0.145);
    armMesh.rotation.set(1.08, side * -0.18, side * -0.12);

    const pawGroup = new THREE.Group();
    pawGroup.position.set(side * 0.042, -0.105, -0.27);
    const palm = new THREE.Mesh(pawPalmGeo, catOrangeMat);
    palm.scale.set(1.04, 0.88, 1.1);
    pawGroup.add(palm);

    // 3 cute rounded plush paw toes matching turnaround hands
    for (let ti = -1; ti <= 1; ti++) {
      const toe = new THREE.Mesh(pawFingerGeo, catOrangeMat);
      toe.position.set(ti * 0.029, -0.014, -0.052);
      toe.scale.set(0.95, 0.9, 1.18);
      pawGroup.add(toe);
    }

    armPivot.add(armMesh, pawGroup);
    return armPivot;
  };
  const driverArmL = buildPlushArm(-1);
  const driverArmR = buildPlushArm(1);
  driverCatGroup.add(driverArmL, driverArmR);

  // Chunky Plush Legs + Broad 4-Toed Plush Cat Feet grounded in the driver footwell
  const legGeo = track(new THREE.CapsuleGeometry(0.086, 0.14, 6, 12));
  const footCushionGeo = track(new THREE.SphereGeometry(0.088, 14, 10));
  const footToeGeo = track(new THREE.SphereGeometry(0.028, 10, 8));

  const buildPlushLeg = (side: -1 | 1) => {
    const legGroup = new THREE.Group();

    const thigh = new THREE.Mesh(legGeo, catOrangeMat);
    thigh.position.set(side * 0.15, -0.045, -0.105);
    thigh.rotation.set(0.68, 0, side * -0.08);
    legGroup.add(thigh);

    const foot = new THREE.Group();
    foot.position.set(side * 0.165, -0.145, -0.215);
    foot.rotation.y = side * -0.08;

    const cushion = new THREE.Mesh(footCushionGeo, catOrangeMat);
    cushion.scale.set(1.16, 0.66, 1.28);
    foot.add(cushion);

    // 4 rounded plush toes across front edge of each foot (matching middle turnaround view)
    const toeOffsetsX = [-0.058, -0.02, 0.02, 0.058];
    const toeOffsetsZ = [-0.088, -0.102, -0.102, -0.088];
    for (let i = 0; i < 4; i++) {
      const toe = new THREE.Mesh(footToeGeo, catOrangeMat);
      toe.position.set(toeOffsetsX[i], -0.018, toeOffsetsZ[i]);
      toe.scale.set(0.95, 0.86, 1.22);
      foot.add(toe);
    }

    legGroup.add(foot);
    return legGroup;
  };
  driverCatGroup.add(buildPlushLeg(-1), buildPlushLeg(1));

  // Big Smooth Plush Cat Head with exact UV-mapped White Goggle/Mask Marking (clean silhouette front & back)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.63, -0.03);
  const catHeadGeo = track(new THREE.SphereGeometry(0.25, isLightweight ? 22 : 36, isLightweight ? 16 : 26));
  catHeadGeo.scale(1.18, 0.95, 0.94);
  const catHead = new THREE.Mesh(catHeadGeo, catHeadMat);
  if (!isLightweight) catHead.castShadow = true;
  headGroup.add(catHead);

  // Two Soft Rounded-Tip Triangular Plush Cat Ears (pure orange plush, front & back)
  const earConeGeo = track(new THREE.ConeGeometry(0.122, 0.20, 16));
  const earTipGeo = track(new THREE.SphereGeometry(0.04, 12, 10));
  const buildCatEar = (side: -1 | 1) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.185, 0.218, 0.015);
    ear.rotation.set(0.04, 0, -side * 0.34);
    ear.scale.set(1.22, 0.95, 0.52);
    const cone = new THREE.Mesh(earConeGeo, catOrangeMat);
    const tip = new THREE.Mesh(earTipGeo, catOrangeMat);
    tip.position.y = 0.082;
    ear.add(cone, tip);
    return ear;
  };
  headGroup.add(buildCatEar(-1), buildCatEar(1));

  // Sleepy Dark Chocolate-Brown Half-Lidded D-Shaped Eyes (flat top, smooth rounded U-bottom)
  const eyeShape = new THREE.Shape();
  const eyeW = 0.075;
  const eyeHalfW = eyeW * 0.5;
  const eyeTopY = 0.036;
  const eyeStraightY = -0.008;
  eyeShape.moveTo(-eyeHalfW, eyeTopY);
  eyeShape.lineTo(eyeHalfW, eyeTopY);
  eyeShape.lineTo(eyeHalfW, eyeStraightY);
  eyeShape.absarc(0, eyeStraightY, eyeHalfW, 0, -Math.PI, true);
  eyeShape.closePath();

  const eyeExtrudeGeo = track(
    new THREE.ExtrudeGeometry(eyeShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.002,
      bevelSegments: 2,
      curveSegments: 16,
    })
  );
  eyeExtrudeGeo.translate(0, 0, -0.008);

  const eyeL = new THREE.Mesh(eyeExtrudeGeo, catEyeBrownMat);
  eyeL.position.set(-0.064, -0.012, -0.232);
  eyeL.rotation.set(0.04, 0.20, 0);

  const eyeR = new THREE.Mesh(eyeExtrudeGeo, catEyeBrownMat);
  eyeR.position.set(0.064, -0.012, -0.232);
  eyeR.rotation.set(0.04, -0.20, 0);

  // Keep driverSmile group on headGroup without distorting the iconic turnaround face
  const driverSmile = new THREE.Group();
  driverSmile.visible = false;

  headGroup.add(eyeL, eyeR, driverSmile);
  driverCatGroup.add(headGroup);

  // Centered Plump J-Curved 5-Stripe Plush Tail matching back_d9e90fe9.png
  const driverTail = new THREE.Group();
  driverTail.position.set(0.0, 0.095, 0.14);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(0.10, -0.045, 0.075),
    new THREE.Vector3(0.22, -0.01, 0.095),
    new THREE.Vector3(0.31, 0.09, 0.065),
    new THREE.Vector3(0.34, 0.19, 0.025),
  ]);
  const tailTubeGeo = track(new THREE.TubeGeometry(tailCurve, 24, 0.084, 14, false));
  const tailTube = new THREE.Mesh(tailTubeGeo, catTailMat);
  const tailTipCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.084, 12, 10)), catOrangeMat);
  tailTipCap.position.set(0.34, 0.19, 0.025);
  driverTail.add(tailTube, tailTipCap);
  driverCatGroup.add(driverTail);

  // Sacred Gold Thai Amulet Necklace around Driver Cat's neck/chest
  const amuletGroup = new THREE.Group();
  amuletGroup.visible = false;

  const goldAmuletMat = track(
    isLightweight
      ? new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xd97706,
          emissiveIntensity: 0.34,
          roughness: 0.22,
          metalness: 0.85,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xfbbf24,
          emissive: 0xd97706,
          emissiveIntensity: 0.34,
          roughness: 0.18,
          metalness: 0.88,
          clearcoat: 0.85,
          envMapIntensity: 1.4,
        })
  );
  const amuletCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.4,
    })
  );
  const neckCordRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.185, 0.017, 8, 22)),
    goldAmuletMat
  );
  neckCordRing.position.set(0, 0.455, -0.045);
  neckCordRing.rotation.set(Math.PI * 0.43, 0, 0);
  neckCordRing.scale.set(1.06, 1.02, 0.92);

  // V-drop front chains leading cleanly onto upper belly chest
  const vChainGeo = track(new THREE.CylinderGeometry(0.011, 0.011, 0.115, 6));
  const vChainL = new THREE.Mesh(vChainGeo, goldAmuletMat);
  vChainL.position.set(-0.042, 0.425, -0.215);
  vChainL.rotation.set(0.45, 0, 0.56);
  const vChainR = new THREE.Mesh(vChainGeo, goldAmuletMat);
  vChainR.position.set(0.042, 0.425, -0.215);
  vChainR.rotation.set(0.45, 0, -0.56);

  const amuletPendant = new THREE.Group();
  amuletPendant.position.set(0, 0.365, -0.246);
  amuletPendant.rotation.x = 0.22;
  const amuletFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.088, 0.112, 0.026)), goldAmuletMat);
  const amuletArch = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.044, 0.044, 0.026, 12)).rotateX(Math.PI / 2),
    goldAmuletMat
  );
  amuletArch.position.y = 0.048;
  const amuletCore = new THREE.Mesh(track(new THREE.BoxGeometry(0.056, 0.08, 0.03)), amuletCoreMat);
  const amuletBail = new THREE.Mesh(track(new THREE.TorusGeometry(0.018, 0.005, 6, 12)), goldAmuletMat);
  amuletBail.position.y = 0.082;
  amuletPendant.add(amuletFrame, amuletArch, amuletCore, amuletBail);

  amuletGroup.add(neckCordRing, vChainL, vChainR, amuletPendant);
  driverCatGroup.add(amuletGroup);

  bodyGroup.add(driverCatGroup);

  // Passenger Container for Hit & Collected Animals (first 3 on rear bench, 4th+ stacked on canopy roof)
  const passengerGroup = new THREE.Group();
  bodyGroup.add(passengerGroup);
  interface MountedPassengerEntry {
    rig: CrossingAnimalRig;
    baseScale: number;
    targetX: number;
    targetY: number;
    targetZ: number;
    targetYaw: number;
    zone: 'seat' | 'roof';
    mountAnim: number;
    startX: number;
    startY: number;
    startZ: number;
  }
  const mountedPassengers: MountedPassengerEntry[] = [];
  const passengerScaleBySpecies: Record<AnimalKind, number> = {
    rabbit: 0.56,
    squirrel: 0.58,
    chicken: 0.54,
    duck: 0.52,
    crab: 0.52,
    turtle: 0.50,
    penguin: 0.46,
    cat: 0.48,
    dog: 0.44,
    seal: 0.4,
    reindeer: 0.30,
    lion: 0.34,
    tiger: 0.34,
    zebra: 0.31,
    gazelle: 0.35,
    camel: 0.26,
    giraffe: 0.21,
    elephant: 0.21,
    snowman: 0.28,
    ninja: 0.34,
    person1: 0.34,
    person2: 0.34,
    person3: 0.34,
    person4: 0.34,
    person5: 0.34,
  };
  const mountCollectedAnimal = (species: AnimalKind, skipAnimation = false): number => {
    if (mountedPassengers.length >= 40) return mountedPassengers.length;
    const slot = computePassengerSlotTransform(mountedPassengers.length);
    const rig = buildCrossingAnimalRig(species);
    const sc = passengerScaleBySpecies[species] ?? 0.48;
    const targetYaw = Math.PI + (slot.zone === 'seat' ? slot.x * -0.18 : slot.x * -0.08);
    const entry: MountedPassengerEntry = {
      rig,
      baseScale: sc,
      targetX: slot.x,
      targetY: slot.y,
      targetZ: slot.z,
      targetYaw,
      zone: slot.zone,
      mountAnim: skipAnimation ? 1 : 0,
      startX: slot.x * 0.45,
      startY: 0.35,
      startZ: -0.45,
    };
    rig.root.scale.setScalar(sc);
    rig.root.position.set(
      skipAnimation ? slot.x : entry.startX,
      skipAnimation ? slot.y : entry.startY,
      skipAnimation ? slot.z : entry.startZ
    );
    rig.root.rotation.set(0, targetYaw, 0);
    passengerGroup.add(rig.root);
    mountedPassengers.push(entry);
    return mountedPassengers.length;
  };
  const clearCollectedAnimals = (): void => {
    for (const entry of mountedPassengers) {
      passengerGroup.remove(entry.rig.root);
      entry.rig.dispose();
    }
    mountedPassengers.length = 0;
  };

  // Side Battery Box
  const batteryBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.26, 0.36)), darkTireMat);
  batteryBox.position.set(-0.76, 0.56, -0.25);
  addOutline(batteryBox, 26, 0xfacc15, 0.35);
  bodyGroup.add(batteryBox);

  // Rear Passenger Cabin Body (Vivid Royal Blue with Bright Yellow Top Trim Band)
  const rearLowerBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.62, 1.48)), blueBodyMat);
  rearLowerBody.position.set(0, 0.72, 0.78);
  if (!isLightweight) rearLowerBody.castShadow = true;
  addOutline(rearLowerBody, 26, 0x0f172a, 0.42);
  bodyGroup.add(rearLowerBody);

  // Crisp Sunshine Yellow Side & Rear Belt Trim Band around top of cabin body
  const rearBeltGeo = track(new THREE.BoxGeometry(1.7, 0.09, 1.52));
  const rearBelt = new THREE.Mesh(rearBeltGeo, yellowAccentMat);
  rearBelt.position.set(0, 1.0, 0.78);
  bodyGroup.add(rearBelt);

  // Rear Royal Blue curved-style wheel arches
  const archGeo = track(new THREE.BoxGeometry(0.22, 0.44, 0.86));
  const archL = new THREE.Mesh(archGeo, blueBodyMat);
  archL.position.set(-0.84, 0.58, 1.02);
  addOutline(archL, 26, 0x0f172a, 0.35);
  const archR = new THREE.Mesh(archGeo, blueBodyMat);
  archR.position.set(0.84, 0.58, 1.02);
  addOutline(archR, 26, 0x0f172a, 0.35);
  bodyGroup.add(archL, archR);

  // Vivid Scarlet Red Passenger Bench Seat (matching attachment!)
  const benchBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.46, 0.22, 0.58)), seatRedMat);
  benchBase.position.set(0, 0.82, 0.96);
  const benchBack = new THREE.Mesh(track(new THREE.BoxGeometry(1.46, 0.54, 0.18)), seatRedMat);
  benchBack.position.set(0, 1.14, 1.24);
  benchBack.rotation.x = 0.14;
  addOutline(benchBack, 26, 0x7f1d1d, 0.4);
  bodyGroup.add(benchBase, benchBack);

  // Bright Silver Chrome Rear Bumper + Dual Tail Lights + Red/Yellow THAILAND Rear Plate
  const rearBumper = new THREE.Mesh(track(new THREE.BoxGeometry(1.74, 0.15, 0.14)), chromeMat);
  rearBumper.position.set(0, 0.44, 1.56);
  addOutline(rearBumper);
  const tailGeo = track(new THREE.BoxGeometry(0.18, 0.24, 0.08));
  const tailL = new THREE.Mesh(tailGeo, taillightRedMat);
  tailL.position.set(-0.62, 0.72, 1.54);
  const tailR = new THREE.Mesh(tailGeo, taillightRedMat);
  tailR.position.set(0.62, 0.72, 1.54);
  const rearBadge = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.76, 0.24, 0.05)),
    [seatRedMat, seatRedMat, seatRedMat, seatRedMat, plateMat, plateMat]
  );
  rearBadge.position.set(0, 0.72, 1.54);
  addOutline(rearBadge);
  bodyGroup.add(rearBumper, tailL, tailR, rearBadge);

  // Rear-Right Chrome Flagpole + Fluttering Country Flag (4:3 ratio)
  const flagGroup = new THREE.Group();
  flagGroup.position.set(0.84, 0.98, 1.48);
  flagGroup.rotation.z = -0.18;
  flagGroup.rotation.x = 0.12;
  const flagPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.025, 1.02, 8)), chromeMat);
  flagPole.position.set(0, 0.49, 0);
  const flagGeo = track(new THREE.PlaneGeometry(0.64, 0.48));
  flagGeo.translate(0.32, 0, 0);
  const thaiFlag = new THREE.Mesh(flagGeo, flagMat);
  thaiFlag.position.set(0, 0.78, 0);
  flagGroup.add(flagPole, thaiFlag);
  bodyGroup.add(flagGroup);

  // Bright Chrome/Yellow Side Guardrails & Roof Pillars (grouped so POV hides everything cleanly)
  const cageRailsGroup = new THREE.Group();
  const railPostGeo = track(new THREE.CylinderGeometry(0.028, 0.028, 1.08, 8));
  const postCoords: Array<[number, number]> = [
    [-0.78, 0.08],
    [0.78, 0.08],
    [-0.78, 1.44],
    [0.78, 1.44],
  ];
  for (const [px, pz] of postCoords) {
    const post = new THREE.Mesh(railPostGeo, chromeMat);
    post.position.set(px, 1.56, pz);
    cageRailsGroup.add(post);
  }
  const sideRailGeo = track(new THREE.CylinderGeometry(0.026, 0.026, 1.36, 8));
  sideRailGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.78, 0.78]) {
    const rTop = new THREE.Mesh(sideRailGeo, chromeMat);
    rTop.position.set(sx, 1.32, 0.76);
    const rMid = new THREE.Mesh(sideRailGeo, chromeMat);
    rMid.position.set(sx, 1.14, 0.76);
    cageRailsGroup.add(rTop, rMid);
  }
  bodyGroup.add(cageRailsGroup);

  // Curved Sleek Jet-Black Canopy + Bright White Roof Box with RED TAXI Sign
  const canopyGeo = track(
    new THREE.CylinderGeometry(0.92, 0.92, 2.58, 18, 1, true, Math.PI * 0.64, Math.PI * 0.72)
  );
  canopyGeo.rotateX(Math.PI / 2);
  const canopyMesh = new THREE.Mesh(canopyGeo, roofMat);
  canopyMesh.position.set(0, 1.66, 0.22);
  canopyMesh.scale.set(0.94, 0.72, 1);
  if (!isLightweight) canopyMesh.castShadow = true;
  addOutline(canopyMesh, 35, 0xe2e8f0, 0.45);
  bodyGroup.add(canopyMesh);

  // Roof front White TAXI Sign with bold RED lettering
  const taxiBox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.56, 0.18, 0.24)),
    [whiteBoxMat, whiteBoxMat, whiteBoxMat, whiteBoxMat, taxiMat, taxiMat]
  );
  taxiBox.position.set(0, 2.38, -0.82);
  addOutline(taxiBox);
  bodyGroup.add(taxiBox);

  // Twin Chrome Rally Exhaust Pipes + Animated Nitro Flame Cones
  const pipeGeo = track(new THREE.CylinderGeometry(0.055, 0.065, 0.34, 8));
  pipeGeo.rotateX(Math.PI / 2);
  const pipeL = new THREE.Mesh(pipeGeo, chromeMat);
  pipeL.position.set(-0.42, 0.32, 1.62);
  const pipeR = new THREE.Mesh(pipeGeo, chromeMat);
  pipeR.position.set(0.42, 0.32, 1.62);
  bodyGroup.add(pipeL, pipeR);

  const nitroFlames = new THREE.Group();
  nitroFlames.visible = false;
  const outerFlameGeo = track(new THREE.ConeGeometry(0.16, 1.15, 8));
  outerFlameGeo.rotateX(Math.PI / 2);
  outerFlameGeo.translate(0, 0, 0.58);
  const outerFlameMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff6b00,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const innerFlameGeo = track(new THREE.ConeGeometry(0.09, 0.72, 8));
  innerFlameGeo.rotateX(Math.PI / 2);
  innerFlameGeo.translate(0, 0, 0.36);
  const innerFlameMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  for (const fx of [-0.42, 0.42]) {
    const fOuter = new THREE.Mesh(outerFlameGeo, outerFlameMat);
    fOuter.position.set(fx, 0.32, 1.72);
    const fInner = new THREE.Mesh(innerFlameGeo, innerFlameMat);
    fInner.position.set(fx, 0.32, 1.72);
    nitroFlames.add(fOuter, fInner);
  }
  bodyGroup.add(nitroFlames);

  // Night / Rainy City Headlight SpotLight + Soft Volumetric Beam Cones
  const headlightSpot = new THREE.SpotLight(0xfff4cc, 0, 76, 0.58, 0.62, 1.1);
  headlightSpot.position.set(0, 1.05, -1.72);
  headlightSpot.target.position.set(0, 0.1, -22);
  if (!options?.disableSpotLight) {
    bodyGroup.add(headlightSpot);
    bodyGroup.add(headlightSpot.target);
  }

  const headlightCones = new THREE.Group();
  headlightCones.visible = false;
  const beamGeo = track(new THREE.ConeGeometry(1.85, 11.5, 14, 1, true));
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0, -5.75);
  const beamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const mainBeam = new THREE.Mesh(beamGeo, beamMat);
  mainBeam.position.set(0, 0.88, -1.75);
  mainBeam.rotation.x = 0.08;
  headlightCones.add(mainBeam);
  bodyGroup.add(headlightCones);

  // =========================================================================
  // GARAGE CUSTOMIZATION ACCESSORIES (Kratip, Dual Rear Speakers, Roof Siren, Caps)
  // =========================================================================

  // 1. กระติ๊บข้าวเหนียว (Hanging Sticky-Rice Basket above driver head)
  const kratipGroup = new THREE.Group();
  kratipGroup.position.set(0, 2.23, -0.58);
  kratipGroup.visible = false;

  const bambooBodyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6b655,
      roughness: 0.78,
      metalness: 0.02,
      flatShading: true,
    })
  );
  const bambooWeaveMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.85,
      flatShading: true,
    })
  );
  const cordMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.9,
    })
  );

  const kratipCord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 6)), cordMat);
  kratipCord.position.set(0, -0.05, 0);
  const kratipPivot = new THREE.Group();
  kratipPivot.position.set(0, -0.11, 0);

  const kratipLid = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.11, 0.165, 0.12, 12)),
    bambooBodyMat
  );
  kratipLid.position.y = -0.04;
  addOutline(kratipLid, 32, 0x451a03, 0.4);

  const kratipRim = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.172, 0.172, 0.032, 12)),
    bambooWeaveMat
  );
  kratipRim.position.y = -0.1;

  const kratipBarrel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.155, 0.14, 0.14, 12)),
    bambooBodyMat
  );
  kratipBarrel.position.y = -0.18;
  addOutline(kratipBarrel, 32, 0x451a03, 0.4);

  const kratipStand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.12, 0.145, 0.045, 10)),
    bambooWeaveMat
  );
  kratipStand.position.y = -0.265;

  kratipPivot.add(kratipLid, kratipRim, kratipBarrel, kratipStand);
  kratipGroup.add(kratipCord, kratipPivot);
  bodyGroup.add(kratipGroup);

  // 2. ลำโพง 2 ตัวท้ายรถ ซ้าย-ขวา (Dual Rear Speakers)
  const speakersGroup = new THREE.Group();
  speakersGroup.visible = false;

  const speakerBoxMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.46,
      metalness: 0.35,
    })
  );
  const speakerAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    })
  );
  const speakerConeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.45,
    })
  );

  const spkBoxGeo = track(new THREE.BoxGeometry(0.32, 0.46, 0.24));
  const spkWooferRingGeo = track(new THREE.TorusGeometry(0.105, 0.016, 8, 16));
  const spkWooferConeGeo = track(new THREE.CylinderGeometry(0.04, 0.1, 0.04, 14));
  spkWooferConeGeo.rotateX(Math.PI / 2);
  const spkTweeterGeo = track(new THREE.CylinderGeometry(0.045, 0.055, 0.03, 12));
  spkTweeterGeo.rotateX(Math.PI / 2);

  const speakerWoofers: THREE.Mesh[] = [];
  for (const sx of [-0.66, 0.66]) {
    const spk = new THREE.Group();
    spk.position.set(sx, 1.24, 1.54);
    spk.rotation.y = sx < 0 ? -0.14 : 0.14;

    const cab = new THREE.Mesh(spkBoxGeo, speakerBoxMat);
    addOutline(cab, 28, 0x38bdf8, 0.45);
    const wooferRing = new THREE.Mesh(spkWooferRingGeo, speakerAccentMat);
    wooferRing.position.set(0, -0.07, 0.125);
    const wooferCone = new THREE.Mesh(spkWooferConeGeo, speakerConeMat);
    wooferCone.position.set(0, -0.07, 0.12);
    const tweeter = new THREE.Mesh(spkTweeterGeo, speakerAccentMat);
    tweeter.position.set(0, 0.12, 0.122);

    spk.add(cab, wooferRing, wooferCone, tweeter);
    speakersGroup.add(spk);
    speakerWoofers.push(wooferCone);
  }
  bodyGroup.add(speakersGroup);

  // 3. ไฟฉุกเฉินบนหลังคารถฝั่งคนขับ (Emergency Roof Beacon)
  const sirenGroup = new THREE.Group();
  sirenGroup.position.set(0, 2.32, -0.32);
  sirenGroup.visible = false;

  const sirenBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.6,
    })
  );
  const sirenDomeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xff2b2b,
      emissive: 0xdc2626,
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.05,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.88,
    })
  );
  const sirenCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.1,
      roughness: 0.15,
    })
  );
  const sirenAuraMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const sirenBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.21, 0.07, 14)), sirenBaseMat);
  const sirenDome = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.125, 0.15, 0.2, 14)),
    sirenDomeMat
  );
  sirenDome.position.y = 0.13;
  const sirenCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.125, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    sirenDomeMat
  );
  sirenCap.position.y = 0.23;

  const sirenSpinner = new THREE.Group();
  sirenSpinner.position.y = 0.15;
  const sirenMirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.14, 0.18)), sirenCoreMat);
  sirenSpinner.add(sirenMirror);

  const sirenAuraRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.035, 8, 22)), sirenAuraMat);
  sirenAuraRing.rotation.x = Math.PI / 2;
  sirenAuraRing.position.y = 0.16;
  sirenAuraRing.visible = false;

  sirenGroup.add(sirenBase, sirenDome, sirenCap, sirenSpinner, sirenAuraRing);
  bodyGroup.add(sirenGroup);

  // Protective energy ring around the Tuk-Tuk when Emergency Beacon is activated
  const sirenShieldDomeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.18,
      wireframe: true,
    })
  );
  const sirenShieldAura = new THREE.Mesh(
    track(new THREE.SphereGeometry(2.15, 14, 10)),
    sirenShieldDomeMat
  );
  sirenShieldAura.scale.set(0.95, 0.8, 1.35);
  sirenShieldAura.position.set(0, 1.15, 0.1);
  sirenShieldAura.visible = false;
  bodyGroup.add(sirenShieldAura);

  // 4, 5, 6. หมวก Gap บนหัวคนขับ (Rainbow, Yellow, Black Baseball Caps)
  const capRainbowTex = track(
    (() => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext('2d')!;
      const bands = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7'];
      const bw = canvas.width / bands.length;
      bands.forEach((col, idx) => {
        ctx.fillStyle = col;
        ctx.fillRect(idx * bw, 0, bw + 3, canvas.height);
      });
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.anisotropy = Math.min(16, Math.max(1, maxAniso));
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      return tex;
    })()
  );

  const buildBaseballCap = (crownMat: THREE.Material, brimMat: THREE.Material, accentMat: THREE.Material) => {
    const cap = new THREE.Group();
    cap.position.set(0, 0.135, -0.02);
    cap.rotation.x = -0.08;

    const crown = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.245, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      crownMat
    );
    crown.scale.set(1.06, 0.72, 1.02);
    addOutline(crown, 34, 0x0f172a, 0.3);

    const buttonTop = new THREE.Mesh(track(new THREE.SphereGeometry(0.032, 8, 8)), accentMat);
    buttonTop.position.set(0, 0.175, 0);

    // Visor brim pointing forward (-Z in driver head space)
    const brimGeo = track(
      new THREE.CylinderGeometry(0.22, 0.24, 0.025, 14, 1, false, Math.PI * 0.68, Math.PI * 0.64)
    );
    const brim = new THREE.Mesh(brimGeo, brimMat);
    brim.position.set(0, 0.015, -0.14);
    brim.scale.set(1.02, 1, 1.25);
    brim.rotation.x = 0.12;

    cap.add(crown, buttonTop, brim);
    cap.visible = false;
    return cap;
  };

  const capRainbowCrownMat = track(
    new THREE.MeshStandardMaterial({
      map: capRainbowTex,
      color: 0xffffff,
      roughness: 0.45,
    })
  );
  const capRainbowBrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.42,
    })
  );
  const capYellowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.12,
      roughness: 0.42,
    })
  );
  const capBlackMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.48,
      metalness: 0.12,
    })
  );

  const capRainbowGroup = buildBaseballCap(capRainbowCrownMat, capRainbowBrimMat, whiteBoxMat);
  const capYellowGroup = buildBaseballCap(capYellowMat, capYellowMat, whiteBoxMat);
  const capBlackGroup = buildBaseballCap(capBlackMat, capBlackMat, yellowAccentMat);
  headGroup.add(capRainbowGroup, capYellowGroup, capBlackGroup);

  // 7, 8, 9, 10. แว่นตาคนขับแมวส้ม (4 styles mounted on cat driver's face)
  const buildDriverGlasses = (frameMat: THREE.Material, lensMat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(0, -0.015, -0.258);
    g.rotation.x = 0.05;

    const rimGeo = track(new THREE.BoxGeometry(0.102, 0.072, 0.02));
    const lensGeo = track(new THREE.BoxGeometry(0.088, 0.058, 0.024));
    const bridgeGeo = track(new THREE.BoxGeometry(0.044, 0.014, 0.016));
    const templeGeo = track(new THREE.BoxGeometry(0.012, 0.014, 0.21));

    const rimL = new THREE.Mesh(rimGeo, frameMat);
    rimL.position.set(-0.064, 0, 0.008);
    rimL.rotation.y = 0.16;
    const lensL = new THREE.Mesh(lensGeo, lensMat);
    lensL.position.set(-0.064, 0, 0.009);
    lensL.rotation.y = 0.16;

    const rimR = new THREE.Mesh(rimGeo, frameMat);
    rimR.position.set(0.064, 0, 0.008);
    rimR.rotation.y = -0.16;
    const lensR = new THREE.Mesh(lensGeo, lensMat);
    lensR.position.set(0.064, 0, 0.009);
    lensR.rotation.y = -0.16;

    const bridge = new THREE.Mesh(bridgeGeo, frameMat);
    bridge.position.set(0, 0.012, -0.002);

    const templeL = new THREE.Mesh(templeGeo, frameMat);
    templeL.position.set(-0.122, 0.01, 0.118);
    templeL.rotation.y = 0.18;
    const templeR = new THREE.Mesh(templeGeo, frameMat);
    templeR.position.set(0.122, 0.01, 0.118);
    templeR.rotation.y = -0.18;

    g.add(rimL, lensL, rimR, lensR, bridge, templeL, templeR);
    g.visible = false;
    return g;
  };

  const frameBlackMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.35 })
  );
  const frameBrownMat = track(
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.32, metalness: 0.15 })
  );
  const frameWhiteMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.1 })
  );
  const lensBlackMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x090d16,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 0.95,
      transparent: true,
      opacity: 0.92,
    })
  );
  const lensOrangeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.18,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 0.95,
      transparent: true,
      opacity: 0.84,
    })
  );
  const lensClearMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.05,
      metalness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.34,
    })
  );
  const lensBlueMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.14,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 0.95,
      transparent: true,
      opacity: 0.8,
    })
  );

  const glassesBlackGroup = buildDriverGlasses(frameBlackMat, lensBlackMat);
  const glassesOrangeGroup = buildDriverGlasses(frameBlackMat, lensOrangeMat);
  const glassesClearGroup = buildDriverGlasses(frameBrownMat, lensClearMat);
  const glassesBlueGroup = buildDriverGlasses(frameWhiteMat, lensBlueMat);
  headGroup.add(glassesBlackGroup, glassesOrangeGroup, glassesClearGroup, glassesBlueGroup);

  // 11. กระจกมองข้าง รถตุ๊กๆ (Left/Right Wing Mirrors mounted on windshield pillars)
  const sideMirrorsGroup = new THREE.Group();
  sideMirrorsGroup.visible = false;
  const mirrorHousingMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.45 })
  );
  const mirrorGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.14,
      roughness: 0.06,
      metalness: 0.95,
      clearcoat: 1.0,
    })
  );
  const stalkGeo = track(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 8));
  const mHousingGeo = track(new THREE.BoxGeometry(0.21, 0.13, 0.075));
  const mGlassGeo = track(new THREE.PlaneGeometry(0.175, 0.105));
  const mCapGeo = track(new THREE.BoxGeometry(0.18, 0.03, 0.06));

  for (const sx of [-1, 1] as const) {
    const mirrorAsm = new THREE.Group();
    mirrorAsm.position.set(sx * 0.65, 1.48, -0.95);

    const stalk = new THREE.Mesh(stalkGeo, chromeMat);
    stalk.position.set(sx * 0.1, 0.03, -0.01);
    stalk.rotation.z = sx * -1.24;

    const head = new THREE.Group();
    head.position.set(sx * 0.22, 0.06, -0.03);
    head.rotation.y = sx * -0.22;

    const housing = new THREE.Mesh(mHousingGeo, mirrorHousingMat);
    addOutline(housing, 28, 0x38bdf8, 0.45);
    const glass = new THREE.Mesh(mGlassGeo, mirrorGlassMat);
    glass.position.z = 0.039;
    const cap = new THREE.Mesh(mCapGeo, yellowAccentMat);
    cap.position.set(0, 0.065, -0.004);

    head.add(housing, glass, cap);
    mirrorAsm.add(stalk, head);
    sideMirrorsGroup.add(mirrorAsm);
  }
  bodyGroup.add(sideMirrorsGroup);

  // 12. ถัง NITRO ข้างหลังทางซ้ายของรถ (Rear-Left Nitro Tank with valve, gauge & feed hose)
  const nitroTankGroup = new THREE.Group();
  nitroTankGroup.position.set(-0.92, 0.98, 1.36);
  nitroTankGroup.rotation.x = 0.14;
  nitroTankGroup.visible = false;

  const nitroBottleMat = track(
    isLightweight
      ? new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          emissive: 0x0369a1,
          emissiveIntensity: 0.25,
          roughness: 0.22,
          metalness: 0.7,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x0284c7,
          emissive: 0x0369a1,
          emissiveIntensity: 0.25,
          roughness: 0.18,
          metalness: 0.72,
          clearcoat: 0.9,
          clearcoatRoughness: 0.12,
        })
  );
  const nitroStripeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 0.55,
      roughness: 0.28,
      metalness: 0.3,
    })
  );
  const nitroTankCyl = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.12, 0.12, 0.44, 16)),
    nitroBottleMat
  );
  addOutline(nitroTankCyl, 28, 0x0f172a, 0.45);
  const nitroTankTop = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    nitroBottleMat
  );
  nitroTankTop.position.y = 0.22;
  const nitroTankBottom = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.12, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)),
    nitroBottleMat
  );
  nitroTankBottom.position.y = -0.22;
  const nitroBand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.124, 0.124, 0.1, 16)),
    nitroStripeMat
  );
  nitroBand.position.y = 0.08;
  const nitroClampGeo = track(new THREE.TorusGeometry(0.126, 0.015, 8, 18));
  nitroClampGeo.rotateX(Math.PI / 2);
  const nitroClampTop = new THREE.Mesh(nitroClampGeo, chromeMat);
  nitroClampTop.position.y = 0.16;
  const nitroClampBot = new THREE.Mesh(nitroClampGeo, chromeMat);
  nitroClampBot.position.y = -0.14;
  const nitroBracketArm = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.16, 0.34, 0.05)),
    chromeMat
  );
  nitroBracketArm.position.set(0.11, 0.02, 0.03);
  const nitroValveStem = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.032, 0.038, 0.08, 10)),
    goldAmuletMat
  );
  nitroValveStem.position.y = 0.36;
  const nitroValveWheel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10)),
    seatRedMat
  );
  nitroValveWheel.position.y = 0.41;
  const nitroGauge = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.038, 0.038, 0.028, 12)).rotateX(Math.PI / 2),
    whiteBoxMat
  );
  nitroGauge.position.set(-0.04, 0.35, 0.06);
  const nitroHoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.34, 0),
    new THREE.Vector3(0.09, 0.24, 0.14),
    new THREE.Vector3(0.22, -0.15, 0.2),
    new THREE.Vector3(0.45, -0.58, 0.22),
  ]);
  const nitroHose = new THREE.Mesh(
    track(new THREE.TubeGeometry(nitroHoseCurve, 14, 0.018, 6, false)),
    rackMetalMat
  );
  nitroTankGroup.add(
    nitroTankCyl,
    nitroTankTop,
    nitroTankBottom,
    nitroBand,
    nitroClampTop,
    nitroClampBot,
    nitroBracketArm,
    nitroValveStem,
    nitroValveWheel,
    nitroGauge,
    nitroHose
  );
  bodyGroup.add(nitroTankGroup);

  // 13. ตุ๊กตาพลาสติกติดท้ายรถ เหนือป้ายทะเบียน (Up to 3 white molded plastic dolls in a horizontal row)
  const rearDollsGroup = new THREE.Group();
  rearDollsGroup.visible = false;

  const dollSashTex = track(createPlasticDollSashTexture(maxAniso));
  const dollPlasticMat = track(
    isLightweight
      ? new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          roughness: 0.25,
          metalness: 0.04,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          roughness: 0.19,
          metalness: 0.04,
          clearcoat: 0.84,
          clearcoatRoughness: 0.12,
        })
  );
  const dollEyeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.16,
      metalness: 0.08,
    })
  );
  const dollSashMat = track(
    new THREE.MeshStandardMaterial({
      map: dollSashTex,
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.08,
    })
  );

  // Chrome rear mounting bar + end struts between the dual rear speakers, above THAILAND plate
  const dollBarGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 0.92, 10));
  dollBarGeo.rotateZ(Math.PI / 2);
  const dollBar = new THREE.Mesh(dollBarGeo, chromeMat);
  dollBar.position.set(0, 1.035, 1.55);
  const dollStrutGeo = track(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 8));
  dollStrutGeo.rotateX(Math.PI / 2);
  const dollStrutL = new THREE.Mesh(dollStrutGeo, chromeMat);
  dollStrutL.position.set(-0.42, 1.035, 1.50);
  const dollStrutR = new THREE.Mesh(dollStrutGeo, chromeMat);
  dollStrutR.position.set(0.42, 1.035, 1.50);
  rearDollsGroup.add(dollBar, dollStrutL, dollStrutR);

  // Shared geometries for molded plastic doll figurine (each ~0.46m tall, seated at bar height)
  const dollHeadDomeGeo = track(new THREE.SphereGeometry(0.043, 14, 10));
  const dollCheekRingGeo = track(new THREE.SphereGeometry(0.056, 14, 10));
  const dollNeckGeo = track(new THREE.CylinderGeometry(0.042, 0.048, 0.022, 12));
  const dollEyeGeo = track(new THREE.SphereGeometry(0.0085, 8, 8));
  const dollTorsoRingGeo = track(new THREE.SphereGeometry(0.072, 16, 12));
  const dollSashGeo = track(new THREE.CylinderGeometry(0.078, 0.078, 0.032, 20, 1, true));
  dollSashGeo.rotateY(Math.PI);
  const dollLimbSegGeo = track(new THREE.SphereGeometry(0.033, 12, 10));
  const dollHandGeo = track(new THREE.SphereGeometry(0.024, 10, 8));
  const dollThighSegGeo = track(new THREE.SphereGeometry(0.038, 12, 10));
  const dollCalfSegGeo = track(new THREE.SphereGeometry(0.034, 12, 10));
  const dollBootAnkleGeo = track(new THREE.CylinderGeometry(0.024, 0.028, 0.042, 10));
  const dollBootSoleGeo = track(new THREE.BoxGeometry(0.046, 0.032, 0.074));
  const dollBootToeGeo = track(new THREE.SphereGeometry(0.023, 10, 8));
  const dollClampGeo = track(new THREE.BoxGeometry(0.034, 0.046, 0.046));

  const buildPlasticDoll = (): THREE.Group => {
    const doll = new THREE.Group();
    doll.position.set(0, 1.055, 1.565);

    // Chrome clamp around bar under doll seat
    const clamp = new THREE.Mesh(dollClampGeo, chromeMat);
    clamp.position.set(0, -0.022, -0.015);
    doll.add(clamp);

    // Head + cheeks + neck + iconic black oval eyes
    const headDome = new THREE.Mesh(dollHeadDomeGeo, dollPlasticMat);
    headDome.position.set(0, 0.258, 0.002);
    headDome.scale.set(0.96, 1.08, 0.92);
    addOutline(headDome, 34, 0x94a3b8, 0.35);

    const cheekRing = new THREE.Mesh(dollCheekRingGeo, dollPlasticMat);
    cheekRing.position.set(0, 0.224, 0.004);
    cheekRing.scale.set(1.06, 0.68, 0.96);

    const neck = new THREE.Mesh(dollNeckGeo, dollPlasticMat);
    neck.position.set(0, 0.194, 0);

    for (const ex of [-0.015, 0.015]) {
      const eye = new THREE.Mesh(dollEyeGeo, dollEyeMat);
      eye.position.set(ex, 0.248, 0.039);
      eye.scale.set(0.85, 1.48, 0.55);
      doll.add(eye);
    }
    doll.add(headDome, cheekRing, neck);

    // Plump 3-ring molded torso
    const torsoSpecs: Array<[number, number, number, number]> = [
      [0.16, 1.24, 0.58, 0.92],
      [0.105, 1.2, 0.58, 0.94],
      [0.05, 1.18, 0.56, 0.94],
    ];
    for (const [ty, sx, sy, sz] of torsoSpecs) {
      const ring = new THREE.Mesh(dollTorsoRingGeo, dollPlasticMat);
      ring.position.set(0, ty, 0.004);
      ring.scale.set(sx, sy, sz);
      addOutline(ring, 36, 0x94a3b8, 0.32);
      doll.add(ring);
    }

    // Diagonal Royal-Blue Sash wrapped across chest
    const sash = new THREE.Mesh(dollSashGeo, dollSashMat);
    sash.position.set(0, 0.118, 0.005);
    sash.rotation.set(0.06, 0, -0.58);
    sash.scale.set(1.16, 1, 0.96);
    doll.add(sash);

    // Plump segmented arms with hands resting neatly on knees
    for (const side of [-1, 1] as const) {
      const armCoords: Array<[number, number, number, number]> = [
        [side * 0.086, 0.154, 0.008, 1.05],
        [side * 0.102, 0.114, 0.028, 0.98],
        [side * 0.092, 0.074, 0.062, 0.92],
      ];
      for (const [ax, ay, az, sc] of armCoords) {
        const seg = new THREE.Mesh(dollLimbSegGeo, dollPlasticMat);
        seg.position.set(ax, ay, az);
        seg.scale.set(sc * 1.04, sc * 0.88, sc * 0.98);
        doll.add(seg);
      }
      const hand = new THREE.Mesh(dollHandGeo, dollPlasticMat);
      hand.position.set(side * 0.066, 0.048, 0.102);
      hand.scale.set(1.1, 0.68, 1.25);
      hand.rotation.set(0.32, side * -0.25, 0);
      doll.add(hand);

      // Seated thighs extending forward + knees + hanging calves + rounded boots
      const thigh1 = new THREE.Mesh(dollThighSegGeo, dollPlasticMat);
      thigh1.position.set(side * 0.048, 0.016, 0.056);
      thigh1.scale.set(1.06, 0.86, 1.08);

      const thigh2 = new THREE.Mesh(dollThighSegGeo, dollPlasticMat);
      thigh2.position.set(side * 0.052, 0.012, 0.098);
      thigh2.scale.set(1.02, 0.84, 1.04);

      const knee = new THREE.Mesh(dollCalfSegGeo, dollPlasticMat);
      knee.position.set(side * 0.054, 0.002, 0.124);
      knee.scale.set(0.98, 0.92, 0.96);

      const calf1 = new THREE.Mesh(dollCalfSegGeo, dollPlasticMat);
      calf1.position.set(side * 0.054, -0.046, 0.122);
      calf1.scale.set(0.96, 0.86, 0.96);

      const calf2 = new THREE.Mesh(dollCalfSegGeo, dollPlasticMat);
      calf2.position.set(side * 0.054, -0.088, 0.118);
      calf2.scale.set(0.9, 0.84, 0.9);

      const bootAnkle = new THREE.Mesh(dollBootAnkleGeo, dollPlasticMat);
      bootAnkle.position.set(side * 0.054, -0.126, 0.118);

      const bootSole = new THREE.Mesh(dollBootSoleGeo, dollPlasticMat);
      bootSole.position.set(side * 0.054, -0.154, 0.136);
      addOutline(bootSole, 30, 0x94a3b8, 0.28);

      const bootToe = new THREE.Mesh(dollBootToeGeo, dollPlasticMat);
      bootToe.position.set(side * 0.054, -0.15, 0.168);
      bootToe.scale.set(0.96, 0.72, 1.05);

      doll.add(thigh1, thigh2, knee, calf1, calf2, bootAnkle, bootSole, bootToe);
    }

    return doll;
  };

  const rearDollSlots: THREE.Group[] = [
    buildPlasticDoll(),
    buildPlasticDoll(),
    buildPlasticDoll(),
  ];
  for (const d of rearDollSlots) {
    d.visible = false;
    rearDollsGroup.add(d);
  }
  bodyGroup.add(rearDollsGroup);

  let currentLoadout: EquippedLoadout = { ...DEFAULT_EQUIPPED_LOADOUT };
  let currentPaintConfig: TukTukPaintConfig = { ...initialPaint };
  let isFirstPersonView = false;

  const povHiddenNodes: THREE.Object3D[] = [
    frontWheelGroup,
    rearL.group,
    rearR.group,
    floorMesh,
    skirtL,
    skirtR,
    cowling,
    sideApronL,
    sideApronR,
    nose,
    headChrome,
    headLens,
    sideLampL,
    sideLampR,
    frontPlate,
    pillarL,
    pillarR,
    windshield,
    dashBar,
    handleBar,
    driverSeat,
    driverBack,
    driverCatGroup,
    passengerGroup,
    batteryBox,
    rearLowerBody,
    rearBelt,
    archL,
    archR,
    benchBase,
    benchBack,
    rearBumper,
    tailL,
    tailR,
    rearBadge,
    flagGroup,
    cageRailsGroup,
    canopyMesh,
    taxiBox,
    pipeL,
    pipeR,
    contactShadow,
    underglowGroup,
    rearDollsGroup,
  ];

  const setEquippedLoadout = (loadout: EquippedLoadout = DEFAULT_EQUIPPED_LOADOUT) => {
    currentLoadout = { ...loadout };
    kratipGroup.visible = loadout.kratip && !isFirstPersonView;
    speakersGroup.visible = loadout.speakers && !isFirstPersonView;
    sirenGroup.visible = loadout.siren && !isFirstPersonView;
    amuletGroup.visible = loadout.amulet && !isFirstPersonView;
    sideMirrorsGroup.visible = loadout.sideMirrors && !isFirstPersonView;
    nitroTankGroup.visible = loadout.nitro && !isFirstPersonView;
    const activeDolls = isFirstPersonView
      ? 0
      : Math.max(0, Math.min(3, Math.floor(loadout.dollCount || 0)));
    rearDollsGroup.visible = activeDolls > 0;
    const slotLayouts: Record<number, number[]> = {
      0: [],
      1: [0],
      2: [-0.145, 0.145],
      3: [-0.285, 0, 0.285],
    };
    const xs = slotLayouts[activeDolls] ?? [];
    for (let i = 0; i < rearDollSlots.length; i++) {
      const slot = rearDollSlots[i];
      if (i < activeDolls) {
        slot.visible = true;
        slot.position.x = xs[i] ?? 0;
      } else {
        slot.visible = false;
      }
    }
    capRainbowGroup.visible = loadout.cap === 'cap_rainbow' && !isFirstPersonView;
    capYellowGroup.visible = loadout.cap === 'cap_yellow' && !isFirstPersonView;
    capBlackGroup.visible = loadout.cap === 'cap_black' && !isFirstPersonView;
    glassesBlackGroup.visible = loadout.glasses === 'glasses_black' && !isFirstPersonView;
    glassesOrangeGroup.visible = loadout.glasses === 'glasses_orange' && !isFirstPersonView;
    glassesClearGroup.visible = loadout.glasses === 'glasses_clear' && !isFirstPersonView;
    glassesBlueGroup.visible = loadout.glasses === 'glasses_blue' && !isFirstPersonView;
  };

  const setFirstPersonView = (enabled: boolean) => {
    if (isFirstPersonView === enabled && povHiddenNodes[0]?.visible === !enabled) {
      return;
    }
    isFirstPersonView = enabled;
    for (const node of povHiddenNodes) {
      node.visible = !enabled;
    }
    underglowGroup.visible = currentPaintConfig.underglow > 0 && !enabled;
    setEquippedLoadout(currentLoadout);
  };

  const setBombCount = (count: number) => {
    const cleanCount = Math.max(0, Math.min(10, Math.floor(count)));
    bombRackGroup.visible = cleanCount > 0;
    bombVisualSlots[0].visible = cleanCount >= 1;
    bombVisualSlots[1].visible = cleanCount >= 2;
    bombVisualSlots[2].visible = cleanCount >= 5;
  };

  const updateAccessoriesAnimation = (
    timeSec: number,
    speedMs: number,
    sirenActive: boolean,
    dt = 0.016
  ) => {
    if (kratipGroup.visible) {
      const swayAmp = 0.05 + Math.min(0.14, speedMs * 0.0025);
      kratipPivot.rotation.z = Math.sin(timeSec * 4.4) * swayAmp;
      kratipPivot.rotation.x = Math.cos(timeSec * 3.1) * swayAmp * 0.6;
    }

    if (speakersGroup.visible) {
      const beat = 1 + Math.abs(Math.sin(timeSec * 14.0)) * 0.18;
      for (const cone of speakerWoofers) {
        cone.scale.set(beat, 1, beat);
      }
    }

    if (amuletGroup.visible) {
      amuletPendant.rotation.z = Math.sin(timeSec * 4.2) * 0.09;
      goldAmuletMat.emissiveIntensity = 0.28 + Math.abs(Math.sin(timeSec * 3.0)) * 0.25;
    }

    if (bombRackGroup.visible) {
      bombEmberMat.emissiveIntensity = 1.15 + Math.abs(Math.sin(timeSec * 19.0)) * 0.85;
    }

    if (rearDollsGroup.visible) {
      const vibAmp = speedMs > 1 ? Math.min(0.032, speedMs * 0.00075) : 0.008;
      for (let i = 0; i < rearDollSlots.length; i++) {
        const d = rearDollSlots[i];
        if (!d.visible) continue;
        d.rotation.x = Math.sin(timeSec * 7.5 + i * 1.1) * vibAmp;
        d.rotation.z = Math.cos(timeSec * 5.8 + i * 0.8) * vibAmp * 0.65;
      }
    }

    // Animate bounce-up mount arc + gentle riding bob for collected animals
    for (let i = 0; i < mountedPassengers.length; i++) {
      const entry = mountedPassengers[i];
      if (entry.mountAnim < 1) {
        entry.mountAnim = Math.min(1, entry.mountAnim + Math.max(0.005, dt) / 0.56);
        const t = entry.mountAnim;
        const ease = 1 - Math.pow(1 - t, 3);
        const arcPeak = entry.zone === 'roof' ? 1.55 : 0.92;
        const px = entry.startX + (entry.targetX - entry.startX) * ease;
        const py =
          entry.startY + (entry.targetY - entry.startY) * ease + Math.sin(t * Math.PI) * arcPeak;
        const pz = entry.startZ + (entry.targetZ - entry.startZ) * ease;
        entry.rig.root.position.set(px, py, pz);
        entry.rig.root.rotation.x = Math.sin(t * Math.PI) * -0.4;
        if (t < 0.72) {
          entry.rig.root.scale.set(
            entry.baseScale * 0.94,
            entry.baseScale * 1.12,
            entry.baseScale * 0.94
          );
        } else {
          const settle = (t - 0.72) / 0.28;
          const squash = Math.sin(settle * Math.PI) * 0.18;
          entry.rig.root.scale.set(
            entry.baseScale * (1 + squash * 0.75),
            entry.baseScale * (1 - squash),
            entry.baseScale * (1 + squash * 0.75)
          );
        }
      } else {
        const bob = Math.sin(timeSec * 5.2 + i * 0.75) * 0.022;
        entry.rig.root.position.set(entry.targetX, entry.targetY + bob, entry.targetZ);
        entry.rig.root.rotation.x = 0;
        entry.rig.root.scale.setScalar(entry.baseScale);
      }
    }

    if (sirenGroup.visible) {
      if (sirenActive) {
        sirenSpinner.rotation.y = timeSec * 18.0;
        const strobe = Math.sin(timeSec * 22.0) > 0;
        sirenDomeMat.color.setHex(strobe ? 0xff2b2b : 0x38bdf8);
        sirenDomeMat.emissive.setHex(strobe ? 0xef4444 : 0x0ea5e9);
        sirenDomeMat.emissiveIntensity = 2.0;
        sirenAuraRing.visible = true;
        sirenAuraRing.scale.setScalar(1 + Math.sin(timeSec * 14.0) * 0.18);
        sirenShieldAura.visible = true;
        sirenShieldAura.rotation.y = timeSec * 1.8;
        sirenShieldDomeMat.opacity = 0.14 + Math.abs(Math.sin(timeSec * 8.0)) * 0.12;
      } else {
        sirenSpinner.rotation.y = timeSec * 2.4;
        sirenDomeMat.color.setHex(0xff2b2b);
        sirenDomeMat.emissive.setHex(0xdc2626);
        sirenDomeMat.emissiveIntensity = 0.45;
        sirenAuraRing.visible = false;
        sirenShieldAura.visible = false;
      }
    } else {
      sirenShieldAura.visible = false;
    }
  };

  const setBodyColor = (colorHex: number) => {
    blueBodyMat.color.setHex(colorHex);
    blueBodyMat.emissive.setHex(colorHex).multiplyScalar(0.32);
  };

  const setPaintConfig = (rawConfig: TukTukPaintConfig) => {
    const clean = sanitizePaintConfig(rawConfig);
    currentPaintConfig = clean;
    setBodyColor(clean.body);
    roofMat.color.setHex(clean.roof);
    yellowAccentMat.color.setHex(clean.trim);
    yellowAccentMat.emissive.setHex(clean.trim).multiplyScalar(0.65);
    seatRedMat.color.setHex(clean.seat);
    seatRedMat.emissive.setHex(clean.seat).multiplyScalar(0.55);
    silverRimMat.color.setHex(clean.wheels);
    if (clean.underglow > 0) {
      underglowBarMat.color.setHex(clean.underglow);
      underglowHaloMat.color.setHex(clean.underglow);
      underglowGroup.visible = !isFirstPersonView;
    } else {
      underglowGroup.visible = false;
    }
  };

  // Lift front wheel cleanly around rear axle pivot (y=0.38, z=1.02) during Nitro Tank wheelie
  const setWheelieFactor = (factor: number) => {
    const f = Math.max(0, Math.min(1, factor));
    if (f <= 0.0005) {
      bodyGroup.rotation.x = 0;
      bodyGroup.position.set(0, 0, 0);
      return;
    }
    const theta = f * 0.21;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    bodyGroup.rotation.x = theta;
    bodyGroup.position.set(
      0,
      0.38 * (1 - cosT) + 1.02 * sinT,
      1.02 * (1 - cosT) - 0.38 * sinT
    );
  };

  return {
    root,
    bodyGroup,
    frontWheelGroup,
    frontWheelSpin: frontWheelObj.tire,
    rearLeftWheel: rearL.group,
    rearRightWheel: rearR.group,
    handleBar,
    driverGroup: driverCatGroup,
    driverHead: headGroup,
    driverArmL,
    driverArmR,
    driverSmile,
    driverTail,
    passengerGroup,
    mountCollectedAnimal,
    clearCollectedAnimals,
    setEquippedLoadout,
    setBombCount,
    setBodyColor,
    setPaintConfig,
    setWheelieFactor,
    setFirstPersonView,
    updateAccessoriesAnimation,
    thaiFlag,
    flagTexture: flagTex,
    contactShadow,
    nitroFlames,
    taillightMat: taillightRedMat,
    headlightSpot,
    headlightCones,
    dispose: () => {
      clearCollectedAnimals();
      disposables.forEach((d) => d.dispose());
    },
  };
}
