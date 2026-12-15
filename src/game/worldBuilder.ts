import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildGarageEnvironment, type GarageEnvironment } from './garageModel';
import {
  buildOverheadNameplate,
  buildTukTukModel,
  type OverheadNameplateRig,
  type TukTukRig,
} from './tukTukModel';
import {
  MAX_MOUNTED_PASSENGERS,
  sanitizeMountedPassengers,
  type MultiplayerRacerRenderState,
} from './multiplayerTypes';
import {
  createRoadTextures,
  createGrassTexture,
  createSavannaGrassTexture,
  createBeachSandTexture,
  createOceanWaterTexture,
  createChevronSignTexture,
  createBarrierStripeTexture,
  createContactShadowTexture,
  createGateBannerTexture,
  createFinishBannerTexture,
  createCoinTexture,
  createSunGlowTexture,
  createSunRaysTexture,
  createLensFlareTexture,
  createSunbeamShaftTexture,
  createStarSpriteTexture,
  createEmberTexture,
  createSnowEarthTexture,
  createCityBuildingTexture,
  updateFlagTextureFromCountryCode,
} from './textures';
import {
  buildBirdRig,
  buildCrossingAnimalRig,
  buildMarineAnimalRig,
  buildSavannaAnimalRig,
  type BirdRig,
  type CrossingAnimalRig,
  type MarineAnimalRig,
  type SavannaAnimalKind,
  type SavannaAnimalRig,
} from './wildlifeModels';
import {
  createVillageAssetBank,
  createVillagePedestrians,
  stepVillagePedestrians,
  type PedestrianAgent,
  type VillageStructureSlot,
} from './villageModels';
import {
  ROAD_HALF_WIDTH,
  GATE_INTERVAL_METERS,
  createInitialTukTukState,
  stepTukTukPhysics,
  resolveEntityCollisions,
  stepCrossingAnimals,
  reviveFromAmulet,
  resolveBombDetonation,
  activateSlowMotion,
  computeGearAndRpm,
  getDifficultyForDistance,
  pickRandomTimeOfDay,
  roadCenterX,
  roadCenterSlopeX,
  roadElevationY,
  roadElevationSlopeY,
  dampValue,
} from './trackMath';
import { readActiveGamepadDriveInput, readNavigatorGamepads } from './gamepad';
import { gameAudio } from './audio';
import {
  DEFAULT_EQUIPPED_LOADOUT,
  DEFAULT_PAINT_CONFIG,
  sanitizePaintConfig,
  type EquippedLoadout,
  type TukTukPaintConfig,
} from './garageItems';
import {
  createStageDecorBank,
  type StageDecorBank,
} from './stageDecorModels';
import {
  STAGE_TARGET_METERS,
  type AnimalKind,
  type CameraViewMode,
  type CrossingAnimal,
  type GamePhase,
  type GraphicsQuality,
  type HudSnapshot,
  type InputState,
  type ObstacleKind,
  type PickupKind,
  type RunSummary,
  type StageNumber,
  type TimeOfDay,
  type TrackEntity,
  type TukTukState,
} from './types';

export interface MultiplayerTelemetryPayload {
  stageZ: number;
  laneOffset: number;
  yawAngle: number;
  rollAngle: number;
  speed: number;
  isDrifting: boolean;
  boostActive: boolean;
  stageScore: number;
  stageTime: number;
  mountedPassengers?: AnimalKind[];
}

export interface MultiplayerStageStartOptions {
  stage: StageNumber;
  carryScore?: number;
  carryCoins?: number;
  initialLaneOffset: number;
  skipCountdown?: boolean;
  playerName: string;
  countryCode: string;
  accentColorHex: number;
  bombCount: number;
  immortalMode?: boolean;
  initialMountedPassengers?: AnimalKind[];
}

export interface RallyEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
  onStageClear: (summary: RunSummary) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onCoinsGained?: (deltaCoins: number) => void;
  onBombConsumed?: (remainingBombs: number) => void;
  onMultiplayerTelemetry?: (telemetry: MultiplayerTelemetryPayload) => void;
}

export interface RallyEngineController {
  startNewRun: (
    skipCountdown?: boolean,
    initialStage?: StageNumber,
    initialBombCount?: number
  ) => void;
  startMultiplayerStage: (opts: MultiplayerStageStartOptions) => void;
  syncRemoteRacers: (racers: MultiplayerRacerRenderState[]) => void;
  setLocalRacerBadge: (
    name: string | null,
    options?: { countryCode?: string; accentHex?: number; rank?: number }
  ) => void;
  clearMultiplayerMode: () => void;
  advanceToNextStage: () => void;
  reviveCurrentStageWithAmulet: () => void;
  returnToTitle: () => void;
  setPhase: (phase: GamePhase) => void;
  setCountryFlag: (countryCode: string) => void;
  setEquippedLoadout: (loadout: EquippedLoadout) => void;
  setPaintConfig: (config: TukTukPaintConfig) => void;
  setBombCount: (count: number) => void;
  setGarageViewMode: (mode: 'front45' | 'rear') => void;
  rotateGarageCamera: (deltaYaw: number) => void;
  resetGarageCamera: () => void;
  triggerSiren: () => void;
  triggerBomb: () => void;
  triggerSlowMo: () => void;
  triggerNitro: () => void;
  setTouchInput: (partial: Partial<InputState>) => void;
  setPointerSteer: (steer: number | null) => void;
  startMultiplayerWinnerCelebration: (winner: {
    racerId: string;
    isLocal: boolean;
    name: string;
    colorHex?: number;
    countryCode?: string;
    mountedPassengers?: AnimalKind[];
  }) => void;
  stopMultiplayerWinnerCelebration: () => void;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  setCameraView: (mode: CameraViewMode) => void;
  toggleCameraView: () => CameraViewMode;
  dispose: () => void;
}

const SEG_COUNT = 74;
const SEG_STEP = 3.0;
const SEG_BEHIND = 8; // 8 * 3m = 24m behind Tuk-Tuk

const PINE_POOL_COUNT = 110;
const PUFF_TREE_POOL_COUNT = 54;
const ACACIA_POOL_COUNT = 54;
const PALM_POOL_COUNT = 44;
const MARINE_ANIMAL_COUNT = 10;
const ROCK_POOL_COUNT = 48;
const SHRUB_POOL_COUNT = 72;
const FENCE_POST_POOL_COUNT = 96;
const STREET_LAMP_POOL_COUNT = 28;
const CACTUS_POOL_COUNT = 64;
const CITY_POOL_COUNT = 44;
const SNOW_POOL_COUNT = 300;
const RAIN_POOL_COUNT = 460;
const WIND_SAND_COUNT = 160;
const WIND_LEAF_COUNT = 240;
const SAVANNA_TUFT_POOL_COUNT = 220;
const SAVANNA_WILDLIFE_COUNT = 24;
const VILLAGE_HOUSE_1F_COUNT = 20;
const VILLAGE_HOUSE_2F_COUNT = 12;
const VILLAGE_TOWN_BLDG_COUNT = 6;
const VILLAGE_PEDESTRIAN_COUNT = 22;
const WINDMILL_COUNT = 3;
const SKID_POOL_COUNT = 180;
const DUST_POOL_COUNT = 64;
const BURST_POOL_COUNT = 72;
const SPEED_STREAK_COUNT = 48;
const BOMB_POOL_COUNT = 4;

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  scale: number;
  colorHex: number;
}

interface SkidSlot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  age: number;
  active: boolean;
}

