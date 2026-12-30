import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  buildCharacterRig,
  buildCollectibleMesh,
  buildLanternPost,
  buildMinimalTree,
  buildMosqueSkyline,
  buildObstacleMesh,
  buildPesantrenBuildingGroup,
  buildStageGate,
  buildUstadzChaser,
  buildVehicleMesh,
  CharacterRig,
  CollectibleKind,
  getGlowHaloTexture,
  ObstacleKind,
  PesantrenBuildingMaterials,
  UstadzRig,
  VehicleRig,
} from './models';
import {
  createContactShadowTexture,
  createPesantrenFacadeTexture,
  createPesantrenRoofTexture,
  createSkyDomeTexture,
  createTrackBumpTexture,
  createTrackRoughnessTexture,
  createTrackTexture,
  createWallArchTexture,
} from './textures';
import {
  CharacterCustomization,
  GamePhase,
  getStageStatus,
  getVehicleSpeedMultiplier,
  HudSnapshot,
  RunSummary,
  STAGES,
  VehicleId,
} from './types';

const LANE_WIDTH = 2.65;
const LANE_X = [-LANE_WIDTH, 0, LANE_WIDTH];
const CHUNK_LENGTH = 26;
const CHUNK_COUNT = 7;
const BASE_SPEED = 14.5;
const MAX_SPEED = 29.0;
const GRAVITY = 38;
const JUMP_VELOCITY = 14.2;
const SLIDE_DURATION = 0.62;
const JUMP_BUFFER_TIME = 0.15;

interface ActiveObstacle {
  kind: ObstacleKind;
  lane: number; // 0, 1, 2
  z: number;
  mesh: THREE.Group;
  hitProcessed: boolean;
  stumbleOnly: boolean;
}

interface ActiveCollectible {
  kind: CollectibleKind;
  lane: number;
  x: number;
  y: number;
  z: number;
  baseY: number;
  mesh: THREE.Group;
  collected: boolean;
  phase: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface WarpedMeshData {
  geo: THREE.BufferGeometry;
  baseX: Float32Array;
  localZ: Float32Array;
}

interface ChunkPropRef {
  obj: THREE.Object3D;
  baseX: number;
  localZ: number;
}

interface BuildingSlot {
  wrapper: THREE.Group;
  variants: [THREE.Group, THREE.Group, THREE.Group];
}

interface TrackChunk {
  group: THREE.Group;
  z: number;
  floorMat: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshStandardMaterial;
  lawnMat: THREE.MeshStandardMaterial;
  warped: WarpedMeshData[];
  props: ChunkPropRef[];
  treeRefs: THREE.Object3D[];
  buildingSlots: BuildingSlot[];
}

// Reusable module-scope math objects (zero GC in loop)
const _colorTarget = new THREE.Color();
const _stageGroundDay = new THREE.Color();
const _stageGroundNight = new THREE.Color();
const _skyDay = new THREE.Color(0xdcebf2);
const _skyNight = new THREE.Color(0x0c1b29);
const _fogDay = new THREE.Color(0xe6dfd3);
const _fogNight = new THREE.Color(0x0f2030);
const _groundDay = new THREE.Color(0x527a57);
const _groundNight = new THREE.Color(0x0d2124);
const _hemiSkyDay = new THREE.Color(0xebf7ff);
const _hemiSkyNight = new THREE.Color(0x4b7499);
const _hemiGndDay = new THREE.Color(0x9a8973);
const _hemiGndNight = new THREE.Color(0x16242b);
const _keyDay = new THREE.Color(0xfff1d6);
const _keyNight = new THREE.Color(0x9ec5e8);
const _moodSkyDay = new THREE.Color();
const _moodSkyNight = new THREE.Color();
const _moodFogDay = new THREE.Color();
const _moodFogNight = new THREE.Color();
const _moodKeyDay = new THREE.Color();
const _moodKeyNight = new THREE.Color();
const _moodTargetSky = new THREE.Color();
const _moodTargetFog = new THREE.Color();
const _moodTargetKey = new THREE.Color();
const _whiteColor = new THREE.Color(0xffffff);

interface EvenStageMood {
  skyDay: number;
  skyNight: number;
  fogDay: number;
  fogNight: number;
  keyDay: number;
  keyNight: number;
}

const EVEN_STAGE_MOODS: [EvenStageMood, EvenStageMood, EvenStageMood] = [
  {
    // Variant 0: Asrama Santri (warm sunset / cozy amber night)
    skyDay: 0xe8b88a,
    skyNight: 0x1d1424,
    fogDay: 0xebd1b2,
    fogNight: 0x2b1c2c,
    keyDay: 0xffd29a,
    keyNight: 0xe8b288,
  },
  {
    // Variant 1: Masjid Agung & Alun-Alun Emas (crisp golden-azure / royal sapphire)
    skyDay: 0xcde4f0,
    skyNight: 0x0d1832,
    fogDay: 0xefe7ce,
    fogNight: 0x152445,
    keyDay: 0xfff0b8,
    keyNight: 0xc4d8f8,
  },
  {
    // Variant 2: Madrasah & Perpustakaan Kitab (serene teal mist / tranquil study night)
    skyDay: 0xb9dce0,
    skyNight: 0x081e24,
    fogDay: 0xcfe6e6,
    fogNight: 0x0e2c33,
    keyDay: 0xe6f7f5,
    keyNight: 0x8fd9e6,
  },
];

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
  onStageChange?: (stageNumber: number, stageName: string) => void;
  onFirstGesture?: () => void;
}