export function createRallyWorld(
  container: HTMLElement,
  callbacksRef: { current: RallyEngineCallbacks }
): RallyEngineController {
  const isSoftwareGl = (() => {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  })();

  const width = Math.max(320, container.clientWidth || window.innerWidth);
  const height = Math.max(240, container.clientHeight || window.innerHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(Math.max(1.25, window.devicePixelRatio || 1), 2.0)
  );
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const onContextLost = (e: Event) => {
    e.preventDefault();
  };
  const onContextRestored = () => {
    renderer.render(scene, camera);
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  const skyHorizonColor = new THREE.Color(0xbce2ff);
  scene.background = skyHorizonColor;
  scene.fog = new THREE.Fog(0xbce2ff, 95, 228);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.46;
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(56, width / height, 0.25, 275);
  camera.position.set(5, 3.6, 6);

  // 3-Point Cinematic Golden-Hour Lighting (calibrated for rich low-poly facet contrast)
  const hemiLight = new THREE.HemisphereLight(0x80cbff, 0x2f6018, 0.58);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe5a3, 2.08);
  sunLight.position.set(32, 30, -24);
  sunLight.castShadow = !isSoftwareGl;
  const initialShadowSize = isSoftwareGl
    ? 1024
    : Math.min(2048, renderer.capabilities.maxTextureSize || 2048);
  sunLight.shadow.mapSize.set(initialShadowSize, initialShadowSize);
  sunLight.shadow.radius = 1.25;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 120;
  sunLight.shadow.camera.left = -24;
  sunLight.shadow.camera.right = 24;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -24;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.62);
  rimLight.position.set(-24, 14, -26);
  scene.add(rimLight);
  scene.add(rimLight.target);

  // Smooth 4-stop Atmospheric Low-Poly Sky Dome (toneMapped: false preserves exact sky gradient hues)
  const skyGeo = new THREE.SphereGeometry(235, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      zenithColor: { value: new THREE.Color(0x3b56e6) },
      highMidColor: { value: new THREE.Color(0x5d7ff2) },
      lowMidColor: { value: new THREE.Color(0xa9bef5) },
      horizonColor: { value: new THREE.Color(0xf3df8a) },
      horizonGlowColor: { value: new THREE.Color(0xfde68a) },
      horizonGlowStrength: { value: 0.18 },
      sunDir: { value: new THREE.Vector3(0.18, 0.14, -1.0).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 zenithColor;
      uniform vec3 highMidColor;
      uniform vec3 lowMidColor;
      uniform vec3 horizonColor;
      uniform vec3 horizonGlowColor;
      uniform float horizonGlowStrength;
      uniform vec3 sunDir;
      varying vec3 vWorldDir;
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y * 1.38, 0.0, 1.0);
        vec3 col = mix(horizonColor, lowMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, highMidColor, smoothstep(0.25, 0.62, h));
        col = mix(col, zenithColor, smoothstep(0.58, 1.0, h));
        float sunAlign = pow(max(dot(dir, normalize(sunDir)), 0.0), 3.5) * (1.0 - smoothstep(0.0, 0.58, h));
        col = mix(col, horizonGlowColor, sunAlign * horizonGlowStrength);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Distant Low-Poly Mountain Silhouette Ring, Sculpted Faceted Clouds, Stars & Moon
  const backdropGroup = new THREE.Group();
  scene.add(backdropGroup);

  const sunGlowTex = createSunGlowTexture();
  const sunRaysTex = createSunRaysTexture();
  const lensFlareTex = createLensFlareTexture();
  const sunbeamShaftTex = createSunbeamShaftTexture();
  const starSpriteTex = createStarSpriteTexture();
  const emberTex = createEmberTexture();

  const sunAnchor = new THREE.Vector3(54, 42, -132);

  const sunGlowMat = new THREE.SpriteMaterial({
    map: sunGlowTex,
    color: 0xfff8dc,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const sunGlowSprite = new THREE.Sprite(sunGlowMat);
  sunGlowSprite.position.copy(sunAnchor);
  sunGlowSprite.scale.set(52, 52, 1);
  backdropGroup.add(sunGlowSprite);

  const sunRaysMat = new THREE.SpriteMaterial({
    map: sunRaysTex,
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const sunRaysSprite = new THREE.Sprite(sunRaysMat);
  sunRaysSprite.position.copy(sunAnchor);
  sunRaysSprite.scale.set(92, 92, 1);
  backdropGroup.add(sunRaysSprite);

  const horizonGlowMat = new THREE.SpriteMaterial({
    map: sunGlowTex,
    color: 0xfde68a,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const horizonGlowSprite = new THREE.Sprite(horizonGlowMat);
  horizonGlowSprite.position.set(44, 6, -136);
  horizonGlowSprite.scale.set(130, 38, 1);
  backdropGroup.add(horizonGlowSprite);

  const flareMatA = new THREE.SpriteMaterial({
    map: lensFlareTex,
    color: 0xfef08a,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const flareSpriteA = new THREE.Sprite(flareMatA);
  flareSpriteA.position.set(28, 25, -116);
  flareSpriteA.scale.set(13, 13, 1);
  backdropGroup.add(flareSpriteA);

  const flareMatB = new THREE.SpriteMaterial({
    map: lensFlareTex,
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const flareSpriteB = new THREE.Sprite(flareMatB);
  flareSpriteB.position.set(12, 16, -104);
  flareSpriteB.scale.set(8.5, 8.5, 1);
  backdropGroup.add(flareSpriteB);

  // Diagonal Volumetric Sunbeam Shaft Sprites (always camera-facing, zero hard plane edges!)
  const sunShaftSpecs = [
    { x: 35, y: 21, z: -120, rot: -0.48, w: 32, h: 112, op: 0.2 },
    { x: 18, y: 17, z: -116, rot: -0.64, w: 26, h: 108, op: 0.14 },
    { x: 50, y: 18, z: -122, rot: -0.32, w: 28, h: 106, op: 0.16 },
  ];
  const sunShaftMats: THREE.SpriteMaterial[] = [];
  const sunShaftSprites: THREE.Sprite[] = [];
  for (const spec of sunShaftSpecs) {
    const sMat = new THREE.SpriteMaterial({
      map: sunbeamShaftTex,
      color: 0xfff0b8,
      transparent: true,
      opacity: spec.op,
      rotation: spec.rot,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const shaft = new THREE.Sprite(sMat);
    shaft.position.set(spec.x, spec.y, spec.z);
    shaft.scale.set(spec.w, spec.h, 1);
    backdropGroup.add(shaft);
    sunShaftMats.push(sMat);
    sunShaftSprites.push(shaft);
  }

  const sunDiscGeo = new THREE.CircleGeometry(6.2, 22);
  const sunDiscMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    fog: false,
  });
  const sunDisc = new THREE.Mesh(sunDiscGeo, sunDiscMat);
  sunDisc.position.set(sunAnchor.x, sunAnchor.y, sunAnchor.z - 2);
  sunDisc.lookAt(0, 4, 0);
  backdropGroup.add(sunDisc);

  // Two-layer Radial-Glow Starfield (Small crisp pinpoints + Bright glowing upper-sky stars)
  const smallStarCount = 190;
  const smallStarPos = new Float32Array(smallStarCount * 3);
  const smallStarColors = new Float32Array(smallStarCount * 3);
  const _starTint = new THREE.Color();
  for (let i = 0; i < smallStarCount; i++) {
    const theta = ((i * 137.508) % 360) * (Math.PI / 180);
    const phi = 0.16 + (((i * 73 + 17) % 100) / 100) * 1.12;
    const r = 194;
    smallStarPos[i * 3 + 0] = r * Math.cos(phi) * Math.cos(theta);
    smallStarPos[i * 3 + 1] = r * Math.sin(phi) + 8;
    smallStarPos[i * 3 + 2] = r * Math.cos(phi) * Math.sin(theta);
    _starTint.setHex(i % 5 === 0 ? 0xfef3c7 : i % 3 === 0 ? 0xdbeafe : 0xffffff);
    smallStarColors[i * 3 + 0] = _starTint.r;
    smallStarColors[i * 3 + 1] = _starTint.g;
    smallStarColors[i * 3 + 2] = _starTint.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(smallStarPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(smallStarColors, 3));
  const starMat = new THREE.PointsMaterial({
    map: starSpriteTex,
    vertexColors: true,
    size: 4.8,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.visible = false;
  backdropGroup.add(starPoints);

  const brightStarCount = 46;
  const brightStarPos = new Float32Array(brightStarCount * 3);
  for (let i = 0; i < brightStarCount; i++) {
    const theta = ((i * 222.49 + 33) % 360) * (Math.PI / 180);
    const phi = 0.28 + (((i * 59 + 11) % 100) / 100) * 0.95;
    const r = 190;
    brightStarPos[i * 3 + 0] = r * Math.cos(phi) * Math.cos(theta);
    brightStarPos[i * 3 + 1] = r * Math.sin(phi) + 10;
    brightStarPos[i * 3 + 2] = r * Math.cos(phi) * Math.sin(theta);
  }
  const brightStarGeo = new THREE.BufferGeometry();
  brightStarGeo.setAttribute('position', new THREE.BufferAttribute(brightStarPos, 3));
  const brightStarMat = new THREE.PointsMaterial({
    map: starSpriteTex,
    color: 0xffffff,
    size: 11.5,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const brightStarPoints = new THREE.Points(brightStarGeo, brightStarMat);
  brightStarPoints.visible = false;
  backdropGroup.add(brightStarPoints);

  // 3D Faceted Low-Poly Full Moon + Luminous Ice-Cyan Halo (Night stage)
  const moonGroup = new THREE.Group();
  const moonDiscGeo = new THREE.IcosahedronGeometry(7.2, 1);
  const moonDiscMat = new THREE.MeshStandardMaterial({
    color: 0xf0faff,
    emissive: 0x9be2ff,
    emissiveIntensity: 0.88,
    roughness: 0.45,
    metalness: 0.0,
    flatShading: true,
    fog: false,
  });
  const moonDisc = new THREE.Mesh(moonDiscGeo, moonDiscMat);
  moonDisc.position.set(-34, 42, -135);
  const moonHaloMat = new THREE.SpriteMaterial({
    map: sunGlowTex,
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.position.set(-34, 42, -134);
  moonHalo.scale.set(36, 36, 1);
  const moonOuterHaloMat = new THREE.SpriteMaterial({
    map: sunGlowTex,
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const moonOuterHalo = new THREE.Sprite(moonOuterHaloMat);
  moonOuterHalo.position.set(-34, 42, -133);
  moonOuterHalo.scale.set(68, 68, 1);
  moonGroup.add(moonDisc, moonHalo, moonOuterHalo);
  moonGroup.visible = false;
  backdropGroup.add(moonGroup);

  // Rising Warm Orange Firefly Embers (Sunset & Night atmospheric depth)
  const EMBER_COUNT = 72;
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberColors = new Float32Array(EMBER_COUNT * 3);
  const emberSeeds = Array.from({ length: EMBER_COUNT }, (_, i) => {
    const hash = Math.abs(Math.sin(i * 41.3 + 7.9) * 19432.7) % 1;
    const hashB = Math.abs(Math.cos(i * 29.7 + 3.1) * 28411.3) % 1;
    const side = i % 2 === 0 ? -1 : 1;
    _starTint.setHex(i % 3 === 0 ? 0xffd166 : i % 2 === 0 ? 0xff9f1c : 0xff7b00);
    emberColors[i * 3 + 0] = _starTint.r;
    emberColors[i * 3 + 1] = _starTint.g;
    emberColors[i * 3 + 2] = _starTint.b;
    return {
      distOut: ROAD_HALF_WIDTH + 3.5 + hash * 24,
      side,
      zOffset: 10 + hashB * 54,
      y: 0.6 + hash * 12,
      riseSpeed: 1.4 + hashB * 2.2,
      swayPhase: i * 1.37,
    };
  });
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('color', new THREE.BufferAttribute(emberColors, 3));
  const emberMat = new THREE.PointsMaterial({
    map: emberTex,
    vertexColors: true,
    size: 0.72,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  emberPoints.visible = false;
  scene.add(emberPoints);

  // Scattered Random Neon-Green Fireflies for Night Stages
  const FIREFLY_COUNT = 110;
  const fireflyPos = new Float32Array(FIREFLY_COUNT * 3);
  const fireflyColors = new Float32Array(FIREFLY_COUNT * 3);
  const FIREFLY_PALETTE = [0x39ff14, 0x4ade80, 0x84ff00, 0x22ff88] as const;
  const fireflySeeds = Array.from({ length: FIREFLY_COUNT }, (_, i) => {
    const hA = Math.abs(Math.sin(i * 63.7 + 1.9) * 18317.4) % 1;
    const hB = Math.abs(Math.cos(i * 37.3 + 5.3) * 24193.1) % 1;
    const hC = Math.abs(Math.sin(i * 19.1 + 9.7) * 31991.7) % 1;
    _starTint.setHex(FIREFLY_PALETTE[i % FIREFLY_PALETTE.length]);
    const baseR = _starTint.r;
    const baseG = _starTint.g;
    const baseB = _starTint.b;
    fireflyColors[i * 3 + 0] = baseR;
    fireflyColors[i * 3 + 1] = baseG;
    fireflyColors[i * 3 + 2] = baseB;
    return {
      side: i % 2 === 0 ? -1 : 1,
      distOut: 3.0 + hA * 21.0,
      zOffset: 5 + hB * 59,
      baseY: 0.45 + hC * 6.35,
      driftAmpX: 0.6 + hB * 1.4,
      driftAmpY: 0.35 + hA * 0.85,
      driftFreq: 0.9 + hC * 1.3,
      blinkFreq: 1.8 + hA * 2.8,
      phase: i * 1.73,
      baseR,
      baseG,
      baseB,
    };
  });
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
  fireflyGeo.setAttribute('color', new THREE.BufferAttribute(fireflyColors, 3));
  const fireflyMat = new THREE.PointsMaterial({
    map: emberTex,
    vertexColors: true,
    size: 1.0,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const fireflyPoints = new THREE.Points(fireflyGeo, fireflyMat);
  fireflyPoints.frustumCulled = false;
  fireflyPoints.visible = false;
  scene.add(fireflyPoints);
  let fireflySwarmActive = false;
  let fireflySwarmEnvelope = 0;
  let fireflyPhaseTimer = 0;

  const mountainGeo = new THREE.ConeGeometry(34, 46, 5);
  const mountainMat = new THREE.MeshStandardMaterial({
    color: 0x5a73c2,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
  });
  const mountainCapGeo = new THREE.ConeGeometry(16.5, 22, 5);
  const mountainCapMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.88,
    metalness: 0.0,
    flatShading: true,
  });
  const mountainCaps: THREE.Mesh[] = [];
  const mountainRingCount = 18;
  for (let i = 0; i < mountainRingCount; i++) {
    const angle = (i / mountainRingCount) * Math.PI * 2;
    const dist = 166 + (i % 3) * 14;
    const peak = new THREE.Mesh(mountainGeo, mountainMat);
    const scY = 0.72 + ((i * 7) % 5) * 0.2;
    const scX = 0.9 + ((i * 3) % 4) * 0.22;
    peak.scale.set(scX, scY, scX);
    peak.position.set(Math.cos(angle) * dist, -4 + scY * 14, Math.sin(angle) * dist);
    peak.rotation.y = angle * 1.3;
    backdropGroup.add(peak);

    const cap = new THREE.Mesh(mountainCapGeo, mountainCapMat);
    cap.scale.set(scX * 1.01, scY * 1.01, scX * 1.01);
    cap.position.set(
      peak.position.x,
      peak.position.y + scY * 12.2,
      peak.position.z
    );
    cap.rotation.y = peak.rotation.y;
    cap.visible = false;
    backdropGroup.add(cap);
    mountainCaps.push(cap);
  }

  // Sculpted Asymmetric Multi-Puff Faceted Low-Poly Clouds (Icosahedron detail=1)
  const cloudGeo = new THREE.IcosahedronGeometry(2.8, 1);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xc8d8ff,
    emissiveIntensity: 0.44,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
    fog: false,
  });
  const cloudPuffs: THREE.Group[] = [];
  const cloudAngles = [
    -Math.PI * 0.5 - 0.52,
    -Math.PI * 0.5 - 0.22,
    -Math.PI * 0.5 + 0.08,
    -Math.PI * 0.5 + 0.38,
    -Math.PI * 0.5 + 0.72,
    -Math.PI * 0.5 - 0.88,
    0.15,
    0.65,
    1.25,
    1.85,
    2.45,
    3.05,
    3.6,
    4.05,
  ];
  for (let i = 0; i < cloudAngles.length; i++) {
    const cg = new THREE.Group();
    const angle = cloudAngles[i];
    const dist = 92 + (i % 3) * 16;
    const flip = i % 2 === 0 ? 1 : -1;
    const puffCenter = new THREE.Mesh(cloudGeo, cloudMat);
    puffCenter.scale.set(1.42, 0.92, 0.95);
    puffCenter.position.set(0.3 * flip, 0.35, 0);

    const puffLeft = new THREE.Mesh(cloudGeo, cloudMat);
    puffLeft.scale.set(0.95, 0.56, 0.8);
    puffLeft.position.set(-2.15 * flip, -0.15, 0.18);

    const puffLeftTail = new THREE.Mesh(cloudGeo, cloudMat);
    puffLeftTail.scale.set(0.6, 0.36, 0.62);
    puffLeftTail.position.set(-3.6 * flip, -0.3, -0.08);

    const puffRight = new THREE.Mesh(cloudGeo, cloudMat);
    puffRight.scale.set(1.16, 0.64, 0.84);
    puffRight.position.set(2.3 * flip, -0.08, -0.15);

    const puffRightTail = new THREE.Mesh(cloudGeo, cloudMat);
    puffRightTail.scale.set(0.68, 0.38, 0.65);
    puffRightTail.position.set(4.1 * flip, -0.28, 0.12);

    cg.add(puffCenter, puffLeft, puffLeftTail, puffRight, puffRightTail);
    cg.scale.setScalar(1.0 + (i % 3) * 0.24);
    cg.position.set(Math.cos(angle) * dist, 20 + (i % 4) * 4.4, Math.sin(angle) * dist);
    cg.lookAt(0, cg.position.y * 0.65, 0);
    backdropGroup.add(cg);
    cloudPuffs.push(cg);
  }

  // Heavy Overcast Storm Clouds (Stage 6: Rainy Beach)
  const heavyCloudMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0x334155,
    emissiveIntensity: 0.28,
    roughness: 0.94,
    metalness: 0.0,
    flatShading: true,
  });
  const heavyCloudGroup = new THREE.Group();
  heavyCloudGroup.visible = false;
  for (let i = 0; i < 18; i++) {
    const cg = new THREE.Group();
    const puffA = new THREE.Mesh(cloudGeo, heavyCloudMat);
    puffA.scale.set(3.2, 1.05, 1.9);
    const puffB = new THREE.Mesh(cloudGeo, heavyCloudMat);
    puffB.scale.set(2.2, 1.2, 1.5);
    puffB.position.set(4.4, 0.85, 0.45);
    const puffC = new THREE.Mesh(cloudGeo, heavyCloudMat);
    puffC.scale.set(2.0, 0.88, 1.45);
    puffC.position.set(-4.2, 0.35, -0.35);
    cg.add(puffA, puffB, puffC);
    const angle = (i / 18) * Math.PI * 2;
    const dist = i < 10 ? 52 + (i % 3) * 16 : 96 + (i % 4) * 14;
    cg.scale.setScalar(1.4 + (i % 3) * 0.25);
    cg.position.set(Math.cos(angle) * dist, 18 + (i % 4) * 4.5, Math.sin(angle) * dist);
    cg.lookAt(0, cg.position.y * 0.7, 0);
    heavyCloudGroup.add(cg);
  }
  backdropGroup.add(heavyCloudGroup);

  // Textures & Track Ribbons
  const roadTex = createRoadTextures(maxAniso);
  const grassTex = createGrassTexture(maxAniso);
  const savannaTex = createSavannaGrassTexture(maxAniso);
  const sandTex = createBeachSandTexture(maxAniso);
  const oceanWaterTex = createOceanWaterTexture(maxAniso);
  const snowEarthTex = createSnowEarthTexture(maxAniso);
  const chevronTex = createChevronSignTexture(maxAniso);
  const barrierTex = createBarrierStripeTexture(maxAniso);
  const gateBannerTex = createGateBannerTexture(maxAniso);
  const finishBannerTex = createFinishBannerTexture(maxAniso);
  const coinTex = createCoinTexture(maxAniso);
  const shadowTex = createContactShadowTexture();

  // Dynamic Road Ribbon
  const roadVertCount = (SEG_COUNT + 1) * 2;
  const roadPositions = new Float32Array(roadVertCount * 3);
  const roadUvs = new Float32Array(roadVertCount * 2);
  const roadIndices: number[] = [];
  for (let i = 0; i <= SEG_COUNT; i++) {
    roadUvs[i * 4 + 0] = 0;
    roadUvs[i * 4 + 1] = i * 0.45;
    roadUvs[i * 4 + 2] = 1;
    roadUvs[i * 4 + 3] = i * 0.45;
    if (i < SEG_COUNT) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      roadIndices.push(a, b, c, b, d, c);
    }
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('uv', new THREE.BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex.map,
    bumpMap: roadTex.bumpMap,
    bumpScale: 0.055,
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.08,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = !isSoftwareGl;
  roadMesh.frustumCulled = false;
  scene.add(roadMesh);

  // Dynamic Terrain Hills Ribbon (Left & Right flanking hills)
  const makeHillRibbon = () => {
    const vertsPerRow = 4; // verge, mid-slope, ridge, outer horizon
    const pos = new Float32Array((SEG_COUNT + 1) * vertsPerRow * 3);
    const uvs = new Float32Array((SEG_COUNT + 1) * vertsPerRow * 2);
    const idx: number[] = [];
    for (let i = 0; i <= SEG_COUNT; i++) {
      for (let j = 0; j < vertsPerRow; j++) {
        uvs[(i * vertsPerRow + j) * 2 + 0] = j * 1.4;
        uvs[(i * vertsPerRow + j) * 2 + 1] = i * 0.6;
      }
      if (i < SEG_COUNT) {
        for (let j = 0; j < vertsPerRow - 1; j++) {
          const a = i * vertsPerRow + j;
          const b = a + 1;
          const c = a + vertsPerRow;
          const d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const mat = new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.0,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = !isSoftwareGl;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { geo, pos, mat };
  };
  const leftHill = makeHillRibbon();
  const rightHill = makeHillRibbon();

  // Sparkling Low-Poly Scenic River Ribbon along Right Valley
  const riverPositions = new Float32Array((SEG_COUNT + 1) * 2 * 3);
  const riverIndices: number[] = [];
  for (let i = 0; i < SEG_COUNT; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    riverIndices.push(a, b, c, b, d, c);
  }
  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.BufferAttribute(riverPositions, 3));
  riverGeo.setIndex(riverIndices);
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x1ca3ec,
    emissive: 0x0284c7,
    emissiveIntensity: 0.16,
    roughness: 0.14,
    metalness: 0.28,
    side: THREE.DoubleSide,
  });
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.frustumCulled = false;
  scene.add(riverMesh);

  // Left-Side Coastal Ocean Ribbon with Layered Surf Texture (Stage 6: Tropical Coastal Beach)
  const oceanPositions = new Float32Array((SEG_COUNT + 1) * 2 * 3);
  const oceanUvs = new Float32Array((SEG_COUNT + 1) * 2 * 2);
  for (let i = 0; i <= SEG_COUNT; i++) {
    oceanUvs[i * 4 + 0] = 0;
    oceanUvs[i * 4 + 1] = i * 0.42;
    oceanUvs[i * 4 + 2] = 1;
    oceanUvs[i * 4 + 3] = i * 0.42;
  }
  const oceanGeo = new THREE.BufferGeometry();
  oceanGeo.setAttribute('position', new THREE.BufferAttribute(oceanPositions, 3));
  oceanGeo.setAttribute('uv', new THREE.BufferAttribute(oceanUvs, 2));
  oceanGeo.setIndex(riverIndices);
  const oceanMat = new THREE.MeshStandardMaterial({
    map: oceanWaterTex,
    color: 0xffffff,
    emissive: 0x0369a1,
    emissiveIntensity: 0.16,
    roughness: 0.12,
    metalness: 0.22,
    side: THREE.DoubleSide,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.frustumCulled = false;
  oceanMesh.visible = false;
  scene.add(oceanMesh);

  // Instanced Stylized Pine Trees (vibrant emerald & teal-sage layered cones)
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.2, 6);
  trunkGeo.translate(0, 1.1, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x9b704f, roughness: 0.88, flatShading: true });

  const pineTier1Geo = new THREE.ConeGeometry(2.0, 3.6, 7);
  pineTier1Geo.translate(0, 3.3, 0);
  const pineTier2Geo = new THREE.ConeGeometry(1.5, 3.1, 7);
  pineTier2Geo.translate(0, 5.1, 0);
  const pineLeafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    flatShading: true,
  });

  const pineTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, PINE_POOL_COUNT);
  const pineFoliageA = new THREE.InstancedMesh(pineTier1Geo, pineLeafMat, PINE_POOL_COUNT);
  const pineFoliageB = new THREE.InstancedMesh(pineTier2Geo, pineLeafMat, PINE_POOL_COUNT);
  pineTrunks.frustumCulled = false;
  pineFoliageA.frustumCulled = false;
  pineFoliageB.frustumCulled = false;
  if (!isSoftwareGl) {
    pineFoliageA.castShadow = true;
    pineFoliageB.castShadow = true;
  }
  scene.add(pineTrunks, pineFoliageA, pineFoliageB);

  // Instanced Puffy Deciduous Trees (emerald + warm golden-amber low-poly accents)
  const puffTrunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 3.1, 6);
  puffTrunkGeo.translate(0, 1.55, 0);
  const puffCrownGeo = new THREE.DodecahedronGeometry(2.15, 0);
  puffCrownGeo.translate(0, 4.4, 0);
  const puffCrownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    flatShading: true,
  });
  const puffTrunks = new THREE.InstancedMesh(puffTrunkGeo, trunkMat, PUFF_TREE_POOL_COUNT);
  const puffCrowns = new THREE.InstancedMesh(puffCrownGeo, puffCrownMat, PUFF_TREE_POOL_COUNT);
  puffTrunks.frustumCulled = false;
  puffCrowns.frustumCulled = false;
  if (!isSoftwareGl) puffCrowns.castShadow = true;
  scene.add(puffTrunks, puffCrowns);

  // Instanced Low-Poly Roadside Boulders & Mossy Rocks
  const rockGeo = new THREE.DodecahedronGeometry(0.95, 0);
  rockGeo.translate(0, 0.45, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    flatShading: true,
  });
  const rocksMesh = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_POOL_COUNT);
  rocksMesh.frustumCulled = false;
  scene.add(rocksMesh);

  // Instanced Low-Poly Roadside Grass Tufts & Shrubs
  const shrubGeo = new THREE.ConeGeometry(0.45, 0.85, 5);
  shrubGeo.translate(0, 0.35, 0);
  const shrubMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    flatShading: true,
  });
  const shrubsMesh = new THREE.InstancedMesh(shrubGeo, shrubMat, SHRUB_POOL_COUNT);
  shrubsMesh.frustumCulled = false;
  scene.add(shrubsMesh);

  // Roadside Wooden Fence Posts & Rails (warm golden-oak fences)
  const fencePostGeo = new THREE.BoxGeometry(0.18, 1.15, 0.18);
  fencePostGeo.translate(0, 0.58, 0);
  const fenceRailGeo = new THREE.BoxGeometry(0.1, 0.16, 4.55);
  fenceRailGeo.translate(0, 0.82, 0);
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xc87f3c, roughness: 0.82 });
  const fencePosts = new THREE.InstancedMesh(fencePostGeo, fenceMat, FENCE_POST_POOL_COUNT);
  const fenceRails = new THREE.InstancedMesh(fenceRailGeo, fenceMat, FENCE_POST_POOL_COUNT);
  fencePosts.frustumCulled = false;
  fenceRails.frustumCulled = false;
  scene.add(fencePosts, fenceRails);

  // Illuminated Roadside Streetlamps (Active in Stage 2 Sunset & Stage 3 Night)
  const lampPostGeo = new THREE.CylinderGeometry(0.09, 0.13, 5.2, 7);
  lampPostGeo.translate(0, 2.6, 0);
  const lampPostMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.6,
  });
  const lampBulbGeo = new THREE.SphereGeometry(0.32, 10, 8);
  lampBulbGeo.translate(0, 5.25, 0);
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const lampGlowGeo = new THREE.CircleGeometry(3.4, 14);
  lampGlowGeo.rotateX(-Math.PI / 2);
  const lampGlowMat = new THREE.MeshBasicMaterial({
    map: sunGlowTex,
    color: 0xfde047,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lampPosts = new THREE.InstancedMesh(lampPostGeo, lampPostMat, STREET_LAMP_POOL_COUNT);
  const lampBulbs = new THREE.InstancedMesh(lampBulbGeo, lampBulbMat, STREET_LAMP_POOL_COUNT);
  const lampPools = new THREE.InstancedMesh(lampGlowGeo, lampGlowMat, STREET_LAMP_POOL_COUNT);
  lampPosts.frustumCulled = false;
  lampBulbs.frustumCulled = false;
  lampPools.frustumCulled = false;
  lampPosts.visible = false;
  lampBulbs.visible = false;
  lampPools.visible = false;
  scene.add(lampPosts, lampBulbs, lampPools);

  // Moving Warm Streetlight PointLights for Night / Desert / Rainy City Illumination
  const nightPointLights: THREE.PointLight[] = [];
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.PointLight(0xffd27d, 0, 46, 1.25);
    scene.add(pl);
    nightPointLights.push(pl);
  }

  // Instanced Desert Saguaro Cacti (Stage 2: Night Desert)
  const cactusTrunkGeo = new THREE.CapsuleGeometry(0.32, 2.5, 4, 7);
  cactusTrunkGeo.translate(0, 1.55, 0);
  const cactusArmGeo = new THREE.CapsuleGeometry(0.2, 0.95, 4, 7);
  cactusArmGeo.translate(0, 0.55, 0);
  const cactusMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    flatShading: true,
  });
  const cactusTrunks = new THREE.InstancedMesh(cactusTrunkGeo, cactusMat, CACTUS_POOL_COUNT);
  const cactusArmsL = new THREE.InstancedMesh(cactusArmGeo, cactusMat, CACTUS_POOL_COUNT);
  const cactusArmsR = new THREE.InstancedMesh(cactusArmGeo, cactusMat, CACTUS_POOL_COUNT);
  cactusTrunks.frustumCulled = false;
  cactusArmsL.frustumCulled = false;
  cactusArmsR.frustumCulled = false;
  cactusTrunks.visible = false;
  cactusArmsL.visible = false;
  cactusArmsR.visible = false;
  scene.add(cactusTrunks, cactusArmsL, cactusArmsR);

  // Instanced Downtown Skyscrapers (Stage 5: Rainy City)
  const cityBuildingTex = createCityBuildingTexture(maxAniso);
  const cityBuildingGeo = new THREE.BoxGeometry(1, 1, 1);
  cityBuildingGeo.translate(0, 0.5, 0);
  const cityBuildingMat = new THREE.MeshStandardMaterial({
    map: cityBuildingTex,
    emissiveMap: cityBuildingTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.72,
    roughness: 0.42,
    metalness: 0.35,
  });
  const cityBuildingsMesh = new THREE.InstancedMesh(
    cityBuildingGeo,
    cityBuildingMat,
    CITY_POOL_COUNT
  );
  cityBuildingsMesh.frustumCulled = false;
  cityBuildingsMesh.visible = false;
  scene.add(cityBuildingsMesh);

  // Pooled Falling Snowflakes (Stage 4: Snowy Alpine Mountains)
  const snowFlakeGeo = new THREE.OctahedronGeometry(0.08, 0);
  const snowFlakeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
  });
  const snowMesh = new THREE.InstancedMesh(snowFlakeGeo, snowFlakeMat, SNOW_POOL_COUNT);
  snowMesh.frustumCulled = false;
  snowMesh.visible = false;
  scene.add(snowMesh);
  const snowParticles = Array.from({ length: SNOW_POOL_COUNT }, (_, i) => ({
    x: (((i * 37) % 100) / 100 - 0.5) * 46,
    y: ((i * 53) % 100) / 100 * 20,
    z: (((i * 71) % 100) / 100) * 58 - 8,
    vy: 4.8 + ((i * 19) % 10) * 0.36,
    sway: (i % 7) * 0.9,
    sc: 0.75 + (i % 4) * 0.25,
  }));

  // Pooled Falling Rain Streaks (Stage 5: Rainy Downtown City)
  const rainDropGeo = new THREE.BoxGeometry(0.032, 1.45, 0.032);
  const rainDropMat = new THREE.MeshBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.54,
  });
  const rainMesh = new THREE.InstancedMesh(rainDropGeo, rainDropMat, RAIN_POOL_COUNT);
  rainMesh.frustumCulled = false;
  rainMesh.visible = false;
  scene.add(rainMesh);
  const rainParticles = Array.from({ length: RAIN_POOL_COUNT }, (_, i) => ({
    x: (((i * 41) % 100) / 100 - 0.5) * 44,
    y: ((i * 67) % 100) / 100 * 22,
    z: (((i * 83) % 100) / 100) * 56 - 8,
    vy: 33 + ((i * 23) % 10) * 1.1,
  }));

  // Pooled Expanding Asphalt Rain Splash Rings
  const RAIN_SPLASH_COUNT = 64;
  const rainSplashGeo = new THREE.RingGeometry(0.08, 0.16, 10);
  rainSplashGeo.rotateX(-Math.PI / 2);
  const rainSplashMat = new THREE.MeshBasicMaterial({
    color: 0xe2f1ff,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const rainSplashMesh = new THREE.InstancedMesh(rainSplashGeo, rainSplashMat, RAIN_SPLASH_COUNT);
  rainSplashMesh.frustumCulled = false;
  rainSplashMesh.visible = false;
  scene.add(rainSplashMesh);
  const rainSplashes = Array.from({ length: RAIN_SPLASH_COUNT }, (_, i) => ({
    laneOffset: ((((i * 37) % 100) / 100) * 2 - 1) * (ROAD_HALF_WIDTH - 0.55),
    zOffset: ((i * 53) % 100) / 100 * 48,
    age: ((i * 29) % 100) / 100,
    life: 0.35 + (i % 5) * 0.08,
    maxScale: 1.2 + (i % 4) * 0.35,
  }));

  // Instanced Flat-Topped African Acacia Trees (Stage 3: Windy African Savanna)
  const acaciaTrunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 4.4, 6);
  acaciaTrunkGeo.translate(0, 2.2, 0);
  const acaciaTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x5c3d28,
    roughness: 0.9,
    flatShading: true,
  });
  const acaciaCrownGeo = new THREE.CylinderGeometry(3.35, 1.35, 1.05, 8);
  acaciaCrownGeo.translate(0, 4.75, 0);
  const acaciaCrownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    flatShading: true,
  });
  const acaciaTrunks = new THREE.InstancedMesh(acaciaTrunkGeo, acaciaTrunkMat, ACACIA_POOL_COUNT);
  const acaciaCrowns = new THREE.InstancedMesh(acaciaCrownGeo, acaciaCrownMat, ACACIA_POOL_COUNT);
  acaciaTrunks.frustumCulled = false;
  acaciaCrowns.frustumCulled = false;
  if (!isSoftwareGl) acaciaCrowns.castShadow = true;
  acaciaTrunks.visible = false;
  acaciaCrowns.visible = false;
  scene.add(acaciaTrunks, acaciaCrowns);

  // Small Multi-Blade Savanna Grass Tufts (Stage 3: Brown Savanna Grasslands)
  const tuftBlades: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 5; b++) {
    const blade = new THREE.ConeGeometry(0.11, 0.72, 4);
    blade.translate(0, 0.36, 0);
    const angle = (b / 5) * Math.PI * 2 + 0.3;
    const tilt = 0.24 + (b % 2) * 0.14;
    blade.rotateZ(Math.cos(angle) * tilt);
    blade.rotateX(Math.sin(angle) * tilt);
    blade.translate(Math.cos(angle) * 0.14, 0, Math.sin(angle) * 0.14);
    tuftBlades.push(blade);
  }
  const savannaTuftGeo = mergeGeometries(tuftBlades, false) || new THREE.ConeGeometry(0.28, 0.65, 5);
  tuftBlades.forEach((g) => g.dispose());
  const savannaTuftMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    flatShading: true,
  });
  const savannaTuftsMesh = new THREE.InstancedMesh(
    savannaTuftGeo,
    savannaTuftMat,
    SAVANNA_TUFT_POOL_COUNT
  );
  savannaTuftsMesh.frustumCulled = false;
  savannaTuftsMesh.visible = false;
  scene.add(savannaTuftsMesh);

  // Pooled Roadside African Savanna Wildlife (Elephants, Giraffes, Zebras, Lions, Tigers, Gazelles)
  const SAVANNA_SPECIES_CYCLE: SavannaAnimalKind[] = [
    'elephant',
    'giraffe',
    'zebra',
    'lion',
    'tiger',
    'gazelle',
  ];
  const savannaGroup = new THREE.Group();
  savannaGroup.visible = false;
  scene.add(savannaGroup);
  const savannaRigs: Array<{ rig: SavannaAnimalRig; phaseOffset: number }> = [];
  for (let i = 0; i < SAVANNA_WILDLIFE_COUNT; i++) {
    const species = SAVANNA_SPECIES_CYCLE[i % SAVANNA_SPECIES_CYCLE.length];
    const rig = buildSavannaAnimalRig(species, shadowTex);
    savannaGroup.add(rig.root);
    savannaRigs.push({ rig, phaseOffset: i * 1.13 });
  }

  // Stage 6: Stylized Low-Poly Curved Coconut Palms (Faceted 6-sided curved trunk + V-folded notched palm fronds)
  const PALM_CURVE_X = 1.24;
  const PALM_CROWN_Y = 6.28;
  const buildLowPolyPalmTrunkGeo = (): THREE.BufferGeometry => {
    const rings = 9;
    const sides = 6;
    const ringVerts: number[][] = [];
    const evalCenter = (t: number): [number, number] => [
      PALM_CURVE_X * (t * t) + 0.12 * Math.sin(t * Math.PI),
      t * PALM_CROWN_Y,
    ];
    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      const [cx, cy] = evalCenter(t);
      const [nx, ny] = evalCenter(Math.min(1, t + 0.02));
      const [px, py] = evalCenter(Math.max(0, t - 0.02));
      const dx = nx - px;
      const dy = ny - py;
      const len = Math.hypot(dx, dy) || 1;
      // Tangent along trunk spine and outward perpendicular in XY plane
      const tx = dx / len;
      const ty = dy / len;
      const perpX = ty;
      const perpY = -tx;
      const radius =
        t < 0.18
          ? 0.37 - (t / 0.18) * 0.09
          : 0.28 - ((t - 0.18) / 0.82) * 0.175;
      for (let s = 0; s < sides; s++) {
        const ang = (s / sides) * Math.PI * 2 + 0.25;
        const ca = Math.cos(ang) * radius;
        const sa = Math.sin(ang) * radius;
        ringVerts.push([cx + perpX * ca, cy + perpY * ca, sa]);
      }
    }
    const positions: number[] = [];
    const pushTri = (a: number[], b: number[], c: number[]) => {
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < sides; s++) {
        const ns = (s + 1) % sides;
        const a = ringVerts[r * sides + s];
        const b = ringVerts[r * sides + ns];
        const c = ringVerts[(r + 1) * sides + s];
        const d = ringVerts[(r + 1) * sides + ns];
        pushTri(a, b, d);
        pushTri(a, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
  };
  const palmTrunkGeo = buildLowPolyPalmTrunkGeo();
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    color: 0xb4681c,
    roughness: 0.86,
    flatShading: true,
  });

  const makeNotchedPalmFrondGeo = (
    length: number,
    maxHalfW: number,
    archLift: number,
    tipDrop: number,
    notchLeftT: number,
    notchRightT: number
  ): THREE.BufferGeometry => {
    const stations = [0.0, 0.14, 0.3, 0.36, 0.42, 0.56, 0.62, 0.68, 0.84, 1.0];
    const spinePts: number[][] = [];
    const leftPts: number[][] = [];
    const rightPts: number[][] = [];
    for (let i = 0; i < stations.length; i++) {
      const t = stations[i];
      const x = t * length;
      const archY = Math.sin(t * Math.PI * 0.72) * archLift - Math.pow(t, 2.0) * tipDrop;
      const envW =
        t < 0.04
          ? 0.06
          : Math.sin(Math.pow(t, 0.78) * Math.PI) * maxHalfW * (1 - 0.12 * t);
      const notchL = Math.abs(t - notchLeftT) < 0.025 ? 0.36 : 1.0;
      const notchR = Math.abs(t - notchRightT) < 0.025 ? 0.36 : 1.0;
      const ridgeH = Math.sin(t * Math.PI) * 0.095;
      const wingDrop = Math.sin(t * Math.PI) * 0.085;
      spinePts.push([x, archY + ridgeH, 0]);
      leftPts.push([x, archY - wingDrop, -envW * notchL]);
      rightPts.push([x, archY - wingDrop, envW * notchR]);
    }
    const positions: number[] = [];
    const pushTri = (a: number[], b: number[], c: number[]) => {
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };
    for (let i = 0; i < stations.length - 1; i++) {
      // Left wing quad (2 triangles)
      pushTri(spinePts[i], leftPts[i], leftPts[i + 1]);
      pushTri(spinePts[i], leftPts[i + 1], spinePts[i + 1]);
      // Right wing quad (2 triangles)
      pushTri(spinePts[i], rightPts[i + 1], rightPts[i]);
      pushTri(spinePts[i], spinePts[i + 1], rightPts[i + 1]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
  };

  const palmFrondGeos: THREE.BufferGeometry[] = [];
  // 6 large drooping outer palm fronds + 4 taller inner crown fronds matching stylized low-poly beach palms
  for (let b = 0; b < 6; b++) {
    const yaw = (b / 6) * Math.PI * 2 + (b % 2 === 0 ? 0.08 : -0.06);
    const frond = makeNotchedPalmFrondGeo(
      2.72 + (b % 2) * 0.24,
      0.47,
      0.74,
      1.68,
      0.36,
      0.62
    );
    frond.rotateZ(-0.08);
    frond.rotateY(yaw);
    frond.translate(PALM_CURVE_X, PALM_CROWN_Y - 0.04, 0);
    palmFrondGeos.push(frond);
  }
  for (let b = 0; b < 4; b++) {
    const yaw = (b / 4) * Math.PI * 2 + 0.52;
    const frond = makeNotchedPalmFrondGeo(
      2.15 + (b % 2) * 0.18,
      0.42,
      1.08,
      0.92,
      0.62,
      0.36
    );
    frond.rotateZ(0.18);
    frond.rotateY(yaw);
    frond.translate(PALM_CURVE_X, PALM_CROWN_Y + 0.04, 0);
    palmFrondGeos.push(frond);
  }
  const palmFrondGeo = mergeGeometries(palmFrondGeos, false) || new THREE.ConeGeometry(1.8, 2.0, 6);
  palmFrondGeos.forEach((g) => g.dispose());
  const palmFrondMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.66,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const palmTrunks = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, PALM_POOL_COUNT);
  const palmFronds = new THREE.InstancedMesh(palmFrondGeo, palmFrondMat, PALM_POOL_COUNT);
  palmTrunks.frustumCulled = false;
  palmFronds.frustumCulled = false;
  if (!isSoftwareGl) palmFronds.castShadow = true;
  palmTrunks.visible = false;
  palmFronds.visible = false;
  scene.add(palmTrunks, palmFronds);

  const marineGroup = new THREE.Group();
  marineGroup.visible = false;
  scene.add(marineGroup);
  interface MarineAgent {
    rig: MarineAnimalRig;
    zOffset: number;
    distOut: number;
    cycleSpeed: number;
    phaseOffset: number;
    jumpHeight: number;
    prevArcY: number;
  }
  const marineAgents: MarineAgent[] = [];
  for (let i = 0; i < MARINE_ANIMAL_COUNT; i++) {
    const rig = buildMarineAnimalRig('dolphin');
    rig.root.rotation.order = 'YXZ';
    rig.root.scale.setScalar(1.18 + (i % 3) * 0.16);
    marineGroup.add(rig.root);
    marineAgents.push({
      rig,
      zOffset: 10 + i * 15.5,
      distOut: 9.0 + (i % 4) * 3.8,
      cycleSpeed: 0.74 + (i % 5) * 0.18,
      phaseOffset: i * 1.67,
      jumpHeight: 3.6 + (i % 3) * 0.85,
      prevArcY: -1.25,
    });
  }

  // Zero-GC Pooled Dolphin Splash Droplets + Expanding Ocean Surf Rings
  const SPLASH_DROP_POOL_COUNT = 160;
  const splashDropGeo = new THREE.IcosahedronGeometry(0.11, 0);
  const splashDropMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbff,
    transparent: true,
    opacity: 0.92,
  });
  const splashDropMesh = new THREE.InstancedMesh(
    splashDropGeo,
    splashDropMat,
    SPLASH_DROP_POOL_COUNT
  );
  splashDropMesh.frustumCulled = false;
  splashDropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  splashDropMesh.visible = false;
  scene.add(splashDropMesh);
  let splashDropIdle = true;
  const splashDropRing: ParticleSlot[] = Array.from({ length: SPLASH_DROP_POOL_COUNT }, () => ({
    active: false,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    life: 0.65,
    scale: 1,
    colorHex: 0xe6fbff,
  }));
  let splashDropCursor = 0;

  const SPLASH_RING_COUNT = 12;
  const splashRingGeo = new THREE.RingGeometry(0.42, 0.72, 20);
  splashRingGeo.rotateX(-Math.PI / 2);
  interface SplashRingSlot {
    active: boolean;
    age: number;
    life: number;
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }
  const splashRings: SplashRingSlot[] = Array.from({ length: SPLASH_RING_COUNT }, () => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(splashRingGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    return { active: false, age: 0, life: 0.72, mesh, mat };
  });
  let splashRingCursor = 0;

  const spawnDolphinSplash = (wx: number, oceanY: number, wz: number, intensity = 1) => {
    const count = 14;
    for (let k = 0; k < count; k++) {
      const slot = splashDropRing[splashDropCursor];
      splashDropCursor = (splashDropCursor + 1) % SPLASH_DROP_POOL_COUNT;
      slot.active = true;
      slot.x = wx + (Math.random() - 0.5) * 0.65;
      slot.y = oceanY + 0.08;
      slot.z = -wz + (Math.random() - 0.5) * 0.75;
      const a = (k / count) * Math.PI * 2 + Math.random() * 0.45;
      const radial = (1.6 + Math.random() * 2.8) * intensity;
      slot.vx = Math.cos(a) * radial;
      slot.vy = (3.8 + Math.random() * 3.8) * intensity;
      slot.vz = Math.sin(a) * radial;
      slot.age = 0;
      slot.life = 0.48 + Math.random() * 0.28;
      slot.scale = (0.85 + Math.random() * 0.85) * intensity;
      slot.colorHex = k % 3 === 0 ? 0xffffff : 0xcffafe;
    }
    const ring = splashRings[splashRingCursor];
    splashRingCursor = (splashRingCursor + 1) % SPLASH_RING_COUNT;
    ring.active = true;
    ring.age = 0;
    ring.life = 0.72;
    ring.mesh.position.set(wx, oceanY + 0.04, -wz);
    ring.mesh.scale.setScalar(0.8 * intensity);
    ring.mat.opacity = 0.86;
    ring.mesh.visible = true;
  };

  // Stage 5: Sunny Daytime Village & Town (1-story houses, 2-story houses, occasional small buildings & walking villagers)
  const villageGroup = new THREE.Group();
  villageGroup.visible = false;
  scene.add(villageGroup);
  const villageBank = createVillageAssetBank(maxAniso, shadowTex, isSoftwareGl, {
    house1f: VILLAGE_HOUSE_1F_COUNT,
    house2f: VILLAGE_HOUSE_2F_COUNT,
    building: VILLAGE_TOWN_BLDG_COUNT,
    pedestrians: VILLAGE_PEDESTRIAN_COUNT,
  });
  for (const s of villageBank.house1fPool) villageGroup.add(s.root);
  for (const s of villageBank.house2fPool) villageGroup.add(s.root);
  for (const s of villageBank.buildingPool) villageGroup.add(s.root);
  for (const rig of villageBank.pedestrianRigs) villageGroup.add(rig.root);
  let villagePedestrians: PedestrianAgent[] = createVillagePedestrians(VILLAGE_PEDESTRIAN_COUNT, 0);

  // Build deterministic 19-slot per side neighborhood layout (10x 1F houses, 6x 2F houses, 3x small buildings)
  const villageLeftSlots: VillageStructureSlot[] = [
    villageBank.house1fPool[0],
    villageBank.house2fPool[0],
    villageBank.house1fPool[1],
    villageBank.house1fPool[2],
    villageBank.house2fPool[1],
    villageBank.house1fPool[3],
    villageBank.buildingPool[0],
    villageBank.house1fPool[4],
    villageBank.house2fPool[2],
    villageBank.house1fPool[5],
    villageBank.house1fPool[6],
    villageBank.house2fPool[3],
    villageBank.house1fPool[7],
    villageBank.buildingPool[1],
    villageBank.house1fPool[8],
    villageBank.house2fPool[4],
    villageBank.house1fPool[9],
    villageBank.house2fPool[5],
    villageBank.buildingPool[2],
  ];
  const villageRightSlots: VillageStructureSlot[] = [
    villageBank.house2fPool[6],
    villageBank.house1fPool[10],
    villageBank.house1fPool[11],
    villageBank.buildingPool[3],
    villageBank.house1fPool[12],
    villageBank.house2fPool[7],
    villageBank.house1fPool[13],
    villageBank.house1fPool[14],
    villageBank.house2fPool[8],
    villageBank.buildingPool[4],
    villageBank.house1fPool[15],
    villageBank.house1fPool[16],
    villageBank.house2fPool[9],
    villageBank.house1fPool[17],
    villageBank.house1fPool[18],
    villageBank.buildingPool[5],
    villageBank.house2fPool[10],
    villageBank.house1fPool[19],
    villageBank.house2fPool[11],
  ];
  const villageGroundOffsetY = (distFromRoadEdge: number): number => {
    const d = Math.max(0, distFromRoadEdge);
    if (d <= 8) return (d / 8) * 0.22;
    if (d <= 22) return 0.22 + ((d - 8) / 14) * 0.04;
    return 0.26 + Math.min(1, (d - 22) / 24) * 0.08;
  };

  // Pooled Blowing Wind Streaks & Dry Leaves (Stage 3: Windy African Savanna)
  const windSandGeo = new THREE.BoxGeometry(1.85, 0.028, 0.028);
  const windSandMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.28,
  });
  const windSandMesh = new THREE.InstancedMesh(windSandGeo, windSandMat, WIND_SAND_COUNT);
  windSandMesh.frustumCulled = false;
  windSandMesh.visible = false;
  scene.add(windSandMesh);
  const windSandParticles = Array.from({ length: WIND_SAND_COUNT }, (_, i) => ({
    x: (((i * 47) % 100) / 100 - 0.5) * 52,
    y: 0.35 + ((i * 61) % 100) / 100 * 11.5,
    z: (((i * 89) % 100) / 100) * 56 - 8,
    vx: 28 + ((i * 17) % 12) * 1.5,
    vy: (((i * 29) % 10) - 5) * 0.14,
    sc: 0.65 + (i % 5) * 0.22,
  }));

  const windLeafGeo = new THREE.CircleGeometry(0.24, 4);
  windLeafGeo.scale(1.55, 0.72, 1);
  const windLeafMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  const windLeafMesh = new THREE.InstancedMesh(windLeafGeo, windLeafMat, WIND_LEAF_COUNT);
  windLeafMesh.frustumCulled = false;
  windLeafMesh.visible = false;
  scene.add(windLeafMesh);
  const DRY_LEAF_COLORS = [0xd97706, 0xb45309, 0x9a3412, 0xca8a04, 0xa16207, 0xea580c];
  const _leafColor = new THREE.Color();
  const windLeafParticles = Array.from({ length: WIND_LEAF_COUNT }, (_, i) => {
    _leafColor.setHex(DRY_LEAF_COLORS[i % DRY_LEAF_COLORS.length]);
    windLeafMesh.setColorAt(i, _leafColor);
    return {
      x: (((i * 53) % 100) / 100 - 0.5) * 54,
      y: 0.35 + ((i * 73) % 100) / 100 * 9.5,
      z: (((i * 97) % 100) / 100) * 58 - 8,
      vx: 14 + ((i * 19) % 10) * 1.35,
      vy: -0.6 + ((i * 31) % 10) * 0.18,
      spinX: 3.5 + (i % 6) * 0.9,
      spinY: 4.0 + (i % 5) * 1.1,
      sc: 0.72 + (i % 4) * 0.22,
    };
  });
  if (windLeafMesh.instanceColor) windLeafMesh.instanceColor.needsUpdate = true;

  // Rustic Low-Poly Hillside Windmills (Pooled landmarks along right riverbank)
  const wmTowerGeo = new THREE.CylinderGeometry(0.95, 1.75, 5.6, 7);
  wmTowerGeo.translate(0, 2.8, 0);
  const wmTowerMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd6, roughness: 0.86, flatShading: true });
  const wmRoofGeo = new THREE.ConeGeometry(1.3, 1.5, 7);
  wmRoofGeo.translate(0, 6.2, 0);
  const wmRoofMat = new THREE.MeshStandardMaterial({ color: 0xb85c38, roughness: 0.78, flatShading: true });
  const wmBladeGeo = new THREE.BoxGeometry(0.45, 3.2, 0.1);
  wmBladeGeo.translate(0, 1.7, 0);
  const wmBladeMat = new THREE.MeshStandardMaterial({ color: 0xb67b42, roughness: 0.8 });
  const wmHubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.45, 8);
  wmHubGeo.rotateX(Math.PI / 2);

  const windmills: Array<{ root: THREE.Group; blades: THREE.Group }> = [];
  for (let i = 0; i < WINDMILL_COUNT; i++) {
    const root = new THREE.Group();
    const tower = new THREE.Mesh(wmTowerGeo, wmTowerMat);
    const roof = new THREE.Mesh(wmRoofGeo, wmRoofMat);
    if (!isSoftwareGl) {
      tower.castShadow = true;
      roof.castShadow = true;
    }
    const blades = new THREE.Group();
    blades.position.set(0, 4.9, 1.15);
    blades.add(new THREE.Mesh(wmHubGeo, wmBladeMat));
    for (let b = 0; b < 4; b++) {
      const arm = new THREE.Mesh(wmBladeGeo, wmBladeMat);
      arm.rotation.z = (b * Math.PI) / 2;
      blades.add(arm);
    }
    root.add(tower, roof, blades);
    root.rotation.y = -0.45;
    scene.add(root);
    windmills.push({ root, blades });
  }

  // Yellow Chevron Curve Warning Signs
  const chevronPoleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6);
  chevronPoleGeo.translate(0, 1.1, 0);
  const chevronBoardGeo = new THREE.BoxGeometry(1.1, 1.1, 0.08);
  chevronBoardGeo.translate(0, 2.15, 0);
  const chevronBoardMat = new THREE.MeshStandardMaterial({
    map: chevronTex,
    color: 0xffffff,
    roughness: 0.45,
  });
  const chevronPoleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 });
  const chevronSigns: THREE.Group[] = [];
  for (let i = 0; i < 8; i++) {
    const sg = new THREE.Group();
    sg.add(new THREE.Mesh(chevronPoleGeo, chevronPoleMat));
    sg.add(new THREE.Mesh(chevronBoardGeo, chevronBoardMat));
    scene.add(sg);
    chevronSigns.push(sg);
  }

  // Build Hero Thai Tuk-Tuk, Rear Backrest Nameplate & 7 Pooled Multiplayer Opponent Tuk-Tuks
  const tukTuk: TukTukRig = buildTukTukModel(maxAniso);
  const localNameplate: OverheadNameplateRig = buildOverheadNameplate();
  localNameplate.sprite.visible = false;
  tukTuk.bodyGroup.add(localNameplate.sprite);
  scene.add(tukTuk.root);

  interface RemoteRacerSlot {
    active: boolean;
    racerId: string;
    rig: TukTukRig;
    nameplate: OverheadNameplateRig;
    lastServerZ: number;
    targetZ: number;
    displayZ: number;
    targetLane: number;
    displayLane: number;
    targetYaw: number;
    displayYaw: number;
    targetRoll: number;
    displayRoll: number;
    speed: number;
    wheelAngle: number;
    isDrifting: boolean;
    boostActive: boolean;
    wheelieFactor: number;
    stageFinished: boolean;
    stageCrashed: boolean;
    colorHex: number;
    countryCode: string;
    mountedPassengers: AnimalKind[];
  }

  const MAX_REMOTE_POOL = 7;
  const remotePool: RemoteRacerSlot[] = Array.from({ length: MAX_REMOTE_POOL }, () => {
    const rig = buildTukTukModel(maxAniso, { disableSpotLight: true, lightweight: true });
    const nameplate = buildOverheadNameplate();
    rig.bodyGroup.add(nameplate.sprite);
    rig.root.visible = false;
    scene.add(rig.root);
    return {
      active: false,
      racerId: '',
      rig,
      nameplate,
      lastServerZ: 0,
      targetZ: 0,
      displayZ: 0,
      targetLane: 0,
      displayLane: 0,
      targetYaw: 0,
      displayYaw: 0,
      targetRoll: 0,
      displayRoll: 0,
      speed: 0,
      wheelAngle: 0,
      isDrifting: false,
      boostActive: false,
      wheelieFactor: 0,
      stageFinished: false,
      stageCrashed: false,
      colorHex: 0x1e66ff,
      countryCode: 'th',
      mountedPassengers: [],
    };
  });

  const garageBay: GarageEnvironment = buildGarageEnvironment(maxAniso, isSoftwareGl);
  garageBay.setActive(false);
  scene.add(garageBay.root);

  const stageDecorBank: StageDecorBank = createStageDecorBank(maxAniso, isSoftwareGl);
  scene.add(stageDecorBank.root);

  // Pooled Skid Marks (Twin tire ribbons behind rear wheels during drift)
  const skidGeo = new THREE.PlaneGeometry(0.32, 1.35);
  skidGeo.rotateX(-Math.PI / 2);
  const skidMat = new THREE.MeshBasicMaterial({
    color: 0x292524,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, SKID_POOL_COUNT);
  skidMesh.frustumCulled = false;
  skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  skidMesh.visible = false;
  scene.add(skidMesh);
  let skidIdle = true;
  const skidRing: SkidSlot[] = Array.from({ length: SKID_POOL_COUNT }, () => ({
    x: 0,
    y: -100,
    z: 0,
    yaw: 0,
    age: 0,
    active: false,
  }));
  let skidCursor = 0;

  // Pooled Tire Smoke / Mist Clouds (behind rear tires on sunlit paved road)
  const dustGeo = new THREE.IcosahedronGeometry(0.27, 0);
  const dustMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.92,
    transparent: true,
    opacity: 0.42,
  });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, DUST_POOL_COUNT);
  dustMesh.frustumCulled = false;
  dustMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dustMesh.visible = false;
  scene.add(dustMesh);
  let dustIdle = true;
  const dustRing: ParticleSlot[] = Array.from({ length: DUST_POOL_COUNT }, () => ({
    active: false,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    life: 0.65,
    scale: 1,
    colorHex: 0xdccbb2,
  }));
  let dustCursor = 0;

  // Pooled Burst Particles (gold/orange sparks on pickups, hits & drifts)
  const burstGeo = new THREE.OctahedronGeometry(0.22, 0);
  const burstMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const burstMesh = new THREE.InstancedMesh(burstGeo, burstMat, BURST_POOL_COUNT);
  burstMesh.frustumCulled = false;
  burstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  burstMesh.visible = false;
  scene.add(burstMesh);
  let burstIdle = true;
  const burstRing: ParticleSlot[] = Array.from({ length: BURST_POOL_COUNT }, () => ({
    active: false,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    life: 0.55,
    scale: 1,
    colorHex: 0xfacc15,
  }));
  let burstCursor = 0;

  // Pooled Throwable Bombs + Expanding Blast Shockwave Rings (zero-GC during gameplay)
  const bombProjSphereGeo = new THREE.SphereGeometry(0.24, 12, 10);
  const bombProjCollarGeo = new THREE.CylinderGeometry(0.08, 0.095, 0.09, 10);
  const bombProjSparkGeo = new THREE.SphereGeometry(0.075, 8, 6);
  const bombProjIronMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.3,
    metalness: 0.55,
  });
  const bombProjBrassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.3,
    metalness: 0.78,
  });
  const bombProjSparkMat = new THREE.MeshBasicMaterial({ color: 0xff6b00 });
  const shockwaveGeo = new THREE.RingGeometry(0.6, 1.05, 24);
  shockwaveGeo.rotateX(-Math.PI / 2);

  interface BombProjectileSlot {
    active: boolean;
    startZ: number;
    startLane: number;
    targetZ: number;
    targetLane: number;
    age: number;
    duration: number;
    mesh: THREE.Group;
  }
  const bombSlots: BombProjectileSlot[] = Array.from({ length: BOMB_POOL_COUNT }, () => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(bombProjSphereGeo, bombProjIronMat);
    const c = new THREE.Mesh(bombProjCollarGeo, bombProjBrassMat);
    c.position.y = 0.22;
    const sp = new THREE.Mesh(bombProjSparkGeo, bombProjSparkMat);
    sp.position.set(0.04, 0.32, 0);
    g.add(b, c, sp);
    g.visible = false;
    scene.add(g);
    return {
      active: false,
      startZ: 0,
      startLane: 0,
      targetZ: 0,
      targetLane: 0,
      age: 0,
      duration: 0.42,
      mesh: g,
    };
  });

  interface ShockwaveSlot {
    active: boolean;
    age: number;
    life: number;
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }
  const shockwaveSlots: ShockwaveSlot[] = Array.from({ length: BOMB_POOL_COUNT }, () => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(shockwaveGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    return { active: false, age: 0, life: 0.42, mesh, mat };
  });

  // Pooled 3D Celebration Fireworks (Rockets + Glowing Multi-Color Radial Spark Bursts)
  const FIREWORK_ROCKET_COUNT = 6;
  const FIREWORK_SPARK_COUNT = 260;
  const FIREWORK_COLORS = [0xfde047, 0xfb7185, 0x38bdf8, 0x4ade80, 0xe879f9, 0xfb923c];

  const fireworkRocketGeo = new THREE.ConeGeometry(0.12, 0.46, 6);
  const fireworkRocketMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const fireworkRocketMesh = new THREE.InstancedMesh(
    fireworkRocketGeo,
    fireworkRocketMat,
    FIREWORK_ROCKET_COUNT
  );
  fireworkRocketMesh.frustumCulled = false;
  fireworkRocketMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fireworkRocketMesh.visible = false;
  scene.add(fireworkRocketMesh);
  let fireworkRocketIdle = true;

  const fireworkSparkGeo = new THREE.OctahedronGeometry(0.18, 0);
  const fireworkSparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireworkSparkMesh = new THREE.InstancedMesh(
    fireworkSparkGeo,
    fireworkSparkMat,
    FIREWORK_SPARK_COUNT
  );
  fireworkSparkMesh.frustumCulled = false;
  fireworkSparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fireworkSparkMesh.visible = false;
  scene.add(fireworkSparkMesh);
  let fireworkSparkIdle = true;

  interface FireworkRocketSlot {
    active: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    fuseTime: number;
    colorHex: number;
  }
  const fireworkRockets: FireworkRocketSlot[] = Array.from(
    { length: FIREWORK_ROCKET_COUNT },
    (_, i) => {
      fireworkRocketMesh.setColorAt(i, new THREE.Color(0xfde047));
      return {
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        fuseTime: 0.6,
        colorHex: 0xfde047,
      };
    }
  );
  if (fireworkRocketMesh.instanceColor) fireworkRocketMesh.instanceColor.needsUpdate = true;

  const fireworkSparks: ParticleSlot[] = Array.from({ length: FIREWORK_SPARK_COUNT }, (_, i) => {
    fireworkSparkMesh.setColorAt(i, new THREE.Color(0xfde047));
    return {
      active: false,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      life: 1.0,
      scale: 1,
      colorHex: 0xfde047,
    };
  });
  if (fireworkSparkMesh.instanceColor) fireworkSparkMesh.instanceColor.needsUpdate = true;
  let fireworkSparkCursor = 0;

  const explodeFirework = (x: number, y: number, z: number, primaryColorHex: number) => {
    const secondaryColorHex =
      FIREWORK_COLORS[(FIREWORK_COLORS.indexOf(primaryColorHex) + 2) % FIREWORK_COLORS.length];
    const sparkTotal = 36;
    for (let i = 0; i < sparkTotal; i++) {
      const slot = fireworkSparks[fireworkSparkCursor];
      fireworkSparkCursor = (fireworkSparkCursor + 1) % FIREWORK_SPARK_COUNT;
      // Uniform golden-angle spherical burst distribution + playful radial speed spread
      const u = ((i + 0.5) / sparkTotal) * 2 - 1;
      const theta = i * 2.39996 + Math.random() * 0.25;
      const rad = Math.sqrt(Math.max(0, 1 - u * u));
      const speed = 7.5 + Math.random() * 6.5;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(theta) * rad * speed;
      slot.vy = u * speed + 2.2;
      slot.vz = Math.sin(theta) * rad * speed;
      slot.age = 0;
      slot.life = 0.9 + Math.random() * 0.45;
      slot.scale = 0.85 + Math.random() * 0.7;
      slot.colorHex = i % 3 === 0 ? secondaryColorHex : i % 7 === 0 ? 0xffffff : primaryColorHex;
    }
    gameAudio.playFireworkPop();
  };

  const launchFirework = (x: number, y: number, z: number) => {
    const slot = fireworkRockets.find((r) => !r.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = (Math.random() - 0.5) * 3.2;
    slot.vy = 14.5 + Math.random() * 4.5;
    slot.vz = (Math.random() - 0.5) * 2.4;
    slot.age = 0;
    slot.fuseTime = 0.48 + Math.random() * 0.28;
    slot.colorHex = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
    gameAudio.playFireworkLaunch();
  };

  // Pooled 3D Multi-Color Paper Shoot (Confetti Cannons) around the Tuk-Tuk on stage clear
  const CONFETTI_POOL_COUNT = 260;
  const CONFETTI_COLORS = [
    0xfef08a,
    0xf43f5e,
    0x38bdf8,
    0x4ade80,
    0xc084fc,
    0xfb923c,
    0xf472b6,
    0x22d3ee,
  ];
  const confettiGeo = new THREE.PlaneGeometry(0.17, 0.29);
  const confettiMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, CONFETTI_POOL_COUNT);
  confettiMesh.frustumCulled = false;
  confettiMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  confettiMesh.visible = false;
  const initConfettiColor = new THREE.Color();
  const initConfettiZeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < CONFETTI_POOL_COUNT; i++) {
    initConfettiColor.setHex(CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
    confettiMesh.setColorAt(i, initConfettiColor);
    confettiMesh.setMatrixAt(i, initConfettiZeroMat);
  }
  if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
  scene.add(confettiMesh);
  let confettiIdle = true;

  interface ConfettiSlot {
    active: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    rz: number;
    spinX: number;
    spinY: number;
    spinZ: number;
    flutterPhase: number;
    age: number;
    life: number;
    scale: number;
    colorHex: number;
  }
  const confettiRing: ConfettiSlot[] = Array.from({ length: CONFETTI_POOL_COUNT }, () => ({
    active: false,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    spinX: 0,
    spinY: 0,
    spinZ: 0,
    flutterPhase: 0,
    age: 0,
    life: 2.6,
    scale: 1,
    colorHex: 0xfef08a,
  }));
  let confettiCursor = 0;

  const shootConfettiCannons = (
    carX: number,
    roadY: number,
    carZ: number,
    cannonCount = 4,
    leadVelX = 0,
    leadVelZ = 0
  ) => {
    const slipsPerCannon = Math.max(10, Math.floor(44 / Math.max(1, cannonCount)));
    const baseAngle = Math.random() * Math.PI * 2;
    for (let c = 0; c < cannonCount; c++) {
      const ang = baseAngle + (c / cannonCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const radius = 3.7 + Math.random() * 1.45;
      const originX = carX + Math.cos(ang) * radius;
      const originY = roadY + 0.45 + Math.random() * 0.55;
      const originZ = carZ + Math.sin(ang) * radius;
      const toCenterX = carX - originX;
      const toCenterZ = carZ - originZ;
      const horizLen = Math.hypot(toCenterX, toCenterZ) || 1;
      const dirX = toCenterX / horizLen;
      const dirZ = toCenterZ / horizLen;

      for (let p = 0; p < slipsPerCannon; p++) {
        const slot = confettiRing[confettiCursor];
        confettiCursor = (confettiCursor + 1) % CONFETTI_POOL_COUNT;
        slot.active = true;
        slot.x = originX + (Math.random() - 0.5) * 0.4;
        slot.y = originY + (Math.random() - 0.5) * 0.28;
        slot.z = originZ + (Math.random() - 0.5) * 0.4;
        const speedHoriz = 4.8 + Math.random() * 4.6;
        const perpSpread = (Math.random() - 0.5) * 4.4;
        slot.vx = dirX * speedHoriz - dirZ * perpSpread + leadVelX;
        slot.vy = 6.2 + Math.random() * 5.2;
        slot.vz = dirZ * speedHoriz + dirX * perpSpread + leadVelZ;
        slot.rx = Math.random() * Math.PI * 2;
        slot.ry = Math.random() * Math.PI * 2;
        slot.rz = Math.random() * Math.PI * 2;
        slot.spinX = (Math.random() - 0.5) * 16;
        slot.spinY = (Math.random() - 0.5) * 16;
        slot.spinZ = (Math.random() - 0.5) * 14;
        slot.flutterPhase = Math.random() * Math.PI * 2;
        slot.age = 0;
        slot.life = 2.4 + Math.random() * 1.1;
        slot.scale = 0.8 + Math.random() * 0.55;
        slot.colorHex = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
      }
    }
    gameAudio.playConfettiPop();
  };

  // Pooled 3D Wind Speed Streaks (stream past camera edges at high velocity / boost)
  const streakGeo = new THREE.BoxGeometry(0.022, 0.022, 4.6);
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.52,
  });
  const streakMesh = new THREE.InstancedMesh(streakGeo, streakMat, SPEED_STREAK_COUNT);
  streakMesh.frustumCulled = false;
  streakMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  streakMesh.visible = false;
  scene.add(streakMesh);
  const streakOffsets = Array.from({ length: SPEED_STREAK_COUNT }, (_, i) => {
    const angle = (i / SPEED_STREAK_COUNT) * Math.PI * 2 + (i % 3) * 0.4;
    const rad = 3.2 + (i % 5) * 1.1;
    return {
      rx: Math.cos(angle) * rad,
      ry: 0.8 + Math.abs(Math.sin(angle)) * 3.1,
      zProg: (i / SPEED_STREAK_COUNT) * 32,
    };
  });

  // Shared Geometries & Materials for Dynamic Entities (Obstacles, Pickups, Stage Gates)
  const shadowDiscGeo = new THREE.CircleGeometry(1.0, 14);
  shadowDiscGeo.rotateX(-Math.PI / 2);
  const entityShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const barrierBoardMat = new THREE.MeshStandardMaterial({
    map: barrierTex,
    color: 0xffffff,
    roughness: 0.5,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc2935b, roughness: 0.85 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const whiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const coinRimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.48,
    metalness: 0.78,
    roughness: 0.2,
  });
  const coinFaceMat = new THREE.MeshStandardMaterial({
    map: coinTex,
    color: 0xffffff,
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
    metalness: 0.45,
    roughness: 0.24,
  });
  const wrenchMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    metalness: 0.85,
    roughness: 0.2,
  });
  const gatePillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.2 });
  const gateBannerMat = new THREE.MeshStandardMaterial({
    map: gateBannerTex,
    color: 0xffffff,
    roughness: 0.35,
  });
  const finishPillarMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.4,
  });
  const finishBannerMat = new THREE.MeshStandardMaterial({
    map: finishBannerTex,
    color: 0xffffff,
    emissive: 0xfef08a,
    emissiveIntensity: 0.32,
    roughness: 0.3,
  });

  const buildEntityVisual = (
    kind: TrackEntity['kind'],
    subKind: TrackEntity['subKind']
  ): THREE.Group => {
    const g = new THREE.Group();
    if (kind === 'gate') {
      const pGeo = new THREE.BoxGeometry(0.55, 5.2, 0.55);
      const pL = new THREE.Mesh(pGeo, gatePillarMat);
      pL.position.set(-ROAD_HALF_WIDTH - 0.3, 2.6, 0);
      const pR = new THREE.Mesh(pGeo, gatePillarMat);
      pR.position.set(ROAD_HALF_WIDTH + 0.3, 2.6, 0);
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry((ROAD_HALF_WIDTH + 0.6) * 2, 1.15, 0.45),
        gateBannerMat
      );
      banner.position.set(0, 5.1, 0);
      g.add(pL, pR, banner);
      return g;
    }

    if (kind === 'finish') {
      const pGeo = new THREE.BoxGeometry(0.85, 6.4, 0.85);
      const pL = new THREE.Mesh(pGeo, finishPillarMat);
      pL.position.set(-ROAD_HALF_WIDTH - 0.4, 3.2, 0);
      const pR = new THREE.Mesh(pGeo, finishPillarMat);
      pR.position.set(ROAD_HALF_WIDTH + 0.4, 3.2, 0);
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry((ROAD_HALF_WIDTH + 0.9) * 2, 1.8, 0.55),
        finishBannerMat
      );
      banner.position.set(0, 6.1, 0);
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 1.6),
        finishBannerMat
      );
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.05, 0);
      g.add(pL, pR, banner, strip);
      return g;
    }

    const disc = new THREE.Mesh(shadowDiscGeo, entityShadowMat);
    disc.position.y = 0.03;
    disc.scale.setScalar(kind === 'obstacle' ? 1.2 : 0.85);
    g.add(disc);

    if (kind === 'obstacle') {
      if (subKind === 'barrier') {
        const board = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.62, 0.24), barrierBoardMat);
        board.position.y = 0.88;
        board.castShadow = !isSoftwareGl;
        const legGeo = new THREE.BoxGeometry(0.16, 1.05, 0.65);
        const legL = new THREE.Mesh(legGeo, woodMat);
        legL.position.set(-0.92, 0.52, 0);
        const legR = new THREE.Mesh(legGeo, woodMat);
        legR.position.set(0.92, 0.52, 0);
        g.add(board, legL, legR);
      } else if (subKind === 'cone') {
        for (const ox of [-0.52, 0.52]) {
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.62), coneMat);
          base.position.set(ox, 0.06, 0);
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 8), coneMat);
          cone.position.set(ox, 0.48, 0);
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.18, 8), whiteTrimMat);
          ring.position.set(ox, 0.55, 0);
          g.add(base, cone, ring);
        }
      } else if (subKind === 'crates') {
        const box1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 1.1), woodMat);
        box1.position.set(-0.45, 0.48, 0);
        const box2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.95), woodMat);
        box2.position.set(0.55, 0.43, 0.1);
        const box3 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.78, 0.85), woodMat);
        box3.position.set(0, 1.25, 0);
        g.add(box1, box2, box3);
      } else {
        // Street vendor pushcart
        const cartBody = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.9, 1.2),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.5 })
        );
        cartBody.position.y = 0.65;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), whiteTrimMat);
        pole.position.set(0, 1.5, 0);
        const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.45, 8), coneMat);
        umbrella.position.set(0, 2.3, 0);
        g.add(cartBody, pole, umbrella);
      }
    } else {
      // Pickups float cleanly at y=0.85 with shadow disc below
      const spinner = new THREE.Group();
      spinner.position.y = 0.88;
      if (subKind === 'coin') {
        const coin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.64, 0.64, 0.16, 18).rotateX(Math.PI / 2),
          [coinRimMat, coinFaceMat, coinFaceMat]
        );
        spinner.add(coin);
      } else {
        // Repair wrench
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.92, 0.14), wrenchMat);
        const head = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.09, 8, 12, Math.PI * 1.4), wrenchMat);
        head.position.y = 0.48;
        head.rotation.z = 0.8;
        spinner.add(handle, head);
      }
      g.userData.spinner = spinner;
      g.add(spinner);
    }

    return g;
  };

  // Flying Birds Pool (9 low-poly animated soaring birds across the scenic sky)
  interface BirdAgent {
    rig: BirdRig;
    baseLat: number;
    baseAlt: number;
    zOffset: number;
    speedLat: number;
    speedFwd: number;
    flapOffset: number;
    glideBias: number;
  }
  const BIRD_COUNT = 9;
  const birds: BirdAgent[] = [];
  for (let i = 0; i < BIRD_COUNT; i++) {
    const rig = buildBirdRig(i);
    rig.root.scale.setScalar(0.85 + (i % 3) * 0.16);
    scene.add(rig.root);
    birds.push({
      rig,
      baseLat: ((i % 5) - 2) * 8.5,
      baseAlt: 10.5 + (i % 4) * 2.4,
      zOffset: 16 + i * 11.5,
      speedLat: (i % 2 === 0 ? 1 : -1) * (1.8 + (i % 3) * 0.65),
      speedFwd: 4.5 + (i % 3) * 1.4,
      flapOffset: i * 1.37,
      glideBias: i % 3 === 0 ? 0.35 : 0.1,
    });
  }
  let birdChirpTimer = 1.6;

  // Game & Simulation State
  let phase: GamePhase = 'title';
  let currentStage: StageNumber = 1;
  let totalDistanceBase = 0;
  let totalGatesBase = 0;
  let maxDriftCarry = 0;
  let titleAutoZ = 0;
  let countdownElapsed = 0;
  let lastCountdownStep: 3 | 2 | 1 | 0 | null = null;
  let goBannerTimer = 0;
  let finishSpawned = false;
  let finishCarZ = STAGE_TARGET_METERS;
  let finishStopZ = STAGE_TARGET_METERS + 15.5;
  let finishCoastSpeed = 0;
  let fireworkSpawnTimer = 0;
  let confettiShootTimer = 0;

  let equippedLoadout: EquippedLoadout = { ...DEFAULT_EQUIPPED_LOADOUT };
  let carriedBombCount = 0;
  let garageOrbitYaw = Math.PI * 0.25;
  let garageDragging = false;
  let garageLastPointerX = 0;
  let garageActivePointerId: number | null = null;
  let garageActiveTouchId: number | null = null;
  let tukState: TukTukState = createInitialTukTukState(0, equippedLoadout, 0, carriedBombCount);
  let nextSpawnZ = 42;
  let nextGateZ = GATE_INTERVAL_METERS;
  let nextAnimalZ = 32;
  let animalIdxSeq = 1;
  let animalSpeciesCursor = 0;
  let nextRareObstacleZ = 145;
  let rareObstacleCursor = 0;
  let localMountedPassengers: AnimalKind[] = [];
  const ANIMAL_SPECIES_CYCLE: AnimalKind[] = [
    'dog',
    'rabbit',
    'chicken',
    'cat',
    'duck',
    'squirrel',
  ];
  let entityIdSeq = 1;
  const entities: TrackEntity[] = [];
  const entityMeshes = new Map<number, THREE.Group>();
  const animals: CrossingAnimal[] = [];
  const animalMeshes = new Map<number, CrossingAnimalRig>();

  // Input Tracking
  const keysHeld = new Set<string>();
  const touchInput: InputState = { steer: 0, drift: false, boost: false, brake: false, siren: false };
  let sirenQueued = false;
  let bombQueued = false;
  let slowMoQueued = false;
  let nitroQueued = false;
  let wheelieFactor = 0;
  let isRainingStage = false;
  let pointerSteerOverride: number | null = null;
  let prevGamepadPause = false;
  let prevGamepadCameraToggle = false;

  // Camera & Juice State
  const _vec3A = new THREE.Vector3();
  const _vec3B = new THREE.Vector3();
  const _povEye = new THREE.Vector3();
  const _povLook = new THREE.Vector3();
  const _mat4 = new THREE.Matrix4();
  const _quat = new THREE.Quaternion();
  const _euler = new THREE.Euler();
  const _scaleVec = new THREE.Vector3();
  const _color = new THREE.Color();

  const camPos = new THREE.Vector3(0, 4.2, 8);
  const camLook = new THREE.Vector3(0, 1.2, -14);
  let cameraViewMode: CameraViewMode = 'chase';
  try {
    const savedCam = localStorage.getItem('tuktuk_camera_view');
    if (savedCam === 'pov' || savedCam === 'chase') {
      cameraViewMode = savedCam;
    }
  } catch {
    // ignore storage errors
  }
  let cameraTrauma = 0;
  let hitstopTimer = 0;
  let collisionHopY = 0;
  let collisionHopVel = 0;
  let wheelSpinAngle = 0;
  let dustEmitAccum = 0;
  let skidEmitAccum = 0;
  let hudUpdateAccum = 0;
  let telemetryAccum = 0;
  let multiplayerMode = false;
  let multiplayerImmortalMode = false;
  let soloFinalVictoryCelebration = false;
  let localPaintConfig: TukTukPaintConfig = { ...DEFAULT_PAINT_CONFIG };
  let localAccentColorHex = DEFAULT_PAINT_CONFIG.body;
  let mpCelebrationWinner: {
    racerId: string;
    isLocal: boolean;
    name: string;
    colorHex?: number;
    countryCode?: string;
  } | null = null;
  let currentTimeOfDay: TimeOfDay = 'day';
  let graphicsQuality: GraphicsQuality = 'high';
  let baseFogNear = 95;
  let baseFogFar = 228;
  try {
    const savedGfx = localStorage.getItem('tuktuk_gfx_quality');
    if (savedGfx === 'low' || savedGfx === 'medium' || savedGfx === 'high') {
      graphicsQuality = savedGfx;
    }
  } catch {
    // ignore storage errors
  }

  const applyGraphicsQuality = () => {
    const fog = scene.fog as THREE.Fog;
    const maxTex = renderer.capabilities.maxTextureSize || 2048;
    if (graphicsQuality === 'low') {
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = false;
      sunLight.castShadow = false;
      fog.near = baseFogNear * 0.78;
      fog.far = baseFogFar * 0.76;
    } else if (graphicsQuality === 'medium') {
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(Math.max(1.0, window.devicePixelRatio || 1), 1.35)
      );
      renderer.shadowMap.enabled = !isSoftwareGl;
      sunLight.castShadow = !isSoftwareGl;
      sunLight.shadow.radius = 1.6;
      const targetShadowSize = 1024;
      if (!isSoftwareGl && sunLight.shadow.mapSize.x !== targetShadowSize) {
        sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
        sunLight.shadow.map?.dispose();
        sunLight.shadow.map = null;
      }
      fog.near = baseFogNear * 0.92;
      fog.far = baseFogFar * 0.9;
    } else {
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(Math.max(1.25, window.devicePixelRatio || 1), 2.0)
      );
      renderer.shadowMap.enabled = !isSoftwareGl;
      sunLight.castShadow = !isSoftwareGl;
      sunLight.shadow.radius = 1.25;
      const targetShadowSize = Math.min(2048, maxTex);
      if (!isSoftwareGl && sunLight.shadow.mapSize.x !== targetShadowSize) {
        sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
        sunLight.shadow.map?.dispose();
        sunLight.shadow.map = null;
      }
      fog.near = baseFogNear;
      fog.far = baseFogFar;
    }
  };
  let lastBestScore = 0;
  try {
    lastBestScore = Number(localStorage.getItem('tuktuk_local_best') || '0') || 0;
  } catch {
    lastBestScore = 0;
  }

  interface TimeOfDayAtmospherePreset {
    fogHex: number;
    fogNear: number;
    fogFar: number;
    zenith: number;
    highMid: number;
    lowMid: number;
    horizon: number;
    horizonGlow: number;
    horizonGlowStrength: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    sunColor: number;
    sunIntensity: number;
    rimColor: number;
    rimIntensity: number;
    cloudColor: number;
    cloudEmissive: number;
    cloudEmissiveIntensity: number;
    mountainTint: number;
    capTint: number;
    starsVisible: boolean;
    starOpacity: number;
    brightStarOpacity: number;
    moonVisible: boolean;
    embersVisible: boolean;
    emberOpacity: number;
    headlightSpotIntensity: number;
    headlightConesVisible: boolean;
    exposure: number;
    envIntensity: number;
    sunSpritesVisible: boolean;
    sunRaysOpacity: number;
  }

  const TIME_OF_DAY_PRESETS: Record<TimeOfDay, TimeOfDayAtmospherePreset> = {
    morning: {
      fogHex: 0xd6a44e,
      fogNear: 84,
      fogFar: 230,
      zenith: 0x066385,
      highMid: 0x3e7d82,
      lowMid: 0x9d9960,
      horizon: 0xf2b544,
      horizonGlow: 0xffce64,
      horizonGlowStrength: 0.22,
      hemiSky: 0x4294aa,
      hemiGround: 0x785a28,
      hemiIntensity: 0.94,
      sunColor: 0xffd270,
      sunIntensity: 2.08,
      rimColor: 0x7ec0cf,
      rimIntensity: 0.48,
      cloudColor: 0xf5ecd6,
      cloudEmissive: 0x6f8e88,
      cloudEmissiveIntensity: 0.34,
      mountainTint: 0x56747d,
      capTint: 0xfff1d4,
      starsVisible: true,
      starOpacity: 0.54,
      brightStarOpacity: 0.42,
      moonVisible: false,
      embersVisible: false,
      emberOpacity: 0,
      headlightSpotIntensity: 0,
      headlightConesVisible: false,
      exposure: 1.03,
      envIntensity: 0.22,
      sunSpritesVisible: true,
      sunRaysOpacity: 0.34,
    },
    day: {
      fogHex: 0xd4c890,
      fogNear: 104,
      fogFar: 252,
      zenith: 0x3b56e6,
      highMid: 0x6384f5,
      lowMid: 0xb0c2f5,
      horizon: 0xf4e396,
      horizonGlow: 0xfce79c,
      horizonGlowStrength: 0.16,
      hemiSky: 0x9eb8ff,
      hemiGround: 0x5b6438,
      hemiIntensity: 0.92,
      sunColor: 0xfff6e0,
      sunIntensity: 2.24,
      rimColor: 0x9cb8ff,
      rimIntensity: 0.48,
      cloudColor: 0xffffff,
      cloudEmissive: 0xc8d8ff,
      cloudEmissiveIntensity: 0.44,
      mountainTint: 0x5b76c2,
      capTint: 0xf8fafc,
      starsVisible: false,
      starOpacity: 0,
      brightStarOpacity: 0,
      moonVisible: false,
      embersVisible: false,
      emberOpacity: 0,
      headlightSpotIntensity: 0,
      headlightConesVisible: false,
      exposure: 1.03,
      envIntensity: 0.25,
      sunSpritesVisible: true,
      sunRaysOpacity: 0.56,
    },
    evening: {
      fogHex: 0xd45f7a,
      fogNear: 84,
      fogFar: 228,
      zenith: 0x0c228c,
      highMid: 0x6e2898,
      lowMid: 0xc43c88,
      horizon: 0xf46d87,
      horizonGlow: 0xff8e7c,
      horizonGlowStrength: 0.22,
      hemiSky: 0x8858cc,
      hemiGround: 0x6e3a42,
      hemiIntensity: 0.96,
      sunColor: 0xff9c90,
      sunIntensity: 2.02,
      rimColor: 0xe06bb5,
      rimIntensity: 0.65,
      cloudColor: 0xf8cfe2,
      cloudEmissive: 0x8750a6,
      cloudEmissiveIntensity: 0.36,
      mountainTint: 0x7a3f75,
      capTint: 0xffd6e8,
      starsVisible: true,
      starOpacity: 0.46,
      brightStarOpacity: 0.58,
      moonVisible: false,
      embersVisible: true,
      emberOpacity: 0.84,
      headlightSpotIntensity: 18,
      headlightConesVisible: true,
      exposure: 1.04,
      envIntensity: 0.21,
      sunSpritesVisible: true,
      sunRaysOpacity: 0.32,
    },
    night: {
      fogHex: 0x107c9b,
      fogNear: 92,
      fogFar: 234,
      zenith: 0x03236b,
      highMid: 0x063d82,
      lowMid: 0x0a6396,
      horizon: 0x1185a3,
      horizonGlow: 0x1ea8c4,
      horizonGlowStrength: 0.14,
      hemiSky: 0x3282c4,
      hemiGround: 0x2d3c4e,
      hemiIntensity: 1.12,
      sunColor: 0x88ceff,
      sunIntensity: 1.54,
      rimColor: 0xf59e0b,
      rimIntensity: 0.58,
      cloudColor: 0xb8dcf0,
      cloudEmissive: 0x1b527a,
      cloudEmissiveIntensity: 0.42,
      mountainTint: 0x12416e,
      capTint: 0xdbeafe,
      starsVisible: true,
      starOpacity: 0.88,
      brightStarOpacity: 0.96,
      moonVisible: true,
      embersVisible: true,
      emberOpacity: 0.88,
      headlightSpotIntensity: 40,
      headlightConesVisible: true,
      exposure: 1.09,
      envIntensity: 0.22,
      sunSpritesVisible: false,
      sunRaysOpacity: 0,
    },
  };

  const applyStageTheme = (stage: StageNumber, timeOfDay: TimeOfDay = currentTimeOfDay) => {
    currentTimeOfDay = timeOfDay;
    invalidateWorldGeometryCache();
    gameAudio.setMusicStage(stage);
    stageDecorBank.setStage(stage, timeOfDay);
    const fog = scene.fog as THREE.Fog;
    const tod = TIME_OF_DAY_PRESETS[timeOfDay];
    const isDarkTimeOfDay = timeOfDay === 'evening' || timeOfDay === 'night';

    const setSunVisualsVisible = (visible: boolean, raysOp = 0.56) => {
      sunGlowSprite.visible = visible;
      sunRaysSprite.visible = visible;
      sunRaysMat.opacity = raysOp;
      horizonGlowSprite.visible = visible;
      flareSpriteA.visible = visible && timeOfDay === 'day';
      flareSpriteB.visible = visible && timeOfDay === 'day';
      sunDisc.visible = visible;
      for (const s of sunShaftSprites) {
        s.visible = visible && timeOfDay !== 'night';
      }
    };

    const setHillTerrainStyle = (
      leftMode: 'grass' | 'savanna' | 'sand' | 'snow_earth' | 'flat',
      leftTintHex: number,
      rightMode: 'grass' | 'savanna' | 'sand' | 'snow_earth' | 'flat' = leftMode,
      rightTintHex: number = leftTintHex
    ) => {
      const resolveTex = (mode: 'grass' | 'savanna' | 'sand' | 'snow_earth' | 'flat') =>
        mode === 'grass'
          ? grassTex
          : mode === 'savanna'
            ? savannaTex
            : mode === 'sand'
              ? sandTex
              : mode === 'snow_earth'
                ? snowEarthTex
                : null;
      leftHill.mat.map = resolveTex(leftMode);
      leftHill.mat.color.setHex(leftTintHex);
      leftHill.mat.needsUpdate = true;
      rightHill.mat.map = resolveTex(rightMode);
      rightHill.mat.color.setHex(rightTintHex);
      rightHill.mat.needsUpdate = true;
    };

    // Reset stage-specific optional pools before activating the stage theme
    cactusTrunks.visible = false;
    cactusArmsL.visible = false;
    cactusArmsR.visible = false;
    acaciaTrunks.visible = false;
    acaciaCrowns.visible = false;
    savannaTuftsMesh.visible = false;
    savannaGroup.visible = false;
    villageGroup.visible = false;
    cityBuildingsMesh.visible = false;
    palmTrunks.visible = false;
    palmFronds.visible = false;
    marineGroup.visible = false;
    oceanMesh.visible = false;
    splashDropMesh.visible = false;
    for (const r of splashRings) {
      r.active = false;
      r.mesh.visible = false;
    }
    heavyCloudGroup.visible = false;
    snowMesh.visible = false;
    rainMesh.visible = false;
    rainSplashMesh.visible = false;
    windSandMesh.visible = false;
    windLeafMesh.visible = false;
    emberPoints.visible = false;
    fireflyPoints.visible = false;
    riverMesh.visible = false;
    pineTrunks.visible = false;
    pineFoliageA.visible = false;
    pineFoliageB.visible = false;
    puffTrunks.visible = false;
    puffCrowns.visible = false;
    rocksMesh.visible = false;
    shrubsMesh.visible = false;
    lampPosts.visible = false;
    lampBulbs.visible = false;
    lampPools.visible = false;
    for (const pl of nightPointLights) pl.intensity = 0;
    for (const wm of windmills) wm.root.visible = false;
    for (const cap of mountainCaps) cap.visible = false;
    for (const b of birds) {
      b.rig.root.visible = stage === 1 || stage === 5 || stage === 6;
      b.rig.setCoastalSeagull(stage === 6);
    }

    // Default road & fence styling (overridden in Snow / Ice Road)
    roadMat.color.setHex(0xffffff);
    roadMat.roughness = 0.68;
    roadMat.metalness = 0.08;
    fenceMat.color.setHex(0xc87f3c);

    // 1. Apply Randomized Time-of-Day Atmosphere (Sky, Fog, Lighting, Stars, Moon, Embers, Headlights)
    skyHorizonColor.setHex(tod.fogHex);
    fog.color.setHex(tod.fogHex);
    fog.near = tod.fogNear;
    fog.far = tod.fogFar;
    skyMat.uniforms.zenithColor.value.setHex(tod.zenith);
    skyMat.uniforms.highMidColor.value.setHex(tod.highMid);
    skyMat.uniforms.lowMidColor.value.setHex(tod.lowMid);
    skyMat.uniforms.horizonColor.value.setHex(tod.horizon);
    skyMat.uniforms.horizonGlowColor.value.setHex(tod.horizonGlow);
    skyMat.uniforms.horizonGlowStrength.value = tod.horizonGlowStrength;

    hemiLight.color.setHex(tod.hemiSky);
    hemiLight.groundColor.setHex(tod.hemiGround);
    hemiLight.intensity = tod.hemiIntensity;
    sunLight.color.setHex(tod.sunColor);
    sunLight.intensity = tod.sunIntensity;
    rimLight.color.setHex(tod.rimColor);
    rimLight.intensity = tod.rimIntensity;

    mountainMat.color.setHex(tod.mountainTint);
    mountainCapMat.color.setHex(tod.capTint);
    cloudMat.color.setHex(tod.cloudColor);
    cloudMat.emissive.setHex(tod.cloudEmissive);
    cloudMat.emissiveIntensity = tod.cloudEmissiveIntensity;

    starPoints.visible = tod.starsVisible;
    starMat.opacity = tod.starOpacity;
    brightStarPoints.visible = tod.starsVisible;
    brightStarMat.opacity = tod.brightStarOpacity;
    moonGroup.visible = tod.moonVisible;
    emberPoints.visible = tod.embersVisible;
    emberMat.opacity = tod.emberOpacity;

    tukTuk.headlightSpot.intensity = tod.headlightSpotIntensity;
    tukTuk.headlightCones.visible = tod.headlightConesVisible;
    renderer.toneMappingExposure = tod.exposure;
    scene.environmentIntensity = tod.envIntensity;
    setSunVisualsVisible(false);

    // 2. Apply Stage-Specific Biome, Terrain, Foliage & Stage Lighting Overrides
    if (stage === 1) {
      // Stage 1: Countryside River & Windmills
      setHillTerrainStyle('grass', 0xffffff);
      riverMesh.visible = true;
      riverMat.color.setHex(timeOfDay === 'night' ? 0x0e7490 : timeOfDay === 'evening' ? 0x3894c8 : 0x1ca3ec);
      riverMat.emissive.setHex(timeOfDay === 'night' ? 0x083344 : 0x0284c7);
      riverMat.roughness = 0.14;
      pineTrunks.visible = true;
      pineFoliageA.visible = true;
      pineFoliageB.visible = true;
      puffTrunks.visible = true;
      puffCrowns.visible = true;
      rocksMesh.visible = true;
      shrubsMesh.visible = true;
      for (const wm of windmills) wm.root.visible = true;
    } else if (stage === 2) {
      // Stage 2: Desert Cacti Canyon & Illuminated Streetlamps
      setHillTerrainStyle('flat', 0xbd8e56);
      fenceMat.color.setHex(0x9a6b3e);
      cactusTrunks.visible = true;
      cactusArmsL.visible = true;
      cactusArmsR.visible = true;
      rocksMesh.visible = true;
      shrubsMesh.visible = true;
      lampPosts.visible = true;
      if (isDarkTimeOfDay) {
        lampBulbs.visible = true;
        lampPools.visible = true;
        lampGlowMat.opacity = timeOfDay === 'night' ? 0.52 : 0.38;
        for (const pl of nightPointLights) {
          pl.color.setHex(0xffd27d);
          pl.intensity = timeOfDay === 'night' ? 20 : 12;
        }
      }
    } else if (stage === 3) {
      // Stage 3: Windy African Savanna
      setHillTerrainStyle('savanna', 0xf0d2be);
      fenceMat.color.setHex(0x8a5a32);
      acaciaTrunks.visible = true;
      acaciaCrowns.visible = true;
      savannaTuftsMesh.visible = true;
      savannaGroup.visible = true;
      rocksMesh.visible = true;
      shrubsMesh.visible = true;
      windSandMesh.visible = true;
      windLeafMesh.visible = true;
    } else if (stage === 4) {
      // Stage 4: Snowy Alpine Mountains
      setHillTerrainStyle('snow_earth', 0xfff5e2);
      roadMat.color.setHex(0xe6ecf4);
      roadMat.roughness = 0.56;
      fenceMat.color.setHex(0x7c5938);
      for (const cap of mountainCaps) cap.visible = true;
      riverMesh.visible = true;
      riverMat.color.setHex(timeOfDay === 'night' ? 0x1e6091 : 0x7fd1d8);
      riverMat.emissive.setHex(timeOfDay === 'night' ? 0x0c3454 : 0x2a7684);
      riverMat.roughness = 0.14;
      pineTrunks.visible = true;
      pineFoliageA.visible = true;
      pineFoliageB.visible = true;
      rocksMesh.visible = true;
      snowMesh.visible = true;
    } else if (stage === 5) {
      // Stage 5: Village & Countryside Town
      setHillTerrainStyle('grass', 0xffffff);
      fenceMat.color.setHex(0xb8763e);
      puffTrunks.visible = true;
      puffCrowns.visible = true;
      shrubsMesh.visible = true;
      villageGroup.visible = true;
    } else if (stage === 6) {
      // Stage 6: Tropical Coastal Beach (Left Golden Sand + Turquoise Ocean w/ Splashing Dolphins, Right Lush Green Hillside + Beach Cafes)
      if (timeOfDay === 'day') {
        // Extra crisp azure coastal sky for sunny daytime beach (Concept Art #2)
        skyHorizonColor.setHex(0xa8e8ff);
        fog.color.setHex(0xa8e8ff);
        fog.near = 108;
        fog.far = 256;
        skyMat.uniforms.zenithColor.value.setHex(0x0268d1);
        skyMat.uniforms.highMidColor.value.setHex(0x0ea5e9);
        skyMat.uniforms.lowMidColor.value.setHex(0x38bdf8);
        skyMat.uniforms.horizonColor.value.setHex(0xbbf0ff);
        skyMat.uniforms.horizonGlowColor.value.setHex(0xfef3c7);
        skyMat.uniforms.horizonGlowStrength.value = 0.24;
        hemiLight.color.setHex(0x8fd8ff);
        hemiLight.groundColor.setHex(0xd6b87c);
        hemiLight.intensity = 0.98;
        sunLight.color.setHex(0xfff8dc);
        sunLight.intensity = 2.32;
        rimLight.color.setHex(0x38bdf8);
        rimLight.intensity = 0.5;
        mountainMat.color.setHex(0x4b74c4);
        cloudMat.color.setHex(0xffffff);
        cloudMat.emissive.setHex(0xdbeafe);
        cloudMat.emissiveIntensity = 0.45;
      }
      setHillTerrainStyle('sand', 0xfff4d8, 'grass', 0xecfde4);
      roadMat.color.setHex(0xffffff);
      roadMat.roughness = 0.62;
      roadMat.metalness = 0.08;
      fenceMat.color.setHex(0xb4723c);
      oceanMesh.visible = true;
      oceanMat.color.setHex(
        timeOfDay === 'morning'
          ? 0xfff0d4
          : timeOfDay === 'evening'
            ? 0xf7c2d8
            : timeOfDay === 'night'
              ? 0x6ec3e8
              : 0xffffff
      );
      oceanMat.emissive.setHex(timeOfDay === 'night' ? 0x064e6f : 0x0284c7);
      oceanMat.emissiveIntensity = timeOfDay === 'night' ? 0.24 : 0.16;
      oceanMat.roughness = 0.12;
      palmTrunks.visible = true;
      palmFronds.visible = true;
      marineGroup.visible = true;
      splashDropMesh.visible = true;
      rocksMesh.visible = true;
      if (tod.sunSpritesVisible) {
        setSunVisualsVisible(true, tod.sunRaysOpacity);
      }
    } else if (stage === 7) {
      // Stage 7: Christmas Wonderland (Emerald aurora accent at night, Glossy Ice-Blue Road)
      if (timeOfDay === 'night') {
        skyMat.uniforms.horizonGlowColor.value.setHex(0x34d399);
        skyMat.uniforms.horizonGlowStrength.value = 0.2;
      }
      setHillTerrainStyle('snow_earth', 0xeaf4ff);
      roadMat.color.setHex(0xa8d8ff);
      roadMat.roughness = 0.14;
      roadMat.metalness = 0.38;
      fenceMat.color.setHex(0x854d27);
      for (const cap of mountainCaps) cap.visible = true;
      pineTrunks.visible = true;
      pineFoliageA.visible = true;
      pineFoliageB.visible = true;
      snowMesh.visible = true;
    } else {
      // Stage 8: Japanese Sakura
      if (timeOfDay === 'day') {
        skyHorizonColor.setHex(0xc2e2ff);
        fog.color.setHex(0xc2e2ff);
        fog.near = 106;
        fog.far = 252;
        skyMat.uniforms.zenithColor.value.setHex(0x0284c7);
        skyMat.uniforms.highMidColor.value.setHex(0x38bdf8);
        skyMat.uniforms.lowMidColor.value.setHex(0x7dd3fc);
        skyMat.uniforms.horizonColor.value.setHex(0xdbeafe);
        skyMat.uniforms.horizonGlowColor.value.setHex(0xfbcfe8);
        skyMat.uniforms.horizonGlowStrength.value = 0.16;
        mountainMat.color.setHex(0x6e7dc9);
        mountainCapMat.color.setHex(0xeef2ff);
      }
      setHillTerrainStyle('grass', 0xdcfce7);
      for (const cap of mountainCaps) cap.visible = true;
      rocksMesh.visible = true;
      shrubsMesh.visible = true;
    }

    if (isRainingStage && stage !== 4 && stage !== 7) {
      rainMesh.visible = true;
      rainSplashMesh.visible = true;
      roadMat.color.setHex(0xd6e2f0);
      roadMat.roughness = 0.18;
      roadMat.metalness = 0.22;
      fog.near *= 0.85;
      fog.far *= 0.86;
      sunLight.intensity *= 0.76;
      hemiLight.intensity *= 0.88;
      tukTuk.headlightCones.visible = true;
      tukTuk.headlightSpot.intensity = Math.max(tukTuk.headlightSpot.intensity, 14);
    }

    if (timeOfDay === 'night') {
      fireflyPoints.visible = true;
      fireflySwarmActive = Math.random() < 0.72;
      fireflySwarmEnvelope = fireflySwarmActive ? 0.65 : 0.0;
      fireflyPhaseTimer = 5.0 + Math.random() * 5.0;
    } else {
      fireflyPoints.visible = false;
      fireflySwarmActive = false;
      fireflySwarmEnvelope = 0;
    }

    baseFogNear = fog.near;
    baseFogFar = fog.far;
    applyGraphicsQuality();
  };

  const clearEntities = () => {
    for (const [, mesh] of entityMeshes) {
      scene.remove(mesh);
    }
    entityMeshes.clear();
    entities.length = 0;

    for (const [, rig] of animalMeshes) {
      scene.remove(rig.root);
      rig.dispose();
    }
    animalMeshes.clear();
    animals.length = 0;
  };

  const spawnBurst = (x: number, y: number, z: number, colorHex: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const slot = burstRing[burstCursor];
      burstCursor = (burstCursor + 1) % BURST_POOL_COUNT;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 3 + Math.random() * 6;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = 2.5 + Math.random() * 5.5;
      slot.vz = Math.sin(angle) * spd;
      slot.age = 0;
      slot.life = 0.45 + Math.random() * 0.25;
      slot.scale = 0.8 + Math.random() * 0.6;
      slot.colorHex = colorHex;
    }
  };

  const spawnAheadEntities = () => {
    const maxSpawnZ = STAGE_TARGET_METERS - 40;
    while (nextSpawnZ < Math.min(tukState.z + 185, maxSpawnZ)) {
      const diff = getDifficultyForDistance(nextSpawnZ, currentStage);
      const isObstacle = Math.random() < diff.obstacleRatio;

      if (isObstacle) {
        const obsChoices: ObstacleKind[] = ['barrier', 'cone', 'crates', 'cart'];
        const subKind = obsChoices[Math.floor(Math.random() * obsChoices.length)];
        const lane = (Math.random() * 2 - 1) * (ROAD_HALF_WIDTH - 1.65);
        const entity: TrackEntity = {
          id: entityIdSeq++,
          kind: 'obstacle',
          subKind,
          z: nextSpawnZ,
          laneOffset: lane,
          radius: subKind === 'barrier' ? 1.15 : 0.9,
          active: true,
        };
        entities.push(entity);
        const mesh = buildEntityVisual('obstacle', subKind);
        scene.add(mesh);
        entityMeshes.set(entity.id, mesh);

        // Pair an inviting coin line on the safe opposite lane (Solo only; disabled in Multiplayer)
        if (!multiplayerMode) {
          const safeLane = lane > 0 ? -Math.min(3.5, lane + 1.5) : Math.min(3.5, Math.abs(lane) + 1.5);
          const coinEntity: TrackEntity = {
            id: entityIdSeq++,
            kind: 'pickup',
            subKind: 'coin',
            z: nextSpawnZ + 2.5,
            laneOffset: Math.max(-ROAD_HALF_WIDTH + 1.4, Math.min(ROAD_HALF_WIDTH - 1.4, safeLane)),
            radius: 0.85,
            active: true,
          };
          entities.push(coinEntity);
          const cMesh = buildEntityVisual('pickup', 'coin');
          scene.add(cMesh);
          entityMeshes.set(coinEntity.id, cMesh);
        }
      } else {
        const roll = Math.random();
        let subKind: PickupKind | null = 'coin';
        if (roll > 0.91 && tukState.hp < tukState.maxHp) subKind = 'wrench';
        else if (multiplayerMode) subKind = null;

        if (subKind) {
          const lane = (Math.random() * 2 - 1) * (ROAD_HALF_WIDTH - 1.5);
          const count = subKind === 'coin' ? 3 : 1;
          for (let c = 0; c < count; c++) {
            const entity: TrackEntity = {
              id: entityIdSeq++,
              kind: 'pickup',
              subKind,
              z: nextSpawnZ + c * 4.5,
              laneOffset: lane,
              radius: 0.9,
              active: true,
            };
            entities.push(entity);
            const mesh = buildEntityVisual('pickup', subKind);
            scene.add(mesh);
            entityMeshes.set(entity.id, mesh);
          }
        }
      }

      nextSpawnZ += diff.spawnSpacing + Math.random() * 8;
    }

    while (nextGateZ < Math.min(tukState.z + 185, STAGE_TARGET_METERS - 150)) {
      const gateEntity: TrackEntity = {
        id: entityIdSeq++,
        kind: 'gate',
        subKind: 'gate',
        z: nextGateZ,
        laneOffset: 0,
        radius: 0,
        active: true,
      };
      entities.push(gateEntity);
      const mesh = buildEntityVisual('gate', 'gate');
      scene.add(mesh);
      entityMeshes.set(gateEntity.id, mesh);
      nextGateZ += GATE_INTERVAL_METERS;
    }

    if (!finishSpawned && tukState.z >= STAGE_TARGET_METERS - 210) {
      finishSpawned = true;
      const finishEntity: TrackEntity = {
        id: entityIdSeq++,
        kind: 'finish',
        subKind: 'finish',
        z: STAGE_TARGET_METERS,
        laneOffset: 0,
        radius: 0,
        active: true,
      };
      entities.push(finishEntity);
      const finishMesh = buildEntityVisual('finish', 'finish');
      scene.add(finishMesh);
      entityMeshes.set(finishEntity.id, finishMesh);
    }

    const speedBySpecies: Record<AnimalKind, number> = {
      rabbit: 6.2,
      squirrel: 6.6,
      cat: 5.8,
      dog: 5.5,
      chicken: 4.5,
      duck: 4.2,
      camel: 4.4,
      lion: 6.4,
      giraffe: 4.8,
      elephant: 4.5,
      zebra: 6.2,
      tiger: 6.5,
      gazelle: 6.8,
      penguin: 3.8,
      seal: 4.3,
      crab: 4.6,
      turtle: 2.9,
      reindeer: 6.4,
      snowman: 3.1,
      ninja: 7.4,
      person1: 3.4,
      person2: 3.4,
      person3: 3.4,
      person4: 3.4,
      person5: 3.4,
    };

    while (nextAnimalZ < Math.min(tukState.z + 170, STAGE_TARGET_METERS - 60)) {
      const species: AnimalKind =
        currentStage === 6
          ? animalSpeciesCursor % 2 === 0
            ? 'crab'
            : 'turtle'
          : currentStage === 7
            ? animalSpeciesCursor % 2 === 0
              ? 'reindeer'
              : 'snowman'
            : currentStage === 8
              ? 'ninja'
              : ANIMAL_SPECIES_CYCLE[animalSpeciesCursor % ANIMAL_SPECIES_CYCLE.length];
      animalSpeciesCursor++;
      const dir: -1 | 1 = animalSpeciesCursor % 2 === 0 ? 1 : -1;
      const startLane = dir > 0 ? -(ROAD_HALF_WIDTH + 2.6) : ROAD_HALF_WIDTH + 2.6;
      const animal: CrossingAnimal = {
        id: animalIdxSeq++,
        species,
        z: nextAnimalZ,
        laneOffset: startLane,
        direction: dir,
        speed: speedBySpecies[species],
        triggered: false,
        soundPlayed: false,
        active: true,
        animPhase: Math.random() * 6,
      };
      animals.push(animal);
      const rig = buildCrossingAnimalRig(species, shadowTex);
      scene.add(rig.root);
      animalMeshes.set(animal.id, rig);
      nextAnimalZ += (currentStage >= 6 ? 30 : 34) + Math.random() * 14;
    }

    // Rare stage-specific crossing obstacles (Camel in Stage 2, full Savanna wildlife in Stage 3, Penguin/Seal in Stage 4, Pedestrians in Stage 5)
    while (
      currentStage >= 2 &&
      currentStage <= 5 &&
      nextRareObstacleZ < Math.min(tukState.z + 170, STAGE_TARGET_METERS - 80)
    ) {
      let rareSpecies: AnimalKind = 'camel';
      if (currentStage === 2) {
        rareSpecies = 'camel';
      } else if (currentStage === 3) {
        const savannaCrossing: AnimalKind[] = [
          'lion',
          'giraffe',
          'zebra',
          'tiger',
          'elephant',
          'gazelle',
        ];
        rareSpecies = savannaCrossing[rareObstacleCursor % savannaCrossing.length];
      } else if (currentStage === 4) {
        rareSpecies = rareObstacleCursor % 2 === 0 ? 'penguin' : 'seal';
      } else {
        const people: AnimalKind[] = ['person1', 'person2', 'person3', 'person4', 'person5'];
        rareSpecies = people[rareObstacleCursor % people.length];
      }
      rareObstacleCursor++;
      const dir: -1 | 1 = rareObstacleCursor % 2 === 0 ? 1 : -1;
      const startLane = dir > 0 ? -(ROAD_HALF_WIDTH + 2.8) : ROAD_HALF_WIDTH + 2.8;
      const rareAnimal: CrossingAnimal = {
        id: animalIdxSeq++,
        species: rareSpecies,
        z: nextRareObstacleZ,
        laneOffset: startLane,
        direction: dir,
        speed: speedBySpecies[rareSpecies],
        triggered: false,
        soundPlayed: false,
        active: true,
        animPhase: Math.random() * 6,
      };
      animals.push(rareAnimal);
      const rig = buildCrossingAnimalRig(rareSpecies, shadowTex);
      scene.add(rig.root);
      animalMeshes.set(rareAnimal.id, rig);
      nextRareObstacleZ +=
        currentStage === 3 ? 145 + Math.random() * 65 : 240 + Math.random() * 110;
    }

    // Prune passed entities far behind Tuk-Tuk
    for (let i = entities.length - 1; i >= 0; i--) {
      if (entities[i].z < tukState.z - 25 || !entities[i].active) {
        const mesh = entityMeshes.get(entities[i].id);
        if (mesh) {
          scene.remove(mesh);
          entityMeshes.delete(entities[i].id);
        }
        entities.splice(i, 1);
      }
    }

    for (let i = animals.length - 1; i >= 0; i--) {
      if (animals[i].z < tukState.z - 22 || !animals[i].active) {
        const rig = animalMeshes.get(animals[i].id);
        if (rig) {
          scene.remove(rig.root);
          rig.dispose();
          animalMeshes.delete(animals[i].id);
        }
        animals.splice(i, 1);
      }
    }
  };

  const syncEntityPositions = (rawDt: number) => {
    for (const ent of entities) {
      const mesh = entityMeshes.get(ent.id);
      if (!mesh) continue;
      mesh.visible = ent.active && phase !== 'title';
      if (!mesh.visible) continue;
      const ex = roadCenterX(ent.z) + ent.laneOffset;
      const ey = roadElevationY(ent.z);
      mesh.position.set(ex, ey, -ent.z);
      mesh.rotation.y = -Math.atan(roadCenterSlopeX(ent.z));
      if (mesh.userData.spinner) {
        (mesh.userData.spinner as THREE.Object3D).rotation.y += rawDt * 2.8;
      }
    }

    for (const animal of animals) {
      const rig = animalMeshes.get(animal.id);
      if (!rig) continue;
      rig.root.visible = animal.active && phase !== 'title';
      if (!rig.root.visible) continue;

      const ax = roadCenterX(animal.z) + animal.laneOffset;
      const edgeLift = Math.max(0, Math.abs(animal.laneOffset) - ROAD_HALF_WIDTH) * 0.1;
      const ay = roadElevationY(animal.z) + edgeLift;
      rig.root.position.set(ax, ay, -animal.z);

      const roadYaw = -Math.atan(roadCenterSlopeX(animal.z));
      rig.root.rotation.y = roadYaw + (animal.direction > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);

      const p = animal.animPhase;
      const moving = animal.triggered;
      const sp = animal.species;
      if (sp === 'rabbit' || sp === 'squirrel') {
        const hopHeight = moving ? Math.abs(Math.sin(p)) * (sp === 'rabbit' ? 0.42 : 0.28) : Math.abs(Math.sin(p * 0.5)) * 0.08;
        rig.bodyPivot.position.y = hopHeight;
        rig.bodyPivot.rotation.x = moving ? Math.cos(p) * 0.2 : 0;
        rig.tail.rotation.x = Math.sin(p * 1.4) * 0.25;
      } else if (sp === 'chicken' || sp === 'duck') {
        rig.bodyPivot.position.y = moving ? Math.abs(Math.sin(p * 1.3)) * 0.09 : 0;
        rig.bodyPivot.rotation.z = moving ? Math.sin(p) * 0.16 : 0;
        rig.head.rotation.x = moving ? Math.sin(p * 2.2) * 0.22 : Math.sin(p) * 0.08;
        if (rig.wingL && rig.wingR) {
          const flap = moving ? 0.35 + Math.abs(Math.sin(p * 1.6)) * 0.55 : 0.08;
          rig.wingL.rotation.z = flap;
          rig.wingR.rotation.z = -flap;
        }
      } else if (sp === 'penguin') {
        rig.bodyPivot.position.y = moving ? Math.abs(Math.sin(p * 1.4)) * 0.07 : 0;
        rig.bodyPivot.rotation.z = moving ? Math.sin(p * 1.2) * 0.22 : Math.sin(p * 0.5) * 0.06;
        if (rig.wingL && rig.wingR) {
          const flap = moving ? 0.22 + Math.abs(Math.sin(p * 1.5)) * 0.42 : 0.08;
          rig.wingL.rotation.z = flap;
          rig.wingR.rotation.z = -flap;
        }
      } else if (sp === 'seal') {
        rig.bodyPivot.position.y = moving ? Math.abs(Math.sin(p * 1.2)) * 0.12 : 0;
        rig.bodyPivot.rotation.x = moving ? Math.sin(p * 1.2) * 0.12 : 0;
        rig.tail.rotation.x = Math.sin(p * 1.4) * 0.22;
        if (rig.wingL && rig.wingR) {
          const flap = moving ? Math.sin(p * 1.5) * 0.35 : 0.05;
          rig.wingL.rotation.y = flap;
          rig.wingR.rotation.y = -flap;
        }
      } else if (sp === 'crab') {
        rig.bodyPivot.position.y = moving ? Math.abs(Math.sin(p * 2.0)) * 0.06 : 0;
        rig.bodyPivot.rotation.z = moving ? Math.sin(p * 2.2) * 0.12 : 0;
        if (rig.wingL && rig.wingR) {
          rig.wingL.rotation.x = moving ? -0.25 + Math.sin(p * 2.4) * 0.28 : Math.sin(p) * 0.12;
          rig.wingR.rotation.x = moving ? -0.25 + Math.cos(p * 2.4) * 0.28 : -Math.sin(p) * 0.12;
        }
      } else if (sp === 'turtle') {
        rig.bodyPivot.position.y = moving ? Math.abs(Math.sin(p * 1.1)) * 0.04 : 0;
        rig.bodyPivot.rotation.z = moving ? Math.sin(p * 1.1) * 0.09 : 0;
        rig.head.rotation.y = Math.sin(p * 0.9) * 0.14;
      } else if (sp === 'snowman') {
        rig.bodyPivot.position.y = moving ? Math.abs(Math.sin(p * 1.3)) * 0.12 : 0;
        rig.bodyPivot.rotation.z = moving ? Math.sin(p * 1.3) * 0.16 : Math.sin(p * 0.6) * 0.06;
        if (rig.wingL && rig.wingR) {
          const wave = Math.sin(p * 1.8) * 0.35;
          rig.wingL.rotation.z = wave;
          rig.wingR.rotation.z = -wave;
        }
      } else if (sp === 'ninja') {
        rig.bodyPivot.position.y = moving ? Math.abs(Math.sin(p * 1.8)) * 0.11 : 0;
        rig.bodyPivot.rotation.x = moving ? 0.28 : 0.08;
        if (rig.wingL && rig.wingR) {
          rig.wingL.rotation.x = moving ? -1.15 + Math.sin(p) * 0.25 : 0;
          rig.wingR.rotation.x = moving ? -1.15 - Math.sin(p) * 0.25 : 0;
        }
      } else if (sp === 'person1' || sp === 'person2' || sp === 'person3' || sp === 'person4' || sp === 'person5') {
        rig.bodyPivot.position.y = moving ? Math.abs(Math.sin(p * 1.1)) * 0.055 : 0;
        if (rig.wingL && rig.wingR) {
          const armSwing = moving ? Math.sin(p) * 0.56 : 0;
          rig.wingL.rotation.x = -armSwing;
          rig.wingR.rotation.x = armSwing;
        }
      } else if (
        sp === 'camel' ||
        sp === 'giraffe' ||
        sp === 'lion' ||
        sp === 'elephant' ||
        sp === 'zebra' ||
        sp === 'tiger' ||
        sp === 'gazelle' ||
        sp === 'reindeer'
      ) {
        rig.bodyPivot.position.y = moving
          ? Math.abs(Math.sin(p)) *
            (sp === 'lion' || sp === 'tiger' || sp === 'gazelle' || sp === 'reindeer' ? 0.18 : 0.11)
          : 0;
        rig.head.rotation.x = moving ? Math.sin(p * 1.2) * 0.1 : 0;
        rig.tail.rotation.z = Math.sin(p * 1.6) * 0.32;
        if (sp === 'elephant' && rig.wingL && rig.wingR) {
          const earFlap = Math.sin(p * 1.5) * 0.24;
          rig.wingL.rotation.y = earFlap;
          rig.wingR.rotation.y = -earFlap;
        }
      } else {
        // Cat & Dog gallop
        rig.bodyPivot.position.y = moving ? Math.abs(Math.sin(p)) * 0.14 : 0;
        rig.tail.rotation.z = Math.sin(p * 1.5) * 0.38;
      }

      for (let i = 0; i < rig.legs.length; i++) {
        const swing = moving
          ? Math.sin(p + (i % 2 === 0 ? 0 : Math.PI)) *
            (sp === 'crab' || sp === 'turtle' ? 0.42 : sp === 'ninja' ? 0.85 : 0.62)
          : 0;
        rig.legs[i].rotation.x = swing;
      }
    }
  };

  const updateTitleAutoDrive = (rawDt: number) => {
    titleAutoZ += 20 * rawDt;
    const cx = roadCenterX(titleAutoZ);
    const cy = roadElevationY(titleAutoZ);
    const roadYaw = -Math.atan(roadCenterSlopeX(titleAutoZ));
    const roadPitch = Math.atan(roadElevationSlopeY(titleAutoZ));
    const weave = Math.sin(titleAutoZ * 0.028) * 1.45;
    const weaveSlope = Math.cos(titleAutoZ * 0.028) * 1.45 * 0.028;
    const worldX = cx + weave;
    const worldZ = -titleAutoZ;

    tukTuk.bodyGroup.visible = true;
    tukTuk.root.position.set(worldX, cy, worldZ);
    tukTuk.root.rotation.set(roadPitch, roadYaw - weaveSlope * 0.4, weaveSlope * 1.2);
    tukTuk.nitroFlames.visible = false;
    tukTuk.taillightMat.emissiveIntensity = 0.75;

    wheelSpinAngle -= 20 * rawDt * 2.4;
    tukTuk.frontWheelSpin.rotation.x = wheelSpinAngle;
    tukTuk.rearLeftWheel.rotation.x = wheelSpinAngle;
    tukTuk.rearRightWheel.rotation.x = wheelSpinAngle;
    tukTuk.frontWheelGroup.rotation.y = -weaveSlope * 2.2;
    tukTuk.handleBar.rotation.y = -weaveSlope * 2.2;

    const camBack = 7.6;
    const desiredCamX = worldX - Math.sin(roadYaw) * camBack;
    const desiredCamY = cy + 2.95;
    const desiredCamZ = worldZ + Math.cos(roadYaw) * camBack;
    camPos.x = dampValue(camPos.x, desiredCamX, 6.5, rawDt);
    camPos.y = dampValue(camPos.y, desiredCamY, 6.5, rawDt);
    camPos.z = dampValue(camPos.z, desiredCamZ, 6.5, rawDt);

    const lookZ = titleAutoZ + 15;
    camLook.x = dampValue(camLook.x, roadCenterX(lookZ), 6.5, rawDt);
    camLook.y = dampValue(camLook.y, roadElevationY(lookZ) + 1.35, 6.5, rawDt);
    camLook.z = dampValue(camLook.z, -lookZ, 8.0, rawDt);

    camera.position.copy(camPos);
    camera.lookAt(camLook);
    if (Math.abs(camera.fov - 56) > 0.05) {
      camera.fov = dampValue(camera.fov, 56, 6.0, rawDt);
      camera.updateProjectionMatrix();
    }

    sunLight.position.set(worldX + 34, cy + 28, worldZ - 32);
    sunLight.target.position.set(worldX, cy, worldZ - 16);
    rimLight.position.set(worldX - 24, cy + 14, worldZ - 26);
    rimLight.target.position.set(worldX, cy, worldZ - 6);
    skyDome.position.set(worldX, cy, worldZ);
    backdropGroup.position.set(worldX, cy, worldZ);

    updateWorldGeometry(titleAutoZ);
    syncEntityPositions(rawDt);
  };

  const resetRunState = (
    stage: StageNumber = 1,
    carryScore = 0,
    carryCoinsInRun = 0,
    bombStock = carriedBombCount,
    allowRandomRain = false
  ) => {
    clearEntities();
    currentStage = stage;
    isRainingStage = allowRandomRain && stage !== 4 && stage !== 7 ? Math.random() < 0.42 : false;
    wheelieFactor = 0;
    tukTuk.setWheelieFactor(0);
    for (const slot of remotePool) {
      slot.wheelieFactor = 0;
      slot.rig.setWheelieFactor(0);
    }
    finishSpawned = false;
    finishCarZ = STAGE_TARGET_METERS;
    finishStopZ = STAGE_TARGET_METERS + 15.5;
    finishCoastSpeed = 0;
    fireworkSpawnTimer = 0;
    confettiShootTimer = 0;
    carriedBombCount = Math.max(0, Math.min(10, Math.floor(bombStock)));
    tukState = createInitialTukTukState(carryScore, equippedLoadout, carryCoinsInRun, carriedBombCount);
    tukState.immortalMode = multiplayerMode && multiplayerImmortalMode;
    tukTuk.setBombCount(tukState.bombCount);
    nextSpawnZ = 42;
    nextGateZ = GATE_INTERVAL_METERS;
    nextAnimalZ = 32;
    nextRareObstacleZ = 145;
    rareObstacleCursor = 0;
    cameraTrauma = 0;
    hitstopTimer = 0;
    collisionHopY = 0;
    collisionHopVel = 0;
    for (const s of skidRing) s.active = false;
    for (const d of dustRing) d.active = false;
    for (const b of burstRing) b.active = false;
    for (const r of fireworkRockets) r.active = false;
    for (const f of fireworkSparks) f.active = false;
    for (const c of confettiRing) c.active = false;
    for (const b of bombSlots) {
      b.active = false;
      b.mesh.visible = false;
    }
    for (const sw of shockwaveSlots) {
      sw.active = false;
      sw.mesh.visible = false;
    }
    for (const d of splashDropRing) d.active = false;
    for (const r of splashRings) {
      r.active = false;
      r.mesh.visible = false;
    }
    for (const ma of marineAgents) {
      ma.prevArcY = -0.95;
    }
    if (stage === 5) {
      villagePedestrians = createVillagePedestrians(VILLAGE_PEDESTRIAN_COUNT, 0);
    }
    currentTimeOfDay = pickRandomTimeOfDay(currentTimeOfDay);
    applyStageTheme(stage, currentTimeOfDay);
    spawnAheadEntities();
    updateWorldGeometry(0);
    syncEntityPositions(0);
  };

  const snapGarageCamera = () => {
    const cx = roadCenterX(0);
    const cy = roadElevationY(0);
    const roadYaw = -Math.atan(roadCenterSlopeX(0));
    const roadPitch = Math.atan(roadElevationSlopeY(0));
    const fwdX = -Math.sin(roadYaw);
    const fwdZ = -Math.cos(roadYaw);
    const rightX = Math.cos(roadYaw);
    const rightZ = -Math.sin(roadYaw);
    const cosT = Math.cos(garageOrbitYaw);
    const sinT = Math.sin(garageOrbitYaw);
    const dirX = cosT * fwdX + sinT * rightX;
    const dirZ = cosT * fwdZ + sinT * rightZ;
    const isPortrait = camera.aspect < 0.78;
    const camDist = isPortrait ? 7.75 : 6.05;
    const shift = isPortrait ? 0 : Math.min(1.75, Math.max(1.15, camera.aspect * 1.02));
    const camY = isPortrait ? cy + 2.15 : cy + 1.98;
    const lookY = isPortrait ? cy - 0.12 : cy + 1.24;

    tukTuk.bodyGroup.visible = true;
    tukTuk.root.position.set(cx, cy, 0);
    tukTuk.root.rotation.set(roadPitch, roadYaw, 0);
    tukTuk.nitroFlames.visible = false;
    tukTuk.frontWheelGroup.rotation.y = 0;
    tukTuk.handleBar.rotation.y = 0;
    tukTuk.driverSmile.visible = true;
    tukTuk.driverArmR.rotation.set(0, 0, 0);
    tukTuk.driverHead.rotation.set(0.04, -0.34, 0);

    garageBay.root.position.set(cx, cy, 0);
    garageBay.root.rotation.set(roadPitch, roadYaw, 0);
    garageBay.updateAnimation(performance.now() * 0.001, -cosT * camDist);

    sunLight.position.set(cx + 34, cy + 28, -32);
    sunLight.target.position.set(cx, cy, -16);
    rimLight.position.set(cx - 24, cy + 14, -26);
    rimLight.target.position.set(cx, cy, -6);
    skyDome.position.set(cx, cy, 0);
    backdropGroup.position.set(cx, cy, 0);

    camPos.set(cx + dirX * camDist, camY, dirZ * camDist);
    camLook.set(cx - dirZ * shift, lookY, dirX * shift);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.fov = isPortrait ? 48 : 46;
    camera.updateProjectionMatrix();
  };

  const setPhase = (nextPhase: GamePhase) => {
    phase = nextPhase;
    document.body.dataset.state = nextPhase;
    gameAudio.setMusicPhase(nextPhase);
    garageBay.setActive(nextPhase === 'garage');
    const showFences = nextPhase !== 'garage' && currentStage !== 8;
    fencePosts.visible = showFences;
    fenceRails.visible = showFences;
    renderer.domElement.style.cursor = nextPhase === 'garage' ? 'grab' : 'default';
    if (nextPhase !== 'playing') {
      gameAudio.silenceAll();
      keysHeld.clear();
      touchInput.steer = 0;
      touchInput.drift = false;
      touchInput.boost = false;
      touchInput.brake = false;
      touchInput.siren = false;
      sirenQueued = false;
      bombQueued = false;
      slowMoQueued = false;
      nitroQueued = false;
      pointerSteerOverride = null;
    }
    if (nextPhase !== 'playing') {
      collisionHopY = 0;
      collisionHopVel = 0;
      wheelieFactor = 0;
      tukTuk.setWheelieFactor(0);
    }
    if (nextPhase !== 'stage_clear') {
      mpCelebrationWinner = null;
      soloFinalVictoryCelebration = false;
      confettiShootTimer = 0;
      tukTuk.bodyGroup.visible = true;
      for (const c of confettiRing) c.active = false;
    }
    const usePovRig =
      cameraViewMode === 'pov' &&
      (nextPhase === 'countdown' || nextPhase === 'playing' || nextPhase === 'paused');
    tukTuk.setFirstPersonView(usePovRig);
    if (nextPhase !== 'garage') {
      garageDragging = false;
      garageActivePointerId = null;
      garageActiveTouchId = null;
    }
    if (nextPhase === 'garage') {
      garageOrbitYaw = Math.PI * 0.25;
      clearEntities();
      currentStage = 1;
      currentTimeOfDay = 'day';
      isRainingStage = false;
      tukState.z = 0;
      tukState.sirenInvulnTimer = 0;
      tukState.invulnTimer = 0;
      applyStageTheme(1, 'day');
      fencePosts.visible = false;
      fenceRails.visible = false;
      updateWorldGeometry(0);
      syncEntityPositions(0);
      tukTuk.setBombCount(carriedBombCount);
      tukTuk.updateAccessoriesAnimation(performance.now() * 0.001, 0, false, 0.016);
      snapGarageCamera();
      renderer.render(scene, camera);
      emitHud(true);
    }
    callbacksRef.current.onPhaseChange(nextPhase);
  };

  const startStageRun = (
    stage: StageNumber,
    carryScore: number,
    skipCountdown = false,
    carryCoinsInRun = 0,
    bombStock = carriedBombCount
  ) => {
    const navWithActivation = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
    if (!navWithActivation.userActivation || navWithActivation.userActivation.hasBeenActive) {
      gameAudio.unlock();
    }
    mpCelebrationWinner = null;
    soloFinalVictoryCelebration = false;
    resetRunState(stage, carryScore, carryCoinsInRun, bombStock, true);

    const cx = roadCenterX(0);
    const cy = roadElevationY(0);
    const roadYaw = -Math.atan(roadCenterSlopeX(0));
    const roadPitch = Math.atan(roadElevationSlopeY(0));
    tukTuk.bodyGroup.visible = true;
    tukTuk.root.position.set(cx, cy, 0);
    tukTuk.root.rotation.set(roadPitch, roadYaw, 0);
    if (cameraViewMode === 'pov') {
      tukTuk.setFirstPersonView(true);
      tukTuk.root.updateMatrixWorld(true);
      _povEye.set(0, 1.48, -1.05).applyMatrix4(tukTuk.root.matrixWorld);
      _povLook.set(0, 1.34, -22).applyMatrix4(tukTuk.root.matrixWorld);
      camPos.copy(_povEye);
      camLook.copy(_povLook);
    } else {
      tukTuk.setFirstPersonView(false);
      camPos.set(cx - Math.sin(roadYaw) * 6.6, cy + 3.15, Math.cos(roadYaw) * 6.6);
      camLook.set(roadCenterX(18), roadElevationY(18) + 1.4, -18);
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    if (skipCountdown) {
      goBannerTimer = 0;
      lastCountdownStep = null;
      setPhase('playing');
      emitHud(true);
      return;
    }

    countdownElapsed = 0;
    lastCountdownStep = 3;
    goBannerTimer = 0;
    setPhase('countdown');
    gameAudio.playCountdownBeep(3);
    emitHud(true);
  };

  const startNewRun = (
    skipCountdown = false,
    initialStage: StageNumber = 1,
    initialBombCount = carriedBombCount
  ) => {
    multiplayerMode = false;
    multiplayerImmortalMode = false;
    mpCelebrationWinner = null;
    soloFinalVictoryCelebration = false;
    localNameplate.sprite.visible = false;
    localAccentColorHex = localPaintConfig.body;
    tukTuk.setPaintConfig(localPaintConfig);
    for (const slot of remotePool) {
      slot.active = false;
      slot.racerId = '';
      slot.rig.root.visible = false;
      slot.mountedPassengers = [];
      slot.rig.clearCollectedAnimals();
    }
    localMountedPassengers = [];
    tukTuk.clearCollectedAnimals();
    totalDistanceBase = (initialStage - 1) * STAGE_TARGET_METERS;
    totalGatesBase = 0;
    maxDriftCarry = 0;
    startStageRun(initialStage, 0, skipCountdown, 0, initialBombCount);
  };

  const startMultiplayerStage = (opts: MultiplayerStageStartOptions) => {
    multiplayerMode = true;
    multiplayerImmortalMode = Boolean(opts.immortalMode);
    mpCelebrationWinner = null;
    soloFinalVictoryCelebration = false;
    localAccentColorHex = opts.accentColorHex || localPaintConfig.body;
    tukTuk.setPaintConfig({ ...localPaintConfig, body: localAccentColorHex });
    localNameplate.setLabel(opts.playerName, {
      isLocal: true,
      isBot: false,
      countryCode: opts.countryCode,
      accentHex: localAccentColorHex,
    });
    localNameplate.sprite.visible = true;
    localMountedPassengers = sanitizeMountedPassengers(opts.initialMountedPassengers);
    tukTuk.clearCollectedAnimals();
    for (const sp of localMountedPassengers) {
      tukTuk.mountCollectedAnimal(sp, true);
    }
    totalDistanceBase = 0;
    totalGatesBase = 0;
    maxDriftCarry = 0;
    startStageRun(
      opts.stage,
      opts.carryScore ?? 0,
      Boolean(opts.skipCountdown),
      opts.carryCoins ?? 0,
      opts.bombCount
    );
    tukState.laneOffset = opts.initialLaneOffset;
    const cx = roadCenterX(0) + tukState.laneOffset;
    const cy = roadElevationY(0);
    tukTuk.root.position.set(cx, cy, 0);
    for (const slot of remotePool) {
      slot.lastServerZ = 0;
      slot.displayZ = 0;
      slot.targetZ = 0;
      slot.displayLane = slot.targetLane;
    }
  };

  const setLocalRacerBadge: RallyEngineController['setLocalRacerBadge'] = (name, options) => {
    if (!name) {
      localNameplate.sprite.visible = false;
      return;
    }
    localNameplate.setLabel(name, {
      isLocal: true,
      isBot: false,
      countryCode: options?.countryCode,
      accentHex: options?.accentHex ?? localAccentColorHex,
      rank: options?.rank,
    });
    localNameplate.sprite.visible = multiplayerMode && phase !== 'title' && phase !== 'garage';
  };

  const syncRemoteRacers: RallyEngineController['syncRemoteRacers'] = (racers) => {
    const incomingIds = new Set<string>();
    const activeList = racers.slice(0, MAX_REMOTE_POOL);

    for (let i = 0; i < activeList.length; i++) {
      const incoming = activeList[i];
      incomingIds.add(incoming.id);
      let slot = remotePool.find((s) => s.active && s.racerId === incoming.id);
      const isNewSlot = !slot;
      if (!slot) {
        slot = remotePool.find((s) => !s.active) ?? remotePool[i];
      }
      slot.active = true;
      slot.racerId = incoming.id;
      if (isNewSlot || incoming.stageFinished || Math.abs(incoming.stageZ - slot.lastServerZ) > 0.01) {
        slot.targetZ = incoming.stageZ;
        slot.lastServerZ = incoming.stageZ;
      }
      slot.targetLane = incoming.laneOffset;
      slot.targetYaw = incoming.yawAngle;
      slot.targetRoll = incoming.rollAngle;
      slot.speed = incoming.speed;
      slot.isDrifting = incoming.isDrifting;
      slot.boostActive = incoming.boostActive;
      slot.stageFinished = incoming.stageFinished;
      slot.stageCrashed = incoming.stageCrashed;

      if (isNewSlot) {
        slot.lastServerZ = incoming.stageZ;
        slot.displayZ = incoming.stageZ;
        slot.displayLane = incoming.laneOffset;
        slot.displayYaw = incoming.yawAngle;
        slot.displayRoll = incoming.rollAngle;
      }

      if (slot.colorHex !== incoming.colorHex) {
        slot.colorHex = incoming.colorHex;
        slot.rig.setBodyColor(incoming.colorHex);
      }
      if (slot.countryCode !== incoming.countryCode) {
        slot.countryCode = incoming.countryCode;
        updateFlagTextureFromCountryCode(slot.rig.flagTexture, incoming.countryCode);
      }

      slot.nameplate.setLabel(incoming.name, {
        isBot: incoming.isBot,
        isLocal: false,
        countryCode: incoming.countryCode,
        accentHex: incoming.colorHex,
        rank: incoming.liveRank,
      });

      const incomingPassengers = sanitizeMountedPassengers(incoming.mountedPassengers);
      const needsFullPassengerRebuild =
        incomingPassengers.length < slot.mountedPassengers.length ||
        slot.mountedPassengers.some((sp, idx) => incomingPassengers[idx] !== sp);
      if (needsFullPassengerRebuild) {
        slot.rig.clearCollectedAnimals();
        for (const sp of incomingPassengers) {
          slot.rig.mountCollectedAnimal(sp, true);
        }
        slot.mountedPassengers = [...incomingPassengers];
      } else if (incomingPassengers.length > slot.mountedPassengers.length) {
        for (let pi = slot.mountedPassengers.length; pi < incomingPassengers.length; pi++) {
          slot.rig.mountCollectedAnimal(incomingPassengers[pi], true);
        }
        slot.mountedPassengers = [...incomingPassengers];
      }
    }

    for (const slot of remotePool) {
      if (slot.active && !incomingIds.has(slot.racerId)) {
        slot.active = false;
        slot.racerId = '';
        slot.rig.root.visible = false;
        slot.mountedPassengers = [];
        slot.rig.clearCollectedAnimals();
      }
    }
  };

  const clearMultiplayerMode = () => {
    multiplayerMode = false;
    multiplayerImmortalMode = false;
    mpCelebrationWinner = null;
    tukTuk.bodyGroup.visible = true;
    localNameplate.sprite.visible = false;
    localAccentColorHex = localPaintConfig.body;
    tukTuk.setPaintConfig(localPaintConfig);
    localMountedPassengers = [];
    tukTuk.clearCollectedAnimals();
    for (const slot of remotePool) {
      slot.active = false;
      slot.racerId = '';
      slot.rig.root.visible = false;
      slot.mountedPassengers = [];
      slot.rig.clearCollectedAnimals();
    }
  };

  const startMultiplayerWinnerCelebration: RallyEngineController['startMultiplayerWinnerCelebration'] = (
    winner
  ) => {
    multiplayerMode = true;
    mpCelebrationWinner = winner;
    finishCarZ = STAGE_TARGET_METERS + 18;
    finishStopZ = STAGE_TARGET_METERS + 18;
    finishCoastSpeed = 25.5;

    // Clear active obstacles/animals near or ahead of finish so the victory lap road is clean
    for (const ent of entities) {
      if (ent.z >= STAGE_TARGET_METERS - 25) {
        ent.active = false;
      }
    }
    for (const an of animals) {
      if (an.z >= STAGE_TARGET_METERS - 25) {
        an.active = false;
      }
    }

    if (!winner.isLocal) {
      let slot = remotePool.find((s) => s.active && s.racerId === winner.racerId);
      if (!slot) {
        slot = remotePool.find((s) => !s.active) ?? remotePool[0];
        slot.active = true;
        slot.racerId = winner.racerId;
        if (winner.colorHex) {
          slot.colorHex = winner.colorHex;
          slot.rig.setBodyColor(winner.colorHex);
        }
        if (winner.countryCode) {
          slot.countryCode = winner.countryCode;
          updateFlagTextureFromCountryCode(slot.rig.flagTexture, winner.countryCode);
        }
      }
      slot.stageCrashed = false;
      slot.stageFinished = true;
      slot.displayZ = finishCarZ;
      slot.targetZ = finishCarZ;
      slot.displayLane = 0;
      slot.targetLane = 0;
      slot.nameplate.setLabel(winner.name, {
        isBot: winner.racerId.startsWith('bot_'),
        isLocal: false,
        countryCode: slot.countryCode,
        accentHex: slot.colorHex,
        rank: 1,
      });
      if (winner.mountedPassengers) {
        const winPassengers = sanitizeMountedPassengers(winner.mountedPassengers);
        const mismatch =
          winPassengers.length !== slot.mountedPassengers.length ||
          winPassengers.some((sp, idx) => slot.mountedPassengers[idx] !== sp);
        if (mismatch) {
          slot.rig.clearCollectedAnimals();
          for (const sp of winPassengers) {
            slot.rig.mountCollectedAnimal(sp, true);
          }
          slot.mountedPassengers = [...winPassengers];
        }
      }
    } else {
      tukState.laneOffset = 0;
      localNameplate.setLabel(winner.name, {
        isLocal: true,
        isBot: false,
        countryCode: winner.countryCode,
        accentHex: winner.colorHex ?? localAccentColorHex,
        rank: 1,
      });
      if (winner.mountedPassengers) {
        const winPassengers = sanitizeMountedPassengers(winner.mountedPassengers);
        if (winPassengers.length > localMountedPassengers.length) {
          localMountedPassengers = [...winPassengers];
          tukTuk.clearCollectedAnimals();
          for (const sp of localMountedPassengers) {
            tukTuk.mountCollectedAnimal(sp, true);
          }
        }
      }
    }

    // Snap camera immediately to dynamic rear drone angle framing champion Tuk-Tuk in open right space
    const roadX = roadCenterX(finishCarZ);
    const roadY = roadElevationY(finishCarZ);
    const roadYaw = -Math.atan(roadCenterSlopeX(finishCarZ));
    const fwdX = -Math.sin(roadYaw);
    const fwdZ = -Math.cos(roadYaw);
    const rightX = Math.cos(roadYaw);
    const rightZ = -Math.sin(roadYaw);
    const snapDist = camera.aspect < 0.85 ? 9.8 : 8.6;
    const shiftLeft =
      camera.aspect < 0.85 ? 0.55 : Math.min(3.3, Math.max(2.15, camera.aspect * 1.72));
    camPos.set(roadX - fwdX * snapDist, roadY + 4.2, -finishCarZ - fwdZ * snapDist);
    camLook.set(
      roadX + fwdX * 6.5 - rightX * shiftLeft,
      roadY + 1.35,
      -finishCarZ + fwdZ * 6.5 - rightZ * shiftLeft
    );
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    setPhase('stage_clear');
    gameAudio.playStageFinishCelebration(true);
    confettiShootTimer = 0.36;
    fireworkSpawnTimer = 0.34;
    launchFirework(roadX + fwdX * 26 - 6.5, roadY + 1.6, -finishCarZ + fwdZ * 26);
    launchFirework(roadX + fwdX * 30 + 6.5, roadY + 1.6, -finishCarZ + fwdZ * 30);
    shootConfettiCannons(
      roadX + fwdX * 7.5,
      roadY + 0.3,
      -finishCarZ + fwdZ * 7.5,
      6,
      fwdX * 22,
      fwdZ * 22
    );
  };

  const stopMultiplayerWinnerCelebration = () => {
    mpCelebrationWinner = null;
    tukTuk.bodyGroup.visible = true;
    if (phase === 'stage_clear') {
      confettiShootTimer = 0;
      for (const c of confettiRing) c.active = false;
    }
  };

  const advanceToNextStage = () => {
    if (currentStage >= 8) {
      returnToTitle();
      return;
    }
    const nextStage = (currentStage + 1) as StageNumber;
    totalDistanceBase += STAGE_TARGET_METERS;
    totalGatesBase += tukState.gatesCleared;
    maxDriftCarry = Math.max(maxDriftCarry, Math.round(tukState.maxDriftCombo));
    const carryScore = Math.round(tukState.score);
    const carryCoins = tukState.coinsEarnedInRun;
    startStageRun(nextStage, carryScore, false, carryCoins, tukState.bombCount);
  };

  const reviveCurrentStageWithAmulet = () => {
    if (phase !== 'gameover') return;
    if (!reviveFromAmulet(tukState)) return;

    // Clear immediate hazards near the crash checkpoint so the player resumes cleanly
    for (const ent of entities) {
      if (ent.active && ent.kind === 'obstacle' && ent.z >= tukState.z - 6 && ent.z <= tukState.z + 24) {
        ent.active = false;
      }
    }
    for (const animal of animals) {
      if (animal.active && animal.z >= tukState.z - 4 && animal.z <= tukState.z + 16) {
        animal.active = false;
      }
    }

    const wx = roadCenterX(tukState.z) + tukState.laneOffset;
    const wy = roadElevationY(tukState.z);
    spawnBurst(wx, wy + 1.3, -tukState.z, 0xfbbf24, 22);
    gameAudio.playAmuletRevive();
    cameraTrauma = 0;
    hitstopTimer = 0;
    setPhase('playing');
    syncEntityPositions(0);
    emitHud(true);
  };

  const returnToTitle = () => {
    clearMultiplayerMode();
    localMountedPassengers = [];
    tukTuk.clearCollectedAnimals();
    titleAutoZ = 0;
    resetRunState(1, 0, 0, carriedBombCount);
    setPhase('title');
    updateTitleAutoDrive(0.016);
    emitHud(true);
  };

  let cachedRoadBase = Number.NaN;
  let cachedFenceBase = Number.NaN;
  let cachedPineBase = Number.NaN;
  let cachedPuffBase = Number.NaN;
  let cachedCactusBase = Number.NaN;
  let cachedAcaciaBase = Number.NaN;
  let cachedPalmBase = Number.NaN;
  let cachedTuftBase = Number.NaN;
  let cachedSavannaCell = Number.NaN;
  let cachedVillageCell = Number.NaN;
  let cachedRockBase = Number.NaN;
  let cachedShrubBase = Number.NaN;
  let cachedWindmillBase = Number.NaN;
  let cachedChevronBase = Number.NaN;
  let cachedLampBase = Number.NaN;

  const invalidateWorldGeometryCache = () => {
    cachedRoadBase = Number.NaN;
    cachedFenceBase = Number.NaN;
    cachedPineBase = Number.NaN;
    cachedPuffBase = Number.NaN;
    cachedCactusBase = Number.NaN;
    cachedAcaciaBase = Number.NaN;
    cachedPalmBase = Number.NaN;
    cachedTuftBase = Number.NaN;
    cachedSavannaCell = Number.NaN;
    cachedVillageCell = Number.NaN;
    cachedRockBase = Number.NaN;
    cachedShrubBase = Number.NaN;
    cachedWindmillBase = Number.NaN;
    cachedChevronBase = Number.NaN;
    cachedLampBase = Number.NaN;
  };

  const updateWorldGeometry = (baseZ: number) => {
    const snappedBase = Math.floor(baseZ / SEG_STEP) * SEG_STEP - SEG_BEHIND * SEG_STEP;

    // Road & Hill Ribbons (rebuilt only when advancing across a 3m road segment step)
    if (snappedBase !== cachedRoadBase) {
      cachedRoadBase = snappedBase;
      const isBeach = currentStage === 6;
      const isChristmas = currentStage === 7;
      const isSakura = currentStage === 8;
      const isVillage = currentStage === 5;
      const isAlpine = currentStage === 4;
      const isSavanna = currentStage === 3;
      const isDesert = currentStage === 2;
      const leftOffsets = isBeach ? [0, 8.2, 11.5, 16] : [0, 8, 22, 46];
      const rightOffsets = [0, 7.5, 25.5, 48];

      for (let i = 0; i <= SEG_COUNT; i++) {
        const sz = snappedBase + i * SEG_STEP;
        const cx = roadCenterX(sz);
        const cy = roadElevationY(sz);
        const slopeX = roadCenterSlopeX(sz);
        const len = Math.hypot(1, slopeX);
        const nx = 1 / len;
        const nz = slopeX / len;

        const leftX = cx - nx * ROAD_HALF_WIDTH;
        const leftZ = -sz - nz * ROAD_HALF_WIDTH * 0.4;
        const rightX = cx + nx * ROAD_HALF_WIDTH;
        const rightZ = -sz + nz * ROAD_HALF_WIDTH * 0.4;

        const rIdx = i * 6;
        roadPositions[rIdx + 0] = leftX;
        roadPositions[rIdx + 1] = cy + 0.02;
        roadPositions[rIdx + 2] = leftZ;
        roadPositions[rIdx + 3] = rightX;
        roadPositions[rIdx + 4] = cy + 0.02;
        roadPositions[rIdx + 5] = rightZ;

        roadUvs[i * 4 + 1] = sz * 0.14;
        roadUvs[i * 4 + 3] = sz * 0.14;

        const leftHeights = isBeach
          ? [0, -0.05, -0.8, -2.0]
          : isVillage
            ? [0, 0.22, 0.26, 0.34]
            : isAlpine || isChristmas
              ? [0, 1.4, 6.2 + Math.sin(sz * 0.03) * 2.0, 14.5 + Math.cos(sz * 0.02) * 3.5]
              : isSakura
                ? [0, 0.7, 3.4 + Math.sin(sz * 0.03) * 1.1, 8.4 + Math.cos(sz * 0.02) * 2.2]
                : isDesert
                  ? [0, 0.85, 3.2 + Math.sin(sz * 0.024) * 1.6, 6.8 + Math.cos(sz * 0.018) * 2.4]
                  : isSavanna
                    ? [0, 0.45, 1.7 + Math.sin(sz * 0.02) * 0.8, 4.6 + Math.cos(sz * 0.016) * 1.4]
                    : [0, 1.0, 3.9 + Math.sin(sz * 0.03) * 1.4, 8.8 + Math.cos(sz * 0.02) * 2.5];
        const rightHeights = isBeach
          ? [0, 0.35, 1.45 + Math.cos(sz * 0.025) * 0.35, 6.2 + Math.sin(sz * 0.02) * 1.8]
          : isVillage
            ? [0, 0.22, 0.26, 0.34]
            : isAlpine || isChristmas
              ? [0, 0.8, 3.2 + Math.cos(sz * 0.025) * 0.9, 13.8 + Math.sin(sz * 0.022) * 3.4]
              : isSakura
                ? [0, 0.55, 2.8 + Math.cos(sz * 0.025) * 0.65, 9.6 + Math.sin(sz * 0.02) * 2.4]
                : isDesert
                  ? [0, 0.65, 2.4 + Math.cos(sz * 0.022) * 1.1, 6.4 + Math.sin(sz * 0.019) * 2.0]
                  : isSavanna
                    ? [0, 0.45, 1.6 + Math.cos(sz * 0.02) * 0.75, 4.4 + Math.sin(sz * 0.016) * 1.3]
                    : [
                        0,
                        0.38,
                        0.22 + Math.cos(sz * 0.025) * 0.08,
                        7.6 + Math.sin(sz * 0.022) * 2.2,
                      ];
        for (let j = 0; j < 4; j++) {
          const lIdx = (i * 4 + j) * 3;
          leftHill.pos[lIdx + 0] = leftX - leftOffsets[j];
          leftHill.pos[lIdx + 1] = cy + leftHeights[j];
          leftHill.pos[lIdx + 2] = leftZ;

          const rHIdx = (i * 4 + j) * 3;
          rightHill.pos[rHIdx + 0] = rightX + rightOffsets[j];
          rightHill.pos[rHIdx + 1] = cy + rightHeights[j];
          rightHill.pos[rHIdx + 2] = rightZ;
        }

        // Sparkling turquoise river ribbon clearly visible in right meadow valley
        const rivIdx = i * 6;
        riverPositions[rivIdx + 0] = rightX + 9.8;
        riverPositions[rivIdx + 1] = cy + 0.55;
        riverPositions[rivIdx + 2] = rightZ;
        riverPositions[rivIdx + 3] = rightX + 27.5;
        riverPositions[rivIdx + 4] = cy + 0.55;
        riverPositions[rivIdx + 5] = rightZ;

        // Left-Side Turquoise Coastal Ocean Ribbon (Stage 6: starts beyond 7.8m dry sand shoreline!)
        oceanPositions[rivIdx + 0] = leftX - 115.0;
        oceanPositions[rivIdx + 1] = cy - 0.14;
        oceanPositions[rivIdx + 2] = leftZ;
        oceanPositions[rivIdx + 3] = leftX - 7.8;
        oceanPositions[rivIdx + 4] = cy - 0.14;
        oceanPositions[rivIdx + 5] = leftZ;
        oceanUvs[i * 4 + 1] = sz * 0.11;
        oceanUvs[i * 4 + 3] = sz * 0.11;
      }

      roadGeo.attributes.position.needsUpdate = true;
      roadGeo.attributes.uv.needsUpdate = true;
      roadGeo.computeVertexNormals();

      leftHill.geo.attributes.position.needsUpdate = true;
      leftHill.geo.computeVertexNormals();
      rightHill.geo.attributes.position.needsUpdate = true;
      rightHill.geo.computeVertexNormals();
      riverGeo.attributes.position.needsUpdate = true;
      riverGeo.computeVertexNormals();
      if (oceanMesh.visible) {
        oceanGeo.attributes.position.needsUpdate = true;
        oceanGeo.attributes.uv.needsUpdate = true;
        oceanGeo.computeVertexNormals();
      }
    }

    // Update Roadside Fences (Stage 6 left sand fence only; Stage 8 uses custom red Japanese bridge guardrails)
    const showFences = phase !== 'garage' && currentStage !== 8;
    fencePosts.visible = showFences;
    fenceRails.visible = showFences;
    if (showFences) {
      const fenceStep = 4.5;
      const fenceBase = Math.floor((baseZ - 18) / fenceStep) * fenceStep;
      if (fenceBase !== cachedFenceBase) {
        cachedFenceBase = fenceBase;
        const halfFence = FENCE_POST_POOL_COUNT / 2;
        for (let i = 0; i < halfFence; i++) {
          const fz = fenceBase + i * fenceStep;
          const cx = roadCenterX(fz);
          const cy = roadElevationY(fz);
          const yaw = -Math.atan(roadCenterSlopeX(fz));

          for (let side = 0; side < 2; side++) {
            const idx = i * 2 + side;
            if (currentStage === 6 && side === 1) {
              _scaleVec.set(0, 0, 0);
              _vec3A.set(0, -100, 0);
              _quat.identity();
              _mat4.compose(_vec3A, _quat, _scaleVec);
              fencePosts.setMatrixAt(idx, _mat4);
              fenceRails.setMatrixAt(idx, _mat4);
              continue;
            }
            const px = cx + (side === 0 ? -ROAD_HALF_WIDTH - 0.55 : ROAD_HALF_WIDTH + 0.55);
            _euler.set(0, yaw, 0);
            _quat.setFromEuler(_euler);
            _scaleVec.set(1, 1, 1);
            _vec3A.set(px, cy, -fz);
            _mat4.compose(_vec3A, _quat, _scaleVec);
            fencePosts.setMatrixAt(idx, _mat4);

            _vec3A.set(px, cy, -fz - fenceStep * 0.5);
            _mat4.compose(_vec3A, _quat, _scaleVec);
            fenceRails.setMatrixAt(idx, _mat4);
          }
        }
        fencePosts.instanceMatrix.needsUpdate = true;
        fenceRails.instanceMatrix.needsUpdate = true;
      }
    }

    // Update Instanced Pine Trees & Puffy Trees deterministically by world grid cell
    if (pineTrunks.visible) {
      const isSnowStage = currentStage === 4 || currentStage === 7;
      const treeStep = 4.0;
      const treeBase = Math.floor((baseZ - 20) / treeStep) * treeStep;
      if (treeBase !== cachedPineBase) {
        cachedPineBase = treeBase;
        for (let i = 0; i < PINE_POOL_COUNT; i++) {
          const slotZ = treeBase + (i % 55) * treeStep;
          const side = i < 55 ? -1 : 1;
          const hash = Math.abs(Math.sin(slotZ * 12.9898 + side * 78.233) * 43758.5453) % 1;
          const distOut =
            side < 0
              ? ROAD_HALF_WIDTH + 4.5 + hash * 28
              : hash < 0.35
                ? ROAD_HALF_WIDTH + 2.8 + (hash / 0.35) * 5.2
                : ROAD_HALF_WIDTH + 29.0 + ((hash - 0.35) / 0.65) * 14;
          const tx = roadCenterX(slotZ) + side * distOut;
          const ty =
            roadElevationY(slotZ) +
            (side > 0 && distOut > ROAD_HALF_WIDTH + 24
              ? 1.8
              : (distOut - ROAD_HALF_WIDTH) * (isSnowStage ? 0.22 : 0.14));
          const scale = 0.85 + hash * 0.62;

          _euler.set(0, hash * Math.PI * 2, 0);
          _quat.setFromEuler(_euler);
          _scaleVec.set(scale, scale, scale);
          _vec3A.set(tx, ty, -slotZ);
          _mat4.compose(_vec3A, _quat, _scaleVec);

          pineTrunks.setMatrixAt(i, _mat4);
          pineFoliageA.setMatrixAt(i, _mat4);
          pineFoliageB.setMatrixAt(i, _mat4);
          if (isSnowStage) {
            _color.setHSL(0.28 + (hash - 0.5) * 0.04, 0.54, 0.30 + (hash - 0.5) * 0.05);
            pineFoliageA.setColorAt(i, _color);
            _color.setHSL(0.13, 0.18, 0.90 + (hash - 0.5) * 0.06);
            pineFoliageB.setColorAt(i, _color);
          } else {
            _color.setHSL(0.37 + (hash - 0.5) * 0.05, 0.68, 0.28 + (hash - 0.5) * 0.08);
            pineFoliageA.setColorAt(i, _color);
            pineFoliageB.setColorAt(i, _color);
          }
        }
        pineTrunks.instanceMatrix.needsUpdate = true;
        pineFoliageA.instanceMatrix.needsUpdate = true;
        pineFoliageB.instanceMatrix.needsUpdate = true;
        if (pineFoliageA.instanceColor) pineFoliageA.instanceColor.needsUpdate = true;
        if (pineFoliageB.instanceColor) pineFoliageB.instanceColor.needsUpdate = true;
      }
    }

    if (puffTrunks.visible) {
      const puffStep = 7.5;
      const puffBase = Math.floor((baseZ - 20) / puffStep) * puffStep;
      if (puffBase !== cachedPuffBase) {
        cachedPuffBase = puffBase;
        const isVillageStage = currentStage === 5;
        for (let i = 0; i < PUFF_TREE_POOL_COUNT; i++) {
          const slotZ = puffBase + (i % 27) * puffStep;
          const side = i < 27 ? -1 : 1;
          const hash = Math.abs(Math.cos(slotZ * 19.31 + side * 41.7) * 29431.17) % 1;
          const distOut = isVillageStage
            ? ROAD_HALF_WIDTH + 21.5 + hash * 19.5
            : side < 0
              ? ROAD_HALF_WIDTH + 5.5 + hash * 24
              : hash < 0.35
                ? ROAD_HALF_WIDTH + 3.2 + (hash / 0.35) * 4.8
                : ROAD_HALF_WIDTH + 29.5 + ((hash - 0.35) / 0.65) * 13;
          const tx = roadCenterX(slotZ) + side * distOut;
          const ty = isVillageStage
            ? roadElevationY(slotZ) + villageGroundOffsetY(distOut - ROAD_HALF_WIDTH)
            : roadElevationY(slotZ) +
              (side > 0 && distOut > ROAD_HALF_WIDTH + 24 ? 1.8 : (distOut - ROAD_HALF_WIDTH) * 0.14);
          const scale = 0.9 + hash * 0.68;

          _euler.set(0, hash * Math.PI * 2, 0);
          _quat.setFromEuler(_euler);
          _scaleVec.set(scale, scale, scale);
          _vec3A.set(tx, ty, -slotZ);
          _mat4.compose(_vec3A, _quat, _scaleVec);

          puffTrunks.setMatrixAt(i, _mat4);
          puffCrowns.setMatrixAt(i, _mat4);
          const isGolden = hash > 0.9;
          _color.setHSL(
            isGolden ? 0.13 + (hash - 0.9) * 0.12 : 0.24 + (hash - 0.5) * 0.05,
            isGolden ? 0.85 : 0.74,
            isGolden ? 0.45 : 0.38 + (hash - 0.5) * 0.07
          );
          puffCrowns.setColorAt(i, _color);
        }
        puffTrunks.instanceMatrix.needsUpdate = true;
        puffCrowns.instanceMatrix.needsUpdate = true;
        if (puffCrowns.instanceColor) puffCrowns.instanceColor.needsUpdate = true;
      }
    }

    // Desert Saguaro Cacti (Stage 2: Night Desert)
    if (cactusTrunks.visible) {
      const cactusStep = 6.5;
      const cactusBase = Math.floor((baseZ - 18) / cactusStep) * cactusStep;
      if (cactusBase !== cachedCactusBase) {
        cachedCactusBase = cactusBase;
        for (let i = 0; i < CACTUS_POOL_COUNT; i++) {
          const slotZ = cactusBase + (i % 32) * cactusStep;
          const side = i < 32 ? -1 : 1;
          const hash = Math.abs(Math.sin(slotZ * 23.17 + side * 67.3) * 35713.9) % 1;
          const distOut = ROAD_HALF_WIDTH + 2.8 + hash * 20;
          const cx = roadCenterX(slotZ) + side * distOut;
          const cy = roadElevationY(slotZ) + (distOut - ROAD_HALF_WIDTH) * 0.11;
          const scale = 0.78 + hash * 0.72;
          const yaw = hash * Math.PI * 2;

          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scaleVec.set(scale, scale, scale);
          _vec3A.set(cx, cy, -slotZ);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          cactusTrunks.setMatrixAt(i, _mat4);

          const cosY = Math.cos(yaw);
          const sinY = Math.sin(yaw);
          _euler.set(0, yaw, 0.52);
          _quat.setFromEuler(_euler);
          _vec3A.set(cx - cosY * 0.42 * scale, cy + 1.45 * scale, -slotZ + sinY * 0.42 * scale);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          cactusArmsL.setMatrixAt(i, _mat4);

          _euler.set(0, yaw, -0.52);
          _quat.setFromEuler(_euler);
          _vec3A.set(cx + cosY * 0.42 * scale, cy + 1.8 * scale, -slotZ - sinY * 0.42 * scale);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          cactusArmsR.setMatrixAt(i, _mat4);

          _color.setHSL(0.32 + (hash - 0.5) * 0.04, 0.56, 0.28 + (hash - 0.5) * 0.08);
          cactusTrunks.setColorAt(i, _color);
          cactusArmsL.setColorAt(i, _color);
          cactusArmsR.setColorAt(i, _color);
        }
        cactusTrunks.instanceMatrix.needsUpdate = true;
        cactusArmsL.instanceMatrix.needsUpdate = true;
        cactusArmsR.instanceMatrix.needsUpdate = true;
        if (cactusTrunks.instanceColor) cactusTrunks.instanceColor.needsUpdate = true;
        if (cactusArmsL.instanceColor) cactusArmsL.instanceColor.needsUpdate = true;
        if (cactusArmsR.instanceColor) cactusArmsR.instanceColor.needsUpdate = true;
      }
    }

    // African Flat-Topped Acacia Trees (Stage 3: Windy African Savanna)
    if (acaciaTrunks.visible) {
      const acaciaStep = 8.0;
      const acaciaBase = Math.floor((baseZ - 20) / acaciaStep) * acaciaStep;
      if (acaciaBase !== cachedAcaciaBase) {
        cachedAcaciaBase = acaciaBase;
        for (let i = 0; i < ACACIA_POOL_COUNT; i++) {
          const slotZ = acaciaBase + (i % 27) * acaciaStep;
          const side = i < 27 ? -1 : 1;
          const hash = Math.abs(Math.sin(slotZ * 17.43 + side * 61.9) * 34127.7) % 1;
          const distOut = ROAD_HALF_WIDTH + 6.5 + hash * 25;
          const ax = roadCenterX(slotZ) + side * distOut;
          const ay = roadElevationY(slotZ) + (distOut - ROAD_HALF_WIDTH) * 0.075;
          const scale = 0.85 + hash * 0.72;
          _euler.set(0, hash * Math.PI * 2, (hash - 0.5) * 0.08);
          _quat.setFromEuler(_euler);
          _scaleVec.set(scale * (1.05 + hash * 0.25), scale, scale * (1.05 + hash * 0.25));
          _vec3A.set(ax, ay, -slotZ);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          acaciaTrunks.setMatrixAt(i, _mat4);
          acaciaCrowns.setMatrixAt(i, _mat4);
          _color.setHSL(0.115 + (hash - 0.5) * 0.04, 0.44, 0.33 + (hash - 0.5) * 0.07);
          acaciaCrowns.setColorAt(i, _color);
        }
        acaciaTrunks.instanceMatrix.needsUpdate = true;
        acaciaCrowns.instanceMatrix.needsUpdate = true;
        if (acaciaCrowns.instanceColor) acaciaCrowns.instanceColor.needsUpdate = true;
      }
    }

    // Curved Coastal Coconut Palms along Left Sand Strip & Right Tropical Hillside (Stage 6: Sunny Beach)
    if (palmTrunks.visible) {
      const palmStep = 5.6;
      const palmBase = Math.floor((baseZ - 18) / palmStep) * palmStep;
      if (palmBase !== cachedPalmBase) {
        cachedPalmBase = palmBase;
        for (let i = 0; i < PALM_POOL_COUNT; i++) {
          const slotZ = palmBase + i * palmStep;
          const hash = Math.abs(Math.sin(slotZ * 29.7 + i * 11.3) * 38127.4) % 1;
          const hash2 = Math.abs(Math.cos(slotZ * 17.9 + i * 7.1) * 19453.2) % 1;
          const onLeftBeach = i % 3 === 0;
          const distFromEdge = onLeftBeach ? 3.2 + hash * 3.1 : 4.2 + hash * 21.0;
          const px = roadCenterX(slotZ) + (onLeftBeach ? -1 : 1) * (ROAD_HALF_WIDTH + distFromEdge);
          const beachRaise = onLeftBeach
            ? -distFromEdge * 0.015
            : distFromEdge <= 7.5
              ? (distFromEdge / 7.5) * 0.35
              : 0.35 + ((distFromEdge - 7.5) / 18.0) * 1.15;
          const py = roadElevationY(slotZ) + beachRaise;
          const scale = 0.88 + hash2 * 0.54;
          const yaw = onLeftBeach ? Math.PI + (hash2 - 0.5) * 0.9 : (hash2 - 0.5) * 1.1;
          _euler.set((hash - 0.5) * 0.08, yaw, (onLeftBeach ? -1 : 1) * (0.03 + hash * 0.07));
          _quat.setFromEuler(_euler);
          _scaleVec.setScalar(scale);
          _vec3A.set(px, py, -slotZ);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          palmTrunks.setMatrixAt(i, _mat4);
          palmFronds.setMatrixAt(i, _mat4);
          _color.setHSL(0.255 + (hash2 - 0.5) * 0.03, 0.84, 0.47 + (hash - 0.5) * 0.06);
          palmFronds.setColorAt(i, _color);
        }
        palmTrunks.instanceMatrix.needsUpdate = true;
        palmFronds.instanceMatrix.needsUpdate = true;
        if (palmFronds.instanceColor) palmFronds.instanceColor.needsUpdate = true;
      }
    }

    // Small Dry-Brown Savanna Grass Tufts across BOTH sides of Stage 3 highway
    if (savannaTuftsMesh.visible) {
      const tuftStep = 1.9;
      const tuftBase = Math.floor((baseZ - 16) / tuftStep) * tuftStep;
      if (tuftBase !== cachedTuftBase) {
        cachedTuftBase = tuftBase;
        const halfTufts = SAVANNA_TUFT_POOL_COUNT / 2;
        for (let i = 0; i < SAVANNA_TUFT_POOL_COUNT; i++) {
          const slotZ = tuftBase + (i % halfTufts) * tuftStep;
          const side = i < halfTufts ? -1 : 1;
          const hash = Math.abs(Math.sin(slotZ * 37.9 + side * 83.1) * 41239.3) % 1;
          const hash2 = Math.abs(Math.cos(slotZ * 19.7 + side * 53.3) * 19843.7) % 1;
          const distOut = ROAD_HALF_WIDTH + 1.05 + hash * 23.0;
          const gx = roadCenterX(slotZ) + side * distOut;
          const gy = roadElevationY(slotZ) + (distOut - ROAD_HALF_WIDTH) * 0.072;
          const scXZ = 0.65 + hash2 * 0.65;
          const scY = 0.6 + hash2 * 0.72;
          _euler.set((hash - 0.5) * 0.14, hash2 * Math.PI * 2, -0.14);
          _quat.setFromEuler(_euler);
          _scaleVec.set(scXZ, scY, scXZ);
          _vec3A.set(gx, gy, -slotZ);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          savannaTuftsMesh.setMatrixAt(i, _mat4);
          _color.setHSL(0.088 + (hash2 - 0.5) * 0.025, 0.52, 0.34 + (hash - 0.5) * 0.12);
          savannaTuftsMesh.setColorAt(i, _color);
        }
        savannaTuftsMesh.instanceMatrix.needsUpdate = true;
        if (savannaTuftsMesh.instanceColor) savannaTuftsMesh.instanceColor.needsUpdate = true;
      }
    }

    // African Savanna Wild Animals along BOTH Left & Right Roadside Grasslands (Stage 3)
    if (savannaGroup.visible) {
      const animalStep = 14.0;
      const animalBaseCell = Math.floor((baseZ - 16) / animalStep);
      if (animalBaseCell !== cachedSavannaCell) {
        cachedSavannaCell = animalBaseCell;
        for (let i = 0; i < SAVANNA_WILDLIFE_COUNT; i++) {
          const cell = animalBaseCell + i;
          const rigIdx = ((cell % SAVANNA_WILDLIFE_COUNT) + SAVANNA_WILDLIFE_COUNT) % SAVANNA_WILDLIFE_COUNT;
          const slotZ = cell * animalStep;
          const side = cell % 2 === 0 ? -1 : 1;
          const hash = Math.abs(Math.sin(slotZ * 21.37 + side * 49.1) * 28173.4) % 1;
          const distOut = ROAD_HALF_WIDTH + 4.4 + hash * 15.5;
          const ax = roadCenterX(slotZ) + side * distOut;
          const ay = roadElevationY(slotZ) + (distOut - ROAD_HALF_WIDTH) * 0.072;
          const entry = savannaRigs[rigIdx];
          entry.rig.root.position.set(ax, ay, -slotZ);
          entry.rig.root.rotation.y =
            (side < 0 ? Math.PI * 0.34 : -Math.PI * 0.34) + (hash - 0.5) * 0.95;
        }
      }
    }

    // Stage 5: Sunny Daytime Village (1-story houses, 2-story houses & occasional small town buildings)
    if (villageGroup.visible) {
      const slotStep = 12.2;
      const baseCell = Math.floor((baseZ - 18) / slotStep);
      if (baseCell !== cachedVillageCell) {
        cachedVillageCell = baseCell;
        const baseMod = ((baseCell % 19) + 19) % 19;

        for (let s = 0; s < 19; s++) {
          const offset = (s - baseMod + 19) % 19;
          const cell = baseCell + offset;

          const slotL = villageLeftSlots[s];
          const zL = cell * slotStep + (s % 2 === 0 ? 0.6 : -0.6);
          const hashL = Math.abs(Math.sin(cell * 17.3 + s * 41.1) * 31921.7) % 1;
          const distFromEdgeL =
            slotL.kind === 'building'
              ? 12.6 + hashL * 6.5
              : slotL.kind === 'house2f'
                ? 9.4 + hashL * 4.8
                : 8.6 + hashL * 4.4;
          const distOutL = ROAD_HALF_WIDTH + distFromEdgeL;
          slotL.root.position.set(
            roadCenterX(zL) - distOutL,
            roadElevationY(zL) + villageGroundOffsetY(distFromEdgeL),
            -zL
          );
          slotL.root.rotation.y =
            -Math.atan(roadCenterSlopeX(zL)) + Math.PI * 0.5 + (hashL - 0.5) * 0.14;

          const slotR = villageRightSlots[s];
          const zR = cell * slotStep + 5.6 + (s % 2 === 0 ? -0.5 : 0.5);
          const hashR = Math.abs(Math.cos(cell * 23.9 + s * 59.7) * 28741.3) % 1;
          const distFromEdgeR =
            slotR.kind === 'building'
              ? 12.6 + hashR * 6.5
              : slotR.kind === 'house2f'
                ? 9.4 + hashR * 4.8
                : 8.6 + hashR * 4.4;
          const distOutR = ROAD_HALF_WIDTH + distFromEdgeR;
          slotR.root.position.set(
            roadCenterX(zR) + distOutR,
            roadElevationY(zR) + villageGroundOffsetY(distFromEdgeR),
            -zR
          );
          slotR.root.rotation.y =
            -Math.atan(roadCenterSlopeX(zR)) - Math.PI * 0.5 + (hashR - 0.5) * 0.14;
        }
      }
    }

    // Roadside Low-Poly Boulders
    if (rocksMesh.visible) {
      const rockStep = 8.5;
      const rockBase = Math.floor((baseZ - 18) / rockStep) * rockStep;
      if (rockBase !== cachedRockBase) {
        cachedRockBase = rockBase;
        for (let i = 0; i < ROCK_POOL_COUNT; i++) {
          const slotZ = rockBase + (i % 24) * rockStep;
          const side = currentStage === 6 ? 1 : i < 24 ? -1 : 1;
          const hash = Math.abs(Math.sin(slotZ * 31.7 + side * 17.3 + i * 3.1) * 18421.9) % 1;
          const distOut =
            currentStage === 6
              ? ROAD_HALF_WIDTH + 2.2 + hash * 14.5
              : ROAD_HALF_WIDTH + 1.8 + hash * (side > 0 ? 5.5 : 8.5);
          const rx = roadCenterX(slotZ) + side * distOut;
          const ry =
            currentStage === 6
              ? roadElevationY(slotZ) + 0.25 + (distOut - ROAD_HALF_WIDTH) * 0.045
              : roadElevationY(slotZ) + (distOut - ROAD_HALF_WIDTH) * 0.09;
          const scale = 0.55 + hash * 0.85;
          _euler.set(hash * 0.4, hash * Math.PI * 2, hash * 0.3);
          _quat.setFromEuler(_euler);
          _scaleVec.set(scale * 1.2, scale * 0.75, scale);
          _vec3A.set(rx, ry, -slotZ);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          rocksMesh.setMatrixAt(i, _mat4);
          if (currentStage === 2) {
            _color.setHSL(0.06, 0.46, 0.34 + (hash - 0.5) * 0.1);
          } else if (currentStage === 3) {
            _color.setHSL(0.05, 0.54, 0.36 + (hash - 0.5) * 0.1);
          } else if (currentStage === 4) {
            _color.setHSL(0.58, 0.14, 0.62 + (hash - 0.5) * 0.14);
          } else if (currentStage === 6) {
            _color.setHSL(0.09, 0.18, 0.42 + (hash - 0.5) * 0.12);
          } else {
            _color.setHSL(0.08, 0.08, 0.36 + (hash - 0.5) * 0.1);
          }
          rocksMesh.setColorAt(i, _color);
        }
        rocksMesh.instanceMatrix.needsUpdate = true;
        if (rocksMesh.instanceColor) rocksMesh.instanceColor.needsUpdate = true;
      }
    }

    // Roadside Grass / Desert Shrubs & Tufts
    if (shrubsMesh.visible) {
      const shrubStep = 5.5;
      const shrubBase = Math.floor((baseZ - 18) / shrubStep) * shrubStep;
      if (shrubBase !== cachedShrubBase) {
        cachedShrubBase = shrubBase;
        const isVillageStage = currentStage === 5;
        for (let i = 0; i < SHRUB_POOL_COUNT; i++) {
          const slotZ = shrubBase + (i % 36) * shrubStep;
          const side = i < 36 ? -1 : 1;
          const hash = Math.abs(Math.sin(slotZ * 43.1 + side * 11.9) * 31291.7) % 1;
          const distOut = isVillageStage
            ? ROAD_HALF_WIDTH + 5.1 + hash * 2.8
            : ROAD_HALF_WIDTH + 1.4 + hash * (side > 0 ? 6.0 : 10.0);
          const sx = roadCenterX(slotZ) + side * distOut;
          const sy = isVillageStage
            ? roadElevationY(slotZ) + villageGroundOffsetY(distOut - ROAD_HALF_WIDTH)
            : roadElevationY(slotZ) + (distOut - ROAD_HALF_WIDTH) * 0.08;
          const sc = 0.7 + hash * 0.85;
          _euler.set(0, hash * Math.PI * 2, 0);
          _quat.setFromEuler(_euler);
          _scaleVec.set(sc * 1.15, sc * 0.85, sc * 1.15);
          _vec3A.set(sx, sy, -slotZ);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          shrubsMesh.setMatrixAt(i, _mat4);
          if (currentStage === 2) {
            _color.setHSL(0.12, 0.36, 0.32 + (hash - 0.5) * 0.08);
          } else if (currentStage === 3) {
            _color.setHSL(0.085 + (hash - 0.5) * 0.025, 0.48, 0.29 + (hash - 0.5) * 0.08);
          } else {
            _color.setHSL(0.26 + (hash - 0.5) * 0.05, 0.76, 0.32 + (hash - 0.5) * 0.07);
          }
          shrubsMesh.setColorAt(i, _color);
        }
        shrubsMesh.instanceMatrix.needsUpdate = true;
        if (shrubsMesh.instanceColor) shrubsMesh.instanceColor.needsUpdate = true;
      }
    }

    // Rustic Windmills along right riverbank (Stage 1 Countryside)
    if (currentStage === 1) {
      const windmillStep = 85;
      const wmBase = Math.floor((baseZ - 10) / windmillStep) * windmillStep;
      if (wmBase !== cachedWindmillBase) {
        cachedWindmillBase = wmBase;
        for (let i = 0; i < windmills.length; i++) {
          const wz = wmBase + i * windmillStep + 48;
          const wx = roadCenterX(wz) + ROAD_HALF_WIDTH + 28.5;
          const wy = roadElevationY(wz) + 1.4;
          windmills[i].root.position.set(wx, wy, -wz);
        }
      }
    }

    // Chevron Warning Signs every 26m along bends (Stage 6 & 8 use custom guardrail accents)
    const signStep = 26;
    const signBase = Math.floor(baseZ / signStep) * signStep;
    if (signBase !== cachedChevronBase) {
      cachedChevronBase = signBase;
      for (let i = 0; i < chevronSigns.length; i++) {
        const sz = signBase + i * signStep;
        const slope = roadCenterSlopeX(sz);
        const sg = chevronSigns[i];
        if (Math.abs(slope) > 0.09 && currentStage !== 6 && currentStage !== 8) {
          sg.visible = true;
          const outside = slope > 0 ? -1 : 1;
          sg.position.set(
            roadCenterX(sz) + outside * (ROAD_HALF_WIDTH + 1.3),
            roadElevationY(sz),
            -sz
          );
          sg.rotation.y = slope > 0 ? 0.35 : Math.PI - 0.35;
        } else {
          sg.visible = false;
        }
      }
    }

    // Illuminated Streetlamps & Leapfrogging PointLights (Stage 2 Night Desert)
    if (currentStage === 2) {
      const lampStep = 18;
      const lampBase = Math.floor((baseZ - 18) / lampStep) * lampStep;
      if (lampBase !== cachedLampBase) {
        cachedLampBase = lampBase;
        for (let i = 0; i < STREET_LAMP_POOL_COUNT; i++) {
          const lz = lampBase + i * lampStep;
          const side = i % 2 === 0 ? -1 : 1;
          const lx = roadCenterX(lz) + side * (ROAD_HALF_WIDTH + 1.15);
          const ly = roadElevationY(lz);
          const yaw = -Math.atan(roadCenterSlopeX(lz)) + (side < 0 ? 0 : Math.PI);
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scaleVec.set(1, 1, 1);
          _vec3A.set(lx, ly, -lz);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          lampPosts.setMatrixAt(i, _mat4);
          lampBulbs.setMatrixAt(i, _mat4);

          _euler.set(0, 0, 0);
          _quat.setFromEuler(_euler);
          _vec3A.set(lx - side * 1.1, ly + 0.06, -lz);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          lampPools.setMatrixAt(i, _mat4);
        }
        lampPosts.instanceMatrix.needsUpdate = true;
        lampBulbs.instanceMatrix.needsUpdate = true;
        lampPools.instanceMatrix.needsUpdate = true;
      }

      const lightOffsets = [12, 40, 72];
      for (let i = 0; i < nightPointLights.length; i++) {
        const pz = baseZ + lightOffsets[i];
        nightPointLights[i].position.set(roadCenterX(pz), roadElevationY(pz) + 5.2, -pz);
      }
    }
  };

  const readMergedInput = (): InputState => {
    let kbSteer = 0;
    if (keysHeld.has('ArrowLeft') || keysHeld.has('KeyA')) kbSteer -= 1;
    if (keysHeld.has('ArrowRight') || keysHeld.has('KeyD')) kbSteer += 1;

    const gp = readActiveGamepadDriveInput(readNavigatorGamepads());

    const steer =
      pointerSteerOverride !== null
        ? pointerSteerOverride
        : kbSteer !== 0
          ? kbSteer
          : Math.abs(gp.steer) > 0.01
            ? gp.steer
            : touchInput.steer;

    const drift =
      keysHeld.has('Space') ||
      keysHeld.has('ShiftLeft') ||
      keysHeld.has('ShiftRight') ||
      touchInput.drift ||
      gp.drift;

    const boost =
      keysHeld.has('ArrowUp') ||
      keysHeld.has('KeyW') ||
      Boolean(touchInput.boost) ||
      Boolean(gp.boost) ||
      nitroQueued;

    const brake = keysHeld.has('ArrowDown') || keysHeld.has('KeyS') || touchInput.brake || gp.brake;

    const siren =
      keysHeld.has('KeyE') ||
      keysHeld.has('KeyQ') ||
      Boolean(touchInput.siren) ||
      Boolean(gp.siren) ||
      sirenQueued;

    return { steer, drift, boost, brake, siren };
  };

  const emitHud = (force = false) => {
    if (!force && hudUpdateAccum < 0.085) return;
    hudUpdateAccum = 0;
    const input = readMergedInput();
    const { speedKmh, gear, rpmRatio } = computeGearAndRpm(
      tukState.speed,
      tukState.boostTimer > 0
    );

    // Sample upcoming road centerline relative to current center for minimap
    const baseCx = roadCenterX(tukState.z);
    const upcomingCurve: number[] = [];
    for (let i = 0; i <= 8; i++) {
      upcomingCurve.push((roadCenterX(tukState.z + i * 16) - baseCx) / 22);
    }

    const currScore = Math.round(tukState.score);
    const stageDist = Math.min(STAGE_TARGET_METERS, Math.round(tukState.z));
    const countdownValue =
      phase === 'countdown'
        ? lastCountdownStep
        : goBannerTimer > 0
          ? 0
          : null;
    const boostProgress =
      tukState.boostTimer > 0 && tukState.boostDuration > 0
        ? Math.min(1, tukState.boostTimer / tukState.boostDuration)
        : 0;

    callbacksRef.current.onHudUpdate({
      phase,
      stage: currentStage,
      stageDistanceMeters: stageDist,
      stageTargetMeters: STAGE_TARGET_METERS,
      totalDistanceMeters: totalDistanceBase + stageDist,
      score: currScore,
      distanceMeters: stageDist,
      coinsCollectedInRun: multiplayerMode ? 0 : tukState.coinsEarnedInRun,
      speedKmh,
      gear,
      rpmRatio,
      elapsedTime: tukState.elapsedTime,
      gatesCleared: tukState.gatesCleared,
      hp: tukState.hp,
      maxHp: tukState.maxHp,
      animalShieldsRemaining: tukState.animalShieldsRemaining,
      hasSpeakersEquipped: equippedLoadout.speakers,
      hasSirenEquipped: equippedLoadout.siren,
      sirenChargesRemaining: tukState.sirenChargesRemaining,
      sirenInvulnTimer: tukState.sirenInvulnTimer,
      hasAmuletEquipped: equippedLoadout.amulet,
      amuletChargesRemaining: tukState.amuletChargesRemaining,
      hasSideMirrorsEquipped: equippedLoadout.sideMirrors,
      slowMoChargesRemaining: tukState.slowMoChargesRemaining,
      slowMoTimer: tukState.slowMoTimer,
      hasNitroEquipped: equippedLoadout.nitro,
      nitroChargesRemaining: tukState.nitroChargesRemaining,
      bombCount: tukState.bombCount,
      equippedLoadout: { ...equippedLoadout },
      isDrifting: tukState.isDrifting,
      driftChainPoints: Math.round(tukState.driftChainPoints),
      driftMultiplier: tukState.driftMultiplier,
      boostActive: tukState.boostTimer > 0,
      boostProgress,
      boostTimer: tukState.boostTimer,
      nitroBoostPoints: Math.round(tukState.nitroBoostPoints),
      countdownValue,
      steerTelemetry: input.steer,
      throttleTelemetry: input.brake ? 0.15 : tukState.boostTimer > 0 ? 1 : 0.78,
      driftTelemetry: tukState.isDrifting ? 1 : 0,
      upcomingCurve,
      isNewBest: currScore > lastBestScore && currScore > 0,
      cameraView: cameraViewMode,
      timeOfDay: currentTimeOfDay,
    });
  };

  const setCameraView = (mode: CameraViewMode) => {
    if (cameraViewMode === mode) return;
    cameraViewMode = mode;
    try {
      localStorage.setItem('tuktuk_camera_view', mode);
    } catch {
      // ignore storage errors
    }
    const inCockpitPhase = phase === 'countdown' || phase === 'playing' || phase === 'paused';
    tukTuk.setFirstPersonView(mode === 'pov' && inCockpitPhase);
    if (inCockpitPhase) {
      const roadX = roadCenterX(tukState.z);
      const roadY = roadElevationY(tukState.z);
      const roadYaw = -Math.atan(roadCenterSlopeX(tukState.z));
      const worldX = roadX + (phase === 'countdown' && !multiplayerMode ? 0 : tukState.laneOffset);
      if (mode === 'chase') {
        camPos.set(
          worldX - Math.sin(roadYaw) * 6.6 - tukState.yawAngle * 1.25,
          roadY + 3.15,
          -tukState.z + Math.cos(roadYaw) * 6.6
        );
        const lookZ = tukState.z + 18;
        camLook.set(roadCenterX(lookZ) + tukState.laneOffset * 0.45, roadElevationY(lookZ) + 1.4, -lookZ);
      } else {
        tukTuk.root.updateMatrixWorld(true);
        _povEye.set(0, 1.48, -1.05).applyMatrix4(tukTuk.root.matrixWorld);
        _povLook.set(0, 1.34, -22).applyMatrix4(tukTuk.root.matrixWorld);
        camPos.copy(_povEye);
        camLook.copy(_povLook);
      }
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }
    emitHud(true);
  };

  const toggleCameraView = (): CameraViewMode => {
    const next: CameraViewMode = cameraViewMode === 'chase' ? 'pov' : 'chase';
    setCameraView(next);
    return next;
  };

  const tryThrowBomb = () => {
    if (phase !== 'playing' || tukState.bombCount <= 0) return;
    const slot = bombSlots.find((s) => !s.active);
    if (!slot) return;

    tukState.bombCount -= 1;
    carriedBombCount = tukState.bombCount;
    tukTuk.setBombCount(tukState.bombCount);

    let targetZ = Math.min(STAGE_TARGET_METERS - 4, tukState.z + 25);
    let targetLane = tukState.laneOffset;
    let bestDist = Infinity;
    for (const ent of entities) {
      if (!ent.active || ent.kind !== 'obstacle') continue;
      const ahead = ent.z - tukState.z;
      if (ahead >= 6 && ahead <= 38 && ahead < bestDist) {
        bestDist = ahead;
        targetZ = ent.z;
        targetLane = ent.laneOffset;
      }
    }

    slot.active = true;
    slot.startZ = tukState.z + 1.4;
    slot.startLane = tukState.laneOffset - 0.35;
    slot.targetZ = targetZ;
    slot.targetLane = targetLane;
    slot.age = 0;
    slot.duration = 0.42;
    slot.mesh.visible = true;

    gameAudio.playBombThrow();
    callbacksRef.current.onBombConsumed?.(tukState.bombCount);
    emitHud(true);
  };

  // Garage 360° Pointer & Mobile Touch Orbit Drag Handlers
  const onCanvasPointerDown = (e: PointerEvent) => {
    if (phase !== 'garage' || garageActivePointerId !== null) return;
    garageActivePointerId = e.pointerId;
    garageDragging = true;
    garageLastPointerX = e.clientX;
    renderer.domElement.style.cursor = 'grabbing';
    renderer.domElement.setPointerCapture?.(e.pointerId);
  };
  const onCanvasPointerMove = (e: PointerEvent) => {
    if (!garageDragging || phase !== 'garage' || e.pointerId !== garageActivePointerId) return;
    const dx = e.clientX - garageLastPointerX;
    garageLastPointerX = e.clientX;
    garageOrbitYaw -= dx * 0.0115;
    if (isSoftwareGl) {
      snapGarageCamera();
      renderer.render(scene, camera);
    }
  };
  const onCanvasPointerUp = (e: PointerEvent) => {
    if (e.pointerId !== garageActivePointerId && garageActivePointerId !== null) return;
    if (garageDragging) {
      garageDragging = false;
      garageActivePointerId = null;
      renderer.domElement.style.cursor = phase === 'garage' ? 'grab' : 'default';
      if (renderer.domElement.hasPointerCapture?.(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }
    }
  };
  const onCanvasTouchStart = (e: TouchEvent) => {
    if (phase !== 'garage' || e.changedTouches.length === 0) return;
    if (e.cancelable) e.preventDefault();
    if (!garageDragging && garageActiveTouchId === null) {
      const t = e.changedTouches[0];
      garageActiveTouchId = t.identifier;
      garageLastPointerX = t.clientX;
    }
  };
  const onCanvasTouchMove = (e: TouchEvent) => {
    if (phase !== 'garage' || garageActiveTouchId === null || garageDragging) return;
    if (e.cancelable) e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === garageActiveTouchId) {
        const dx = t.clientX - garageLastPointerX;
        garageLastPointerX = t.clientX;
        garageOrbitYaw -= dx * 0.0115;
        if (isSoftwareGl) {
          snapGarageCamera();
          renderer.render(scene, camera);
        }
        break;
      }
    }
  };
  const onCanvasTouchEnd = (e: TouchEvent) => {
    if (garageActiveTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === garageActiveTouchId) {
        garageActiveTouchId = null;
        break;
      }
    }
  };
  renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
  renderer.domElement.addEventListener('pointermove', onCanvasPointerMove);
  renderer.domElement.addEventListener('pointerup', onCanvasPointerUp);
  renderer.domElement.addEventListener('pointercancel', onCanvasPointerUp);
  renderer.domElement.addEventListener('touchstart', onCanvasTouchStart, { passive: false });
  renderer.domElement.addEventListener('touchmove', onCanvasTouchMove, { passive: false });
  renderer.domElement.addEventListener('touchend', onCanvasTouchEnd);
  renderer.domElement.addEventListener('touchcancel', onCanvasTouchEnd);

  // Keyboard Listeners
  const onKeyDown = (e: KeyboardEvent) => {
    const targetTag = (e.target as HTMLElement | null)?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') {
      return;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      if (phase === 'playing') e.preventDefault();
    }
    keysHeld.add(e.code);

    if (phase === 'playing' && !e.repeat && (e.code === 'KeyX' || e.code === 'KeyC')) {
      bombQueued = true;
    } else if (phase === 'playing' && !e.repeat && e.code === 'KeyZ') {
      slowMoQueued = true;
    } else if (phase === 'playing' && (e.code === 'Escape' || e.code === 'KeyP')) {
      setPhase('paused');
    } else if (phase === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
      setPhase('playing');
    } else if (e.code === 'KeyM') {
      gameAudio.setMuted(!gameAudio.isMuted());
    } else if (!e.repeat && e.code === 'KeyV' && (phase === 'playing' || phase === 'countdown' || phase === 'paused')) {
      toggleCameraView();
    } else if (!multiplayerMode && e.code === 'KeyR' && (phase === 'playing' || phase === 'paused')) {
      startNewRun();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keysHeld.delete(e.code);
  };
  const onBlur = () => {
    keysHeld.clear();
    touchInput.steer = 0;
    touchInput.drift = false;
    touchInput.boost = false;
    touchInput.brake = false;
    touchInput.siren = false;
    sirenQueued = false;
    bombQueued = false;
    slowMoQueued = false;
    nitroQueued = false;
    pointerSteerOverride = null;
    garageDragging = false;
    garageActivePointerId = null;
    garageActiveTouchId = null;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onBlur);

  // ResizeObserver for clean responsive canvas without hardcoding viewport
  const onResize = () => {
    const w = Math.max(320, container.clientWidth || window.innerWidth);
    const h = Math.max(240, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (phase === 'garage') {
      snapGarageCamera();
    }
    renderer.render(scene, camera);
  };
  const resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(container);

  // Initial World Setup
  resetRunState(1, 0);
  updateTitleAutoDrive(0.016);
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let frameId = 0;
  let disposed = false;
  let lastNow = performance.now();

  const afterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  };

  const tick = () => {
    if (disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    if (hitstopTimer > 0) {
      hitstopTimer = Math.max(0, hitstopTimer - rawDt);
    }

    const gpState = readActiveGamepadDriveInput(readNavigatorGamepads());
    if (phase === 'playing' && gpState.pausePressed && !prevGamepadPause) {
      prevGamepadPause = true;
      setPhase('paused');
    } else {
      prevGamepadPause = gpState.pausePressed;
    }

    if ((phase === 'playing' || phase === 'countdown') && gpState.cameraTogglePressed && !prevGamepadCameraToggle) {
      prevGamepadCameraToggle = true;
      toggleCameraView();
    } else {
      prevGamepadCameraToggle = gpState.cameraTogglePressed;
    }

    const input = readMergedInput();

    if (phase === 'title') {
      updateTitleAutoDrive(rawDt);
    } else if (phase === 'countdown') {
      countdownElapsed += rawDt;
      const cx = roadCenterX(0) + (multiplayerMode ? tukState.laneOffset : 0);
      const cy = roadElevationY(0);
      const roadYaw = -Math.atan(roadCenterSlopeX(0));
      const roadPitch = Math.atan(roadElevationSlopeY(0));
      const idleJitter = Math.sin(now * 0.045) * 0.008;

      tukTuk.bodyGroup.visible = true;
      tukTuk.setFirstPersonView(cameraViewMode === 'pov');
      tukTuk.root.position.set(cx, cy + idleJitter, 0);
      tukTuk.root.rotation.set(roadPitch, roadYaw, 0);
      tukTuk.nitroFlames.visible = false;
      tukTuk.taillightMat.emissiveIntensity = 1.4;

      if (cameraViewMode === 'pov') {
        tukTuk.root.updateMatrixWorld(true);
        _povEye.set(0, 1.48, -1.05).applyMatrix4(tukTuk.root.matrixWorld);
        _povLook.set(0, 1.34, -22).applyMatrix4(tukTuk.root.matrixWorld);
        camPos.copy(_povEye);
        camLook.copy(_povLook);
        camera.position.copy(camPos);
        camera.lookAt(camLook);
        if (Math.abs(camera.fov - 64) > 0.05) {
          camera.fov = dampValue(camera.fov, 64, 7.0, rawDt);
          camera.updateProjectionMatrix();
        }
      }

      sunLight.position.set(cx + 34, cy + 28, -32);
      sunLight.target.position.set(cx, cy, -16);
      rimLight.position.set(cx - 24, cy + 14, -26);
      rimLight.target.position.set(cx, cy, -6);
      skyDome.position.set(cx, cy, 0);
      backdropGroup.position.set(cx, cy, 0);

      updateWorldGeometry(0);
      syncEntityPositions(rawDt);

      const stepNow: 3 | 2 | 1 | 0 =
        countdownElapsed < 1.0
          ? 3
          : countdownElapsed < 2.0
            ? 2
            : countdownElapsed < 3.0
              ? 1
              : 0;

      if (stepNow !== lastCountdownStep) {
        lastCountdownStep = stepNow;
        gameAudio.playCountdownBeep(stepNow);
        if (stepNow === 0) {
          goBannerTimer = 0.95;
          setPhase('playing');
        }
        emitHud(true);
      }
    } else if (phase === 'playing') {
      if (goBannerTimer > 0) {
        goBannerTimer = Math.max(0, goBannerTimer - rawDt);
        if (goBannerTimer === 0) {
          emitHud(true);
        }
      }

      const wasSlowMo = tukState.slowMoTimer > 0;
      if (tukState.slowMoTimer > 0) {
        tukState.slowMoTimer = Math.max(0, tukState.slowMoTimer - rawDt);
        if (tukState.slowMoTimer === 0 && wasSlowMo) {
          emitHud(true);
        }
      }
      const simDt = tukState.slowMoTimer > 0 ? rawDt * 0.42 : rawDt;

      if (hitstopTimer <= 0) {
        if (slowMoQueued) {
          slowMoQueued = false;
          if (activateSlowMotion(tukState)) {
            gameAudio.playSlowMoActivate();
            spawnBurst(
              roadCenterX(tukState.z) + tukState.laneOffset,
              roadElevationY(tukState.z) + 1.35,
              -tukState.z,
              0x38bdf8,
              14
            );
            emitHud(true);
          }
        }
        const activeSimDt = tukState.slowMoTimer > 0 ? rawDt * 0.42 : rawDt;
        const stepRes = stepTukTukPhysics(tukState, input, activeSimDt, currentStage);
        sirenQueued = false;
        nitroQueued = false;
        touchInput.siren = false;
        if (bombQueued) {
          bombQueued = false;
          tryThrowBomb();
        }
        if (stepRes.boostTriggered) {
          gameAudio.playBoost();
          emitHud(true);
        }
        if (stepRes.sirenTriggered) {
          gameAudio.playSirenActivate();
          emitHud(true);
        }
        if (stepRes.gateJustCleared) {
          gameAudio.playGate();
          spawnBurst(
            roadCenterX(tukState.z) + tukState.laneOffset,
            roadElevationY(tukState.z) + 1.5,
            -tukState.z,
            0x22c55e,
            10
          );
        }

        // Advance active thrown bombs & detonate obstacles on impact
        for (let bi = 0; bi < bombSlots.length; bi++) {
          const bSlot = bombSlots[bi];
          if (!bSlot.active) continue;
          bSlot.age += activeSimDt;
          const progress = Math.min(1, bSlot.age / bSlot.duration);
          const bz = bSlot.startZ + (bSlot.targetZ - bSlot.startZ) * progress;
          const bl = bSlot.startLane + (bSlot.targetLane - bSlot.startLane) * progress;
          const bx = roadCenterX(bz) + bl;
          const by = roadElevationY(bz) + 1.2 + Math.sin(progress * Math.PI) * 3.5;
          bSlot.mesh.position.set(bx, by, -bz);
          bSlot.mesh.rotation.x += activeSimDt * 12;
          bSlot.mesh.rotation.z += activeSimDt * 6;

          if (bSlot.age >= bSlot.duration) {
            bSlot.active = false;
            bSlot.mesh.visible = false;
            const blastRes = resolveBombDetonation(tukState, entities, bSlot.targetZ, 9.5);
            const blastY = roadElevationY(bSlot.targetZ) + 0.6;
            const blastX = roadCenterX(bSlot.targetZ) + bSlot.targetLane;
            spawnBurst(blastX, blastY + 0.5, -bSlot.targetZ, 0xf97316, 16);
            spawnBurst(blastX, blastY + 0.9, -bSlot.targetZ, 0xfacc15, 12);
            const sw = shockwaveSlots[bi];
            if (sw) {
              sw.active = true;
              sw.age = 0;
              sw.life = 0.44;
              sw.mesh.position.set(blastX, blastY - 0.35, -bSlot.targetZ);
              sw.mesh.scale.setScalar(1);
              sw.mat.opacity = 0.9;
              sw.mesh.visible = true;
            }
            cameraTrauma = Math.min(1, cameraTrauma + 0.46);
            gameAudio.playBombExplode();
            if (blastRes.destroyedObstacles > 0) {
              emitHud(true);
            }
          }
        }

        spawnAheadEntities();

        const collision = resolveEntityCollisions(tukState, entities);
        const animalOutcome = stepCrossingAnimals(tukState, animals, activeSimDt, {
          collectPedestrians: multiplayerMode,
        });
        for (const species of animalOutcome.justTriggeredSpecies) {
          gameAudio.playAnimalSound(species);
        }

        const worldX = roadCenterX(tukState.z) + tukState.laneOffset;
        const worldY = roadElevationY(tukState.z);

        if (multiplayerMode && collision.coinsGained > 0) {
          tukState.coinsEarnedInRun = 0;
          tukState.coinsEarnedInStage = 0;
        } else if (collision.coinsGained > 0) {
          callbacksRef.current.onCoinsGained?.(collision.coinsGained);
          emitHud(true);
        }

        if (collision.pickedUp) {
          gameAudio.playPickup(collision.pickedUp);
          const color = collision.pickedUp === 'wrench' ? 0x38bdf8 : 0xfacc15;
          spawnBurst(worldX, worldY + 0.9, -tukState.z, color, 8);
        }

        if (animalOutcome.mountedAnimal) {
          tukTuk.mountCollectedAnimal(animalOutcome.mountedAnimal);
          if (multiplayerMode && localMountedPassengers.length < MAX_MOUNTED_PASSENGERS) {
            localMountedPassengers.push(animalOutcome.mountedAnimal);
            telemetryAccum = 99;
          }
        }

        if (animalOutcome.shieldedBySpeakers) {
          if (animalOutcome.mountedAnimal) {
            gameAudio.playAnimalSound(animalOutcome.mountedAnimal);
          }
          spawnBurst(worldX, worldY + 1.15, -tukState.z, 0x38bdf8, 12);
          emitHud(true);
        } else if (animalOutcome.blockedBySiren || collision.blockedBySiren) {
          if (animalOutcome.mountedAnimal) {
            gameAudio.playAnimalSound(animalOutcome.mountedAnimal);
          }
          spawnBurst(worldX, worldY + 1.15, -tukState.z, 0xef4444, 10);
        }

        const isFatalCrash = collision.gameOver || animalOutcome.gameOver;
        if (collision.hitObstacle || animalOutcome.hitAnimal) {
          if (animalOutcome.hitAnimal && !isFatalCrash) {
            gameAudio.playAnimalSound(animalOutcome.hitAnimal);
          }
          if (!isFatalCrash) {
            gameAudio.playCrash();
          }
          cameraTrauma = Math.min(1, cameraTrauma + 0.85);
          hitstopTimer = 0.045;
          collisionHopVel = Math.max(collisionHopVel, 5.4);
          spawnBurst(worldX, worldY + 0.8, -tukState.z, 0xef4444, 14);
        }

        if (isFatalCrash) {
          const finalScore = Math.round(tukState.score);
          if (finalScore > lastBestScore) {
            lastBestScore = finalScore;
            try {
              localStorage.setItem('tuktuk_local_best', String(finalScore));
            } catch {
              // ignore storage errors
            }
          }
          const canReviveWithAmulet = tukState.amuletChargesRemaining > 0;
          setPhase('gameover');
          emitHud(true);
          callbacksRef.current.onGameOver({
            stage: currentStage,
            score: finalScore,
            distanceMeters: totalDistanceBase + Math.round(tukState.z),
            stageDistanceMeters: Math.round(tukState.z),
            maxDriftCombo: Math.max(maxDriftCarry, Math.round(tukState.maxDriftCombo)),
            gatesCleared: totalGatesBase + tukState.gatesCleared,
            elapsedTime: tukState.elapsedTime,
            coinsEarnedInRun: tukState.coinsEarnedInRun,
            coinsEarnedInStage: tukState.coinsEarnedInStage,
            reason: 'crash',
            canReviveWithAmulet,
            mountedPassengers: multiplayerMode ? [...localMountedPassengers] : undefined,
          });
        } else if (tukState.z >= STAGE_TARGET_METERS) {
          tukState.z = STAGE_TARGET_METERS;
          finishCarZ = STAGE_TARGET_METERS;
          finishStopZ = STAGE_TARGET_METERS + 15.5;
          finishCoastSpeed = Math.max(19, tukState.speed);
          fireworkSpawnTimer = 0.42;

          const isFinalVictory = !multiplayerMode && currentStage === 8;
          soloFinalVictoryCelebration = isFinalVictory;
          spawnBurst(worldX, worldY + 2.2, -STAGE_TARGET_METERS, 0xfacc15, 18);
          spawnBurst(worldX - 2, worldY + 2.6, -STAGE_TARGET_METERS, 0x22c55e, 14);
          if (isFinalVictory) {
            spawnBurst(worldX + 2, worldY + 2.8, -STAGE_TARGET_METERS, 0xf43f5e, 16);
            // Clear active obstacles/animals near/ahead of finish so the Solo 8-Stage drone cruise road is clean
            for (const ent of entities) {
              if (ent.z >= STAGE_TARGET_METERS - 25) {
                ent.active = false;
              }
            }
            for (const an of animals) {
              if (an.z >= STAGE_TARGET_METERS - 25) {
                an.active = false;
              }
            }
            finishCarZ = STAGE_TARGET_METERS + 4;
            finishCoastSpeed = 25.5;
          }

          const finalScore = Math.round(tukState.score);
          if (finalScore > lastBestScore) {
            lastBestScore = finalScore;
            try {
              localStorage.setItem('tuktuk_local_best', String(finalScore));
            } catch {
              // ignore storage errors
            }
          }
          setPhase('stage_clear');
          gameAudio.playStageFinishCelebration(isFinalVictory);
          confettiShootTimer = isFinalVictory ? 0.36 : 0.55;
          // Launch 2 immediate celebratory fireworks right over the finish gate + 6-cannon confetti volley
          launchFirework(worldX - 6.5, worldY + 1.4, -STAGE_TARGET_METERS - 8);
          launchFirework(worldX + 6.5, worldY + 1.4, -STAGE_TARGET_METERS - 11);
          if (isFinalVictory) {
            const rYaw = -Math.atan(roadCenterSlopeX(finishCarZ));
            const fwdX = -Math.sin(rYaw);
            const fwdZ = -Math.cos(rYaw);
            const rightX = Math.cos(rYaw);
            const rightZ = -Math.sin(rYaw);
            const rX = roadCenterX(finishCarZ);
            const rY = roadElevationY(finishCarZ);
            const snapDist = camera.aspect < 0.85 ? 9.8 : 8.6;
            const shiftLeft =
              camera.aspect < 0.85 ? 0.55 : Math.min(3.3, Math.max(2.15, camera.aspect * 1.72));
            camPos.set(rX - fwdX * snapDist, rY + 4.2, -finishCarZ - fwdZ * snapDist);
            camLook.set(
              rX + fwdX * 6.5 - rightX * shiftLeft,
              rY + 1.35,
              -finishCarZ + fwdZ * 6.5 - rightZ * shiftLeft
            );
            camera.position.copy(camPos);
            camera.lookAt(camLook);
            shootConfettiCannons(
              rX + fwdX * 7.5,
              rY + 0.3,
              -finishCarZ + fwdZ * 7.5,
              6,
              fwdX * 22,
              fwdZ * 22
            );
          } else {
            shootConfettiCannons(worldX, worldY, -STAGE_TARGET_METERS, 6);
          }
          emitHud(true);
          callbacksRef.current.onStageClear({
            stage: currentStage,
            score: finalScore,
            distanceMeters: totalDistanceBase + STAGE_TARGET_METERS,
            stageDistanceMeters: STAGE_TARGET_METERS,
            maxDriftCombo: Math.max(maxDriftCarry, Math.round(tukState.maxDriftCombo)),
            gatesCleared: totalGatesBase + tukState.gatesCleared,
            elapsedTime: tukState.elapsedTime,
            coinsEarnedInRun: tukState.coinsEarnedInRun,
            coinsEarnedInStage: tukState.coinsEarnedInStage,
            reason: 'finish',
            isFinalVictory,
            mountedPassengers: multiplayerMode ? [...localMountedPassengers] : undefined,
          });
        }
      }

      // Integrate vertical knockback hop after obstacle/animal impact
      if (collisionHopY > 0 || collisionHopVel > 0) {
        collisionHopVel -= 28 * simDt;
        collisionHopY += collisionHopVel * simDt;
        if (collisionHopY <= 0) {
          collisionHopY = 0;
          collisionHopVel = 0;
        }
      }

      // Position Tuk-Tuk on curved road & animate chassis, wheels & handlebars
      const roadX = roadCenterX(tukState.z);
      const roadY = roadElevationY(tukState.z);
      const roadYaw = -Math.atan(roadCenterSlopeX(tukState.z));
      const roadPitch = Math.atan(roadElevationSlopeY(tukState.z));
      const worldX = roadX + tukState.laneOffset;
      const worldZ = -tukState.z;

      tukTuk.root.position.set(worldX, roadY + collisionHopY, worldZ);
      tukTuk.root.rotation.set(
        roadPitch + collisionHopY * 0.24,
        roadYaw + tukState.yawAngle,
        tukState.rollAngle
      );

      tukTuk.setFirstPersonView(cameraViewMode === 'pov');
      // Flash body subtly during invulnerability window (keep steady in POV cockpit view)
      tukTuk.bodyGroup.visible =
        cameraViewMode === 'pov'
          ? true
          : tukState.invulnTimer <= 0 || Math.floor(tukState.invulnTimer * 16) % 2 === 0;

      // Wheel spin & handlebar steering
      wheelSpinAngle -= tukState.speed * simDt * 2.4;
      tukTuk.frontWheelSpin.rotation.x = wheelSpinAngle;
      tukTuk.rearLeftWheel.rotation.x = wheelSpinAngle;
      tukTuk.rearRightWheel.rotation.x = wheelSpinAngle;
      tukTuk.frontWheelGroup.rotation.y = -input.steer * 0.38;
      tukTuk.handleBar.rotation.y = -input.steer * 0.38;

      // Nitro Tank Wheelie, Exhaust Flame & Brake/Drift Tail-Light Animation
      const isBoosting = tukState.boostTimer > 0;
      wheelieFactor = dampValue(
        wheelieFactor,
        isBoosting ? 1 : 0,
        isBoosting ? 8.5 : 6.0,
        simDt
      );
      tukTuk.setWheelieFactor(wheelieFactor);
      tukTuk.nitroFlames.visible = isBoosting;
      if (isBoosting) {
        const flicker = 0.88 + Math.sin(now * 0.05) * 0.24;
        tukTuk.nitroFlames.scale.set(1, 1, flicker);
      }
      tukTuk.taillightMat.emissiveIntensity =
        tukState.isDrifting || input.brake ? 2.1 : 0.75;

      // Update Sun, Rim Light, Sky & Distant Mountains
      sunLight.position.set(worldX + 34, roadY + 28, worldZ - 32);
      sunLight.target.position.set(worldX, roadY, worldZ - 16);
      rimLight.position.set(worldX - 24, roadY + 14, worldZ - 26);
      rimLight.target.position.set(worldX, roadY, worldZ - 6);
      skyDome.position.set(worldX, roadY, worldZ);
      backdropGroup.position.set(worldX, roadY, worldZ);

      updateWorldGeometry(tukState.z);
      syncEntityPositions(simDt);

      // Emit Dust Clouds + Drift Gravel Sparks behind rear tires
      dustEmitAccum += rawDt;
      const dustRate = tukState.isDrifting ? 0.022 : 0.072;
      if (dustEmitAccum >= dustRate) {
        dustEmitAccum = 0;
        for (const side of [-0.82, 0.82]) {
          const slot = dustRing[dustCursor];
          dustCursor = (dustCursor + 1) % DUST_POOL_COUNT;
          slot.active = true;
          slot.x = worldX + side * Math.cos(roadYaw + tukState.yawAngle) + (Math.random() - 0.5) * 0.3;
          slot.y = roadY + 0.35;
          slot.z = worldZ + 1.15;
          slot.vx = (Math.random() - 0.5) * 1.4 - tukState.yawAngle * 3.2;
          slot.vy = 0.8 + Math.random() * 1.2;
          slot.vz = 2.0 + Math.random() * 1.6;
          slot.age = 0;
          slot.life = tukState.isDrifting ? 0.78 : 0.45;
          slot.scale = tukState.isDrifting ? 1.25 : 0.72;
        }
        if (tukState.isDrifting) {
          const spark = burstRing[burstCursor];
          burstCursor = (burstCursor + 1) % BURST_POOL_COUNT;
          spark.active = true;
          spark.x = worldX + (Math.random() > 0.5 ? 0.82 : -0.82);
          spark.y = roadY + 0.18;
          spark.z = worldZ + 1.1;
          spark.vx = (Math.random() - 0.5) * 4.5 - tukState.yawAngle * 5;
          spark.vy = 2.2 + Math.random() * 3.2;
          spark.vz = 3.5 + Math.random() * 2.5;
          spark.age = 0;
          spark.life = 0.28 + Math.random() * 0.14;
          spark.scale = 0.48 + Math.random() * 0.25;
          spark.colorHex = Math.random() > 0.4 ? 0xfbbf24 : 0xf97316;
        }
      }

      // Emit Twin Skid Marks when drifting
      if (tukState.isDrifting) {
        skidEmitAccum += rawDt;
        if (skidEmitAccum >= 0.024) {
          skidEmitAccum = 0;
          const totalYaw = roadYaw + tukState.yawAngle;
          const cosY = Math.cos(totalYaw);
          const sinY = Math.sin(totalYaw);
          for (const side of [-0.85, 0.85]) {
            const slot = skidRing[skidCursor];
            skidCursor = (skidCursor + 1) % SKID_POOL_COUNT;
            slot.active = true;
            slot.x = worldX + side * cosY + 0.9 * sinY;
            slot.y = roadY + 0.04;
            slot.z = worldZ + 0.9 * cosY - side * sinY;
            slot.yaw = totalYaw;
            slot.age = 0;
          }
        }
      }

      if (cameraViewMode === 'pov') {
        // First-Person Point of View (POV): Cockpit perspective behind handlebars & windshield frame
        tukTuk.root.updateMatrixWorld(true);
        _povEye.set(0, 1.48, -1.05).applyMatrix4(tukTuk.root.matrixWorld);
        _povLook.set(input.steer * 1.35, 1.34, -22).applyMatrix4(tukTuk.root.matrixWorld);

        camPos.copy(_povEye);
        camLook.copy(_povLook);
        camera.position.copy(camPos);
        if (cameraTrauma > 0) {
          const shake = cameraTrauma * cameraTrauma;
          camera.position.x += (Math.random() - 0.5) * shake * 0.35;
          camera.position.y += (Math.random() - 0.5) * shake * 0.28;
          cameraTrauma = Math.max(0, cameraTrauma - rawDt * 2.4);
        }
        camera.lookAt(camLook);

        const targetPovFov = tukState.boostTimer > 0 ? 74 : tukState.isDrifting ? 68 : 64;
        if (Math.abs(camera.fov - targetPovFov) > 0.05) {
          camera.fov = dampValue(camera.fov, targetPovFov, 7.0, rawDt);
          camera.updateProjectionMatrix();
        }
      } else {
        // Smooth Damped Third-Person Rally Chase Camera
        const lookAheadZ = tukState.z + 18;
        const targetLookX = roadCenterX(lookAheadZ) + tukState.laneOffset * 0.45;
        const targetLookY = roadElevationY(lookAheadZ) + 1.4;

        const camDist = tukState.boostTimer > 0 ? 7.4 : 6.6;
        const desiredCamX = worldX - Math.sin(roadYaw) * camDist - tukState.yawAngle * 1.25;
        const desiredCamY = roadY + 3.15;
        const desiredCamZ = worldZ + Math.cos(roadYaw) * camDist;

        camPos.x = dampValue(camPos.x, desiredCamX, 8.5, rawDt);
        camPos.y = dampValue(camPos.y, desiredCamY, 7.5, rawDt);
        camPos.z = dampValue(camPos.z, desiredCamZ, 11.0, rawDt);

        camLook.x = dampValue(camLook.x, targetLookX, 10.0, rawDt);
        camLook.y = dampValue(camLook.y, targetLookY, 8.0, rawDt);
        camLook.z = dampValue(camLook.z, -lookAheadZ, 12.0, rawDt);

        camera.position.copy(camPos);
        if (cameraTrauma > 0) {
          const shake = cameraTrauma * cameraTrauma;
          camera.position.x += (Math.random() - 0.5) * shake * 0.75;
          camera.position.y += (Math.random() - 0.5) * shake * 0.55;
          cameraTrauma = Math.max(0, cameraTrauma - rawDt * 2.4);
        }
        camera.lookAt(camLook);

        const targetFov = tukState.boostTimer > 0 ? 68 : tukState.isDrifting ? 61 : 56;
        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov = dampValue(camera.fov, targetFov, 6.5, rawDt);
          camera.updateProjectionMatrix();
        }
      }

      // Audio loop sync
      const { speedKmh } = computeGearAndRpm(tukState.speed, tukState.boostTimer > 0);
      gameAudio.updateLoop(true, speedKmh, tukState.isDrifting, tukState.boostTimer > 0);

      hudUpdateAccum += rawDt;
      emitHud(false);

      if (multiplayerMode && callbacksRef.current.onMultiplayerTelemetry) {
        telemetryAccum += rawDt;
        if (telemetryAccum >= 0.055) {
          telemetryAccum = 0;
          callbacksRef.current.onMultiplayerTelemetry({
            stageZ: tukState.z,
            laneOffset: tukState.laneOffset,
            yawAngle: tukState.yawAngle,
            rollAngle: tukState.rollAngle,
            speed: tukState.speed,
            isDrifting: tukState.isDrifting,
            boostActive: tukState.boostTimer > 0,
            stageScore: Math.round(tukState.score),
            stageTime: tukState.elapsedTime,
            mountedPassengers: [...localMountedPassengers],
          });
        }
      }
    } else if (phase === 'stage_clear') {
      const tDrone = now * 0.001;
      const isDroneCelebration = Boolean(mpCelebrationWinner) || soloFinalVictoryCelebration;

      if (isDroneCelebration) {
        // Championship Winner (Multiplayer or Solo Stage 8): continuously cruise forward along the highway while a dynamic rear drone tracks behind!
        const droneCruiseSpeed = 25.5;
        finishCarZ += droneCruiseSpeed * rawDt;
        finishCoastSpeed = droneCruiseSpeed;

        const roadX = roadCenterX(finishCarZ);
        const roadY = roadElevationY(finishCarZ);
        const roadYaw = -Math.atan(roadCenterSlopeX(finishCarZ));
        const roadPitch = Math.atan(roadElevationSlopeY(finishCarZ));
        const fwdX = -Math.sin(roadYaw);
        const fwdZ = -Math.cos(roadYaw);
        const rightX = Math.cos(roadYaw);
        const rightZ = -Math.sin(roadYaw);

        const weaveLane = Math.sin(tDrone * 0.72) * 1.15;
        const weaveVel = Math.cos(tDrone * 0.72) * 1.15 * 0.72;
        const weaveYaw = -weaveVel * 0.14;
        const weaveRoll = weaveVel * 0.09;
        const carX = roadX + weaveLane;
        const isRemoteWinner = Boolean(mpCelebrationWinner && !mpCelebrationWinner.isLocal);

        if (isRemoteWinner) {
          // Hide non-winner local vehicle so the rear drone showcases the champion Tuk-Tuk cleanly
          tukTuk.bodyGroup.visible = false;
          tukTuk.nitroFlames.visible = false;
        } else {
          tukTuk.bodyGroup.visible = true;
          tukTuk.root.position.set(carX, roadY, -finishCarZ);
          tukTuk.root.rotation.set(roadPitch, roadYaw + weaveYaw, weaveRoll);
          tukTuk.nitroFlames.visible = true;
          tukTuk.nitroFlames.scale.set(1, 1, 0.85 + Math.sin(now * 0.04) * 0.18);
          tukTuk.taillightMat.emissiveIntensity = 0.9;
          tukTuk.frontWheelGroup.rotation.y = weaveVel * 0.16;
          tukTuk.handleBar.rotation.y = weaveVel * 0.16;

          wheelSpinAngle -= droneCruiseSpeed * rawDt * 2.4;
          tukTuk.frontWheelSpin.rotation.x = wheelSpinAngle;
          tukTuk.rearLeftWheel.rotation.x = wheelSpinAngle;
          tukTuk.rearRightWheel.rotation.x = wheelSpinAngle;

          tukTuk.driverSmile.visible = true;
          tukTuk.driverArmR.rotation.set(-0.88, 0.35, -1.62 + Math.sin(now * 0.0075) * 0.42);
          tukTuk.driverHead.rotation.set(
            0.05,
            Math.sin(now * 0.0028) * 0.18,
            Math.sin(now * 0.0042) * 0.14
          );
        }

        // Subtle rear tire dust puffs while cruising
        dustEmitAccum += rawDt;
        if (dustEmitAccum >= 0.075) {
          dustEmitAccum = 0;
          const yawTotal = roadYaw + weaveYaw;
          for (const side of [-0.82, 0.82]) {
            const slot = dustRing[dustCursor];
            dustCursor = (dustCursor + 1) % DUST_POOL_COUNT;
            slot.active = true;
            slot.x = carX + side * Math.cos(yawTotal) + (Math.random() - 0.5) * 0.25;
            slot.y = roadY + 0.34;
            slot.z = -finishCarZ + 1.15;
            slot.vx = (Math.random() - 0.5) * 1.2;
            slot.vy = 0.75 + Math.random() * 1.1;
            slot.vz = 1.8 + Math.random() * 1.4;
            slot.age = 0;
            slot.life = 0.48;
            slot.scale = 0.75;
          }
        }

        // Continuous fireworks & Paper Shoot confetti bursting ahead/over the moving champion Tuk-Tuk
        fireworkSpawnTimer -= rawDt;
        if (fireworkSpawnTimer <= 0) {
          fireworkSpawnTimer = 0.48 + Math.random() * 0.32;
          const fwAhead = 22 + Math.random() * 18;
          launchFirework(
            carX + fwdX * fwAhead + (Math.random() - 0.5) * 20,
            roadY + 1.5,
            -finishCarZ + fwdZ * fwAhead
          );
        }

        confettiShootTimer -= rawDt;
        if (confettiShootTimer <= 0) {
          confettiShootTimer = 0.42 + Math.random() * 0.18;
          shootConfettiCannons(
            carX + fwdX * 7.5,
            roadY + 0.3,
            -finishCarZ + fwdZ * 7.5,
            5,
            fwdX * 22,
            fwdZ * 22
          );
        }

        // Dynamic Rear Drone Camera: smooth sweeping orbit placing champion Tuk-Tuk in open right space
        const droneDist = (camera.aspect < 0.85 ? 9.8 : 8.6) + Math.sin(tDrone * 0.62) * 1.0;
        const droneLat = Math.sin(tDrone * 0.48) * 1.15 + Math.cos(tDrone * 0.27) * 0.35;
        const droneHeight = 4.2 + Math.sin(tDrone * 0.85 + 0.7) * 0.75;
        const shiftLeft =
          camera.aspect < 0.85 ? 0.55 : Math.min(3.3, Math.max(2.15, camera.aspect * 1.72));

        const desiredCamX = carX - fwdX * droneDist + rightX * droneLat;
        const desiredCamY = roadY + droneHeight;
        const desiredCamZ = -finishCarZ - fwdZ * droneDist + rightZ * droneLat;

        const targetLookX = carX + fwdX * 6.5 - rightX * shiftLeft;
        const targetLookY = roadY + 1.35;
        const targetLookZ = -finishCarZ + fwdZ * 6.5 - rightZ * shiftLeft;

        camPos.x = dampValue(camPos.x, desiredCamX, 7.5, rawDt);
        camPos.y = dampValue(camPos.y, desiredCamY, 6.5, rawDt);
        camPos.z = dampValue(camPos.z, desiredCamZ, 9.5, rawDt);
        camLook.x = dampValue(camLook.x, targetLookX, 10.0, rawDt);
        camLook.y = dampValue(camLook.y, targetLookY, 8.5, rawDt);
        camLook.z = dampValue(camLook.z, targetLookZ, 11.5, rawDt);

        camera.position.copy(camPos);
        camera.lookAt(camLook);
        const targetDroneFov = 59 + Math.sin(tDrone * 0.62) * 2.5;
        if (Math.abs(camera.fov - targetDroneFov) > 0.05) {
          camera.fov = dampValue(camera.fov, targetDroneFov, 6.0, rawDt);
          camera.updateProjectionMatrix();
        }

        sunLight.position.set(carX + 34, roadY + 28, -finishCarZ - 32);
        sunLight.target.position.set(carX, roadY, -finishCarZ - 16);
        rimLight.position.set(carX - 24, roadY + 14, -finishCarZ - 26);
        rimLight.target.position.set(carX, roadY, -finishCarZ - 6);
        skyDome.position.set(carX, roadY, -finishCarZ);
        backdropGroup.position.set(carX, roadY, -finishCarZ);

        updateWorldGeometry(finishCarZ);
        syncEntityPositions(rawDt);
      } else {
        // Solo Stage Clear: Coast past finish line (~15.5m) smoothly to a stop + front-right 45° celebration camera
        if (finishCarZ < finishStopZ) {
          finishCarZ = Math.min(finishStopZ, finishCarZ + finishCoastSpeed * rawDt);
          finishCoastSpeed = dampValue(finishCoastSpeed, 0, 3.2, rawDt);
        } else {
          finishCoastSpeed = 0;
        }

        const roadX = roadCenterX(finishCarZ);
        const roadY = roadElevationY(finishCarZ);
        const roadYaw = -Math.atan(roadCenterSlopeX(finishCarZ));
        const roadPitch = Math.atan(roadElevationSlopeY(finishCarZ));
        const carX = roadX + Math.max(-1.8, Math.min(1.8, tukState.laneOffset));

        tukTuk.bodyGroup.visible = true;
        tukTuk.root.position.set(carX, roadY, -finishCarZ);
        tukTuk.root.rotation.set(roadPitch, roadYaw, 0);
        tukTuk.nitroFlames.visible = false;
        tukTuk.taillightMat.emissiveIntensity = finishCoastSpeed > 1.5 ? 1.9 : 0.55;
        tukTuk.frontWheelGroup.rotation.y = 0;
        tukTuk.handleBar.rotation.y = 0;

        wheelSpinAngle -= finishCoastSpeed * rawDt * 2.4;
        tukTuk.frontWheelSpin.rotation.x = wheelSpinAngle;
        tukTuk.rearLeftWheel.rotation.x = wheelSpinAngle;
        tukTuk.rearRightWheel.rotation.x = wheelSpinAngle;

        // Driver mascot smiles, waves right paw to camera, and sways head playfully
        tukTuk.driverSmile.visible = true;
        tukTuk.driverArmR.rotation.set(-0.88, 0.35, -1.62 + Math.sin(now * 0.0075) * 0.42);
        tukTuk.driverHead.rotation.set(
          0.06,
          -0.44 + Math.sin(now * 0.0028) * 0.16,
          Math.sin(now * 0.0042) * 0.18
        );

        // Launch periodic multi-color celebration fireworks above the finish line!
        fireworkSpawnTimer -= rawDt;
        if (fireworkSpawnTimer <= 0) {
          fireworkSpawnTimer = 0.5 + Math.random() * 0.35;
          launchFirework(
            carX + (Math.random() - 0.5) * 22,
            roadY + 1.2,
            -finishCarZ - 6 - Math.random() * 14
          );
        }

        // Continuously shoot multi-color paper confetti cannons inward around the Winner's Tuk-Tuk!
        confettiShootTimer -= rawDt;
        if (confettiShootTimer <= 0) {
          confettiShootTimer = 0.58 + Math.random() * 0.28;
          shootConfettiCannons(carX, roadY, -finishCarZ, 4);
        }

        const fwdX = -Math.sin(roadYaw);
        const fwdZ = -Math.cos(roadYaw);
        const rightX = Math.cos(roadYaw);
        const rightZ = -Math.sin(roadYaw);
        const diagX = (fwdX + rightX) * 0.7071;
        const diagZ = (fwdZ + rightZ) * 0.7071;

        const camDist = camera.aspect < 0.9 ? 5.6 : 4.75;
        const desiredCamX = carX + diagX * camDist;
        const desiredCamY = roadY + 1.9;
        const desiredCamZ = -finishCarZ + diagZ * camDist;

        const shift = camera.aspect < 0.9 ? 0.35 : 1.45;
        const targetLookX = carX - diagZ * shift;
        const targetLookY = roadY + 1.25;
        const targetLookZ = -finishCarZ + diagX * shift;

        camPos.x = dampValue(camPos.x, desiredCamX, 14.0, rawDt);
        camPos.y = dampValue(camPos.y, desiredCamY, 14.0, rawDt);
        camPos.z = dampValue(camPos.z, desiredCamZ, 14.0, rawDt);
        camLook.x = dampValue(camLook.x, targetLookX, 14.0, rawDt);
        camLook.y = dampValue(camLook.y, targetLookY, 14.0, rawDt);
        camLook.z = dampValue(camLook.z, targetLookZ, 14.0, rawDt);

        camera.position.copy(camPos);
        camera.lookAt(camLook);
        if (Math.abs(camera.fov - 50) > 0.05) {
          camera.fov = dampValue(camera.fov, 50, 10.0, rawDt);
          camera.updateProjectionMatrix();
        }

        sunLight.position.set(carX + 34, roadY + 28, -finishCarZ - 32);
        sunLight.target.position.set(carX, roadY, -finishCarZ - 16);
        rimLight.position.set(carX - 24, roadY + 14, -finishCarZ - 26);
        rimLight.target.position.set(carX, roadY, -finishCarZ - 6);
        skyDome.position.set(carX, roadY, -finishCarZ);
        backdropGroup.position.set(carX, roadY, -finishCarZ);

        updateWorldGeometry(finishCarZ);
        syncEntityPositions(rawDt);
      }
    } else if (phase === 'garage') {
      // Front-Right 45° Garage Showcase Camera (Tuk-Tuk on Right, Garage Shop Menu on Left)
      const roadX = roadCenterX(0);
      const roadY = roadElevationY(0);
      const roadYaw = -Math.atan(roadCenterSlopeX(0));
      const roadPitch = Math.atan(roadElevationSlopeY(0));

      tukTuk.bodyGroup.visible = true;
      tukTuk.root.position.set(roadX, roadY, 0);
      tukTuk.root.rotation.set(roadPitch, roadYaw, 0);
      tukTuk.nitroFlames.visible = false;
      tukTuk.taillightMat.emissiveIntensity = 0.65;
      tukTuk.frontWheelGroup.rotation.y = 0;
      tukTuk.handleBar.rotation.y = 0;

      // Mascot smiles warmly and gently looks toward the player in the Garage
      tukTuk.driverSmile.visible = true;
      tukTuk.driverArmR.rotation.set(0, 0, 0);
      tukTuk.driverHead.rotation.set(
        0.04,
        -0.34 + Math.sin(now * 0.0022) * 0.09,
        Math.sin(now * 0.0031) * 0.06
      );

      const fwdX = -Math.sin(roadYaw);
      const fwdZ = -Math.cos(roadYaw);
      const rightX = Math.cos(roadYaw);
      const rightZ = -Math.sin(roadYaw);
      const cosT = Math.cos(garageOrbitYaw);
      const sinT = Math.sin(garageOrbitYaw);
      const dirX = cosT * fwdX + sinT * rightX;
      const dirZ = cosT * fwdZ + sinT * rightZ;

      const isPortrait = camera.aspect < 0.78;
      const camDist = isPortrait ? 7.75 : 6.05;
      const desiredCamX = roadX + dirX * camDist;
      const desiredCamY = isPortrait ? roadY + 2.15 : roadY + 1.98;
      const desiredCamZ = dirZ * camDist;

      const shift = isPortrait ? 0 : Math.min(1.75, Math.max(1.15, camera.aspect * 1.02));
      const targetLookX = roadX - dirZ * shift;
      const targetLookY = isPortrait ? roadY - 0.12 : roadY + 1.24;
      const targetLookZ = dirX * shift;

      garageBay.root.position.set(roadX, roadY, 0);
      garageBay.root.rotation.set(roadPitch, roadYaw, 0);
      garageBay.updateAnimation(now * 0.001, -cosT * camDist);

      camPos.x = dampValue(camPos.x, desiredCamX, 11.0, rawDt);
      camPos.y = dampValue(camPos.y, desiredCamY, 11.0, rawDt);
      camPos.z = dampValue(camPos.z, desiredCamZ, 11.0, rawDt);
      camLook.x = dampValue(camLook.x, targetLookX, 11.0, rawDt);
      camLook.y = dampValue(camLook.y, targetLookY, 11.0, rawDt);
      camLook.z = dampValue(camLook.z, targetLookZ, 11.0, rawDt);

      camera.position.copy(camPos);
      camera.lookAt(camLook);
      const targetGarageFov = isPortrait ? 48 : 46;
      if (Math.abs(camera.fov - targetGarageFov) > 0.05) {
        camera.fov = dampValue(camera.fov, targetGarageFov, 10.0, rawDt);
        camera.updateProjectionMatrix();
      }

      sunLight.position.set(roadX + 34, roadY + 28, -32);
      sunLight.target.position.set(roadX, roadY, -16);
      rimLight.position.set(roadX - 24, roadY + 14, -26);
      rimLight.target.position.set(roadX, roadY, -6);
      skyDome.position.set(roadX, roadY, 0);
      backdropGroup.position.set(roadX, roadY, 0);

      updateWorldGeometry(0);
      syncEntityPositions(rawDt);
    }

    if (phase !== 'stage_clear' && phase !== 'garage') {
      tukTuk.driverSmile.visible = false;
      tukTuk.driverArmR.rotation.set(0, 0, 0);
      tukTuk.driverHead.rotation.set(0, 0, 0);
    }

    // Drift clouds smoothly, spin windmills, pulse golden sun rays & river shimmer
    for (let i = 0; i < cloudPuffs.length; i++) {
      cloudPuffs[i].position.x += Math.sin(now * 0.0002 + i) * rawDt * 0.4;
    }
    for (let i = 0; i < windmills.length; i++) {
      windmills[i].blades.rotation.z -= rawDt * 1.15;
    }
    sunRaysMat.rotation = now * 0.00014;
    const sunPulse = 1 + Math.sin(now * 0.0014) * 0.045;
    sunRaysSprite.scale.set(92 * sunPulse, 92 * sunPulse, 1);
    flareSpriteA.scale.setScalar(13 + Math.sin(now * 0.002) * 1.1);
    riverMat.emissiveIntensity = 0.18 + Math.sin(now * 0.0025) * 0.06;

    // Gentle cat tail wag, accessory animations & dynamic country flag wind flutter!
    const tSec = now * 0.001;
    tukTuk.driverTail.rotation.y = Math.sin(tSec * 4.5) * 0.24;
    tukTuk.driverTail.rotation.z = Math.cos(tSec * 3.2) * 0.1;

    tukTuk.updateAccessoriesAnimation(
      tSec,
      phase === 'playing' ? tukState.speed : 0,
      phase === 'playing' && tukState.sirenInvulnTimer > 0,
      rawDt
    );

    const flagSpeed = currentStage === 3 ? 16.5 : 8.2 + (phase === 'playing' ? tukState.speed * 0.18 : 2.5);
    const flagAmp = currentStage === 3 ? 0.34 : 0.16;
    tukTuk.thaiFlag.rotation.y = -0.35 + Math.sin(tSec * flagSpeed) * flagAmp;
    tukTuk.thaiFlag.rotation.z = Math.cos(tSec * (flagSpeed * 0.72)) * (flagAmp * 0.45);

    const hideLocalBadgeForPov =
      cameraViewMode === 'pov' && (phase === 'countdown' || phase === 'playing' || phase === 'paused');
    localNameplate.sprite.visible =
      multiplayerMode &&
      !hideLocalBadgeForPov &&
      (phase === 'countdown' ||
        phase === 'playing' ||
        (phase === 'stage_clear' && (!mpCelebrationWinner || mpCelebrationWinner.isLocal)));

    // Update & interpolate remote multiplayer opponent & bot Tuk-Tuks + overhead nameplates
    const showRemotes =
      multiplayerMode &&
      (phase === 'countdown' || phase === 'playing' || phase === 'paused' || phase === 'stage_clear' || phase === 'gameover');
    const localRefZ = phase === 'stage_clear' ? finishCarZ : tukState.z;
    for (let i = 0; i < remotePool.length; i++) {
      const slot = remotePool[i];
      if (!slot.active || !showRemotes) {
        slot.rig.root.visible = false;
        continue;
      }

      const isSlotWinner = Boolean(
        phase === 'stage_clear' &&
          mpCelebrationWinner &&
          !mpCelebrationWinner.isLocal &&
          slot.racerId === mpCelebrationWinner.racerId
      );

      if (isSlotWinner) {
        const weaveLane = Math.sin(tSec * 0.72) * 1.15;
        const weaveVel = Math.cos(tSec * 0.72) * 1.15 * 0.72;
        slot.displayZ = finishCarZ;
        slot.displayLane = weaveLane;
        slot.displayYaw = -weaveVel * 0.14;
        slot.displayRoll = weaveVel * 0.09;
      } else if (phase === 'playing') {
        if (!slot.stageFinished) {
          slot.targetZ = Math.min(STAGE_TARGET_METERS, slot.targetZ + slot.speed * rawDt);
        }
        slot.displayZ = dampValue(slot.displayZ, slot.targetZ, 12.0, rawDt);
        slot.displayLane = dampValue(slot.displayLane, slot.targetLane, 10.0, rawDt);
        slot.displayYaw = dampValue(slot.displayYaw, slot.targetYaw, 10.0, rawDt);
        slot.displayRoll = dampValue(slot.displayRoll, slot.targetRoll, 10.0, rawDt);
      } else {
        slot.displayZ = dampValue(slot.displayZ, slot.targetZ, 10.0, rawDt);
        slot.displayLane = dampValue(slot.displayLane, slot.targetLane, 10.0, rawDt);
        slot.displayYaw = 0;
        slot.displayRoll = 0;
      }

      const relZ = slot.displayZ - localRefZ;
      if (!isSlotWinner && (relZ < -26 || relZ > 240)) {
        slot.rig.root.visible = false;
        continue;
      }

      slot.rig.root.visible = true;
      slot.rig.bodyGroup.visible = !slot.stageCrashed || isSlotWinner;
      const rx = roadCenterX(slot.displayZ) + slot.displayLane;
      const ry = roadElevationY(slot.displayZ);
      const rYaw = -Math.atan(roadCenterSlopeX(slot.displayZ));
      const rPitch = Math.atan(roadElevationSlopeY(slot.displayZ));
      slot.rig.root.position.set(rx, ry, -slot.displayZ);
      slot.rig.root.rotation.set(rPitch, rYaw + slot.displayYaw, slot.displayRoll);

      const activeSpeed = isSlotWinner ? 25.5 : phase === 'playing' && !slot.stageFinished ? slot.speed : 0;
      slot.wheelAngle -= activeSpeed * rawDt * 2.4;
      slot.rig.frontWheelSpin.rotation.x = slot.wheelAngle;
      slot.rig.rearLeftWheel.rotation.x = slot.wheelAngle;
      slot.rig.rearRightWheel.rotation.x = slot.wheelAngle;
      const remoteBoosting = slot.boostActive && !slot.stageFinished;
      slot.wheelieFactor = dampValue(
        slot.wheelieFactor,
        remoteBoosting ? 1 : 0,
        remoteBoosting ? 8.5 : 6.0,
        rawDt
      );
      slot.rig.setWheelieFactor(slot.wheelieFactor);
      slot.rig.nitroFlames.visible = isSlotWinner || remoteBoosting;
      if (slot.rig.nitroFlames.visible) {
        const flicker = 0.88 + Math.sin(now * 0.05 + i) * 0.24;
        slot.rig.nitroFlames.scale.set(1, 1, flicker);
      }
      slot.rig.taillightMat.emissiveIntensity = slot.isDrifting ? 2.0 : isSlotWinner ? 0.9 : 0.75;
      slot.rig.headlightCones.visible =
        currentTimeOfDay === 'evening' || currentTimeOfDay === 'night';
      slot.rig.driverTail.rotation.y = Math.sin(tSec * 4.5 + i) * 0.24;
      slot.rig.thaiFlag.rotation.y = -0.35 + Math.sin(tSec * flagSpeed + i * 0.7) * flagAmp;
      slot.rig.thaiFlag.rotation.z = Math.cos(tSec * (flagSpeed * 0.72) + i) * (flagAmp * 0.45);
      if (isSlotWinner) {
        slot.rig.driverSmile.visible = true;
        slot.rig.driverArmR.rotation.set(-0.88, 0.35, -1.62 + Math.sin(now * 0.0075) * 0.42);
        slot.rig.driverHead.rotation.set(
          0.05,
          Math.sin(now * 0.0028) * 0.18,
          Math.sin(now * 0.0042) * 0.14
        );
      } else {
        slot.rig.driverSmile.visible = false;
        slot.rig.driverArmR.rotation.set(0, 0, 0);
        slot.rig.driverHead.rotation.set(0, 0, 0);
      }
    }

    // Update Custom Stage 6 / 7 / 8 Props, Curbs, Aurora, Torii & Sakura Petals
    const roadRefZ = phase === 'title' ? titleAutoZ : phase === 'stage_clear' ? finishCarZ : tukState.z;
    stageDecorBank.update(
      phase === 'title' ? titleAutoZ : phase === 'stage_clear' ? finishCarZ : tukState.z,
      roadRefZ,
      rawDt,
      tSec,
      phase === 'playing'
        ? tukState.speed
        : phase === 'stage_clear' && (mpCelebrationWinner || soloFinalVictoryCelebration)
          ? 25.5
          : 0,
      phase,
      graphicsQuality
    );

    // Animate Flying Birds Soaring Across Sky & Valley + Ambient Bird Chirps (Stage 1, Stage 5, Stage 6 Seagulls)
    if (currentStage === 1 || currentStage === 5 || currentStage === 6) {
      for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        b.zOffset -= b.speedFwd * rawDt;
        if (b.zOffset < -8) {
          b.zOffset += 106;
        }
        const wz = roadRefZ + b.zOffset;
        const swayX = Math.sin(tSec * 0.55 + b.flapOffset) * 14 + b.baseLat;
        const wx = roadCenterX(wz) + swayX;
        const wy = roadElevationY(wz) + b.baseAlt + Math.sin(tSec * 1.1 + b.flapOffset) * 1.4;
        b.rig.root.position.set(wx, wy, -wz);

        const vx = Math.cos(tSec * 0.55 + b.flapOffset) * 14 * 0.55;
        const vz = b.speedFwd;
        b.rig.root.rotation.y = Math.atan2(vx, vz) + Math.PI;
        b.rig.root.rotation.z = -vx * 0.025;

        // Alternate active flapping bursts with smooth soaring glides
        const glideCycle = Math.sin(tSec * 1.2 + b.flapOffset);
        const flapAngle =
          glideCycle > b.glideBias
            ? Math.sin(tSec * 12.5 + b.flapOffset) * 0.62
            : 0.14 + Math.sin(tSec * 2.2 + b.flapOffset) * 0.06;
        b.rig.wingL.rotation.z = flapAngle;
        b.rig.wingR.rotation.z = -flapAngle;
      }

      if ((phase === 'title' || phase === 'playing') && (currentStage === 1 || currentStage === 5)) {
        birdChirpTimer -= rawDt;
        if (birdChirpTimer <= 0) {
          birdChirpTimer = 3.8 + Math.random() * 3.8;
          gameAudio.playBirdChirp();
        }
      }
    }

    // Animate Stage 4 & Stage 7 Falling Snowflakes (respecting graphicsQuality)
    if (snowMesh.visible) {
      const refX = roadCenterX(roadRefZ);
      const refY = roadElevationY(roadRefZ);
      const snowStride = graphicsQuality === 'low' ? 2 : 1;
      for (let i = 0; i < SNOW_POOL_COUNT; i++) {
        if (i % snowStride !== 0) {
          _scaleVec.set(0, 0, 0);
          _vec3A.set(0, -100, 0);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scaleVec);
          snowMesh.setMatrixAt(i, _mat4);
          continue;
        }
        const sn = snowParticles[i];
        sn.y -= sn.vy * rawDt;
        sn.z -= (phase === 'playing' ? tukState.speed * 0.35 : 8) * rawDt;
        if (sn.y < -1) sn.y += 21;
        if (sn.z < -8) sn.z += 58;
        const sx = refX + sn.x + Math.sin(tSec * 1.8 + sn.sway) * 1.4;
        const sy = refY + sn.y;
        const sz = -roadRefZ - sn.z;
        _euler.set(tSec * 1.4 + i, tSec * 1.1, 0);
        _quat.setFromEuler(_euler);
        _scaleVec.setScalar(sn.sc);
        _vec3A.set(sx, sy, sz);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        snowMesh.setMatrixAt(i, _mat4);
      }
      snowMesh.instanceMatrix.needsUpdate = true;
    }

    // Animate Random Rain Streaks + Wet Asphalt Rain Splashes (respecting graphicsQuality)
    if (rainMesh.visible) {
      const refX = roadCenterX(roadRefZ);
      const refY = roadElevationY(roadRefZ);
      const rainStride = graphicsQuality === 'low' ? 2 : 1;
      for (let i = 0; i < RAIN_POOL_COUNT; i++) {
        if (i % rainStride !== 0) {
          _scaleVec.set(0, 0, 0);
          _vec3A.set(0, -100, 0);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scaleVec);
          rainMesh.setMatrixAt(i, _mat4);
          continue;
        }
        const rn = rainParticles[i];
        rn.y -= rn.vy * rawDt;
        rn.z -= (phase === 'playing' ? tukState.speed * 0.45 : 10) * rawDt;
        if (rn.y < -1) rn.y += 23;
        if (rn.z < -8) rn.z += 56;
        const rx = refX + rn.x;
        const ry = refY + rn.y;
        const rz = -roadRefZ - rn.z;
        _euler.set(0.14, 0, 0.12);
        _quat.setFromEuler(_euler);
        _scaleVec.set(1, 1, 1);
        _vec3A.set(rx, ry, rz);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        rainMesh.setMatrixAt(i, _mat4);
      }
      rainMesh.instanceMatrix.needsUpdate = true;

      if (rainSplashMesh.visible) {
        const splashStride = graphicsQuality === 'low' ? 2 : 1;
        for (let i = 0; i < RAIN_SPLASH_COUNT; i++) {
          if (i % splashStride !== 0) {
            _scaleVec.set(0, 0, 0);
            _vec3A.set(0, -100, 0);
            _quat.identity();
            _mat4.compose(_vec3A, _quat, _scaleVec);
            rainSplashMesh.setMatrixAt(i, _mat4);
            continue;
          }
          const sp = rainSplashes[i];
          sp.age += rawDt;
          sp.zOffset -= (phase === 'playing' ? tukState.speed * 0.65 : 12) * rawDt;
          if (sp.age >= sp.life || sp.zOffset < -4) {
            sp.age = 0;
            sp.zOffset = 4 + Math.random() * 42;
            sp.laneOffset = (Math.random() * 2 - 1) * (ROAD_HALF_WIDTH - 0.55);
          }
          const progress = sp.age / sp.life;
          const sc = (0.35 + progress * sp.maxScale) * (1 - progress * 0.25);
          const sz = roadRefZ + sp.zOffset;
          _quat.identity();
          _scaleVec.set(sc, 1, sc);
          _vec3A.set(roadCenterX(sz) + sp.laneOffset, roadElevationY(sz) + 0.03, -sz);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          rainSplashMesh.setMatrixAt(i, _mat4);
        }
        rainSplashMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Animate Stage 3 Windy Savanna Gusts, Blowing Dry Leaves & Wildlife Idle Motion
    if (windSandMesh.visible) {
      const refX = roadCenterX(roadRefZ);
      const refY = roadElevationY(roadRefZ);
      for (let i = 0; i < WIND_SAND_COUNT; i++) {
        const ws = windSandParticles[i];
        ws.x += ws.vx * rawDt;
        ws.y += (ws.vy + Math.sin(tSec * 4.2 + i) * 0.45) * rawDt;
        ws.z -= (phase === 'playing' ? tukState.speed * 0.4 : 9) * rawDt;
        if (ws.x > 26) ws.x -= 52;
        if (ws.y < 0.2 || ws.y > 12.2) ws.y = 0.4 + ((i * 37) % 100) / 100 * 10;
        if (ws.z < -8) ws.z += 56;
        const wx = refX + ws.x;
        const wy = refY + ws.y;
        const wz = -roadRefZ - ws.z;
        _euler.set(0, -0.18, -0.06);
        _quat.setFromEuler(_euler);
        _scaleVec.set(ws.sc, 1, 1);
        _vec3A.set(wx, wy, wz);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        windSandMesh.setMatrixAt(i, _mat4);
      }
      windSandMesh.instanceMatrix.needsUpdate = true;
    }

    if (windLeafMesh.visible) {
      const refX = roadCenterX(roadRefZ);
      const refY = roadElevationY(roadRefZ);
      for (let i = 0; i < WIND_LEAF_COUNT; i++) {
        const lf = windLeafParticles[i];
        lf.x += (lf.vx + Math.sin(tSec * 2.8 + i) * 2.2) * rawDt;
        lf.y += (lf.vy + Math.sin(tSec * 4.4 + i * 0.7) * 1.15) * rawDt;
        lf.z -= (phase === 'playing' ? tukState.speed * 0.35 : 7.5) * rawDt;
        if (lf.x > 27) lf.x -= 54;
        if (lf.y < 0.25) lf.y += 9.4;
        if (lf.y > 10.2) lf.y -= 9.4;
        if (lf.z < -8) lf.z += 58;
        const lx = refX + lf.x;
        const ly = refY + lf.y;
        const lz = -roadRefZ - lf.z;
        _euler.set(tSec * lf.spinX + i, tSec * lf.spinY, Math.sin(tSec * 3.5 + i) * 0.8);
        _quat.setFromEuler(_euler);
        _scaleVec.setScalar(lf.sc);
        _vec3A.set(lx, ly, lz);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        windLeafMesh.setMatrixAt(i, _mat4);
      }
      windLeafMesh.instanceMatrix.needsUpdate = true;
    }

    if (emberPoints.visible) {
      const posArr = emberGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < EMBER_COUNT; i++) {
        const em = emberSeeds[i];
        em.y += em.riseSpeed * rawDt;
        if (em.y > 14.5) em.y = 0.4;
        const wz = roadRefZ + em.zOffset;
        const ex = roadCenterX(wz) + em.side * em.distOut + Math.sin(tSec * 1.9 + em.swayPhase) * 1.1;
        const ey = roadElevationY(wz) + em.y;
        posArr[i * 3 + 0] = ex;
        posArr[i * 3 + 1] = ey;
        posArr[i * 3 + 2] = -wz;
      }
      emberGeo.attributes.position.needsUpdate = true;
    }

    if (fireflyPoints.visible) {
      fireflyPhaseTimer -= rawDt;
      if (fireflyPhaseTimer <= 0) {
        fireflySwarmActive = !fireflySwarmActive;
        fireflyPhaseTimer = fireflySwarmActive
          ? 5.5 + Math.random() * 5.0
          : 4.0 + Math.random() * 4.5;
      }
      fireflySwarmEnvelope = dampValue(
        fireflySwarmEnvelope,
        fireflySwarmActive ? 1.0 : 0.0,
        fireflySwarmActive ? 1.4 : 0.85,
        rawDt
      );
      const fPosArr = fireflyGeo.attributes.position.array as Float32Array;
      const fColArr = fireflyGeo.attributes.color.array as Float32Array;
      for (let i = 0; i < FIREFLY_COUNT; i++) {
        const ff = fireflySeeds[i];
        const wz = roadRefZ + ff.zOffset;
        const fx =
          roadCenterX(wz) +
          ff.side * ff.distOut +
          Math.sin(tSec * ff.driftFreq + ff.phase) * ff.driftAmpX;
        const fy =
          roadElevationY(wz) +
          ff.baseY +
          Math.cos(tSec * ff.driftFreq * 0.8 + ff.phase) * ff.driftAmpY;
        fPosArr[i * 3 + 0] = fx;
        fPosArr[i * 3 + 1] = fy;
        fPosArr[i * 3 + 2] = -wz;

        const blink = Math.pow(
          Math.max(0, Math.sin(tSec * ff.blinkFreq + ff.phase)),
          2.2
        );
        const glow = (0.18 + 0.82 * blink) * fireflySwarmEnvelope;
        fColArr[i * 3 + 0] = ff.baseR * glow;
        fColArr[i * 3 + 1] = ff.baseG * glow;
        fColArr[i * 3 + 2] = ff.baseB * glow;
      }
      fireflyGeo.attributes.position.needsUpdate = true;
      fireflyGeo.attributes.color.needsUpdate = true;
    }

    if (savannaGroup.visible) {
      for (let i = 0; i < savannaRigs.length; i++) {
        const { rig, phaseOffset } = savannaRigs[i];
        rig.head.rotation.x = Math.sin(tSec * 1.6 + phaseOffset) * 0.14;
        rig.tail.rotation.z = Math.sin(tSec * 3.8 + phaseOffset) * 0.28;
        if (rig.earL && rig.earR) {
          const flap = Math.sin(tSec * 2.4 + phaseOffset) * 0.22;
          rig.earL.rotation.y = flap;
          rig.earR.rotation.y = -flap;
        }
      }
    }

    // Animate Stage 5 Randomly Walking Roadside Villagers
    if (villageGroup.visible) {
      if (phase === 'title' || phase === 'playing') {
        stepVillagePedestrians(villagePedestrians, rawDt, roadRefZ);
      }
      for (let i = 0; i < villagePedestrians.length; i++) {
        const p = villagePedestrians[i];
        const rig = villageBank.pedestrianRigs[i];
        if (!rig) continue;

        const distOut = ROAD_HALF_WIDTH + p.distFromEdge;
        const px = roadCenterX(p.z) + p.side * distOut;
        const py = roadElevationY(p.z) + villageGroundOffsetY(p.distFromEdge);
        rig.root.position.set(px, py, -p.z);
        rig.root.scale.setScalar(p.scale);

        const vx = p.side * p.driftDirX * p.speed + roadCenterSlopeX(p.z) * (p.walkDirZ * p.speed);
        const vz = -p.walkDirZ * p.speed;
        rig.root.rotation.y = Math.atan2(vx, vz);

        if (p.pauseTimer > 0) {
          rig.legL.rotation.x = dampValue(rig.legL.rotation.x, 0, 10, rawDt);
          rig.legR.rotation.x = dampValue(rig.legR.rotation.x, 0, 10, rawDt);
          rig.armL.rotation.x = dampValue(rig.armL.rotation.x, 0, 10, rawDt);
          rig.armR.rotation.x = dampValue(rig.armR.rotation.x, 0, 10, rawDt);
          rig.bodyPivot.position.y = dampValue(rig.bodyPivot.position.y, 0, 10, rawDt);
          rig.head.rotation.y = Math.sin(tSec * 2.1 + p.id * 1.7) * 0.36;
        } else {
          const swing = Math.sin(p.walkPhase);
          rig.legL.rotation.x = swing * 0.62;
          rig.legR.rotation.x = -swing * 0.62;
          rig.armL.rotation.x = -swing * 0.5;
          rig.armR.rotation.x = swing * 0.5;
          rig.bodyPivot.position.y = Math.abs(swing) * 0.045;
          rig.head.rotation.y = dampValue(rig.head.rotation.y, 0, 10, rawDt);
        }
      }
    }

    // Animate Stage 6 Leaping Dolphins + Breaking Surf + Pooled Water Splashes
    if (oceanMesh.visible) {
      oceanWaterTex.offset.y = -((tSec * 0.12) % 1);
    }
    if (marineGroup.visible) {
      for (let i = 0; i < marineAgents.length; i++) {
        const ma = marineAgents[i];
        const wz = roadRefZ + ma.zOffset;
        const cycle = (tSec * ma.cycleSpeed + ma.phaseOffset) % (Math.PI * 3.1);
        const isLeaping = cycle < Math.PI;
        const yaw = Math.PI * 0.78 + (i % 2 === 0 ? 0.14 : -0.14);
        const leapProgress = isLeaping ? cycle / Math.PI : 0;
        const arcX = isLeaping ? (leapProgress - 0.5) * 4.2 * Math.sin(yaw) : 0;
        const arcZ = isLeaping ? (leapProgress - 0.5) * 4.2 * Math.cos(yaw) : 0;
        const wx =
          roadCenterX(wz) -
          ROAD_HALF_WIDTH -
          ma.distOut -
          Math.sin(tSec * 0.45 + ma.phaseOffset) * 1.2 +
          arcX;
        const oceanY = roadElevationY(wz) - 0.14;
        const arcY = isLeaping ? Math.sin(cycle) * ma.jumpHeight - 0.22 : -1.25;

        if (ma.prevArcY <= 0.05 && arcY > 0.05) {
          spawnDolphinSplash(wx, oceanY, wz - arcZ, 1.15);
        } else if (ma.prevArcY > 0.05 && arcY <= 0.05) {
          spawnDolphinSplash(wx, oceanY, wz - arcZ, 0.95);
        }
        ma.prevArcY = arcY;

        ma.rig.root.visible = isLeaping;
        if (isLeaping) {
          ma.rig.root.position.set(wx, oceanY + arcY, -wz + arcZ);
          ma.rig.root.rotation.set(
            -Math.cos(cycle) * 0.88,
            yaw,
            Math.sin(tSec * 2.2 + ma.phaseOffset) * 0.06
          );
          // Vertical dolphin fluke propulsion!
          ma.rig.tail.rotation.x = Math.sin(tSec * 10.5 + ma.phaseOffset) * 0.42;
        }
      }

      let anySplashDropActive = false;
      for (let i = 0; i < SPLASH_DROP_POOL_COUNT; i++) {
        const sd = splashDropRing[i];
        if (!sd.active) {
          if (!splashDropIdle) {
            _scaleVec.set(0, 0, 0);
            _vec3A.set(0, -100, 0);
            _quat.identity();
            _mat4.compose(_vec3A, _quat, _scaleVec);
            splashDropMesh.setMatrixAt(i, _mat4);
          }
          continue;
        }
        sd.age += rawDt;
        if (sd.age >= sd.life) {
          sd.active = false;
          _scaleVec.set(0, 0, 0);
          _vec3A.set(0, -100, 0);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scaleVec);
          splashDropMesh.setMatrixAt(i, _mat4);
        } else {
          anySplashDropActive = true;
          sd.vy -= 14.5 * rawDt;
          sd.x += sd.vx * rawDt;
          sd.y += sd.vy * rawDt;
          sd.z += sd.vz * rawDt;
          const sc = sd.scale * Math.max(0.1, 1 - sd.age / sd.life);
          _euler.set(sd.age * 6, sd.age * 4, 0);
          _quat.setFromEuler(_euler);
          _scaleVec.set(sc, sc, sc);
          _vec3A.set(sd.x, sd.y, sd.z);
          _color.setHex(sd.colorHex);
          splashDropMesh.setColorAt(i, _color);
          _mat4.compose(_vec3A, _quat, _scaleVec);
          splashDropMesh.setMatrixAt(i, _mat4);
        }
      }
      if (anySplashDropActive || !splashDropIdle) {
        splashDropMesh.instanceMatrix.needsUpdate = true;
        if (anySplashDropActive && splashDropMesh.instanceColor) {
          splashDropMesh.instanceColor.needsUpdate = true;
        }
      }
      splashDropIdle = !anySplashDropActive;
      splashDropMesh.visible = anySplashDropActive;

      for (let i = 0; i < splashRings.length; i++) {
        const sr = splashRings[i];
        if (!sr.active) continue;
        sr.age += rawDt;
        if (sr.age >= sr.life) {
          sr.active = false;
          sr.mesh.visible = false;
        } else {
          const t = sr.age / sr.life;
          sr.mesh.scale.setScalar(0.85 + t * 3.8);
          sr.mat.opacity = 0.84 * (1 - t);
        }
      }
    }

    // Update 3D Wind Speed Streaks (hidden on low graphics or when inactive)
    const baseSpeedFactor =
      graphicsQuality !== 'low' && phase === 'playing'
        ? Math.max(0, Math.min(1, (tukState.speed - 17) / 16 + (tukState.boostTimer > 0 ? 0.7 : 0)))
        : 0;
    const activeSpeedFactor =
      graphicsQuality !== 'low' && currentStage === 3
        ? Math.max(baseSpeedFactor, 0.56)
        : baseSpeedFactor;
    if (activeSpeedFactor <= 0.04) {
      streakMesh.visible = false;
    } else {
      streakMesh.visible = true;
      const roadYawNow = phase === 'playing' ? -Math.atan(roadCenterSlopeX(tukState.z)) : 0;
      const roadXNow = roadCenterX(tukState.z);
      const roadYNow = roadElevationY(tukState.z);
      const lenScale = 0.5 + activeSpeedFactor * 1.25;
      _euler.set(0, roadYawNow + (currentStage === 3 ? -0.22 : 0), 0);
      _quat.setFromEuler(_euler);
      _scaleVec.set(1, 1, lenScale);
      for (let i = 0; i < SPEED_STREAK_COUNT; i++) {
        const st = streakOffsets[i];
        st.zProg = (st.zProg + rawDt * (36 + tukState.speed * 1.4)) % 34;
        const localZ = -28 + st.zProg;
        _vec3A.set(
          roadXNow + tukState.laneOffset + st.rx,
          roadYNow + st.ry,
          -tukState.z + localZ
        );
        _mat4.compose(_vec3A, _quat, _scaleVec);
        streakMesh.setMatrixAt(i, _mat4);
      }
      streakMesh.instanceMatrix.needsUpdate = true;
    }

    // Update Pooled Skid Marks, Dust, and Burst Particles (skip matrix loop & GPU upload when idle)
    let anySkidActive = false;
    for (let i = 0; i < SKID_POOL_COUNT; i++) {
      const s = skidRing[i];
      if (!s.active) {
        if (!skidIdle) {
          _scaleVec.set(0, 0, 0);
          _vec3A.set(0, -100, 0);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scaleVec);
          skidMesh.setMatrixAt(i, _mat4);
        }
        continue;
      }
      if (s.z > -roadRefZ + 24) {
        s.active = false;
        _scaleVec.set(0, 0, 0);
        _vec3A.set(0, -100, 0);
        _quat.identity();
        _mat4.compose(_vec3A, _quat, _scaleVec);
        skidMesh.setMatrixAt(i, _mat4);
      } else {
        anySkidActive = true;
        s.age += rawDt;
        const fade = Math.max(0, 1 - s.age / 4.0);
        _euler.set(0, s.yaw, 0);
        _quat.setFromEuler(_euler);
        _scaleVec.set(1, 1, fade);
        _vec3A.set(s.x, s.y, s.z);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        skidMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anySkidActive || !skidIdle) {
      skidMesh.instanceMatrix.needsUpdate = true;
    }
    skidIdle = !anySkidActive;
    skidMesh.visible = anySkidActive;

    let anyDustActive = false;
    for (let i = 0; i < DUST_POOL_COUNT; i++) {
      const d = dustRing[i];
      if (!d.active) {
        if (!dustIdle) {
          _scaleVec.set(0, 0, 0);
          _vec3A.set(0, -100, 0);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scaleVec);
          dustMesh.setMatrixAt(i, _mat4);
        }
        continue;
      }
      d.age += rawDt;
      if (d.age >= d.life) {
        d.active = false;
        _scaleVec.set(0, 0, 0);
        _vec3A.set(0, -100, 0);
        _quat.identity();
        _mat4.compose(_vec3A, _quat, _scaleVec);
        dustMesh.setMatrixAt(i, _mat4);
      } else {
        anyDustActive = true;
        d.x += d.vx * rawDt;
        d.y += d.vy * rawDt;
        d.z += d.vz * rawDt;
        const t = d.age / d.life;
        const sc = d.scale * (0.65 + t * 1.35) * (1 - t * 0.75);
        _euler.set(d.age * 2, d.age * 1.5, 0);
        _quat.setFromEuler(_euler);
        _scaleVec.set(sc, sc, sc);
        _vec3A.set(d.x, d.y, d.z);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        dustMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyDustActive || !dustIdle) {
      dustMesh.instanceMatrix.needsUpdate = true;
    }
    dustIdle = !anyDustActive;
    dustMesh.visible = anyDustActive;

    let anyBurstActive = false;
    for (let i = 0; i < BURST_POOL_COUNT; i++) {
      const b = burstRing[i];
      if (!b.active) {
        if (!burstIdle) {
          _scaleVec.set(0, 0, 0);
          _vec3A.set(0, -100, 0);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scaleVec);
          burstMesh.setMatrixAt(i, _mat4);
        }
        continue;
      }
      b.age += rawDt;
      if (b.age >= b.life) {
        b.active = false;
        _scaleVec.set(0, 0, 0);
        _vec3A.set(0, -100, 0);
        _quat.identity();
        _mat4.compose(_vec3A, _quat, _scaleVec);
        burstMesh.setMatrixAt(i, _mat4);
      } else {
        anyBurstActive = true;
        b.vy -= 14 * rawDt;
        b.x += b.vx * rawDt;
        b.y += b.vy * rawDt;
        b.z += b.vz * rawDt;
        const sc = b.scale * (1 - b.age / b.life);
        _euler.set(b.age * 8, b.age * 6, 0);
        _quat.setFromEuler(_euler);
        _scaleVec.set(sc, sc, sc);
        _vec3A.set(b.x, b.y, b.z);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        _color.setHex(b.colorHex);
        burstMesh.setColorAt(i, _color);
        burstMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyBurstActive || !burstIdle) {
      burstMesh.instanceMatrix.needsUpdate = true;
      if (anyBurstActive && burstMesh.instanceColor) burstMesh.instanceColor.needsUpdate = true;
    }
    burstIdle = !anyBurstActive;
    burstMesh.visible = anyBurstActive;

    for (let i = 0; i < shockwaveSlots.length; i++) {
      const sw = shockwaveSlots[i];
      if (!sw.active) continue;
      sw.age += rawDt;
      if (sw.age >= sw.life) {
        sw.active = false;
        sw.mesh.visible = false;
      } else {
        const t = sw.age / sw.life;
        sw.mesh.scale.setScalar(1 + t * 9.5);
        sw.mat.opacity = 0.88 * (1 - t);
      }
    }

    // Update Celebration Firework Rockets & Glowing Radial Spark Trails
    let anyRocketActive = false;
    for (let i = 0; i < FIREWORK_ROCKET_COUNT; i++) {
      const r = fireworkRockets[i];
      if (!r.active) {
        if (!fireworkRocketIdle) {
          _scaleVec.set(0, 0, 0);
          _vec3A.set(0, -100, 0);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scaleVec);
          fireworkRocketMesh.setMatrixAt(i, _mat4);
        }
        continue;
      }
      r.age += rawDt;
      r.vy -= 4.2 * rawDt;
      r.x += r.vx * rawDt;
      r.y += r.vy * rawDt;
      r.z += r.vz * rawDt;
      if (r.age >= r.fuseTime) {
        r.active = false;
        explodeFirework(r.x, r.y, r.z, r.colorHex);
        _scaleVec.set(0, 0, 0);
        _vec3A.set(0, -100, 0);
        _quat.identity();
        _mat4.compose(_vec3A, _quat, _scaleVec);
        fireworkRocketMesh.setMatrixAt(i, _mat4);
      } else {
        anyRocketActive = true;
        _euler.set(0, 0, Math.atan2(-r.vx, Math.max(1, r.vy)));
        _quat.setFromEuler(_euler);
        _scaleVec.set(1, 1, 1);
        _vec3A.set(r.x, r.y, r.z);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        _color.setHex(r.colorHex);
        fireworkRocketMesh.setColorAt(i, _color);
        fireworkRocketMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyRocketActive || !fireworkRocketIdle) {
      fireworkRocketMesh.instanceMatrix.needsUpdate = true;
      if (anyRocketActive && fireworkRocketMesh.instanceColor) {
        fireworkRocketMesh.instanceColor.needsUpdate = true;
      }
    }
    fireworkRocketIdle = !anyRocketActive;
    fireworkRocketMesh.visible = anyRocketActive;

    let anySparkActive = false;
    for (let i = 0; i < FIREWORK_SPARK_COUNT; i++) {
      const f = fireworkSparks[i];
      if (!f.active) {
        if (!fireworkSparkIdle) {
          _scaleVec.set(0, 0, 0);
          _vec3A.set(0, -100, 0);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scaleVec);
          fireworkSparkMesh.setMatrixAt(i, _mat4);
        }
        continue;
      }
      f.age += rawDt;
      if (f.age >= f.life) {
        f.active = false;
        _scaleVec.set(0, 0, 0);
        _vec3A.set(0, -100, 0);
        _quat.identity();
        _mat4.compose(_vec3A, _quat, _scaleVec);
        fireworkSparkMesh.setMatrixAt(i, _mat4);
      } else {
        anySparkActive = true;
        f.vx *= 1 - 1.65 * rawDt;
        f.vz *= 1 - 1.65 * rawDt;
        f.vy = f.vy * (1 - 1.15 * rawDt) - 6.8 * rawDt;
        f.x += f.vx * rawDt;
        f.y += f.vy * rawDt;
        f.z += f.vz * rawDt;
        const sc = f.scale * (1 - f.age / f.life);
        _euler.set(f.age * 9, f.age * 7, 0);
        _quat.setFromEuler(_euler);
        _scaleVec.set(sc, sc, sc);
        _vec3A.set(f.x, f.y, f.z);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        _color.setHex(f.colorHex);
        fireworkSparkMesh.setColorAt(i, _color);
        fireworkSparkMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anySparkActive || !fireworkSparkIdle) {
      fireworkSparkMesh.instanceMatrix.needsUpdate = true;
      if (anySparkActive && fireworkSparkMesh.instanceColor) {
        fireworkSparkMesh.instanceColor.needsUpdate = true;
      }
    }
    fireworkSparkIdle = !anySparkActive;
    fireworkSparkMesh.visible = anySparkActive;

    // Update 3D Multi-Color Paper Shoot Confetti (Zero-GC flutter physics)
    let anyConfettiActive = false;
    for (let i = 0; i < CONFETTI_POOL_COUNT; i++) {
      const c = confettiRing[i];
      if (!c.active) {
        if (!confettiIdle) {
          _scaleVec.set(0, 0, 0);
          _vec3A.set(0, -100, 0);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scaleVec);
          confettiMesh.setMatrixAt(i, _mat4);
        }
        continue;
      }
      c.age += rawDt;
      if (c.age >= c.life || c.y < -6) {
        c.active = false;
        _scaleVec.set(0, 0, 0);
        _vec3A.set(0, -100, 0);
        _quat.identity();
        _mat4.compose(_vec3A, _quat, _scaleVec);
        confettiMesh.setMatrixAt(i, _mat4);
      } else {
        anyConfettiActive = true;
        const drag = Math.max(0.2, 1 - 2.35 * rawDt);
        c.vx *= drag;
        c.vz *= drag;
        c.vy = Math.max(-2.1, c.vy * (1 - 1.8 * rawDt) - 3.9 * rawDt);
        const sway = Math.sin(c.age * 9.5 + c.flutterPhase) * 1.45 * rawDt;
        c.x += c.vx * rawDt + sway;
        c.y += c.vy * rawDt;
        c.z += c.vz * rawDt + Math.cos(c.age * 8.2 + c.flutterPhase) * 1.15 * rawDt;
        c.rx += c.spinX * rawDt;
        c.ry += c.spinY * rawDt;
        c.rz += c.spinZ * rawDt;
        const fadeOut = c.age > c.life * 0.78 ? Math.max(0, 1 - (c.age - c.life * 0.78) / (c.life * 0.22)) : 1;
        const sc = c.scale * fadeOut;
        _euler.set(c.rx, c.ry, c.rz);
        _quat.setFromEuler(_euler);
        _scaleVec.set(sc, sc, sc);
        _vec3A.set(c.x, c.y, c.z);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        _color.setHex(c.colorHex);
        confettiMesh.setColorAt(i, _color);
        confettiMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyConfettiActive || !confettiIdle) {
      confettiMesh.instanceMatrix.needsUpdate = true;
      if (anyConfettiActive && confettiMesh.instanceColor) {
        confettiMesh.instanceColor.needsUpdate = true;
      }
    }
    confettiIdle = !anyConfettiActive;
    confettiMesh.visible = anyConfettiActive;

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  };

  if (isSoftwareGl) {
    renderer.render(scene, camera);
    afterDraw(tick);
  } else {
    frameId = requestAnimationFrame(tick);
  }

  return {
    startNewRun,
    startMultiplayerStage,
    syncRemoteRacers,
    setLocalRacerBadge,
    clearMultiplayerMode,
    advanceToNextStage,
    reviveCurrentStageWithAmulet,
    returnToTitle,
    setPhase,
    setCountryFlag: (countryCode: string) => {
      updateFlagTextureFromCountryCode(tukTuk.flagTexture, countryCode);
      if (phase === 'garage') renderer.render(scene, camera);
    },
    setEquippedLoadout: (loadout: EquippedLoadout) => {
      equippedLoadout = { ...loadout };
      tukTuk.setEquippedLoadout(equippedLoadout);
      if (phase === 'garage') {
        tukTuk.updateAccessoriesAnimation(performance.now() * 0.001, 0, false, 0.016);
        renderer.render(scene, camera);
      }
    },
    setPaintConfig: (config: TukTukPaintConfig) => {
      localPaintConfig = sanitizePaintConfig(config);
      localAccentColorHex = localPaintConfig.body;
      tukTuk.setPaintConfig(localPaintConfig);
      if (phase === 'garage' || phase === 'title') {
        renderer.render(scene, camera);
      }
    },
    setBombCount: (count: number) => {
      carriedBombCount = Math.max(0, Math.min(10, Math.floor(count)));
      if (phase === 'garage' || phase === 'title') {
        tukState.bombCount = carriedBombCount;
      }
      tukTuk.setBombCount(carriedBombCount);
      if (phase === 'garage') {
        tukTuk.updateAccessoriesAnimation(performance.now() * 0.001, 0, false, 0.016);
        renderer.render(scene, camera);
      }
    },
    setGarageViewMode: (mode: 'front45' | 'rear') => {
      garageOrbitYaw = mode === 'rear' ? -Math.PI * 0.78 : Math.PI * 0.25;
      if (phase === 'garage' && isSoftwareGl) {
        snapGarageCamera();
        renderer.render(scene, camera);
      }
    },
    rotateGarageCamera: (deltaYaw: number) => {
      garageOrbitYaw += deltaYaw;
      if (phase === 'garage' && isSoftwareGl) {
        snapGarageCamera();
        renderer.render(scene, camera);
      }
    },
    resetGarageCamera: () => {
      garageOrbitYaw = Math.PI * 0.25;
      if (phase === 'garage' && isSoftwareGl) {
        snapGarageCamera();
        renderer.render(scene, camera);
      }
    },
    triggerSiren: () => {
      sirenQueued = true;
    },
    triggerBomb: () => {
      bombQueued = true;
    },
    triggerSlowMo: () => {
      slowMoQueued = true;
    },
    triggerNitro: () => {
      nitroQueued = true;
    },
    setTouchInput: (partial) => {
      Object.assign(touchInput, partial);
    },
    setPointerSteer: (steer) => {
      pointerSteerOverride = steer;
    },
    startMultiplayerWinnerCelebration,
    stopMultiplayerWinnerCelebration,
    setGraphicsQuality: (quality) => {
      graphicsQuality = quality;
      try {
        localStorage.setItem('tuktuk_gfx_quality', quality);
      } catch {
        // ignore storage errors
      }
      applyGraphicsQuality();
    },
    setCameraView,
    toggleCameraView,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      gameAudio.silenceAll();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      renderer.domElement.removeEventListener('pointermove', onCanvasPointerMove);
      renderer.domElement.removeEventListener('pointerup', onCanvasPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onCanvasPointerUp);
      renderer.domElement.removeEventListener('touchstart', onCanvasTouchStart);
      renderer.domElement.removeEventListener('touchmove', onCanvasTouchMove);
      renderer.domElement.removeEventListener('touchend', onCanvasTouchEnd);
      renderer.domElement.removeEventListener('touchcancel', onCanvasTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);

      localNameplate.dispose();
      remotePool.forEach((slot) => {
        slot.nameplate.dispose();
        slot.rig.dispose();
      });
      tukTuk.dispose();
      garageBay.dispose();
      stageDecorBank.dispose();
      fireworkRocketGeo.dispose();
      fireworkRocketMat.dispose();
      fireworkSparkGeo.dispose();
      fireworkSparkMat.dispose();
      confettiGeo.dispose();
      confettiMat.dispose();
      bombProjSphereGeo.dispose();
      bombProjCollarGeo.dispose();
      bombProjSparkGeo.dispose();
      bombProjIronMat.dispose();
      bombProjBrassMat.dispose();
      bombProjSparkMat.dispose();
      shockwaveGeo.dispose();
      shockwaveSlots.forEach((s) => s.mat.dispose());
      roadGeo.dispose();
      roadMat.dispose();
      roadTex.map.dispose();
      roadTex.bumpMap.dispose();
      grassTex.dispose();
      savannaTex.dispose();
      sandTex.dispose();
      oceanWaterTex.dispose();
      snowEarthTex.dispose();
      chevronTex.dispose();
      barrierTex.dispose();
      gateBannerTex.dispose();
      finishBannerTex.dispose();
      coinTex.dispose();
      sunGlowTex.dispose();
      sunRaysTex.dispose();
      lensFlareTex.dispose();
      sunbeamShaftTex.dispose();
      starSpriteTex.dispose();
      emberTex.dispose();
      shadowTex.dispose();
      leftHill.geo.dispose();
      leftHill.mat.dispose();
      rightHill.geo.dispose();
      rightHill.mat.dispose();
      riverGeo.dispose();
      riverMat.dispose();
      oceanGeo.dispose();
      oceanMat.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      sunGlowMat.dispose();
      sunRaysMat.dispose();
      horizonGlowMat.dispose();
      flareMatA.dispose();
      flareMatB.dispose();
      sunShaftMats.forEach((m) => m.dispose());
      sunDiscGeo.dispose();
      sunDiscMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      brightStarGeo.dispose();
      brightStarMat.dispose();
      emberGeo.dispose();
      emberMat.dispose();
      fireflyGeo.dispose();
      fireflyMat.dispose();
      moonDiscGeo.dispose();
      moonDiscMat.dispose();
      moonHaloMat.dispose();
      moonOuterHaloMat.dispose();
      lampPostGeo.dispose();
      lampPostMat.dispose();
      lampBulbGeo.dispose();
      lampBulbMat.dispose();
      lampGlowGeo.dispose();
      lampGlowMat.dispose();
      finishPillarMat.dispose();
      finishBannerMat.dispose();
      birds.forEach((b) => b.rig.dispose());
      savannaRigs.forEach((s) => s.rig.dispose());
      marineAgents.forEach((m) => m.rig.dispose());
      splashDropGeo.dispose();
      splashDropMat.dispose();
      splashRingGeo.dispose();
      splashRings.forEach((sr) => sr.mat.dispose());
      villageBank.dispose();
      clearEntities();
      mountainGeo.dispose();
      mountainMat.dispose();
      mountainCapGeo.dispose();
      mountainCapMat.dispose();
      cactusTrunkGeo.dispose();
      cactusArmGeo.dispose();
      cactusMat.dispose();
      acaciaTrunkGeo.dispose();
      acaciaTrunkMat.dispose();
      acaciaCrownGeo.dispose();
      acaciaCrownMat.dispose();
      palmTrunkGeo.dispose();
      palmTrunkMat.dispose();
      palmFrondGeo.dispose();
      palmFrondMat.dispose();
      savannaTuftGeo.dispose();
      savannaTuftMat.dispose();
      cityBuildingTex.dispose();
      cityBuildingGeo.dispose();
      cityBuildingMat.dispose();
      snowFlakeGeo.dispose();
      snowFlakeMat.dispose();
      rainDropGeo.dispose();
      rainDropMat.dispose();
      rainSplashGeo.dispose();
      rainSplashMat.dispose();
      windSandGeo.dispose();
      windSandMat.dispose();
      windLeafGeo.dispose();
      windLeafMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      heavyCloudMat.dispose();
      rockGeo.dispose();
      rockMat.dispose();
      shrubGeo.dispose();
      shrubMat.dispose();
      wmTowerGeo.dispose();
      wmTowerMat.dispose();
      wmRoofGeo.dispose();
      wmRoofMat.dispose();
      wmBladeGeo.dispose();
      wmBladeMat.dispose();
      wmHubGeo.dispose();
      coinRimMat.dispose();
      coinFaceMat.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