export class SantriRunnerEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAniso: number;
  private frameId = 0;
  private isTimeoutId = false;
  private disposed = false;
  private lastTimestamp = 0;
  private hudAccum = 0;
  private animTime = 0;

  // Environment & lighting
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private heroFillLight: THREE.PointLight;
  private groundPlane: THREE.Mesh;
  private groundMat: THREE.MeshStandardMaterial;
  private lanternGlowMat: THREE.MeshStandardMaterial;
  private lanternHaloMat: THREE.SpriteMaterial;
  private skyDayTex: THREE.CanvasTexture;
  private skyNightTex: THREE.CanvasTexture;
  private skyDayMat: THREE.MeshBasicMaterial;
  private skyNightMat: THREE.MeshBasicMaterial;
  private stars: THREE.Points;
  private ambientMotes: THREE.Points;
  private mosqueSkyline: {
    group: THREE.Group;
    windowMats: THREE.MeshStandardMaterial[];
    crescentMat: THREE.MeshStandardMaterial;
    moonGroup: THREE.Group;
  };
  private trackTexDays: THREE.CanvasTexture[] = [];
  private trackTexNights: THREE.CanvasTexture[] = [];
  private trackBumpTexs: THREE.CanvasTexture[] = [];
  private trackRoughTexs: THREE.CanvasTexture[] = [];
  private wallTexDays: THREE.CanvasTexture[] = [];
  private wallTexNights: THREE.CanvasTexture[] = [];
  private buildingFacadeDays: THREE.CanvasTexture[] = [];
  private buildingFacadeNights: THREE.CanvasTexture[] = [];
  private buildingRoofTexs: THREE.CanvasTexture[] = [];
  private buildingMats: PesantrenBuildingMaterials[] = [];
  private shadowTex: THREE.CanvasTexture;
  private customHeroTex: THREE.Texture | null = null;
  private customHeroDataUrl: string | null = null;

  // World pools
  private chunks: TrackChunk[] = [];
  private activeObstacles: ActiveObstacle[] = [];
  private obstaclePools: Record<ObstacleKind, THREE.Group[]> = {
    desk: [],
    books: [],
    tall_books: [],
    arch_banner: [],
    puddle: [],
    walker_santri: [],
  };
  private activeCollectibles: ActiveCollectible[] = [];
  private collectiblePools: Record<CollectibleKind, THREE.Group[]> = {
    coin: [],
    shield: [],
    boost: [],
    magnet: [],
  };
  private particles: BurstParticle[] = [];
  private nextSpawnZ = -28;
  private bannerCounter = 0;

  // Characters & Vehicle
  private customization: CharacterCustomization;
  private playerRig: CharacterRig;
  private ustadzRig: UstadzRig;
  private equippedVehicle: VehicleId = 'foot';
  private vehicleLevel = 1;
  private vehicleRig: VehicleRig;
  private scrollDist = 0;

  // Stage progression
  private currentStageNumber = 1;
  private currentStageIndex = 0;
  private moodBlend = 1;
  private stageGateMesh: THREE.Group;
  private stageGateActive = false;
  private stageGateZ = -999;
  private stageGateSpawnedFor = 0;

  // State
  private phase: GamePhase = 'menu';
  private nightMode = true;
  private nightBlend = 1; // 0 = day, 1 = night
  private lane = 1;
  private playerX = 0;
  private playerY = 0;
  private velY = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private jumpBufferTimer = 0;
  private currentSpeed = BASE_SPEED;
  private distance = 0;
  private bonusScore = 0;
  private coinsRun = 0;
  private jumpsAndSlides = 0;
  private powerUpsUsed = 0;
  private shieldActive = false;
  private boostTimer = 0;
  private magnetTimer = 0;
  private ustadzDanger = 0.25; // 0..1
  private ustadzRecoveryTimer = 0;
  private invulnTimer = 0;
  private stumbleFlashTimer = 0;
  private hintVisible = false;
  private hintTimer = 0;
  private cameraShake = 0;
  private didMoveInRun = false;
  private caughtTimer = 0;
  private readonly caughtDuration = 2.6;
  private caughtReason: 'obstacle' | 'ustadz' = 'ustadz';
  private caughtBaseX = 0;
  private introTimer = 0;
  private introBeat: 0 | 1 | 2 = 0;
  private introShoutFired = false;
  private introStepAccum = 0;
  private readonly introDuration = 4.1;

  // Touch/Pointer gesture tracking
  private pointerDown = false;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerHandled = false;

  constructor(
    container: HTMLElement,
    initialCustomization: CharacterCustomization,
    initialNightMode: boolean,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.customization = { ...initialCustomization };
    this.nightMode = initialNightMode;
    this.nightBlend = initialNightMode ? 1 : 0;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.scene = new THREE.Scene();
    this.scene.background = (initialNightMode ? _skyNight : _skyDay).clone();
    this.scene.fog = new THREE.Fog(
      (initialNightMode ? _fogNight : _fogDay).clone(),
      34,
      118,
    );

    // Studio environment reflection for metallic coins & brass lanterns
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.2, 220);
    this.camera.position.set(0, 5.2, 8.8);
    this.camera.lookAt(0, 1.8, -10);

    // Warm/cool 3-point lighting rig
    this.hemiLight = new THREE.HemisphereLight(
      initialNightMode ? _hemiSkyNight.getHex() : _hemiSkyDay.getHex(),
      initialNightMode ? _hemiGndNight.getHex() : _hemiGndDay.getHex(),
      initialNightMode ? 0.65 : 1.05,
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(
      initialNightMode ? _keyNight.getHex() : _keyDay.getHex(),
      initialNightMode ? 0.95 : 1.85,
    );
    this.keyLight.position.set(14, 24, 16);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(2048, 2048);
      this.keyLight.shadow.radius = 3.5;
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 75;
      const d = 17;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0004;
      this.keyLight.shadow.normalBias = 0.025;
    }
    this.scene.add(this.keyLight);

    // Cinematic warm/cool edge rim light separating characters from horizon
    this.rimLight = new THREE.DirectionalLight(0xffcb80, 0.85);
    this.rimLight.position.set(-10, 9, -18);
    this.scene.add(this.rimLight);

    // Subtle warm lantern bounce point light hovering softly ahead/above hero
    this.heroFillLight = new THREE.PointLight(0xffcc7a, initialNightMode ? 5.2 : 1.4, 18, 1.8);
    this.heroFillLight.position.set(0, 3.8, -1.6);
    this.scene.add(this.heroFillLight);

    // Atmospheric dual-gradient sky domes (cross-faded smoothly on Day <-> Night)
    this.skyDayTex = createSkyDomeTexture(false);
    this.skyNightTex = createSkyDomeTexture(true);
    const skyGeo = new THREE.SphereGeometry(185, 28, 18);
    this.skyDayMat = new THREE.MeshBasicMaterial({
      map: this.skyDayTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      transparent: true,
      opacity: initialNightMode ? 0 : 1,
    });
    this.skyNightMat = new THREE.MeshBasicMaterial({
      map: this.skyNightTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      transparent: true,
      opacity: initialNightMode ? 1 : 0,
    });
    const skyDayMesh = new THREE.Mesh(skyGeo, this.skyDayMat);
    const skyNightMesh = new THREE.Mesh(skyGeo, this.skyNightMat);
    skyDayMesh.renderOrder = -2;
    skyNightMesh.renderOrder = -1;
    skyDayMesh.position.set(0, -10, -40);
    skyNightMesh.position.set(0, -10, -40);
    this.scene.add(skyDayMesh, skyNightMesh);

    // Pre-generate PBR diffuse, bump, roughness & wall textures for all stages
    for (let s = 0; s < STAGES.length; s++) {
      this.trackTexDays.push(createTrackTexture(this.maxAniso, false, s));
      this.trackTexNights.push(createTrackTexture(this.maxAniso, true, s));
      this.trackBumpTexs.push(createTrackBumpTexture(this.maxAniso, s));
      this.trackRoughTexs.push(createTrackRoughnessTexture(this.maxAniso, s));
      this.wallTexDays.push(createWallArchTexture(this.maxAniso, false, s));
      this.wallTexNights.push(createWallArchTexture(this.maxAniso, true, s));
    }
    this.shadowTex = createContactShadowTexture();

    // Ceremonial lap/stage boundary gate (reused each stage)
    this.stageGateMesh = buildStageGate();
    this.stageGateMesh.visible = false;
    this.scene.add(this.stageGateMesh);

    this.lanternGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff0b8,
      emissive: 0xf59e0b,
      emissiveIntensity: initialNightMode ? 2.4 : 0.25,
      roughness: 0.18,
    });
    this.lanternHaloMat = new THREE.SpriteMaterial({
      map: getGlowHaloTexture(),
      color: 0xffd27a,
      transparent: true,
      opacity: initialNightMode ? 0.58 : 0.06,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Expansive outdoor ground skirt so world never floats in a void
    this.groundMat = new THREE.MeshStandardMaterial({
      color: (initialNightMode ? _groundNight : _groundDay).clone(),
      roughness: 0.96,
      metalness: 0.0,
    });
    this.groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(240, 260), this.groundMat);
    this.groundPlane.rotation.x = -Math.PI / 2;
    this.groundPlane.position.set(0, -0.08, -80);
    this.groundPlane.receiveShadow = true;
    this.scene.add(this.groundPlane);

    // Night starfield & calm floating courtyard golden motes/fireflies
    this.stars = this.createStarfield();
    this.scene.add(this.stars);
    this.ambientMotes = this.createAmbientMotes();
    this.scene.add(this.ambientMotes);

    // Distant iconic Masjid Al-Mukaromah horizon
    this.mosqueSkyline = buildMosqueSkyline();
    this.mosqueSkyline.group.position.set(0, -0.2, -108);
    this.scene.add(this.mosqueSkyline.group);

    // Track chunks (object pooled scrolling courtyard)
    this.initChunks();

    // Characters
    this.playerRig = buildCharacterRig(
      this.customization,
      this.shadowTex,
      this.maxAniso,
      this.customHeroTex,
    );
    this.scene.add(this.playerRig.root);

    this.vehicleRig = buildVehicleMesh(this.equippedVehicle, this.vehicleLevel);
    this.attachVehicleRig();

    this.ustadzRig = buildUstadzChaser(this.shadowTex);
    this.ustadzRig.root.position.set(0, 0, 5.2);
    this.scene.add(this.ustadzRig.root);

    // Pre-create particle pool
    const pGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 24; i++) {
      const pMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(pGeo, pMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.45 });
    }

    // Apply initial atmosphere state
    this.applyAtmosphere(this.nightBlend);

    // Pre-warm shaders on hardware GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointercancel', this.handlePointerUp);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.emitHud();
    this.lastTimestamp = performance.now();
    this.scheduleNextTick();
  }

  private createStarfield(): THREE.Points {
    const count = 240;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 180;
      positions[i * 3 + 1] = 18 + Math.random() * 62;
      positions[i * 3 + 2] = -60 - Math.random() * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfef9e7,
      size: 0.55,
      transparent: true,
      opacity: this.nightMode ? 0.85 : 0,
      depthWrite: false,
      fog: false,
    });
    return new THREE.Points(geo, mat);
  }

  private createAmbientMotes(): THREE.Points {
    const count = 84;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = 0.8 + Math.random() * 5.8;
      positions[i * 3 + 2] = 6 - Math.random() * 72;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: getGlowHaloTexture(),
      color: 0xffdf94,
      size: 0.42,
      transparent: true,
      opacity: this.nightMode ? 0.68 : 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: true,
    });
    return new THREE.Points(geo, mat);
  }

  private registerWarpedMesh(
    geo: THREE.BufferGeometry,
    baseXOffset: number,
    isRotatedPlane: boolean,
  ): WarpedMeshData {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const count = pos.count;
    const baseX = new Float32Array(count);
    const localZ = new Float32Array(count);
    for (let v = 0; v < count; v++) {
      baseX[v] = pos.getX(v) + baseXOffset;
      // PlaneGeometry rotated -PI/2 around X maps local +Y to world -Z
      localZ[v] = isRotatedPlane ? -pos.getY(v) : pos.getZ(v);
    }
    return { geo, baseX, localZ };
  }

  private getCurveRaw(worldZ: number): number {
    // Alternating straight courtyard stretches and graceful winding S-curves
    const gate = Math.max(0, Math.sin(worldZ * 0.0115 + 0.5) * 0.72 + 0.28);
    return Math.sin(worldZ * 0.044) * 3.85 * gate;
  }

  private getCurveOffset(localZ: number): number {
    return this.getCurveRaw(localZ - this.scrollDist) - this.getCurveRaw(-this.scrollDist);
  }

  private initBuildingMaterials(): void {
    const sideColors = [0xd8c3a5, 0xe8dfd0, 0xc9dbd7];
    const trimColors = [0x6e3d24, 0x115e48, 0x165a66];
    for (let v = 0; v < 3; v++) {
      const vi = v as 0 | 1 | 2;
      const fDay = createPesantrenFacadeTexture(this.maxAniso, vi, false);
      const fNight = createPesantrenFacadeTexture(this.maxAniso, vi, true);
      const rTex = createPesantrenRoofTexture(this.maxAniso, vi);
      this.buildingFacadeDays.push(fDay);
      this.buildingFacadeNights.push(fNight);
      this.buildingRoofTexs.push(rTex);

      this.buildingMats.push({
        facadeMat: new THREE.MeshStandardMaterial({
          map: this.nightMode ? fNight : fDay,
          emissive: new THREE.Color(this.nightMode ? 0xffc978 : 0x000000),
          emissiveMap: this.nightMode ? fNight : null,
          emissiveIntensity: this.nightMode ? 0.55 : 0,
          roughness: 0.78,
          metalness: 0.04,
        }),
        sideWallMat: new THREE.MeshStandardMaterial({
          color: sideColors[v],
          roughness: 0.82,
          metalness: 0.04,
        }),
        roofMat: new THREE.MeshStandardMaterial({
          map: rTex,
          roughness: 0.62,
          metalness: 0.14,
        }),
        trimMat: new THREE.MeshStandardMaterial({
          color: trimColors[v],
          roughness: 0.68,
          metalness: 0.12,
        }),
        windowGlowMat: new THREE.MeshStandardMaterial({
          color: 0xffe49e,
          emissive: new THREE.Color(0xf59e0b),
          emissiveIntensity: this.nightMode ? 1.85 : 0.15,
          roughness: 0.25,
        }),
      });
    }
  }

  private initChunks(): void {
    const segZ = 8;
    if (this.buildingMats.length === 0) {
      this.initBuildingMaterials();
    }

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const group = new THREE.Group();
      const z = 14 - i * CHUNK_LENGTH;
      group.position.z = z;
      const warped: WarpedMeshData[] = [];
      const props: ChunkPropRef[] = [];
      const treeRefs: THREE.Object3D[] = [];
      const buildingSlots: BuildingSlot[] = [];

      const floorGeo = new THREE.PlaneGeometry(LANE_WIDTH * 3 + 1.4, CHUNK_LENGTH, 1, segZ);
      const floorMat = new THREE.MeshStandardMaterial({
        map: this.nightMode
          ? this.trackTexNights[this.currentStageIndex]
          : this.trackTexDays[this.currentStageIndex],
        bumpMap: this.trackBumpTexs[this.currentStageIndex],
        bumpScale: 0.045,
        roughnessMap: this.trackRoughTexs[this.currentStageIndex],
        roughness: 0.92,
        metalness: 0.08,
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0;
      floor.receiveShadow = true;
      group.add(floor);
      warped.push(this.registerWarpedMesh(floorGeo, 0, true));

      const wallMat = new THREE.MeshStandardMaterial({
        map: this.nightMode
          ? this.wallTexNights[this.currentStageIndex]
          : this.wallTexDays[this.currentStageIndex],
        roughness: 0.72,
        metalness: 0.06,
      });

      // Side low arched walls warped seamlessly along Z
      [-5.55, 5.55].forEach((wx) => {
        const wallGeo = new THREE.BoxGeometry(0.9, 2.3, CHUNK_LENGTH, 1, 1, segZ);
        const wall = new THREE.Mesh(wallGeo, wallMat);
        wall.position.set(0, 1.15, 0);
        wall.receiveShadow = true;
        group.add(wall);
        warped.push(this.registerWarpedMesh(wallGeo, wx, false));
      });

      // Subtle courtyard lantern posts with warm additive glow halos
      const postL = buildLanternPost(this.lanternGlowMat, this.lanternHaloMat);
      postL.position.set(-5.3, 0, -4);
      const postR = buildLanternPost(this.lanternGlowMat, this.lanternHaloMat);
      postR.position.set(5.3, 0, 8);
      postR.rotation.y = Math.PI;
      group.add(postL, postR);
      props.push({ obj: postL, baseX: -5.3, localZ: -4 });
      props.push({ obj: postR, baseX: 5.3, localZ: 8 });

      // Flanking minimalist trees (alternating cypress & date palm)
      const treeLX = -9.6 - (i % 3) * 1.4;
      const treeRX = 9.8 + ((i + 1) % 3) * 1.3;
      const treeL = buildMinimalTree(i % 2 === 0);
      treeL.position.set(treeLX, 0, -6);
      const treeR = buildMinimalTree(i % 2 === 1);
      treeR.position.set(treeRX, 0, 5);
      group.add(treeL, treeR);
      props.push({ obj: treeL, baseX: treeLX, localZ: -6 });
      props.push({ obj: treeR, baseX: treeRX, localZ: 5 });
      treeRefs.push(treeL, treeR);

      // Even-stage flanking pesantren buildings (hidden on odd stages for clean plain track)
      const sideSpecs = [
        { baseX: -11.6, localZ: -2, rotY: Math.PI / 2, tall: i % 2 === 0 },
        { baseX: 11.6, localZ: 2, rotY: -Math.PI / 2, tall: i % 2 === 1 },
      ];
      for (const spec of sideSpecs) {
        const wrapper = new THREE.Group();
        wrapper.position.set(spec.baseX, 0, spec.localZ);
        wrapper.rotation.y = spec.rotY;
        wrapper.visible = false; // Stage 1 starts odd (plain)

        const v0 = buildPesantrenBuildingGroup(0, this.buildingMats[0], spec.tall);
        const v1 = buildPesantrenBuildingGroup(1, this.buildingMats[1], spec.tall);
        const v2 = buildPesantrenBuildingGroup(2, this.buildingMats[2], spec.tall);
        v0.visible = false;
        v1.visible = false;
        v2.visible = false;
        wrapper.add(v0, v1, v2);
        group.add(wrapper);
        props.push({ obj: wrapper, baseX: spec.baseX, localZ: spec.localZ });
        buildingSlots.push({ wrapper, variants: [v0, v1, v2] });
      }

      // Subtle shaded side lawns
      const activeStage = STAGES[this.currentStageIndex];
      const lawnMat = new THREE.MeshStandardMaterial({
        color: this.nightMode ? activeStage.lawnNightHex : activeStage.lawnDayHex,
        roughness: 0.96,
      });
      [-13.5, 13.5].forEach((gx) => {
        const lawnGeo = new THREE.PlaneGeometry(16, CHUNK_LENGTH, 1, segZ);
        const lawn = new THREE.Mesh(lawnGeo, lawnMat);
        lawn.rotation.x = -Math.PI / 2;
        lawn.position.set(0, -0.02, 0);
        lawn.receiveShadow = true;
        group.add(lawn);
        warped.push(this.registerWarpedMesh(lawnGeo, gx, true));
      });

      // Occasional decorative overhead pesantren entrance arch
      if (i % 3 === 1) {
        const archGroup = new THREE.Group();
        const pillarMat = new THREE.MeshStandardMaterial({
          color: 0xd9d1c2,
          roughness: 0.72,
        });
        const pL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.2, 0.7), pillarMat);
        pL.position.set(-5.1, 3.1, 0);
        const pR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.2, 0.7), pillarMat);
        pR.position.set(5.1, 3.1, 0);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.65, 0.75), pillarMat);
        beam.position.set(0, 6.2, 0);
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(11.3, 0.16, 0.85),
          new THREE.MeshStandardMaterial({ color: 0xc9a863, roughness: 0.35, metalness: 0.72 }),
        );
        trim.position.set(0, 6.55, 0);
        archGroup.add(pL, pR, beam, trim);
        group.add(archGroup);
        props.push({ obj: archGroup, baseX: 0, localZ: 0 });
      }

      this.scene.add(group);
      this.chunks.push({
        group,
        z,
        floorMat,
        wallMat,
        lawnMat,
        warped,
        props,
        treeRefs,
        buildingSlots,
      });
    }
    this.updateChunkCurves();
  }

  private updateChunkCurves(): void {
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i];
      for (let w = 0; w < c.warped.length; w++) {
        const wm = c.warped[w];
        const pos = wm.geo.attributes.position as THREE.BufferAttribute;
        for (let v = 0; v < wm.baseX.length; v++) {
          pos.setX(v, wm.baseX[v] + this.getCurveOffset(c.z + wm.localZ[v]));
        }
        pos.needsUpdate = true;
      }
      for (let p = 0; p < c.props.length; p++) {
        const pr = c.props[p];
        pr.obj.position.x = pr.baseX + this.getCurveOffset(c.z + pr.localZ);
      }
    }
  }

  private applyStageVisuals(stageIndex: number): void {
    const idx = ((stageIndex % STAGES.length) + STAGES.length) % STAGES.length;
    const stage = STAGES[idx];
    const trackTex = this.nightMode ? this.trackTexNights[idx] : this.trackTexDays[idx];
    const wallTex = this.nightMode ? this.wallTexNights[idx] : this.wallTexDays[idx];
    const lawnHex = this.nightMode ? stage.lawnNightHex : stage.lawnDayHex;

    // Even stages (2, 4, 6, ...) showcase flanking pesantren buildings; odd stages stay plain
    const isEvenStage = this.currentStageNumber % 2 === 0;
    const evenVariant = isEvenStage ? ((Math.floor(this.currentStageNumber / 2) - 1) % 3) : -1;

    // Sync day/night facade artwork & window glow on shared building materials
    for (let v = 0; v < this.buildingMats.length; v++) {
      const bm = this.buildingMats[v];
      const fTex = this.nightMode ? this.buildingFacadeNights[v] : this.buildingFacadeDays[v];
      bm.facadeMat.map = fTex;
      bm.facadeMat.emissive.setHex(this.nightMode ? 0xffc978 : 0x000000);
      bm.facadeMat.emissiveMap = this.nightMode ? fTex : null;
      bm.facadeMat.emissiveIntensity = this.nightMode ? 0.55 : 0;
      bm.facadeMat.needsUpdate = true;
      bm.windowGlowMat.emissiveIntensity = this.nightMode ? 1.85 : 0.15;
    }

    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i];
      c.floorMat.map = trackTex;
      c.floorMat.bumpMap = this.trackBumpTexs[idx];
      c.floorMat.roughnessMap = this.trackRoughTexs[idx];
      c.floorMat.needsUpdate = true;
      c.wallMat.map = wallTex;
      c.wallMat.needsUpdate = true;
      c.lawnMat.color.setHex(lawnHex);

      // Hide side trees on even stages so buildings stay crisp without foliage clipping
      for (let t = 0; t < c.treeRefs.length; t++) {
        c.treeRefs[t].visible = !isEvenStage;
      }
      for (let b = 0; b < c.buildingSlots.length; b++) {
        const slot = c.buildingSlots[b];
        slot.wrapper.visible = isEvenStage;
        if (isEvenStage) {
          for (let v = 0; v < 3; v++) {
            slot.variants[v].visible = v === evenVariant;
          }
        }
      }
    }

    this.applyAtmosphere(this.nightBlend);
  }

  public setNightMode(night: boolean): void {
    this.nightMode = night;
    this.applyStageVisuals(this.currentStageIndex);
    this.emitHud();
  }

  public setCustomHeroImage(dataUrl: string | null): void {
    if (this.customHeroDataUrl === dataUrl) return;
    this.customHeroDataUrl = dataUrl;
    if (this.customHeroTex) {
      this.customHeroTex.dispose();
      this.customHeroTex = null;
    }
    if (!dataUrl) {
      this.rebuildPlayerRig();
      return;
    }
    const loader = new THREE.TextureLoader();
    loader.load(dataUrl, (tex) => {
      if (this.disposed) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      this.customHeroTex = tex;
      this.rebuildPlayerRig();
    });
  }

  public setCustomization(next: CharacterCustomization): void {
    this.customization = { ...next };
    this.rebuildPlayerRig();
  }

  public setVehicle(id: VehicleId, level = 1): void {
    if (this.equippedVehicle === id && this.vehicleLevel === level) return;
    this.equippedVehicle = id;
    this.vehicleLevel = Math.max(1, Math.min(3, level));
    this.detachVehicleRig();
    this.vehicleRig = buildVehicleMesh(this.equippedVehicle, this.vehicleLevel);
    this.attachVehicleRig();
    if (this.phase === 'playing') {
      soundEngine.startVehicleLoop(this.equippedVehicle);
    }
    this.emitHud();
  }

  private detachVehicleRig(): void {
    if (!this.vehicleRig) return;
    this.vehicleRig.group.parent?.remove(this.vehicleRig.group);
  }

  private attachVehicleRig(): void {
    if (this.vehicleRig.isBackMounted) {
      this.playerRig.bodyGroup.add(this.vehicleRig.group);
    } else {
      this.playerRig.root.add(this.vehicleRig.group);
    }
    const hideInCutscene = this.phase === 'intro' || this.phase === 'caught';
    this.vehicleRig.group.visible = !hideInCutscene && this.equippedVehicle !== 'foot';
  }

  private rebuildPlayerRig(): void {
    const pos = this.playerRig.root.position.clone();
    const rot = this.playerRig.root.rotation.clone();
    this.detachVehicleRig();
    this.scene.remove(this.playerRig.root);
    this.playerRig = buildCharacterRig(
      this.customization,
      this.shadowTex,
      this.maxAniso,
      this.customHeroTex,
    );
    this.playerRig.root.position.copy(pos);
    this.playerRig.root.rotation.copy(rot);
    this.scene.add(this.playerRig.root);
    this.attachVehicleRig();
  }

  public startRun(playIntro = true): void {
    soundEngine.unlock();
    soundEngine.playTap();
    this.clearWorldEntities();

    this.phase = playIntro ? 'intro' : 'playing';
    this.lane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.currentSpeed = BASE_SPEED;
    this.distance = 0;
    this.bonusScore = 0;
    this.coinsRun = 0;
    this.jumpsAndSlides = 0;
    this.powerUpsUsed = 0;
    this.shieldActive = false;
    this.boostTimer = 0;
    this.magnetTimer = 0;
    this.ustadzDanger = 0.22;
    this.ustadzRecoveryTimer = 0;
    this.invulnTimer = 0;
    this.stumbleFlashTimer = 0;
    this.hintVisible = true;
    this.hintTimer = 4.5;
    this.didMoveInRun = false;
    this.cameraShake = 0;
    this.nextSpawnZ = -26;
    this.introTimer = 0;
    this.introBeat = 0;
    this.introShoutFired = false;
    this.introStepAccum = 0;

    this.currentStageNumber = 1;
    this.currentStageIndex = 0;
    this.stageGateActive = false;
    this.stageGateZ = -999;
    this.stageGateSpawnedFor = 0;
    this.stageGateMesh.visible = false;
    this.applyStageVisuals(0);

    this.playerRig.root.position.set(playIntro ? 2.5 : 0, 0, 0);
    this.playerRig.root.rotation.set(0, playIntro ? Math.PI * 0.52 : 0, 0);
    this.playerRig.bodyGroup.position.set(0, 0, 0);
    this.playerRig.bodyGroup.rotation.set(0, 0, 0);
    this.playerRig.bodyGroup.scale.set(1, 1, 1);
    this.ustadzRig.root.position.set(playIntro ? -4.4 : 0, 0, playIntro ? 0.5 : 5.2);
    this.ustadzRig.root.rotation.set(0, playIntro ? -Math.PI * 0.55 : 0, 0);
    this.ustadzRig.bodyGroup.position.set(0, 0, 0);
    this.ustadzRig.bodyGroup.rotation.set(0, 0, 0);
    this.caughtTimer = 0;

    this.vehicleRig.group.visible = !playIntro && this.equippedVehicle !== 'foot';
    if (!playIntro && this.equippedVehicle !== 'foot') {
      soundEngine.playVehiclePreview(this.equippedVehicle);
      soundEngine.startVehicleLoop(this.equippedVehicle);
    } else {
      soundEngine.stopVehicleLoop();
    }

    // Pre-populate upcoming runway waves ahead of track
    for (let i = 0; i < 4; i++) {
      this.spawnWave(this.nextSpawnZ);
      this.nextSpawnZ -= 21;
    }

    this.emitHud();
  }

  public skipIntroScene(): void {
    if (this.phase !== 'intro') return;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.beginPlayFromIntro();
  }

  private beginPlayFromIntro(): void {
    this.phase = 'playing';
    this.lane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.rotation.set(0, 0, 0);
    this.playerRig.bodyGroup.position.set(0, 0, 0);
    this.playerRig.bodyGroup.rotation.set(0, 0, 0);
    this.playerRig.bodyGroup.scale.set(1, 1, 1);
    this.ustadzRig.root.rotation.set(0, 0, 0);
    this.ustadzRig.bodyGroup.rotation.set(0, 0, 0);
    this.ustadzRig.root.position.set(0, 0, 4.8);
    this.hintVisible = true;
    this.hintTimer = 4.5;
    this.vehicleRig.group.visible = this.equippedVehicle !== 'foot';
    if (this.equippedVehicle !== 'foot') {
      soundEngine.playVehiclePreview(this.equippedVehicle);
      soundEngine.startVehicleLoop(this.equippedVehicle);
    }
    this.emitHud();
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    soundEngine.stopVehicleLoop();
    soundEngine.playTap();
    this.emitHud();
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.lastTimestamp = performance.now();
    soundEngine.startVehicleLoop(this.equippedVehicle);
    soundEngine.playTap();
    this.emitHud();
  }

  public returnToMenu(): void {
    this.phase = 'menu';
    soundEngine.stopVehicleLoop();
    this.clearWorldEntities();
    this.lane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.rotation.set(0, 0, 0);
    this.playerRig.bodyGroup.position.set(0, 0, 0);
    this.playerRig.bodyGroup.rotation.set(0, 0, 0);
    this.playerRig.bodyGroup.scale.set(1, 1, 1);
    this.ustadzRig.root.rotation.set(0, 0, 0);
    this.ustadzRig.bodyGroup.rotation.set(0, 0, 0);
    this.playerRig.shieldMesh.visible = false;
    this.playerRig.boostRing.visible = false;
    this.vehicleRig.group.visible = this.equippedVehicle !== 'foot';
    this.hintVisible = false;
    this.caughtTimer = 0;
    this.currentStageNumber = 1;
    this.currentStageIndex = 0;
    this.stageGateActive = false;
    this.stageGateZ = -999;
    this.stageGateSpawnedFor = 0;
    this.stageGateMesh.visible = false;
    this.applyStageVisuals(0);
    soundEngine.playTap();
    this.emitHud();
  }

  public triggerAction(action: 'left' | 'right' | 'jump' | 'slide'): void {
    if (this.phase !== 'playing') return;
    soundEngine.unlock();
    if (!this.didMoveInRun) {
      this.didMoveInRun = true;
      this.hintVisible = false;
    }

    if (action === 'left') {
      if (this.lane > 0) {
        this.lane -= 1;
        soundEngine.playLane();
      }
    } else if (action === 'right') {
      if (this.lane < 2) {
        this.lane += 1;
        soundEngine.playLane();
      }
    } else if (action === 'jump') {
      if (this.isGrounded) {
        this.executeJump();
      } else {
        // Jump buffering (PRD §5.1)
        this.jumpBufferTimer = JUMP_BUFFER_TIME;
      }
    } else if (action === 'slide') {
      if (!this.isGrounded) {
        // Snappy fast-fall into slide
        this.velY = Math.min(this.velY, -22);
      }
      this.slideTimer = SLIDE_DURATION;
      this.jumpsAndSlides += 1;
      soundEngine.playSlide();
    }
  }

  private executeJump(): void {
    this.isGrounded = false;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    const jumpBoost = this.equippedVehicle === 'horse' ? 1.12 : this.equippedVehicle === 'rocket' ? 1.08 : 1.0;
    this.velY = JUMP_VELOCITY * jumpBoost;
    this.jumpsAndSlides += 1;
    soundEngine.playVehicleJump(this.equippedVehicle);
  }

  private clearWorldEntities(): void {
    while (this.activeObstacles.length > 0) {
      const obs = this.activeObstacles.pop()!;
      obs.mesh.visible = false;
      this.scene.remove(obs.mesh);
      this.obstaclePools[obs.kind].push(obs.mesh);
    }
    while (this.activeCollectibles.length > 0) {
      const col = this.activeCollectibles.pop()!;
      col.mesh.visible = false;
      this.scene.remove(col.mesh);
      this.collectiblePools[col.kind].push(col.mesh);
    }
  }

  private obtainObstacle(kind: ObstacleKind): THREE.Group {
    const pool = this.obstaclePools[kind];
    if (pool.length > 0) {
      const mesh = pool.pop()!;
      mesh.visible = true;
      this.scene.add(mesh);
      return mesh;
    }
    const mesh = buildObstacleMesh(kind, this.maxAniso, this.bannerCounter++);
    this.scene.add(mesh);
    return mesh;
  }

  private obtainCollectible(kind: CollectibleKind): THREE.Group {
    const pool = this.collectiblePools[kind];
    if (pool.length > 0) {
      const mesh = pool.pop()!;
      mesh.visible = true;
      this.scene.add(mesh);
      return mesh;
    }
    const mesh = buildCollectibleMesh(kind);
    this.scene.add(mesh);
    return mesh;
  }

  /**
   * Generates a fair obstacle wave guaranteed to leave at least one safe lane (PRD §5.2).
   */
  private spawnWave(zPos: number): void {
    const safeLane = Math.floor(Math.random() * 3);
    const difficulty = Math.min(1, this.distance / 900);
    const blockCount = Math.random() < 0.35 + difficulty * 0.4 ? 2 : 1;

    const lanesToFill = [0, 1, 2].filter((l) => l !== safeLane);
    // Shuffle
    if (Math.random() > 0.5) lanesToFill.reverse();

    for (let i = 0; i < blockCount; i++) {
      const lane = lanesToFill[i];
      const r = Math.random();
      let kind: ObstacleKind;
      if (r < 0.20) kind = 'desk';
      else if (r < 0.38) kind = 'books';
      else if (r < 0.56) kind = 'arch_banner';
      else if (r < 0.74) kind = 'walker_santri';
      else if (r < 0.87) kind = 'puddle';
      else kind = 'tall_books';

      const mesh = this.obtainObstacle(kind);
      mesh.position.set(LANE_X[lane], 0, zPos);
      this.activeObstacles.push({
        kind,
        lane,
        z: zPos,
        mesh,
        hitProcessed: false,
        stumbleOnly: kind === 'puddle' || kind === 'walker_santri',
      });
    }

    // Coin arc/line down the safe lane (guides the player intuitively without tutorial!)
    const coinPattern = Math.random();
    if (coinPattern < 0.72) {
      const count = 4;
      for (let i = 0; i < count; i++) {
        const cz = zPos + 4.5 - i * 3.0;
        const cy = coinPattern < 0.25 ? 1.1 + Math.sin((i / (count - 1)) * Math.PI) * 1.55 : 0.95;
        this.spawnCollectible('coin', safeLane, cy, cz);
      }
    }

    // Occasional power-up floating neatly in safe or bonus lane
    if (Math.random() < 0.22 && this.distance > 30) {
      const pRoll = Math.random();
      const kind: CollectibleKind = pRoll < 0.4 ? 'shield' : pRoll < 0.72 ? 'boost' : 'magnet';
      this.spawnCollectible(kind, safeLane, 1.35, zPos - 7.5);
    }
  }

  private spawnCollectible(kind: CollectibleKind, lane: number, y: number, z: number): void {
    const mesh = this.obtainCollectible(kind);
    const x = LANE_X[lane];
    mesh.position.set(x, y, z);
    this.activeCollectibles.push({
      kind,
      lane,
      x,
      y,
      z,
      baseY: y,
      mesh,
      collected: false,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private emitBurst(x: number, y: number, z: number, colorHex: number, count = 7): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life > 0) continue;
      p.life = p.maxLife;
      p.mesh.visible = true;
      p.mesh.position.set(x, y, z);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 1;
      const angle = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 2.6 + Math.random() * 2.4;
      p.vx = Math.cos(angle) * speed;
      p.vy = 2.4 + Math.random() * 2.5;
      p.vz = Math.sin(angle) * speed * 0.6;
      spawned += 1;
    }
  }

  private applyAtmosphere(t: number): void {
    // t = 0 (bright daytime pesantren) -> t = 1 (calm night pesantren)
    const isEvenStage = this.currentStageNumber % 2 === 0;
    if (isEvenStage) {
      const ev = ((Math.floor(this.currentStageNumber / 2) - 1) % 3) as 0 | 1 | 2;
      const mood = EVEN_STAGE_MOODS[ev];
      _moodSkyDay.setHex(mood.skyDay);
      _moodSkyNight.setHex(mood.skyNight);
      _moodFogDay.setHex(mood.fogDay);
      _moodFogNight.setHex(mood.fogNight);
      _moodKeyDay.setHex(mood.keyDay);
      _moodKeyNight.setHex(mood.keyNight);
    } else {
      _moodSkyDay.copy(_skyDay);
      _moodSkyNight.copy(_skyNight);
      _moodFogDay.copy(_fogDay);
      _moodFogNight.copy(_fogNight);
      _moodKeyDay.copy(_keyDay);
      _moodKeyNight.copy(_keyNight);
    }

    _moodTargetSky.copy(_moodSkyDay).lerp(_moodSkyNight, t);
    _moodTargetFog.copy(_moodFogDay).lerp(_moodFogNight, t);
    _moodTargetKey.copy(_moodKeyDay).lerp(_moodKeyNight, t);

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(_moodTargetSky, this.moodBlend);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.lerp(_moodTargetFog, this.moodBlend);
    }
    const stage = STAGES[this.currentStageIndex];
    _stageGroundDay.setHex(stage.groundDayHex);
    _stageGroundNight.setHex(stage.groundNightHex);
    this.groundMat.color.copy(_stageGroundDay).lerp(_stageGroundNight, t);
    this.hemiLight.color.copy(_hemiSkyDay).lerp(_hemiSkyNight, t);
    this.hemiLight.groundColor.copy(_hemiGndDay).lerp(_hemiGndNight, t);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.12, 0.78, t);
    this.keyLight.color.lerp(_moodTargetKey, this.moodBlend);
    this.keyLight.intensity = THREE.MathUtils.lerp(2.05, 1.05, t);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.45, 0.95, t);
    this.heroFillLight.intensity = THREE.MathUtils.lerp(1.5, 5.8, t);
    this.lanternGlowMat.emissiveIntensity = THREE.MathUtils.lerp(0.18, 2.5, t);
    this.lanternHaloMat.opacity = THREE.MathUtils.lerp(0.06, 0.62, t);
    // Tint sky domes subtly toward the active even-stage atmosphere color
    this.skyDayMat.color.copy(_moodSkyDay).lerp(_whiteColor, isEvenStage ? 0.35 : 1);
    this.skyNightMat.color.copy(_moodSkyNight).lerp(_whiteColor, isEvenStage ? 0.25 : 1);
    this.skyDayMat.opacity = 1 - t;
    this.skyNightMat.opacity = t;
    (this.stars.material as THREE.PointsMaterial).opacity = t * 0.92;
    this.stars.visible = t > 0.04;
    (this.ambientMotes.material as THREE.PointsMaterial).opacity = THREE.MathUtils.lerp(0.32, 0.72, t);
    this.mosqueSkyline.moonGroup.visible = t > 0.12;
    this.mosqueSkyline.windowMats.forEach((m) => {
      m.emissiveIntensity = THREE.MathUtils.lerp(0.12, 1.55, t);
    });
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.isTimeoutId = true;
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            this.frameId = window.setTimeout(this.tick, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
      } else {
        this.frameId = window.setTimeout(this.tick, 80);
      }
    } else {
      this.isTimeoutId = false;
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    // Smooth day/night transition regardless of phase
    const targetNight = this.nightMode ? 1 : 0;
    if (Math.abs(this.nightBlend - targetNight) > 0.002) {
      this.nightBlend = THREE.MathUtils.damp(this.nightBlend, targetNight, 3.6, dt);
      this.applyAtmosphere(this.nightBlend);
    }

    if (this.phase === 'menu') {
      this.updateMenuShowcase(dt);
    } else if (this.phase === 'intro') {
      this.updateIntroScene(dt);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
    } else if (this.phase === 'caught') {
      this.updateCaughtScene(dt);
    } else {
      // Gentle idle animation on paused/gameover
      this.animTime += dt * 0.4;
      this.updateParticles(dt);
    }

    // Gentle cinematic drift for courtyard golden motes & hero lantern fill tracking
    this.ambientMotes.position.y = Math.sin(this.animTime * 0.85) * 0.28;
    this.ambientMotes.position.x = Math.cos(this.animTime * 0.45) * 0.35;
    this.heroFillLight.position.x = THREE.MathUtils.damp(this.heroFillLight.position.x, this.playerX * 0.8, 6, dt);

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private updateMenuShowcase(dt: number): void {
    this.animTime += dt;
    const scroll = 7.2 * dt;
    this.scrollChunks(scroll);
    this.animateCharacterRun(dt, 0.72, false);
    this.ustadzRig.root.position.set(0, 0, 4.6);
    this.animateUstadzRun(0.72);

    // Gentle scenic camera framing showing santri, courtyard lanterns & Masjid skyline
    const sway = Math.sin(this.animTime * 0.35) * 0.65;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, sway, 3, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 3.9, 3, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 7.6, 3, dt);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, 1.9, -22);
  }

  /**
   * 3-beat comedic opening cutscene:
   * 0: Santri sneaks out trying to skip recitation (bolos ngaji).
   * 1: Ustadz spots & shouts sternly: "Hey.. kamu bolos ngaji lagi ya!"
   * 2: Santri bolts forward into the endless chase seamlessly.
   */
  private updateIntroScene(dt: number): void {
    this.introTimer += dt;
    this.animTime += dt;
    const t = this.introTimer;
    const bg = this.playerRig.bodyGroup;

    if (t < 1.3) {
      // Beat 0: Sneaking carefully across courtyard
      if (this.introBeat !== 0) {
        this.introBeat = 0;
        this.emitHud();
      }
      this.introStepAccum += dt;
      if (this.introStepAccum >= 0.38) {
        this.introStepAccum = 0;
        soundEngine.playSneakStep();
      }

      const progress = Math.min(1, t / 1.25);
      const x = THREE.MathUtils.lerp(2.45, 0.55, progress);
      this.playerRig.root.position.set(x, 0, 0);
      this.playerRig.root.rotation.y = THREE.MathUtils.damp(
        this.playerRig.root.rotation.y,
        Math.PI * 0.55 + Math.sin(t * 4.5) * 0.18,
        8,
        dt,
      );
      this.playerRig.shadowMesh.position.y = 0.03;

      bg.position.y = Math.abs(Math.sin(t * 7.5)) * 0.08;
      bg.rotation.x = THREE.MathUtils.damp(bg.rotation.x, 0.22, 8, dt);

      if (!this.playerRig.isCustomSprite) {
        const swing = Math.sin(t * 7.5) * 0.42;
        this.playerRig.leftLeg.rotation.x = swing;
        this.playerRig.rightLeg.rotation.x = -swing;
        this.playerRig.leftArm.rotation.x = -0.35 + swing * 0.4;
        this.playerRig.rightArm.rotation.x = -0.35 - swing * 0.4;
      } else if (this.playerRig.spritePivot) {
        this.playerRig.spritePivot.rotation.z = Math.sin(t * 7.5) * 0.08;
      }

      this.ustadzRig.root.position.set(-4.6, 0, 0.5);

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, 0.85, 3.6, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 2.35, 3.6, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, -5.0, 3.6, dt);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 48, 3.6, dt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(x * 0.65, 1.3, 0);
    } else if (t < 3.15) {
      // Beat 1: Busted by stern Ustadz!
      if (!this.introShoutFired) {
        this.introShoutFired = true;
        this.introBeat = 1;
        soundEngine.playUstadzShoutVoice();
        this.emitBurst(0.55, 1.8, 0, 0xfbbf24, 8);
        this.emitHud();
      }

      const bt = t - 1.3;
      const shockHop = bt < 0.36 ? Math.sin((bt / 0.36) * Math.PI) * 0.65 : 0;

      this.playerRig.root.position.x = THREE.MathUtils.damp(this.playerRig.root.position.x, 0.72, 6, dt);
      this.playerRig.root.position.y = THREE.MathUtils.damp(this.playerRig.root.position.y, shockHop, 16, dt);
      this.playerRig.root.rotation.y = THREE.MathUtils.damp(
        this.playerRig.root.rotation.y,
        Math.PI * 0.68,
        10,
        dt,
      );
      this.playerRig.shadowMesh.position.y = -this.playerRig.root.position.y + 0.03;

      bg.position.y = Math.sin(bt * 12) * (bt < 0.55 ? 0.07 : 0.02);
      bg.rotation.x = THREE.MathUtils.damp(bg.rotation.x, -0.14, 10, dt);

      if (!this.playerRig.isCustomSprite) {
        const wave = Math.sin(bt * 14) * 0.18;
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.leftArm.rotation.x,
          -2.45 + wave,
          12,
          dt,
        );
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.x,
          -2.45 - wave,
          12,
          dt,
        );
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0.08, 10, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, -0.08, 10, dt);
      } else if (this.playerRig.spritePivot) {
        this.playerRig.spritePivot.rotation.z = Math.sin(bt * 14) * 0.13;
      }

      // Ustadz storms in and points sternly with wooden ruler
      this.ustadzRig.root.position.x = THREE.MathUtils.damp(this.ustadzRig.root.position.x, -1.05, 6.8, dt);
      this.ustadzRig.root.position.z = THREE.MathUtils.damp(this.ustadzRig.root.position.z, 0.25, 6.8, dt);
      this.ustadzRig.root.rotation.y = THREE.MathUtils.damp(
        this.ustadzRig.root.rotation.y,
        -Math.PI * 0.58,
        8,
        dt,
      );
      this.ustadzRig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        this.ustadzRig.bodyGroup.rotation.x,
        0.2,
        10,
        dt,
      );
      this.ustadzRig.bodyGroup.position.y = Math.abs(Math.sin(bt * 8)) * 0.05;
      this.ustadzRig.rightArm.rotation.x = -1.35 + Math.sin(bt * 13) * 0.4;
      this.ustadzRig.leftArm.rotation.x = THREE.MathUtils.damp(this.ustadzRig.leftArm.rotation.x, -0.35, 10, dt);
      this.ustadzRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.ustadzRig.leftLeg.rotation.x, 0, 10, dt);
      this.ustadzRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.ustadzRig.rightLeg.rotation.x, 0, 10, dt);

      // Dramatic front two-shot camera
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, -0.1, 4.8, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 2.25, 4.8, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, -4.6, 4.8, dt);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 47, 4.8, dt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(-0.15, 1.38, 0.1);
    } else if (t < this.introDuration) {
      // Beat 2: Santri turns and bolts down the track, camera smoothly swings behind!
      if (this.introBeat !== 2) {
        this.introBeat = 2;
        this.emitHud();
      }
      this.scrollChunks(BASE_SPEED * 0.72 * dt);

      this.playerRig.root.position.x = THREE.MathUtils.damp(this.playerRig.root.position.x, 0, 8, dt);
      this.playerRig.root.position.y = THREE.MathUtils.damp(this.playerRig.root.position.y, 0, 10, dt);
      this.playerRig.root.rotation.y = THREE.MathUtils.damp(this.playerRig.root.rotation.y, 0, 10, dt);
      this.animateCharacterRun(dt, 1.05, false);

      this.ustadzRig.root.position.x = THREE.MathUtils.damp(this.ustadzRig.root.position.x, 0, 6, dt);
      this.ustadzRig.root.position.z = THREE.MathUtils.damp(this.ustadzRig.root.position.z, 4.6, 5, dt);
      this.ustadzRig.root.rotation.y = THREE.MathUtils.damp(this.ustadzRig.root.rotation.y, 0, 8, dt);
      this.animateUstadzRun(1.0);

      // Glide smoothly behind player to exact playable chase camera
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, 0, 5.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 4.9, 5.0, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 8.5, 4.6, dt);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 56, 4.5, dt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(0, 1.55, -12);
    } else {
      this.beginPlayFromIntro();
    }

    this.updateParticles(dt);
  }

  private updatePlaying(dt: number): void {
    this.animTime += dt;

    // Speed ramp + Vehicle upgrade multiplier + Boost override
    const vehicleMult = getVehicleSpeedMultiplier(this.equippedVehicle, this.vehicleLevel);
    const targetBaseSpeed = Math.min(MAX_SPEED * vehicleMult, BASE_SPEED * vehicleMult + this.distance * 0.012);
    const activeTargetSpeed = this.boostTimer > 0 ? targetBaseSpeed + 10.5 : targetBaseSpeed;
    this.currentSpeed = THREE.MathUtils.damp(this.currentSpeed, activeTargetSpeed, 3.2, dt);

    const moveZ = this.currentSpeed * dt;
    this.distance += moveZ;

    // Stage progression, lap gate spawning & smooth ground color transition
    const st = getStageStatus(this.distance);
    const remainingToNext = st.stageTargetDist - st.stageCurrentDist;
    if (remainingToNext <= 68 && this.stageGateSpawnedFor !== st.stageNumber && !this.stageGateActive) {
      this.stageGateSpawnedFor = st.stageNumber;
      this.stageGateActive = true;
      this.stageGateZ = -remainingToNext;
      this.stageGateMesh.position.set(this.getCurveOffset(this.stageGateZ), 0, this.stageGateZ);
      this.stageGateMesh.visible = true;
    }

    if (this.stageGateActive) {
      this.stageGateZ += moveZ;
      this.stageGateMesh.position.set(this.getCurveOffset(this.stageGateZ), 0, this.stageGateZ);
      if (this.stageGateZ > 14) {
        this.stageGateActive = false;
        this.stageGateMesh.visible = false;
      }
    }

    if (st.stageNumber > this.currentStageNumber) {
      this.currentStageNumber = st.stageNumber;
      this.currentStageIndex = st.stageIndex;
      this.applyStageVisuals(st.stageIndex);
      this.bonusScore += 100;
      this.emitBurst(this.playerX, 1.8, 0, 0xfbbf24, 14);
      soundEngine.playPowerUp();
      this.callbacks.onStageChange?.(st.stageNumber, st.stage.name);
      this.emitHud();
    }

    _stageGroundDay.setHex(STAGES[this.currentStageIndex].groundDayHex);
    _stageGroundNight.setHex(STAGES[this.currentStageIndex].groundNightHex);
    _colorTarget.copy(_stageGroundDay).lerp(_stageGroundNight, this.nightBlend);
    this.groundMat.color.lerp(_colorTarget, Math.min(1, dt * 2.2));

    // Timers
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.stumbleFlashTimer > 0) this.stumbleFlashTimer = Math.max(0, this.stumbleFlashTimer - dt);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 3.5);
    if (this.hintVisible) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) this.hintVisible = false;
    }

    // Ustadz gradually backs off when running cleanly
    this.ustadzRecoveryTimer += dt;
    if (this.ustadzRecoveryTimer > 1.2) {
      this.ustadzDanger = Math.max(0.18, this.ustadzDanger - dt * 0.055);
    }

    // Smooth lane transition (0.10–0.12s response!)
    const targetX = LANE_X[this.lane];
    const prevX = this.playerX;
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 17.5, dt);
    const lateralVel = (this.playerX - prevX) / dt;

    // Jump & gravity + Jump Buffering
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (!this.isGrounded) {
      this.velY -= GRAVITY * dt;
      this.playerY += this.velY * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.velY = 0;
        this.isGrounded = true;
        if (this.jumpBufferTimer > 0) {
          this.executeJump();
        }
      }
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }

    // Position player rig
    this.playerRig.root.position.set(this.playerX, this.playerY, 0);
    const bankAngle = THREE.MathUtils.clamp(-lateralVel * 0.032, -0.26, 0.26);
    this.playerRig.root.rotation.z = THREE.MathUtils.damp(
      this.playerRig.root.rotation.z,
      bankAngle,
      14,
      dt,
    );
    this.playerRig.shadowMesh.position.y = -this.playerY + 0.03;
    const shadowScale = Math.max(0.45, 1 - this.playerY * 0.16);
    this.playerRig.shadowMesh.scale.set(shadowScale, shadowScale, 1);

    // Power-up visuals
    this.playerRig.shieldMesh.visible = this.shieldActive;
    if (this.shieldActive) {
      this.playerRig.shieldMesh.rotation.y += dt * 1.4;
    }
    this.playerRig.boostRing.visible = this.boostTimer > 0;
    if (this.boostTimer > 0) {
      this.playerRig.boostRing.rotation.z += dt * 6;
      const pulse = 1 + Math.sin(this.animTime * 14) * 0.08;
      this.playerRig.boostRing.scale.set(pulse, pulse, 1);
    }

    this.animateCharacterRun(dt, this.currentSpeed / BASE_SPEED, this.slideTimer > 0);

    // Ustadz chaser mirrors lane slightly lagged & follows curve cleanly
    const targetUstadzZ = THREE.MathUtils.lerp(5.8, 1.35, this.ustadzDanger);
    const ustadzCurveX = this.getCurveOffset(targetUstadzZ);
    this.ustadzRig.root.position.x = THREE.MathUtils.damp(
      this.ustadzRig.root.position.x,
      this.playerX * 0.86 + ustadzCurveX,
      5.5,
      dt,
    );
    this.ustadzRig.root.position.z = THREE.MathUtils.damp(
      this.ustadzRig.root.position.z,
      targetUstadzZ,
      4.5,
      dt,
    );
    this.animateUstadzRun(this.currentSpeed / BASE_SPEED);

    // Scroll world chunks
    this.scrollChunks(moveZ);

    // Move & spawn waves
    this.nextSpawnZ += moveZ;
    while (this.nextSpawnZ > -86) {
      this.spawnWave(this.nextSpawnZ);
      const spacing = THREE.MathUtils.lerp(22.5, 17.5, Math.min(1, this.distance / 1100));
      this.nextSpawnZ -= spacing;
    }

    // Update obstacles & collision checks
    const isSliding = this.slideTimer > 0;
    const playerHalfW = 0.48;
    const playerBottom = this.playerY;
    const playerTop = this.playerY + (isSliding ? 0.92 : 1.85);

    for (let i = this.activeObstacles.length - 1; i >= 0; i--) {
      const obs = this.activeObstacles[i];
      if (obs.kind === 'walker_santri') {
        // Fellow santri strolls gently toward player along the lane
        obs.z += moveZ + 2.6 * dt;
        const rig = obs.mesh.userData.walkerRig as
          | {
              body: THREE.Group;
              leftArm: THREE.Group;
              rightArm: THREE.Group;
              leftLeg: THREE.Group;
              rightLeg: THREE.Group;
            }
          | undefined;
        if (rig) {
          const walkPhase = this.animTime * 6.5 + obs.lane * 1.9 + obs.mesh.id * 0.7;
          const swing = Math.sin(walkPhase) * 0.45;
          rig.body.position.y = Math.abs(Math.sin(walkPhase)) * 0.06;
          rig.leftLeg.rotation.x = swing;
          rig.rightLeg.rotation.x = -swing;
          rig.leftArm.rotation.x = -swing * 0.65;
          rig.rightArm.rotation.x = -0.35 + swing * 0.25;
        }
      } else {
        obs.z += moveZ;
      }
      const obsCurveX = this.getCurveOffset(obs.z);
      obs.mesh.position.set(LANE_X[obs.lane] + obsCurveX, 0, obs.z);

      if (!obs.hitProcessed && obs.z > -0.78 && obs.z < 0.78) {
        const obsX = LANE_X[obs.lane];
        if (Math.abs(this.playerX - obsX) < 0.88 + playerHalfW * 0.4) {
          let hit = false;
          if (obs.kind === 'desk' || obs.kind === 'books') {
            hit = playerBottom < 0.82;
          } else if (obs.kind === 'tall_books') {
            hit = playerBottom < 2.35;
          } else if (obs.kind === 'arch_banner') {
            hit = playerTop > 1.28;
          } else if (obs.kind === 'walker_santri') {
            hit = playerBottom < 1.8 && playerTop > 0;
          } else if (obs.kind === 'puddle') {
            // Rocket pack hovers gracefully above ground puddles!
            hit = this.equippedVehicle !== 'rocket' && playerBottom < 0.25;
          }

          if (hit) {
            obs.hitProcessed = true;
            this.handleObstacleHit(obs);
            if (this.phase !== 'playing') return;
          }
        }
      }

      if (obs.z > 14) {
        obs.mesh.visible = false;
        this.scene.remove(obs.mesh);
        this.obstaclePools[obs.kind].push(obs.mesh);
        this.activeObstacles.splice(i, 1);
      }
    }

    // Update collectibles locked smoothly onto winding curve
    for (let i = this.activeCollectibles.length - 1; i >= 0; i--) {
      const col = this.activeCollectibles[i];
      col.z += moveZ;
      col.phase += dt * 4.2;

      let renderX = col.x + this.getCurveOffset(col.z);
      if (this.magnetTimer > 0 && col.kind === 'coin' && col.z > -16 && col.z < 2.5) {
        col.x = THREE.MathUtils.damp(col.x, this.playerX, 11, dt);
        col.y = THREE.MathUtils.damp(col.y, this.playerY + 1.0, 11, dt);
        col.z = THREE.MathUtils.damp(col.z, 0, 6, dt);
        renderX = col.x;
      } else {
        col.y = col.baseY + Math.sin(col.phase) * 0.14;
      }

      col.mesh.position.set(renderX, col.y, col.z);
      col.mesh.rotation.y += dt * (col.kind === 'coin' ? 2.8 : 1.9);

      if (!col.collected && Math.abs(col.z) < 1.15) {
        const dx = Math.abs(col.x - this.playerX);
        const dy = Math.abs(col.y - (this.playerY + (isSliding ? 0.6 : 1.05)));
        if (dx < 1.05 && dy < 1.2) {
          col.collected = true;
          this.handleCollect(col);
        }
      }

      if (col.collected || col.z > 14) {
        col.mesh.visible = false;
        this.scene.remove(col.mesh);
        this.collectiblePools[col.kind].push(col.mesh);
        this.activeCollectibles.splice(i, 1);
      }
    }

    this.updateParticles(dt);

    // Camera follows player and gently anticipates the winding curve ahead
    const lookAheadCurve = this.getCurveOffset(-22) * 0.45;
    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.35 : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.25 : 0;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.playerX * 0.58 + lookAheadCurve * 0.18, 7, dt) + shakeX;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 4.9 + this.playerY * 0.32, 6, dt) + shakeY;
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      this.boostTimer > 0 ? 9.6 : 8.5,
      5,
      dt,
    );
    const targetFov = this.boostTimer > 0 ? 64 : 56 + (this.currentSpeed - BASE_SPEED) * 0.22;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4.5, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.playerX * 0.32 + lookAheadCurve, 1.55 + this.playerY * 0.22, -12);

    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private handleObstacleHit(obs: ActiveObstacle): void {
    // Boost blasts safely through obstacles!
    if (this.boostTimer > 0) {
      this.emitBurst(obs.mesh.position.x, 1.1, obs.z, 0xfbbf24, 6);
      this.bonusScore += 15;
      soundEngine.playCoin();
      return;
    }

    if (this.invulnTimer > 0) return;

    if (this.shieldActive && !obs.stumbleOnly) {
      this.shieldActive = false;
      this.invulnTimer = 1.1;
      this.cameraShake = 0.55;
      this.emitBurst(this.playerX, 1.2, 0, 0x34d399, 10);
      soundEngine.playShieldBreak();
      this.emitHud();
      return;
    }

    if (obs.stumbleOnly) {
      // Light stumble (puddle or bumping a strolling fellow santri): Ustadz surges closer!
      this.ustadzDanger = Math.min(1, this.ustadzDanger + 0.42);
      this.ustadzRecoveryTimer = 0;
      this.stumbleFlashTimer = 0.35;
      this.cameraShake = 0.45;
      this.currentSpeed = Math.max(BASE_SPEED * 0.88, this.currentSpeed * 0.85);
      const burstColor = obs.kind === 'walker_santri' ? 0xfbbf24 : 0x38bdf8;
      this.emitBurst(this.playerX, obs.kind === 'walker_santri' ? 1.1 : 0.3, 0, burstColor, 6);
      soundEngine.playStumble();
      if (this.ustadzDanger >= 0.99) {
        this.finishRun('ustadz');
      } else {
        this.emitHud();
      }
      return;
    }

    // Solid obstacle hit
    this.cameraShake = 0.85;
    this.ustadzDanger = 1;
    soundEngine.playStumble();
    this.finishRun('obstacle');
  }

  private handleCollect(col: ActiveCollectible): void {
    if (col.kind === 'coin') {
      this.coinsRun += 1;
      this.bonusScore += 10;
      this.emitBurst(col.x, col.y, col.z, 0xfbbf24, 5);
      soundEngine.playCoin();
    } else if (col.kind === 'shield') {
      this.shieldActive = true;
      this.powerUpsUsed += 1;
      this.bonusScore += 25;
      this.emitBurst(col.x, col.y, col.z, 0x34d399, 9);
      soundEngine.playPowerUp();
    } else if (col.kind === 'boost') {
      this.boostTimer = 4.6;
      this.powerUpsUsed += 1;
      this.bonusScore += 30;
      this.emitBurst(col.x, col.y, col.z, 0xf59e0b, 10);
      soundEngine.playPowerUp();
    } else if (col.kind === 'magnet') {
      this.magnetTimer = 6.5;
      this.powerUpsUsed += 1;
      this.bonusScore += 25;
      this.emitBurst(col.x, col.y, col.z, 0x38bdf8, 9);
      soundEngine.playPowerUp();
    }
    this.emitHud();
  }

  private finishRun(reason: 'obstacle' | 'ustadz'): void {
    this.phase = 'caught';
    soundEngine.stopVehicleLoop();
    this.vehicleRig.group.visible = false;
    this.caughtReason = reason;
    this.caughtTimer = 0;
    this.caughtBaseX = THREE.MathUtils.clamp(this.playerX, -LANE_WIDTH + 0.3, LANE_WIDTH - 0.3);
    this.playerY = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.playerRig.shieldMesh.visible = false;
    this.playerRig.boostRing.visible = false;

    // Move obstructing props slightly away from the cutscene framing spot so both characters read clearly
    for (let i = 0; i < this.activeObstacles.length; i++) {
      const obs = this.activeObstacles[i];
      if (obs.z > -4.5 && obs.z < 4.5) {
        obs.mesh.visible = false;
      }
    }

    this.emitBurst(this.caughtBaseX, 1.35, 0, 0xfbbf24, 10);
    soundEngine.playCaughtVoice();
    this.emitHud();
  }

  public skipCaughtScene(): void {
    if (this.phase === 'caught' && this.caughtTimer > 0.35) {
      this.completeCaughtScene();
    }
  }

  private updateCaughtScene(dt: number): void {
    this.caughtTimer += dt;
    this.animTime += dt;
    const t = this.caughtTimer;

    // Subtle comedic hop in the first 0.38s of getting caught
    const hopProgress = Math.min(1, t / 0.38);
    const hopY = t < 0.38 ? Math.sin(hopProgress * Math.PI) * 0.55 : 0;

    // Santri stands facing slightly toward Ustadz & camera with hands up in surprise
    this.playerRig.root.position.x = THREE.MathUtils.damp(
      this.playerRig.root.position.x,
      this.caughtBaseX + 0.55,
      6.5,
      dt,
    );
    this.playerRig.root.position.y = THREE.MathUtils.damp(this.playerRig.root.position.y, hopY, 14, dt);
    this.playerRig.root.position.z = THREE.MathUtils.damp(this.playerRig.root.position.z, 0.0, 6.5, dt);
    this.playerRig.root.rotation.z = THREE.MathUtils.damp(this.playerRig.root.rotation.z, 0, 10, dt);
    this.playerRig.root.rotation.y = THREE.MathUtils.damp(
      this.playerRig.root.rotation.y,
      Math.PI * 0.78,
      6.5,
      dt,
    );
    this.playerRig.shadowMesh.position.y = -this.playerRig.root.position.y + 0.03;

    const bg = this.playerRig.bodyGroup;
    bg.scale.set(1, 1, 1);
    bg.position.y = Math.sin(t * 14) * (t < 0.7 ? 0.08 : 0.03);
    bg.rotation.x = THREE.MathUtils.damp(bg.rotation.x, -0.14 + Math.sin(t * 8) * 0.05, 10, dt);

    if (this.playerRig.isCustomSprite && this.playerRig.spritePivot) {
      this.playerRig.spritePivot.rotation.z = Math.sin(t * 14) * 0.14;
      this.playerRig.leftLeg.position.z = 0;
      this.playerRig.rightLeg.position.z = 0;
    } else {
      // Surprised hands raised up shaking playfully
      const handWave = Math.sin(t * 13) * 0.22;
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.x,
        -2.55 + handWave,
        11,
        dt,
      );
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightArm.rotation.x,
        -2.55 - handWave,
        11,
        dt,
      );
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0.1, 10, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, -0.1, 10, dt);
    }

    // Ustadz jogs right up next to Santri & waves wooden pointer ruler playfully
    this.ustadzRig.root.position.x = THREE.MathUtils.damp(
      this.ustadzRig.root.position.x,
      this.caughtBaseX - 0.85,
      6.0,
      dt,
    );
    this.ustadzRig.root.position.z = THREE.MathUtils.damp(this.ustadzRig.root.position.z, 0.25, 6.0, dt);
    this.ustadzRig.root.rotation.y = THREE.MathUtils.damp(
      this.ustadzRig.root.rotation.y,
      -Math.PI * 0.65,
      6.0,
      dt,
    );
    this.ustadzRig.bodyGroup.position.y = Math.abs(Math.sin(t * 6.5)) * 0.06;
    this.ustadzRig.bodyGroup.rotation.x = THREE.MathUtils.damp(
      this.ustadzRig.bodyGroup.rotation.x,
      0.16,
      8,
      dt,
    );
    this.ustadzRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.ustadzRig.leftLeg.rotation.x, 0, 10, dt);
    this.ustadzRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.ustadzRig.rightLeg.rotation.x, 0, 10, dt);
    this.ustadzRig.leftArm.rotation.x = THREE.MathUtils.damp(this.ustadzRig.leftArm.rotation.x, -0.4, 8, dt);
    // Playful wagging ruler lecture animation
    this.ustadzRig.rightArm.rotation.x = -1.2 + Math.sin(t * 10.5) * 0.42;

    // Dramatic comedic front/3/4 close-up camera framing both characters
    const camTargetX = this.caughtBaseX - 0.1;
    const orbitOffset = Math.sin(t * 0.9) * 0.5;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camTargetX + orbitOffset, 4.2, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 2.35, 4.2, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, -4.45, 4.0, dt);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 48, 4.5, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(camTargetX, 1.35, 0.1);

    this.updateParticles(dt);

    if (t >= this.caughtDuration) {
      this.completeCaughtScene();
    }
  }

  private completeCaughtScene(): void {
    this.phase = 'gameover';
    soundEngine.playGameOver();
    const totalScore = Math.floor(this.distance * 1.5 + this.bonusScore);
    const totalDist = Math.floor(this.distance);
    this.emitHud();
    this.callbacks.onGameOver({
      score: totalScore,
      distance: totalDist,
      coinsCollected: this.coinsRun,
      jumpsAndSlides: this.jumpsAndSlides,
      powerUpsUsed: this.powerUpsUsed,
      nightMode: this.nightMode,
      usedCustomHero: this.customization.avatarKind === 'custom' && Boolean(this.customHeroTex),
      caughtReason: this.caughtReason,
      isNewBest: false,
      newlyUnlockedAchievements: [],
      stageReached: this.currentStageNumber,
    });
  }

  private scrollChunks(deltaZ: number): void {
    this.scrollDist += deltaZ;
    let minZ = Infinity;
    for (let i = 0; i < this.chunks.length; i++) {
      if (this.chunks[i].z < minZ) minZ = this.chunks[i].z;
    }
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      chunk.z += deltaZ;
      if (chunk.z > 28) {
        chunk.z = minZ - CHUNK_LENGTH;
        minZ = chunk.z;
      }
      chunk.group.position.z = chunk.z;
    }
    this.updateChunkCurves();
  }

  private animateCharacterRun(dt: number, rate: number, sliding: boolean): void {
    const cycle = this.animTime * 11.5 * rate;
    const bg = this.playerRig.bodyGroup;
    const vr = this.vehicleRig;
    const riding = this.equippedVehicle !== 'foot' && vr.group.visible;
    const seatLift = riding
      ? vr.isHover
        ? vr.seatY + Math.sin(this.animTime * 6.5) * 0.1
        : vr.seatY + (vr.id === 'horse' ? Math.abs(Math.sin(cycle * 0.85)) * 0.12 : 0)
      : 0;

    if (sliding) {
      bg.scale.y = THREE.MathUtils.damp(bg.scale.y, 0.48, 18, dt);
      bg.scale.x = THREE.MathUtils.damp(bg.scale.x, 1.18, 18, dt);
      bg.position.y = THREE.MathUtils.damp(bg.position.y, seatLift * 0.6, 18, dt);
      bg.rotation.x = THREE.MathUtils.damp(bg.rotation.x, -0.45, 16, dt);
    } else if (!this.isGrounded) {
      bg.scale.y = THREE.MathUtils.damp(bg.scale.y, 1.06, 12, dt);
      bg.scale.x = THREE.MathUtils.damp(bg.scale.x, 0.96, 12, dt);
      bg.position.y = THREE.MathUtils.damp(bg.position.y, seatLift, 12, dt);
      bg.rotation.x = THREE.MathUtils.damp(bg.rotation.x, vr.isHover ? 0.24 : -0.14, 10, dt);
    } else {
      bg.scale.y = THREE.MathUtils.damp(bg.scale.y, 1, 16, dt);
      bg.scale.x = THREE.MathUtils.damp(bg.scale.x, 1, 16, dt);
      bg.position.y = riding ? seatLift : Math.abs(Math.sin(cycle)) * 0.14;
      bg.rotation.x = THREE.MathUtils.damp(
        bg.rotation.x,
        vr.id === 'rocket' ? 0.26 : vr.id === 'motorcycle' ? 0.18 : 0.09,
        10,
        dt,
      );
    }

    if (this.playerRig.isCustomSprite && this.playerRig.spritePivot) {
      this.playerRig.spritePivot.rotation.z = Math.sin(cycle) * 0.07;
      this.playerRig.leftLeg.position.z = Math.sin(cycle) * 0.25;
      this.playerRig.rightLeg.position.z = -Math.sin(cycle) * 0.25;
    } else if (riding && vr.id !== 'rocket') {
      const pedalSwing = vr.id === 'bicycle' ? Math.sin(cycle * 0.9) * 0.45 : 0;
      this.playerRig.leftLeg.rotation.x = 0.55 + pedalSwing;
      this.playerRig.rightLeg.rotation.x = 0.55 - pedalSwing;
      this.playerRig.leftArm.rotation.x = -0.82;
      this.playerRig.rightArm.rotation.x = -0.82;
    } else {
      const swing = this.isGrounded && !sliding && !vr.isHover ? Math.sin(cycle) * 0.75 : 0.25;
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = -swing * 0.85;
      this.playerRig.rightArm.rotation.x = swing * 0.85;
    }

    // Animate vehicle moving parts
    if (riding) {
      for (let w = 0; w < vr.wheels.length; w++) {
        vr.wheels[w].rotation.x -= dt * 11 * rate;
      }
      if (vr.legs.length === 4) {
        const gCycle = this.animTime * 9.5 * rate;
        vr.legs[0].rotation.x = Math.sin(gCycle) * 0.65;
        vr.legs[1].rotation.x = Math.sin(gCycle + 0.8) * 0.65;
        vr.legs[2].rotation.x = Math.sin(gCycle + Math.PI) * 0.65;
        vr.legs[3].rotation.x = Math.sin(gCycle + Math.PI + 0.8) * 0.65;
      }
      if (vr.tail) {
        vr.tail.rotation.x = 0.2 + Math.sin(this.animTime * 11) * 0.28;
        vr.tail.rotation.z = Math.sin(this.animTime * 6.5) * 0.16;
      }
      for (let f = 0; f < vr.flames.length; f++) {
        const flicker = 0.82 + Math.sin(this.animTime * 42 + f * 2.1) * 0.28;
        vr.flames[f].scale.set(1, flicker * (this.isGrounded ? 1.0 : 1.35), 1);
      }
    }
  }

  private animateUstadzRun(rate: number): void {
    const cycle = this.animTime * 10.6 * rate;
    this.ustadzRig.bodyGroup.position.y = Math.abs(Math.sin(cycle)) * 0.12;
    this.ustadzRig.bodyGroup.rotation.x = 0.14;
    const swing = Math.sin(cycle) * 0.7;
    this.ustadzRig.leftLeg.rotation.x = swing;
    this.ustadzRig.rightLeg.rotation.x = -swing;
    this.ustadzRig.leftArm.rotation.x = -swing * 0.75;
    // Right arm waves pointer ruler playfully
    this.ustadzRig.rightArm.rotation.x = -0.65 + Math.sin(cycle * 1.1) * 0.35;
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 9.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 4;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, p.life / p.maxLife);
    }
  }

  private emitHud(): void {
    const score = Math.floor(this.distance * 1.5 + this.bonusScore);
    const st = getStageStatus(this.distance);
    this.callbacks.onHudUpdate({
      phase: this.phase,
      score,
      distance: Math.floor(this.distance),
      coinsRun: this.coinsRun,
      speedMultiplier: Number((this.currentSpeed / BASE_SPEED).toFixed(1)),
      ustadzDanger: this.ustadzDanger,
      shieldActive: this.shieldActive,
      boostTimer: this.boostTimer,
      magnetTimer: this.magnetTimer,
      stumbleFlash: this.stumbleFlashTimer > 0,
      nightMode: this.nightMode,
      showHint: this.hintVisible && this.phase === 'playing',
      introBeat: this.introBeat,
      stageNumber: st.stageNumber,
      stageIndex: st.stageIndex,
      stageName: st.stage.name,
      stageProgress: st.stageProgress,
      stageTargetDist: st.stageTargetDist,
      stageCurrentDist: st.stageCurrentDist,
      vehicleId: this.equippedVehicle,
      vehicleLevel: this.vehicleLevel,
    });
  }

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      this.triggerAction('left');
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      this.triggerAction('right');
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
      e.preventDefault();
      if (this.phase === 'playing') this.triggerAction('jump');
      else if (this.phase === 'intro') this.skipIntroScene();
      else if (this.phase === 'caught') this.skipCaughtScene();
    } else if (e.code === 'Enter') {
      if (this.phase === 'intro') this.skipIntroScene();
      else if (this.phase === 'caught') this.skipCaughtScene();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      this.triggerAction('slide');
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') this.pause();
      else if (this.phase === 'paused') this.resume();
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.callbacks.onFirstGesture?.();
    soundEngine.unlock();
    if (this.phase === 'intro') {
      this.skipIntroScene();
      return;
    }
    if (this.phase === 'caught') {
      this.skipCaughtScene();
      return;
    }
    if (this.phase !== 'playing') return;
    this.pointerDown = true;
    this.pointerHandled = false;
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.pointerDown || this.pointerHandled || this.phase !== 'playing') return;
    const dx = e.clientX - this.pointerStartX;
    const dy = e.clientY - this.pointerStartY;
    const threshold = 26;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    this.pointerHandled = true;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.triggerAction(dx > 0 ? 'right' : 'left');
    } else {
      this.triggerAction(dy < 0 ? 'jump' : 'slide');
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.pointerDown && !this.pointerHandled && this.phase === 'playing') {
      // Single-touch tap fallback: tap left/right third to dodge, middle to jump!
      const rect = this.renderer.domElement.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      if (relX < 0.34) this.triggerAction('left');
      else if (relX > 0.66) this.triggerAction('right');
      else this.triggerAction('jump');
    }
    this.pointerDown = false;
    this.pointerHandled = false;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleContextRestored = (): void => {
    this.renderer.setSize(
      Math.max(1, this.container.clientWidth),
      Math.max(1, this.container.clientHeight),
    );
  };

  public dispose(): void {
    this.disposed = true;
    if (this.isTimeoutId) {
      window.clearTimeout(this.frameId);
    } else {
      window.cancelAnimationFrame(this.frameId);
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointermove', this.handlePointerMove);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('pointercancel', this.handlePointerUp);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.trackTexDays.forEach((t) => t.dispose());
    this.trackTexNights.forEach((t) => t.dispose());
    this.trackBumpTexs.forEach((t) => t.dispose());
    this.trackRoughTexs.forEach((t) => t.dispose());
    this.wallTexDays.forEach((t) => t.dispose());
    this.wallTexNights.forEach((t) => t.dispose());
    this.buildingFacadeDays.forEach((t) => t.dispose());
    this.buildingFacadeNights.forEach((t) => t.dispose());
    this.buildingRoofTexs.forEach((t) => t.dispose());
    this.buildingMats.forEach((bm) => {
      bm.facadeMat.dispose();
      bm.sideWallMat.dispose();
      bm.roofMat.dispose();
      bm.trimMat.dispose();
      bm.windowGlowMat.dispose();
    });
    this.skyDayTex.dispose();
    this.skyNightTex.dispose();
    this.lanternHaloMat.dispose();
    this.shadowTex.dispose();
    this.customHeroTex?.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
