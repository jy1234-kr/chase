import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import {
  buildCharacterMesh,
  buildHelicopterMesh,
  buildRoadblockMesh,
  buildShieldBubble,
  buildSpikeStripMesh,
  buildSupplyChopperMesh,
  buildSupplyCrateMesh,
  buildVehicleMesh,
  buildZombieMesh,
  CharacterMeshBundle,
  HelicopterBundle,
  SupplyCrateBundle,
  VehicleMeshBundle,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  ActivePowerUp,
  CHARACTERS,
  CharacterSpec,
  GameMode,
  GamePlayMode,
  getCharacterById,
  getVehicleById,
  HudCallout,
  HudSnapshot,
  LandmarkKind,
  Language,
  loadSaveData,
  MissionKind,
  MissionSnapshot,
  MissionToast,
  persistSaveData,
  PowerUpKind,
  RadarBlip,
  SaveData,
  VEHICLES,
  VehicleRarity,
  VehicleShape,
  VehicleSpec,
} from './types';
import { CHUNK_SIZE, EndlessWorld, LANDMARKS, ZOMBIE_ZONE_DEF } from './world';

type PoliceKind = 'patrol' | 'interceptor' | 'swat' | 'fbi' | 'humvee' | 'tank' | 'alien';

interface PoliceUnit {
  id: number;
  kind: PoliceKind;
  bundle: VehicleMeshBundle;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  halfW: number;
  halfL: number;
  speedLimit: number;
  fireCooldown: number;
  alive: boolean;
  sirenPhase: number;
  nearMissCooldown: number;
}

interface CivilianCar {
  id: number;
  name: string;
  shape: VehicleShape;
  bodyColor: string;
  bundle: VehicleMeshBundle;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  spinVel: number;
  knocked: boolean;
  speed: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  hijackable: boolean;
  alive: boolean;
  nearMissCooldown: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  gravity: number;
  scale0: number;
}

interface ShellStrike {
  x: number;
  z: number;
  timer: number;
  duration: number;
  radius: number;
  ring: THREE.Mesh;
  fill: THREE.Mesh;
  shell: THREE.Mesh;
}

interface HazardItem {
  kind: 'roadblock' | 'spikes';
  mesh: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  halfW: number;
  halfL: number;
  alive: boolean;
}

interface SpecialParkedCar {
  id: string;
  spec: VehicleSpec;
  bundle: VehicleMeshBundle;
  beacon: THREE.Mesh;
  pillar: THREE.Mesh;
  x: number;
  z: number;
  yaw: number;
  alive: boolean;
}

interface ZombieEntity {
  bundle: CharacterMeshBundle;
  x: number;
  z: number;
  yaw: number;
  phase: number;
  big: boolean;
  alive: boolean;
}

export interface VirtualInputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  drift: boolean;
  nitro: boolean;
}

const _particleGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
const _skidGeo = new THREE.PlaneGeometry(0.44, 1.35);
_skidGeo.rotateX(-Math.PI / 2);
const _skidMat = new THREE.MeshBasicMaterial({
  color: 0x0f172a,
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
});

const _tmpVec = new THREE.Vector3();

const WANTED_THRESHOLDS = [0, 240, 580, 1050, 1650, 2400, 3300, 4400, 5800, 7600]; // Lv.1..10 (Lv.10 = Alien Invasion)
const POWERUP_LIST: PowerUpKind[] = ['shield', 'turbo', 'magnet', 'emp'];
const CIVILIAN_COLORS = ['#F8FAFC', '#EAB308', '#14B8A6', '#F43F5E', '#A855F7', '#64748B', '#FB923C'];
const CIVILIAN_SHAPES: VehicleShape[] = ['sedan', 'coupe', 'pickup', 'van'];

interface SupplyDropEntity {
  bundle: SupplyCrateBundle;
  x: number;
  y: number;
  z: number;
  landed: boolean;
  life: number;
  alive: boolean;
}

interface MissionPoolItem {
  kind: MissionKind;
  goal: number;
  rewardCash: number;
  landmark?: LandmarkKind;
}

const MISSION_POOL: MissionPoolItem[] = [
  { kind: 'smash_props', goal: 12, rewardCash: 60 },
  { kind: 'collect_cash', goal: 5, rewardCash: 65 },
  { kind: 'wreck_cops', goal: 2, rewardCash: 90 },
  { kind: 'jump_ramps', goal: 2, rewardCash: 75 },
  { kind: 'visit_landmark', goal: 1, rewardCash: 80, landmark: 'bank' },
  { kind: 'reach_wanted', goal: 3, rewardCash: 85 },
  { kind: 'hijack_cars', goal: 1, rewardCash: 95 },
  { kind: 'visit_landmark', goal: 1, rewardCash: 95, landmark: 'airport' },
  { kind: 'wreck_cops', goal: 4, rewardCash: 120 },
  { kind: 'visit_landmark', goal: 1, rewardCash: 120, landmark: 'army' },
  { kind: 'reach_wanted', goal: 5, rewardCash: 140 },
  { kind: 'visit_landmark', goal: 1, rewardCash: 160, landmark: 'alien' },
];

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onSaveUpdate: (save: SaveData) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private world: EndlessWorld;
  private audio = new GameAudio();

  private save: SaveData;
  private mode: GameMode = 'menu';
  private playMode: GamePlayMode = 'classic';

  // Player state
  private activeSpec: VehicleSpec;
  private playerBundle: VehicleMeshBundle;
  private characterBundle: CharacterMeshBundle;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private playerVy = 0;
  private playerVx = 0;
  private playerVz = 0;
  private playerYaw = 0;
  private playerSteer = 0;
  private playerHp = 100;
  private playerMaxHp = 100;
  private charHp = 100;
  private charMaxHp = 100;
  private playerNitro = 100;
  private onFoot = false;
  private carOnFire = false;
  private fireTimer = 0;
  private tirePoppedTimer = 0;
  private walkAnimPhase = 0;
  private lastGroundRoll = 0;
  private lastGroundPitch = 0;
  private waterTimer = 0;
  private isSwimming = false;
  private abandonedCar: { bundle: VehicleMeshBundle; x: number; z: number; yaw: number; spec: VehicleSpec; hp: number } | null = null;
  private shieldBubble: THREE.Mesh;
  private empRing: THREE.Mesh;
  private empRingTimer = 0;
  private skyColorNormal = new THREE.Color(0x9bd3f4);
  private skyColorAlien = new THREE.Color(0x1f3a37);
  private currentSkyColor = new THREE.Color(0x9bd3f4);

  // Supply helicopter & parachuting power-up crates
  private supplyChopper: { group: THREE.Group; mainRotor: THREE.Object3D; tailRotor: THREE.Object3D };
  private supplyChopperActive = false;
  private supplyChopperX = 0;
  private supplyChopperZ = 0;
  private supplyChopperDirX = 1;
  private supplyChopperDirZ = 0;
  private supplyDroppedThisPass = false;
  private supplyTimer = 18;
  private supplyDrops: SupplyDropEntity[] = [];
  private activePowerUp: ActivePowerUp | null = null;

  // Missions & waypoint navigation
  private mission: MissionSnapshot | null = null;
  private missionToast: MissionToast | null = null;
  private missionToastTimer = 0;
  private missionIndex = 0;
  private waypointLandmark: LandmarkKind | null = null;

  // Chase & landmark entities
  private cops: PoliceUnit[] = [];
  private civilians: CivilianCar[] = [];
  private specialCars: SpecialParkedCar[] = [];
  private zombies: ZombieEntity[] = [];
  private hazards: HazardItem[] = [];
  private particles: Particle[] = [];
  private particleMats = new Map<number, THREE.MeshBasicMaterial>();
  private smokeMats = new Map<number, THREE.MeshBasicMaterial>();
  private skids: { mesh: THREE.Mesh; life: number }[] = [];
  private shells: ShellStrike[] = [];
  private heliBundle: HelicopterBundle;
  private heliActive = false;
  private heliX = 0;
  private heliZ = 0;
  private heliAngle = 0;

  // Royale shrinking safe zone
  private royaleRingMesh: THREE.Mesh;
  private royaleFloorRing: THREE.Mesh;
  private royaleRadius = 155;
  private royaleCenterX = 0;
  private royaleCenterZ = 0;
  private royaleOutsideTimer = 0;
  private royaleWarning = false;

  // Score & progression
  private score = 0;
  private heatScore = 0;
  private cashEarned = 0;
  private distance = 0;
  private elapsed = 0;
  private wantedStars = 1;
  private combo = 0;
  private comboTimer = 0;
  private copsWrecked = 0;
  private bustedProgress = 0;
  private bustedReason = '';

  // Camera & juice
  private camX = 0;
  private camY = 26;
  private camZ = 24;
  private camTargetX = 0;
  private camTargetZ = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private hitFlash = 0;
  private boostFlash = 0;
  private driftCharge = 0;
  private driftTier: 0 | 1 | 2 = 0;
  private driftBoostTimer = 0;
  private driftBoostPower = 0;
  private airTime = 0;
  private lastNitroActive = false;
  private prevWantedStars = 1;
  private callouts: { id: number; text: string; color: string; ttl: number }[] = [];
  private nextCalloutId = 1;
  private guideArrowGroup: THREE.Group;
  private spawnTimer = 0;
  private civSpawnTimer = 0;
  private hazardSpawnTimer = 0;
  private hudEmitTimer = 0;
  private smokeTimer = 0;
  private nextEntityId = 1;
  private demoYaw = 0;
  private lastTime = 0;
  private frameId = 0;
  private disposed = false;

  // Input
  private keys = new Set<string>();
  private virtualInput: VirtualInputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    drift: false,
    nitro: false,
  };

  // Can-hijack cache
  private nearestHijack: { kind: 'civilian' | 'cop' | 'special' | 'abandoned'; ref?: CivilianCar | PoliceUnit | SpecialParkedCar; dist: number; name: string } | null = null;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onSaveUpdate: (save: SaveData) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onSaveUpdate = onSaveUpdate;
    this.save = loadSaveData();
    this.playMode = this.save.lastGameMode;
    this.audio.setMuted(this.save.muted);
    this.activeSpec = getVehicleById(this.save.selectedVehicleId);

    // Detect software WebGL strictly for rendering cost / loop pacing
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    // Scene, vibrant daylight sky & horizon-matched fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bd3f4);
    this.scene.fog = new THREE.Fog(0x9bd3f4, 72, 165);

    // Studio environment reflection map for metallic trims & glass
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera (iconic Smashy Road 3/4 isometric perspective)
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(44, w / Math.max(1, h), 0.5, 280);

    // Balanced outdoor daylight rig (warm sun + cool sky/ground fill + soft rim)
    const hemi = new THREE.HemisphereLight(0xcfe9ff, 0x6b705c, 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sun.position.set(38, 62, 26);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 160;
    const d = 52;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sunLight = sun;

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.45);
    rim.position.set(-40, 28, -32);
    this.scene.add(rim);

    // Procedural textures & infinite world
    this.textures = createProceduralTextures(this.renderer);
    this.world = new EndlessWorld(this.scene, this.textures);
    this.world.update(0, 0);

    // Player vehicle & on-foot character
    this.playerBundle = buildVehicleMesh(
      this.activeSpec.shape,
      this.activeSpec.bodyColor,
      this.activeSpec.accentColor,
      this.textures.contactShadow,
      this.activeSpec.isPoliceStyle,
    );
    this.scene.add(this.playerBundle.group);

    this.characterBundle = buildCharacterMesh(getCharacterById(this.save.selectedCharId));
    this.characterBundle.group.visible = false;
    this.scene.add(this.characterBundle.group);

    // Royale mode shrinking hazard ring
    this.royaleRingMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 22, 48, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xec4899,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.royaleRingMesh.visible = false;
    this.scene.add(this.royaleRingMesh);

    this.royaleFloorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.985, 1, 48),
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.royaleFloorRing.rotation.x = -Math.PI / 2;
    this.royaleFloorRing.position.y = 0.14;
    this.royaleFloorRing.visible = false;
    this.scene.add(this.royaleFloorRing);

    // Tactical helicopter (hidden until Lv.5)
    this.heliBundle = buildHelicopterMesh();
    this.heliBundle.group.visible = false;
    this.heliBundle.beam.visible = false;
    this.heliBundle.spotlightTarget.visible = false;
    this.scene.add(this.heliBundle.group);
    this.scene.add(this.heliBundle.beam);
    this.scene.add(this.heliBundle.spotlightTarget);

    // Supply drop chopper (flies over every ~28s)
    this.supplyChopper = buildSupplyChopperMesh();
    this.supplyChopper.group.visible = false;
    this.scene.add(this.supplyChopper.group);

    // Shield bubble & EMP pulse ring
    this.shieldBubble = buildShieldBubble();
    this.scene.add(this.shieldBubble);
    this.empRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.empRing.rotation.x = -Math.PI / 2;
    this.empRing.position.y = 0.28;
    this.empRing.visible = false;
    this.scene.add(this.empRing);

    // Ground waypoint/supply guide arrow orbiting player
    this.guideArrowGroup = new THREE.Group();
    const arrowShape = new THREE.ConeGeometry(0.62, 1.35, 3);
    arrowShape.rotateX(Math.PI / 2);
    const arrowMesh = new THREE.Mesh(
      arrowShape,
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.92, depthWrite: false }),
    );
    arrowMesh.position.set(0, 0.28, 3.9);
    this.guideArrowGroup.add(arrowMesh);
    this.guideArrowGroup.visible = false;
    this.scene.add(this.guideArrowGroup);

    // Pre-seed live background scene for the menu
    this.seedInitialEntities(true);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event bindings
    this.bindEvents();

    // Start main loop
    this.lastTime = performance.now();
    this.emitHud();
    this.tick();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  };

  private handleContextRestored = (): void => {
    if (!this.disposed) {
      this.lastTime = performance.now();
      this.tick();
    }
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);

    if (code === 'KeyP' || code === 'Escape') {
      if (this.mode === 'playing') this.setPaused(true);
      else if (this.mode === 'paused') this.setPaused(false);
    } else if ((code === 'KeyF' || code === 'KeyE') && this.mode === 'playing') {
      this.toggleExitOrHijack();
    } else if (code === 'KeyQ' && this.mode === 'playing') {
      this.triggerEmpPulse();
    } else if (code === 'KeyM') {
      this.toggleMute();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public setVirtualInput(partial: Partial<VirtualInputState>): void {
    this.audio.unlock();
    this.virtualInput = { ...this.virtualInput, ...partial };
  }

  public setPlayMode(mode: GamePlayMode): void {
    this.playMode = mode;
    this.save = { ...this.save, lastGameMode: mode };
    persistSaveData(this.save);
    this.onSaveUpdate({ ...this.save });
    this.emitHud();
  }

  public setLanguage(language: Language): void {
    this.save = { ...this.save, language };
    persistSaveData(this.save);
    this.onSaveUpdate({ ...this.save });
    this.emitHud();
  }

  public startGame(overridePlayMode?: GamePlayMode): void {
    this.audio.unlock();
    if (overridePlayMode) {
      this.playMode = overridePlayMode;
      this.save = { ...this.save, lastGameMode: overridePlayMode };
      persistSaveData(this.save);
      this.onSaveUpdate({ ...this.save });
    }
    this.clearDynamicEntities();

    this.activeSpec = this.getUpgradedSpec(getVehicleById(this.save.selectedVehicleId));
    this.replacePlayerMesh(this.activeSpec);
    this.replaceCharacterMesh(getCharacterById(this.save.selectedCharId));

    this.world.reset();
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.playerVy = 0;
    this.playerVx = 0;
    this.playerVz = 0;
    this.playerYaw = 0;
    this.playerSteer = 0;
    this.playerHp = this.activeSpec.maxHp;
    this.playerMaxHp = this.activeSpec.maxHp;
    this.charHp = this.charMaxHp;
    this.playerNitro = 100;
    this.onFoot = false;
    this.carOnFire = false;
    this.fireTimer = 0;
    this.tirePoppedTimer = 0;
    this.waterTimer = 0;
    this.isSwimming = false;
    this.lastGroundRoll = 0;
    this.lastGroundPitch = 0;
    this.characterBundle.group.visible = false;
    this.playerBundle.group.visible = true;
    this.shieldBubble.visible = false;
    this.empRing.visible = false;
    this.empRingTimer = 0;
    this.activePowerUp = null;
    this.supplyTimer = 10;
    this.supplyChopperActive = false;
    this.supplyChopper.group.visible = false;
    this.driftCharge = 0;
    this.driftTier = 0;
    this.driftBoostTimer = 0;
    this.driftBoostPower = 0;
    this.airTime = 0;
    this.hitstopTimer = 0;
    this.hitFlash = 0;
    this.boostFlash = 0;
    this.prevWantedStars = 1;
    this.callouts = [];
    this.guideArrowGroup.visible = false;
    this.currentSkyColor.copy(this.skyColorNormal);
    this.scene.background = this.currentSkyColor;
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.copy(this.currentSkyColor);

    this.royaleRadius = 155;
    this.royaleCenterX = (Math.random() - 0.5) * 40;
    this.royaleCenterZ = (Math.random() - 0.5) * 40;
    this.royaleOutsideTimer = 0;
    this.royaleWarning = false;
    const isRoyale = this.playMode === 'royale';
    this.royaleRingMesh.visible = isRoyale;
    this.royaleFloorRing.visible = isRoyale;
    if (isRoyale) {
      this.royaleRingMesh.position.set(this.royaleCenterX, 11, this.royaleCenterZ);
      this.royaleRingMesh.scale.set(this.royaleRadius, 1, this.royaleRadius);
      this.royaleFloorRing.position.set(this.royaleCenterX, 0.14, this.royaleCenterZ);
      this.royaleFloorRing.scale.setScalar(this.royaleRadius);
    }

    this.score = 0;
    this.heatScore = 0;
    this.cashEarned = 0;
    this.distance = 0;
    this.elapsed = 0;
    this.wantedStars = 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.copsWrecked = 0;
    this.bustedProgress = 0;
    this.bustedReason = '';
    this.shakeIntensity = 0;
    this.heliActive = false;
    this.heliBundle.group.visible = false;
    this.heliBundle.beam.visible = false;
    this.heliBundle.spotlightTarget.visible = false;
    this.missionToast = null;
    this.missionToastTimer = 0;
    this.missionIndex = this.save.missionsCompleted;
    this.assignNextMission();

    this.camX = 0;
    this.camY = 26;
    this.camZ = 24;
    this.camTargetX = 0;
    this.camTargetZ = 0;

    this.seedInitialEntities(false);
    this.mode = 'playing';
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.mode === 'playing' && paused) {
      this.mode = 'paused';
      this.emitHud();
    } else if (this.mode === 'paused' && !paused) {
      this.mode = 'playing';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public returnToMenu(): void {
    this.mode = 'menu';
    this.clearDynamicEntities();
    this.onFoot = false;
    this.carOnFire = false;
    this.fireTimer = 0;
    this.waterTimer = 0;
    this.royaleWarning = false;
    this.royaleRingMesh.visible = false;
    this.royaleFloorRing.visible = false;
    this.heliActive = false;
    this.heliBundle.group.visible = false;
    this.heliBundle.beam.visible = false;
    this.heliBundle.spotlightTarget.visible = false;
    this.characterBundle.group.visible = false;
    this.activeSpec = getVehicleById(this.save.selectedVehicleId);
    this.replacePlayerMesh(this.activeSpec);
    this.playerBundle.group.visible = true;
    this.playerBundle.bodyPivot.rotation.set(0, 0, 0);
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.playerVx = 0;
    this.playerVz = 0;
    this.world.update(0, 0);
    this.seedInitialEntities(true);
    this.audio.updateContinuous({
      active: false,
      speedRatio: 0,
      drifting: false,
      nitroActive: false,
      onFoot: false,
      nearestCopDist: 999,
      hasHelicopter: false,
      dt: 0.016,
    });
    this.emitHud();
  }

  public selectVehicle(vehicleId: string): void {
    if (!this.save.unlockedIds.includes(vehicleId)) return;
    this.save = { ...this.save, selectedVehicleId: vehicleId };
    persistSaveData(this.save);
    this.activeSpec = getVehicleById(vehicleId);
    this.replacePlayerMesh(this.activeSpec);
    this.onSaveUpdate({ ...this.save });
    this.emitHud();
  }

  public selectCharacter(charId: string): void {
    if (!this.save.unlockedCharIds.includes(charId)) return;
    this.save = { ...this.save, selectedCharId: charId };
    persistSaveData(this.save);
    this.replaceCharacterMesh(getCharacterById(charId));
    this.onSaveUpdate({ ...this.save });
    this.emitHud();
  }

  public setWaypoint(landmark: LandmarkKind | null): void {
    this.waypointLandmark = landmark;
    this.emitHud();
  }

  public triggerEmpPulse(): void {
    if (this.mode !== 'playing') return;
    if (!this.activePowerUp || this.activePowerUp.kind !== 'emp') return;

    const radius = this.activePowerUp.level === 2 ? 40 : 28;
    this.activePowerUp = null;
    this.empRingTimer = 0.65;
    this.empRing.visible = true;
    this.empRing.position.set(this.playerX, 0.28, this.playerZ);
    this.empRing.scale.setScalar(1);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.75);
    this.audio.playExplosion();
    this.spawnBurst(this.playerX, 1.4, this.playerZ, 0x38bdf8, 22);

    let wrecked = 0;
    for (const c of this.cops) {
      if (!c.alive) continue;
      const dist = Math.hypot(c.x - this.playerX, c.z - this.playerZ);
      if (dist <= radius) {
        this.wreckCop(c, 'emp', false);
        wrecked += 1;
      }
    }
    this.cops = this.cops.filter((c) => c.alive);
    if (wrecked > 0) {
      this.pushCallout(`${this.save.language === 'en' ? 'EMP BLAST!' : 'EMP 방출!'} ×${wrecked}`, '#38BDF8');
    }
    this.boostFlash = Math.max(this.boostFlash, 0.75);

    // Clear incoming shells & nearby hazards
    for (const s of this.shells) {
      this.scene.remove(s.ring);
      this.scene.remove(s.fill);
      this.scene.remove(s.shell);
    }
    this.shells = [];
    for (const h of this.hazards) {
      if (h.alive && Math.hypot(h.x - this.playerX, h.z - this.playerZ) <= radius) {
        h.alive = false;
        this.scene.remove(h.mesh);
      }
    }
    this.emitHud();
  }

  private assignNextMission(): void {
    const def = MISSION_POOL[this.missionIndex % MISSION_POOL.length];
    this.mission = {
      kind: def.kind,
      progress: def.kind === 'reach_wanted' ? Math.min(def.goal, this.wantedStars) : 0,
      goal: def.goal,
      rewardCash: def.rewardCash,
      landmark: def.landmark,
    };
    if (def.landmark) {
      this.waypointLandmark = def.landmark;
    }
    if (this.mission.kind === 'reach_wanted' && this.wantedStars >= this.mission.goal) {
      this.completeCurrentMission();
    }
  }

  private advanceMission(kind: MissionKind, amount: number): void {
    if (!this.mission || this.mission.kind !== kind) return;
    if (kind === 'reach_wanted') {
      this.mission.progress = Math.min(this.mission.goal, Math.max(this.mission.progress, amount));
    } else {
      this.mission.progress = Math.min(this.mission.goal, this.mission.progress + amount);
    }
    if (this.mission.progress >= this.mission.goal) {
      this.completeCurrentMission();
    }
  }

  private completeCurrentMission(): void {
    if (!this.mission) return;
    const finished = this.mission;
    this.cashEarned += finished.rewardCash;
    this.save = {
      ...this.save,
      totalCash: this.save.totalCash + finished.rewardCash,
      missionsCompleted: this.save.missionsCompleted + 1,
    };
    persistSaveData(this.save);
    this.onSaveUpdate({ ...this.save });
    this.addScore(200);
    this.audio.playRepair();
    this.missionToast = { kind: finished.kind, rewardCash: finished.rewardCash };
    this.missionToastTimer = 3.2;
    this.missionIndex += 1;
    if (finished.landmark && this.waypointLandmark === finished.landmark) {
      this.waypointLandmark = null;
    }
    this.assignNextMission();
  }

  public getUpgradedSpec(base: VehicleSpec): VehicleSpec {
    const lv = this.save.vehicleLevels[base.id] ?? 1;
    if (lv <= 1) return base;
    const bonus = lv - 1;
    return {
      ...base,
      maxSpeed: base.maxSpeed * (1 + bonus * 0.045),
      accel: base.accel * (1 + bonus * 0.055),
      handling: base.handling * (1 + bonus * 0.04),
      maxHp: Math.round(base.maxHp * (1 + bonus * 0.1)),
      nitroPower: base.nitroPower + bonus * 0.03,
      stats: {
        speed: Math.min(100, base.stats.speed + bonus * 4),
        handling: Math.min(100, base.stats.handling + bonus * 4),
        armor: Math.min(100, base.stats.armor + bonus * 5),
        nitro: Math.min(100, base.stats.nitro + bonus * 4),
      },
    };
  }

  public upgradeVehicle(vehicleId: string): boolean {
    if (!this.save.unlockedIds.includes(vehicleId)) return false;
    const base = getVehicleById(vehicleId);
    const currentLv = this.save.vehicleLevels[vehicleId] ?? 1;
    if (currentLv >= 5) return false;
    const kits = this.save.upgradeKits[base.rarity] ?? 0;
    const CASH_COST = 120;
    if (kits > 0) {
      this.save = {
        ...this.save,
        upgradeKits: { ...this.save.upgradeKits, [base.rarity]: kits - 1 },
        vehicleLevels: { ...this.save.vehicleLevels, [vehicleId]: currentLv + 1 },
      };
    } else if (this.save.totalCash >= CASH_COST) {
      this.save = {
        ...this.save,
        totalCash: this.save.totalCash - CASH_COST,
        vehicleLevels: { ...this.save.vehicleLevels, [vehicleId]: currentLv + 1 },
      };
    } else {
      return false;
    }
    if (this.save.selectedVehicleId === vehicleId) {
      this.activeSpec = this.getUpgradedSpec(base);
    }
    persistSaveData(this.save);
    this.onSaveUpdate({ ...this.save });
    this.audio.playUnlockSpin();
    this.emitHud();
    return true;
  }

  public spinUnlockVehicle(): { unlocked: VehicleSpec | null; duplicateCash: number; receivedKit?: VehicleRarity } {
    this.audio.unlock();
    const COST = 100;
    if (this.save.totalCash < COST) return { unlocked: null, duplicateCash: 0 };

    const nextCash = this.save.totalCash - COST;
    const locked = VEHICLES.map((v) => v.id).filter((id) => !this.save.unlockedIds.includes(id));

    let picked: VehicleSpec;
    let duplicateCash = 0;
    let receivedKit: VehicleRarity | undefined;
    if (locked.length > 0 && Math.random() < 0.78) {
      const id = locked[Math.floor(Math.random() * locked.length)];
      picked = getVehicleById(id);
      this.save = {
        ...this.save,
        totalCash: nextCash,
        unlockedIds: [...this.save.unlockedIds, picked.id],
        vehicleLevels: { ...this.save.vehicleLevels, [picked.id]: 1 },
        selectedVehicleId: picked.id,
      };
      this.activeSpec = picked;
      this.replacePlayerMesh(picked);
    } else {
      // Namu Wiki SRW2 mechanic: duplicates grant an Upgrade Kit of the same rarity!
      duplicateCash = 25;
      picked = getVehicleById(this.save.unlockedIds[Math.floor(Math.random() * this.save.unlockedIds.length)]);
      receivedKit = picked.rarity;
      const curKits = this.save.upgradeKits[receivedKit] ?? 0;
      this.save = {
        ...this.save,
        totalCash: nextCash + duplicateCash,
        upgradeKits: { ...this.save.upgradeKits, [receivedKit]: curKits + 1 },
      };
    }

    persistSaveData(this.save);
    this.onSaveUpdate({ ...this.save });
    this.audio.playUnlockSpin();
    this.emitHud();
    return { unlocked: picked, duplicateCash, receivedKit };
  }

  public spinUnlockCharacter(): { unlocked: CharacterSpec | null; duplicateCash: number } {
    this.audio.unlock();
    const COST = 100;
    if (this.save.totalCash < COST) return { unlocked: null, duplicateCash: 0 };

    const nextCash = this.save.totalCash - COST;
    const locked = CHARACTERS.map((c) => c.id).filter((id) => !this.save.unlockedCharIds.includes(id));

    let picked: CharacterSpec;
    let duplicateCash = 0;
    if (locked.length > 0 && Math.random() < 0.82) {
      const id = locked[Math.floor(Math.random() * locked.length)];
      picked = getCharacterById(id);
      this.save = {
        ...this.save,
        totalCash: nextCash,
        unlockedCharIds: [...this.save.unlockedCharIds, picked.id],
        selectedCharId: picked.id,
      };
      this.replaceCharacterMesh(picked);
    } else {
      duplicateCash = 55;
      picked = getCharacterById(this.save.unlockedCharIds[Math.floor(Math.random() * this.save.unlockedCharIds.length)]);
      this.save = { ...this.save, totalCash: nextCash + duplicateCash };
    }

    persistSaveData(this.save);
    this.onSaveUpdate({ ...this.save });
    this.audio.playUnlockSpin();
    this.emitHud();
    return { unlocked: picked, duplicateCash };
  }

  public toggleMute(): void {
    const muted = !this.save.muted;
    this.audio.setMuted(muted);
    this.save = { ...this.save, muted };
    persistSaveData(this.save);
    this.onSaveUpdate({ ...this.save });
    this.emitHud();
  }

  public toggleExitOrHijack(): void {
    if (this.mode !== 'playing') return;
    this.audio.unlock();

    if (!this.onFoot) {
      // Bail out of vehicle!
      if (this.playerY > 1.8) return;
      this.onFoot = true;
      this.audio.playDoor();
      // Park abandoned car slightly beside player
      if (this.abandonedCar) {
        this.scene.remove(this.abandonedCar.bundle.group);
      }
      const leftX = -Math.cos(this.playerYaw) * 2.1;
      const leftZ = Math.sin(this.playerYaw) * 2.1;
      this.abandonedCar = {
        bundle: this.playerBundle,
        x: this.playerX,
        z: this.playerZ,
        yaw: this.playerYaw,
        spec: this.activeSpec,
        hp: this.playerHp,
      };
      this.playerBundle.bodyPivot.rotation.set(0, 0, 0);
      this.playerX += leftX;
      this.playerZ += leftZ;
      this.playerVx *= 0.25;
      this.playerVz *= 0.25;
      this.characterBundle.group.visible = true;
      this.characterBundle.group.position.set(this.playerX, 0, this.playerZ);
      this.characterBundle.group.rotation.y = this.playerYaw;
      this.carOnFire = false;
      this.addScore(15);
      this.emitHud();
      return;
    }

    // Try hijacking nearest vehicle (abandoned own car, special landmark car, civilian, or police!)
    if (this.nearestHijack) {
      this.audio.playDoor();
      const target = this.nearestHijack;
      if (target.kind === 'abandoned' && this.abandonedCar) {
        const ab = this.abandonedCar;
        this.abandonedCar = null;
        this.enterVehicle(ab.spec, ab.x, ab.z, ab.yaw, ab.spec.isPoliceStyle, ab.hp);
        this.scene.remove(ab.bundle.group);
      } else if (target.kind === 'special' && target.ref) {
        const sp = target.ref as SpecialParkedCar;
        sp.alive = false;
        this.scene.remove(sp.bundle.group);
        this.scene.remove(sp.beacon);
        this.scene.remove(sp.pillar);
        this.enterVehicle(sp.spec, sp.x, sp.z, sp.yaw, sp.spec.isPoliceStyle);
        if (!this.save.unlockedIds.includes(sp.spec.id)) {
          this.save = {
            ...this.save,
            unlockedIds: [...this.save.unlockedIds, sp.spec.id],
            vehicleLevels: { ...this.save.vehicleLevels, [sp.spec.id]: 1 },
          };
          persistSaveData(this.save);
          this.onSaveUpdate({ ...this.save });
          this.audio.playUnlockSpin();
        }
        this.addScore(250);
        this.bumpCombo();
        this.advanceMission('hijack_cars', 1);
      } else if (target.kind === 'civilian' && target.ref) {
        const civ = target.ref as CivilianCar;
        civ.alive = false;
        this.scene.remove(civ.bundle.group);
        const spec = this.specFromShape(civ.shape, civ.name, civ.bodyColor);
        this.enterVehicle(spec, civ.x, civ.z, civ.yaw);
        this.addScore(80);
        this.advanceMission('hijack_cars', 1);
      } else if (target.ref) {
        const cop = target.ref as PoliceUnit;
        cop.alive = false;
        this.scene.remove(cop.bundle.group);
        const spec =
          cop.kind === 'tank'
            ? getVehicleById('hover_tank')
            : cop.kind === 'alien'
              ? getVehicleById('alien_ufo')
              : cop.kind === 'swat' || cop.kind === 'humvee'
                ? getVehicleById('swat_rig')
                : getVehicleById('drift_coupe');
        this.enterVehicle(spec, cop.x, cop.z, cop.yaw, cop.kind);
        this.addScore(180);
        this.bumpCombo();
        this.advanceMission('hijack_cars', 1);
      }
      this.emitHud();
    }
  }

  private specFromShape(shape: VehicleShape, name: string, color: string): VehicleSpec {
    const base =
      shape === 'van'
        ? getVehicleById('armored_van')
        : shape === 'pickup'
          ? getVehicleById('ridge_pickup')
          : shape === 'coupe'
            ? getVehicleById('drift_coupe')
            : getVehicleById('starter_sedan');
    return { ...base, name, bodyColor: color };
  }

  private enterVehicle(
    spec: VehicleSpec,
    x: number,
    z: number,
    yaw: number,
    policeStyle?: PoliceKind,
    overrideHp?: number,
  ): void {
    if (this.abandonedCar) {
      this.scene.remove(this.abandonedCar.bundle.group);
      this.abandonedCar = null;
    }
    this.activeSpec = spec;
    this.scene.remove(this.playerBundle.group);
    this.playerBundle = buildVehicleMesh(
      spec.shape,
      spec.bodyColor,
      spec.accentColor,
      this.textures.contactShadow,
      policeStyle,
    );
    this.scene.add(this.playerBundle.group);
    this.playerX = x;
    this.playerZ = z;
    this.playerY = 0;
    this.playerVy = 0;
    this.playerYaw = yaw;
    this.playerVx = Math.sin(yaw) * 6;
    this.playerVz = Math.cos(yaw) * 6;
    this.playerHp = overrideHp !== undefined ? Math.max(1, Math.min(spec.maxHp, overrideHp)) : spec.maxHp;
    this.playerMaxHp = spec.maxHp;
    this.playerNitro = Math.min(100, this.playerNitro + 35);
    this.onFoot = false;
    this.carOnFire = false;
    this.fireTimer = 0;
    this.tirePoppedTimer = 0;
    this.bustedProgress = 0;
    this.characterBundle.group.visible = false;
    this.spawnBurst(x, 1.2, z, 0xfacc15, 10);
  }

  private replacePlayerMesh(spec: VehicleSpec): void {
    this.scene.remove(this.playerBundle.group);
    this.playerBundle = buildVehicleMesh(spec.shape, spec.bodyColor, spec.accentColor, this.textures.contactShadow, spec.isPoliceStyle);
    this.playerBundle.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerBundle.group.rotation.y = this.playerYaw;
    this.scene.add(this.playerBundle.group);
  }

  private replaceCharacterMesh(spec: CharacterSpec): void {
    const vis = this.characterBundle.group.visible;
    const pos = this.characterBundle.group.position.clone();
    const rot = this.characterBundle.group.rotation.y;
    this.scene.remove(this.characterBundle.group);
    this.characterBundle = buildCharacterMesh(spec);
    this.characterBundle.group.visible = vis;
    this.characterBundle.group.position.copy(pos);
    this.characterBundle.group.rotation.y = rot;
    this.scene.add(this.characterBundle.group);
  }

  private seedInitialEntities(forMenu: boolean): void {
    this.spawnPolice('patrol', forMenu ? 14 : -18, forMenu ? -22 : -30);
    this.spawnPolice('patrol', forMenu ? -18 : 22, forMenu ? -28 : -34);
    if (!forMenu) {
      this.spawnPolice('patrol', 4, -46);
    }
    for (let i = 0; i < (forMenu ? 6 : 8); i++) {
      this.spawnCivilian();
    }
    if (!forMenu) {
      this.spawnLandmarkSpecialsAndZombies();
    }
  }

  private spawnLandmarkSpecialsAndZombies(): void {
    for (const lm of LANDMARKS) {
      const spec = getVehicleById(lm.vehicleId);
      const sx = lm.worldX + lm.vehicleOffsetX;
      const sz = lm.worldZ + lm.vehicleOffsetZ;
      const bundle = buildVehicleMesh(spec.shape, spec.bodyColor, spec.accentColor, this.textures.contactShadow, spec.isPoliceStyle);
      bundle.group.position.set(sx, 0, sz);
      bundle.group.rotation.y = lm.kind === 'alien' ? 0 : Math.PI * 0.25;
      this.scene.add(bundle.group);

      const beacon = new THREE.Mesh(
        new THREE.RingGeometry(2.6, 3.25, 24),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(lm.radarColor),
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beacon.rotation.x = -Math.PI / 2;
      beacon.position.set(sx, 0.14, sz);
      this.scene.add(beacon);

      // Tall translucent sky beacon column so players spot rare landmark cars from afar
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 1.55, 22, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(lm.radarColor),
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      pillar.position.set(sx, 11, sz);
      this.scene.add(pillar);

      this.specialCars.push({ id: spec.id, spec, bundle, beacon, pillar, x: sx, z: sz, yaw: bundle.group.rotation.y, alive: true });
    }

    // Populate Zombie Containment Zone with wandering zombies + 1 giant boss zombie
    for (let i = 0; i < 7; i++) {
      const big = i === 0;
      const angle = (i / 7) * Math.PI * 2;
      const dist = big ? 4 : 7 + Math.random() * 8;
      const zx = ZOMBIE_ZONE_DEF.worldX + Math.cos(angle) * dist;
      const zz = ZOMBIE_ZONE_DEF.worldZ + Math.sin(angle) * dist;
      const bundle = buildZombieMesh(big);
      bundle.group.position.set(zx, 0, zz);
      this.scene.add(bundle.group);
      this.zombies.push({ bundle, x: zx, z: zz, yaw: Math.random() * Math.PI * 2, phase: Math.random() * 6, big, alive: true });
    }
  }

  private clearDynamicEntities(): void {
    this.cops.forEach((c) => this.scene.remove(c.bundle.group));
    this.cops = [];
    this.civilians.forEach((c) => this.scene.remove(c.bundle.group));
    this.civilians = [];
    this.specialCars.forEach((s) => {
      this.scene.remove(s.bundle.group);
      this.scene.remove(s.beacon);
      this.scene.remove(s.pillar);
    });
    this.specialCars = [];
    this.zombies.forEach((z) => this.scene.remove(z.bundle.group));
    this.zombies = [];
    this.hazards.forEach((h) => this.scene.remove(h.mesh));
    this.hazards = [];
    this.particles.forEach((p) => this.scene.remove(p.mesh));
    this.particles = [];
    this.skids.forEach((s) => this.scene.remove(s.mesh));
    this.skids = [];
    this.shells.forEach((s) => {
      this.scene.remove(s.ring);
      this.scene.remove(s.fill);
      this.scene.remove(s.shell);
    });
    this.shells = [];
    this.supplyDrops.forEach((d) => {
      this.scene.remove(d.bundle.group);
      this.scene.remove(d.bundle.beacon);
    });
    this.supplyDrops = [];
    this.supplyChopperActive = false;
    this.supplyChopper.group.visible = false;
    this.shieldBubble.visible = false;
    this.empRing.visible = false;
    if (this.abandonedCar) {
      this.scene.remove(this.abandonedCar.bundle.group);
      this.abandonedCar = null;
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (this.mode === 'menu') {
      this.updateMenuShowcase(dt);
    } else if (this.mode === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
        this.updateParticles(dt * 0.35);
      } else {
        this.updateGameplay(dt);
      }
    } else {
      // paused or busted — keep subtle particles & gentle camera settle
      this.updateParticles(dt);
      this.updateShells(dt, true);
      this.audio.updateContinuous({
        active: false,
        speedRatio: 0,
        drifting: false,
        nitroActive: false,
        onFoot: false,
        nearestCopDist: 999,
        hasHelicopter: false,
        dt,
      });
    }

    // Keep sunlight shadow frustum centered around player
    this.sunLight.position.set(this.playerX + 38, 62, this.playerZ + 26);
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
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
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateMenuShowcase(dt: number): void {
    this.demoYaw += dt * 0.28;
    const r = 24;
    this.playerX = Math.sin(this.demoYaw) * 14;
    this.playerZ = Math.cos(this.demoYaw) * 14;
    this.playerYaw = this.demoYaw + Math.PI / 2;
    this.playerBundle.group.position.set(this.playerX, 0, this.playerZ);
    this.playerBundle.group.rotation.y = this.playerYaw;
    for (const w of this.playerBundle.wheels) w.rotation.x += dt * 10;

    this.cops.forEach((c, i) => {
      const a = this.demoYaw - 0.55 - i * 0.32;
      c.x = Math.sin(a) * 14;
      c.z = Math.cos(a) * 14;
      c.yaw = a + Math.PI / 2;
      c.bundle.group.position.set(c.x, 0, c.z);
      c.bundle.group.rotation.y = c.yaw;
      c.sirenPhase += dt * 9;
      this.updateSirenLights(c.bundle, c.sirenPhase);
      for (const w of c.bundle.wheels) w.rotation.x += dt * 10;
    });

    this.world.animateLandmarks(performance.now() * 0.001, dt);
    this.updateCivilians(dt);

    // Sweeping showcase orbit camera
    const camAngle = this.demoYaw * 0.45 + 0.6;
    this.camera.position.set(
      this.playerX + Math.sin(camAngle) * r,
      19,
      this.playerZ + Math.cos(camAngle) * r,
    );
    this.camera.lookAt(this.playerX, 1.2, this.playerZ);
  }

  private updateGameplay(dt: number): void {
    this.elapsed += dt;
    this.world.update(this.playerX, this.playerZ);

    const steerInput =
      (this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.virtualInput.left ? 1 : 0) -
      (this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.virtualInput.right ? 1 : 0);
    const throttleInput =
      (this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.virtualInput.up ? 1 : 0) -
      (this.keys.has('ArrowDown') || this.keys.has('KeyS') || this.virtualInput.down ? 1 : 0);
    const driftHeld = this.keys.has('Space') || this.virtualInput.drift;
    const nitroHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualInput.nitro;

    let speed = 0;
    let isDrifting = false;
    let nitroActive = false;

    const inWater = this.world.isWaterAtWorld(this.playerX, this.playerZ);
    this.isSwimming = this.onFoot && inWater && this.playerY < 0.4;
    if (inWater && this.playerY < 0.4) {
      this.waterTimer += dt;
      if (Math.random() < 0.4) this.spawnBurst(this.playerX, 0.2, this.playerZ, 0xbae6fd, 2);
      if (!this.onFoot && this.waterTimer > 2.4) {
        this.triggerBusted('DROWNED');
        return;
      }
      if (this.onFoot) {
        this.charHp = Math.max(0, this.charHp - dt * 14);
        if (this.charHp <= 0) {
          this.triggerBusted('DROWNED');
          return;
        }
      }
    } else {
      this.waterTimer = Math.max(0, this.waterTimer - dt * 1.5);
      if (this.onFoot && this.charHp < this.charMaxHp) {
        this.charHp = Math.min(this.charMaxHp, this.charHp + dt * 4);
      }
    }

    // Decay screen flashes & floating callouts
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 2.8);
    if (this.boostFlash > 0) this.boostFlash = Math.max(0, this.boostFlash - dt * 2.4);
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].ttl -= dt;
      if (this.callouts[i].ttl <= 0) this.callouts.splice(i, 1);
    }

    if (this.onFoot) {
      // Camera-aligned on-foot running & swimming so WASD matches screen direction!
      const moveSpeed = this.isSwimming ? 7.6 : 12.2;
      const camFwdX = this.camTargetX - this.camX;
      const camFwdZ = this.camTargetZ - this.camZ;
      const camLen = Math.hypot(camFwdX, camFwdZ) || 1;
      const fx = camFwdX / camLen;
      const fz = camFwdZ / camLen;
      const rx = -fz;
      const rz = fx;
      let dx = fx * throttleInput - rx * steerInput;
      let dz = fz * throttleInput - rz * steerInput;
      const mag = Math.hypot(dx, dz);
      if (mag > 0.01) {
        dx /= mag;
        dz /= mag;
        this.playerYaw = Math.atan2(dx, dz);
        this.playerVx = THREE.MathUtils.damp(this.playerVx, dx * moveSpeed, 14, dt);
        this.playerVz = THREE.MathUtils.damp(this.playerVz, dz * moveSpeed, 14, dt);
        this.walkAnimPhase += dt * 15;
      } else {
        this.playerVx = THREE.MathUtils.damp(this.playerVx, 0, 14, dt);
        this.playerVz = THREE.MathUtils.damp(this.playerVz, 0, 14, dt);
      }
      this.driftCharge = 0;
      this.driftTier = 0;

      speed = Math.hypot(this.playerVx, this.playerVz);
      this.playerX += this.playerVx * dt;
      this.playerZ += this.playerVz * dt;
      this.resolveSolidCollisions(0.55);

      this.characterBundle.group.position.set(this.playerX, 0, this.playerZ);
      this.characterBundle.group.rotation.y = this.playerYaw;
      const swing = Math.sin(this.walkAnimPhase) * Math.min(1, speed / 7) * 0.7;
      this.characterBundle.leftLeg.rotation.x = swing;
      this.characterBundle.rightLeg.rotation.x = -swing;
      this.characterBundle.leftArm.rotation.x = -swing;
      this.characterBundle.rightArm.rotation.x = swing;
    } else {
      // Arcade vehicle physics with crisp drift & nitro
      const onRoad = this.world.isRoadAtWorld(this.playerX, this.playerZ);
      const terrainFactor = inWater ? 0.42 : onRoad ? 1.0 : this.activeSpec.offroadFactor;
      const poppedFactor = this.tirePoppedTimer > 0 ? 0.65 : 1.0;
      if (this.tirePoppedTimer > 0) this.tirePoppedTimer -= dt;

      nitroActive = nitroHeld && this.playerNitro > 4 && throttleInput >= 0;
      if (nitroActive) {
        this.playerNitro = Math.max(0, this.playerNitro - dt * 36);
      } else {
        this.playerNitro = Math.min(100, this.playerNitro + dt * 10);
      }

      if (this.driftBoostTimer > 0) {
        this.driftBoostTimer -= dt;
      }
      const driftBoostMult = this.driftBoostTimer > 0 ? 1 + this.driftBoostPower : 1;
      const turboMult =
        this.activePowerUp?.kind === 'turbo' ? (this.activePowerUp.level === 2 ? 1.38 : 1.24) : 1.0;
      if (this.activePowerUp?.kind === 'turbo') {
        nitroActive = true;
        this.playerNitro = 100;
      }
      const boostVisual = nitroActive || this.driftBoostTimer > 0;
      this.lastNitroActive = boostVisual;

      const maxSpd =
        this.activeSpec.maxSpeed *
        terrainFactor *
        poppedFactor *
        turboMult *
        driftBoostMult *
        (nitroActive ? this.activeSpec.nitroPower : 1);
      const fwdX = Math.sin(this.playerYaw);
      const fwdZ = Math.cos(this.playerYaw);
      const rightX = Math.cos(this.playerYaw);
      const rightZ = -Math.sin(this.playerYaw);

      let fwdVel = this.playerVx * fwdX + this.playerVz * fwdZ;
      let latVel = this.playerVx * rightX + this.playerVz * rightZ;

      // Throttle / braking / reverse
      if (throttleInput > 0) {
        fwdVel += this.activeSpec.accel * (boostVisual ? 1.65 : 1) * dt;
      } else if (throttleInput < 0) {
        if (fwdVel > 1.5) fwdVel -= this.activeSpec.accel * 1.85 * dt;
        else fwdVel -= this.activeSpec.accel * 0.85 * dt;
      } else {
        fwdVel = THREE.MathUtils.damp(fwdVel, 0, driftHeld ? 1.4 : 2.1, dt);
      }

      fwdVel = THREE.MathUtils.clamp(fwdVel, -14, maxSpd);

      // Steering
      const speedTurnFactor = THREE.MathUtils.clamp(Math.abs(fwdVel) / 8, 0.18, 1.0);
      const dirSign = fwdVel >= -0.5 ? 1 : -1;
      const steerTarget = steerInput * 0.58;
      this.playerSteer = THREE.MathUtils.damp(this.playerSteer, steerTarget, 14, dt);

      const turnBoost = driftHeld ? 1.42 : 1.0;
      this.playerYaw += steerInput * this.activeSpec.handling * turnBoost * speedTurnFactor * dirSign * dt;

      // Recompute basis after yaw update
      const nFwdX = Math.sin(this.playerYaw);
      const nFwdZ = Math.cos(this.playerYaw);
      const nRightX = Math.cos(this.playerYaw);
      const nRightZ = -Math.sin(this.playerYaw);

      // Lateral grip (drifting lets the tail kick out!)
      const grip = driftHeld ? 2.3 : 7.8 * (2 - this.activeSpec.driftFactor);
      latVel = THREE.MathUtils.damp(latVel, 0, Math.max(1.2, grip), dt);

      isDrifting = (driftHeld || Math.abs(latVel) > 6.5) && Math.abs(fwdVel) > 9 && this.playerY < 0.25;
      if (isDrifting) {
        this.addScore(dt * 45);
        this.playerNitro = Math.min(100, this.playerNitro + dt * 15);
        // Charge Drift Mini-Turbo!
        this.driftCharge = Math.min(1, this.driftCharge + dt * 0.72);
        const newTier: 0 | 1 | 2 = this.driftCharge >= 0.92 ? 2 : this.driftCharge >= 0.42 ? 1 : 0;
        this.driftTier = newTier;
        if (Math.random() < 0.75) {
          this.spawnSkid(this.playerX - nFwdX * 1.45 - nRightX * 0.85, this.playerZ - nFwdZ * 1.45 - nRightZ * 0.85, this.playerYaw);
          this.spawnSkid(this.playerX - nFwdX * 1.45 + nRightX * 0.85, this.playerZ - nFwdZ * 1.45 + nRightZ * 0.85, this.playerYaw);
        }
        const sparkColor = newTier === 2 ? 0x38bdf8 : newTier === 1 ? 0xf59e0b : 0xe2e8f0;
        if (Math.random() < (newTier > 0 ? 0.78 : 0.45)) {
          this.spawnBurst(this.playerX - nFwdX * 1.7, 0.35, this.playerZ - nFwdZ * 1.7, sparkColor, newTier === 2 ? 2 : 1);
        }
      } else {
        // Release charged Drift Mini-Turbo!
        const tier = this.driftTier;
        if ((tier === 1 || tier === 2) && fwdVel > 6 && this.playerY < 0.35) {
          this.driftBoostTimer = tier === 2 ? 1.15 : 0.65;
          this.driftBoostPower = tier === 2 ? 0.34 : 0.2;
          fwdVel = Math.max(fwdVel + (tier === 2 ? 11 : 6.5), this.activeSpec.maxSpeed * (tier === 2 ? 1.18 : 1.05));
          this.playerNitro = Math.min(100, this.playerNitro + (tier === 2 ? 25 : 12));
          const bonus = tier === 2 ? 200 : 100;
          this.addScore(bonus);
          this.bumpCombo();
          this.audio.playDriftBoost(tier);
          this.boostFlash = Math.max(this.boostFlash, tier === 2 ? 0.75 : 0.45);
          this.shakeIntensity = Math.max(this.shakeIntensity, tier === 2 ? 0.38 : 0.22);
          this.spawnBurst(this.playerX - nFwdX * 2, 0.6, this.playerZ - nFwdZ * 2, tier === 2 ? 0x38bdf8 : 0xfacc15, tier === 2 ? 14 : 8);
          this.pushCallout(
            `${this.save.language === 'en' ? (tier === 2 ? 'SUPER DRIFT!' : 'DRIFT BOOST!') : tier === 2 ? '슈퍼 드리프트!' : '드리프트 부스트!'} +${bonus}`,
            tier === 2 ? '#38BDF8' : '#FBBF24',
          );
        }
        this.driftCharge = Math.max(0, this.driftCharge - dt * 2.5);
        this.driftTier = 0;
      }

      this.playerVx = nFwdX * fwdVel + nRightX * latVel;
      this.playerVz = nFwdZ * fwdVel + nRightZ * latVel;
      speed = Math.hypot(this.playerVx, this.playerVz);

      this.playerX += this.playerVx * dt;
      this.playerZ += this.playerVz * dt;

      // Jump ramps & gravity
      if (this.playerY <= 0.05 && this.playerVy <= 0) {
        for (const ramp of this.world.activeRamps) {
          if (Math.abs(this.playerX - ramp.x) < ramp.halfW && Math.abs(this.playerZ - ramp.z) < ramp.halfL) {
            const alignment = (this.playerVx * ramp.dirX + this.playerVz * ramp.dirZ) / Math.max(1, speed);
            if (speed > 13 && alignment > 0.35) {
              this.playerVy = Math.min(19, speed * 0.46 + 4.5);
              this.airTime = 0;
              this.audio.playJump();
              this.addScore(120);
              this.bumpCombo();
              this.spawnBurst(this.playerX, 0.5, this.playerZ, 0xfacc15, 9);
              this.advanceMission('jump_ramps', 1);
              break;
            }
          }
        }
      }

      if (this.playerY > 0 || this.playerVy > 0) {
        this.airTime += dt;
        this.playerVy -= 28 * dt;
        this.playerY += this.playerVy * dt;
        if (this.playerY <= 0) {
          this.playerY = 0;
          if (this.airTime > 0.52) {
            // Big stunt landing shockwave pushes nearby cops away!
            const bonus = Math.round(140 + this.airTime * 140);
            this.addScore(bonus);
            this.bumpCombo();
            this.playerNitro = Math.min(100, this.playerNitro + 28);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.58);
            this.boostFlash = Math.max(this.boostFlash, 0.45);
            this.audio.playStuntLand();
            this.spawnBurst(this.playerX, 0.4, this.playerZ, 0xfacc15, 16);
            this.pushCallout(`${this.save.language === 'en' ? 'STUNT LAND!' : '멋진 착지!'} +${bonus}`, '#FACC15');
            for (const c of this.cops) {
              if (!c.alive) continue;
              const cdx = c.x - this.playerX;
              const cdz = c.z - this.playerZ;
              const cd = Math.hypot(cdx, cdz);
              if (cd < 11 && cd > 0.1) {
                c.vx += (cdx / cd) * 18;
                c.vz += (cdz / cd) * 18;
                c.hp -= 55;
                if (c.hp <= 0) this.wreckCop(c, 'direct', true);
              }
            }
          } else if (this.playerVy < -8) {
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.32);
            this.audio.playImpact(0.45);
            this.spawnBurst(this.playerX, 0.3, this.playerZ, 0xd1d5db, 6);
          }
          this.airTime = 0;
          this.playerVy = 0;
        }
      }

      // Solid building/tree collisions
      if (this.playerY < 2.5) {
        this.resolveSolidCollisions(Math.max(this.activeSpec.halfWidth, 1.0));
      }

      // Suspension body roll & pitch for juicy arcade weight
      const targetRoll = THREE.MathUtils.clamp(-steerInput * 0.095 * (speed / 28) - (latVel / 32) * 0.14, -0.22, 0.22);
      const targetPitch = THREE.MathUtils.clamp(throttleInput * -0.05 + (this.playerVy > 0 ? -0.18 : this.playerY > 0.2 ? 0.14 : 0), -0.24, 0.22);
      this.lastGroundRoll = THREE.MathUtils.damp(this.lastGroundRoll, targetRoll, 9, dt);
      this.lastGroundPitch = THREE.MathUtils.damp(this.lastGroundPitch, targetPitch, 9, dt);

      this.playerBundle.group.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerBundle.group.rotation.y = this.playerYaw;
      this.playerBundle.bodyPivot.rotation.z = this.lastGroundRoll;
      this.playerBundle.bodyPivot.rotation.x = this.lastGroundPitch;
      this.playerBundle.shadowPlane.position.y = Math.max(0.04, 0.05 - this.playerY);
      const shadowScale = Math.max(0.45, 1 - this.playerY * 0.08);
      this.playerBundle.shadowPlane.scale.setScalar(shadowScale);

      for (const w of this.playerBundle.wheels) {
        w.rotation.x += (fwdVel / 0.45) * dt;
      }
      for (const fp of this.playerBundle.frontWheelPivots) {
        fp.rotation.y = this.playerSteer;
      }
      if (this.playerBundle.nitroFlameL && this.playerBundle.nitroFlameR) {
        const flicker = (this.driftBoostTimer > 0 ? 1.25 : 0.85) + Math.random() * 0.65;
        const showFlame = nitroActive || this.driftBoostTimer > 0;
        this.playerBundle.nitroFlameL.visible = showFlame;
        this.playerBundle.nitroFlameR.visible = showFlame;
        this.playerBundle.nitroFlameL.scale.set(1, 1, flicker);
        this.playerBundle.nitroFlameR.scale.set(1, 1, flicker);
      }

      // Low HP smoking & fire countdown (lets players bail out!)
      const hpRatio = this.playerHp / this.playerMaxHp;
      if (hpRatio < 0.42 || this.carOnFire) {
        this.smokeTimer += dt;
        if (this.smokeTimer > (this.carOnFire ? 0.06 : 0.14)) {
          this.smokeTimer = 0;
          const color = this.carOnFire ? (Math.random() < 0.5 ? 0xf97316 : 0xef4444) : 0x475569;
          this.spawnSmoke(this.playerX + Math.sin(this.playerYaw) * 1.3, this.playerY + 1.2, this.playerZ + Math.cos(this.playerYaw) * 1.3, color);
        }
      }

      if (this.carOnFire) {
        this.fireTimer += dt;
        if (this.fireTimer > 3.2) {
          this.audio.playExplosion();
          this.spawnBurst(this.playerX, 1.4, this.playerZ, 0xf97316, 26);
          this.spawnBurst(this.playerX, 1.8, this.playerZ, 0xfacc15, 16);
          this.shakeIntensity = 1.1;
          this.triggerBusted('WRECKED');
          return;
        }
      }
    }

    // Distance & survival score
    this.distance += speed * dt;
    this.addScore(dt * (12 + this.wantedStars * 7));

    // Update combo decay
    if (this.combo > 0) {
      this.comboTimer -= dt * 0.28;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      }
    }

    // Escalate wanted stars based on heatScore (Lv.1..10, Lv.10 = Alien Invasion)
    let targetStars = 1;
    for (let i = WANTED_THRESHOLDS.length - 1; i >= 0; i--) {
      if (this.heatScore >= WANTED_THRESHOLDS[i]) {
        targetStars = i + 1;
        break;
      }
    }
    this.wantedStars = targetStars;
    if (this.wantedStars > this.prevWantedStars) {
      this.prevWantedStars = this.wantedStars;
      this.audio.playWantedUp();
      this.boostFlash = Math.max(this.boostFlash, 0.45);
      this.pushCallout(
        this.wantedStars >= 10
          ? this.save.language === 'en'
            ? 'ALIEN INVASION!'
            : '외계인 침공!'
          : `${this.save.language === 'en' ? 'WANTED' : '수배 상승'} Lv.${this.wantedStars}!`,
        this.wantedStars >= 10 ? '#C084FC' : '#F87171',
      );
    }
    this.advanceMission('reach_wanted', this.wantedStars);

    // Smooth sky & fog transition during Alien Invasion (Lv.10)
    const targetSky = this.wantedStars >= 10 ? this.skyColorAlien : this.skyColorNormal;
    this.currentSkyColor.lerp(targetSky, Math.min(1, dt * 1.6));
    this.scene.background = this.currentSkyColor;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.currentSkyColor);
    }

    // Active power-up countdown & visual bubbles
    if (this.activePowerUp) {
      this.activePowerUp.remaining -= dt;
      if (this.activePowerUp.remaining <= 0) {
        this.activePowerUp = null;
      }
    }
    const shieldActive = this.activePowerUp?.kind === 'shield';
    this.shieldBubble.visible = shieldActive;
    if (shieldActive) {
      this.shieldBubble.position.set(this.playerX, this.playerY + 1.25, this.playerZ);
      const pulse = 1 + Math.sin(this.elapsed * 8) * 0.04;
      this.shieldBubble.scale.setScalar(pulse);
    }
    if (this.empRingTimer > 0) {
      this.empRingTimer -= dt;
      const p = 1 - Math.max(0, this.empRingTimer / 0.65);
      this.empRing.scale.setScalar(1 + p * 36);
      const mat = this.empRing.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, (1 - p) * 0.9);
      if (this.empRingTimer <= 0) this.empRing.visible = false;
    }

    // Mission toast timer & landmark arrival check
    if (this.missionToastTimer > 0) {
      this.missionToastTimer -= dt;
      if (this.missionToastTimer <= 0) this.missionToast = null;
    }
    const currentZone = this.world.getLandmarkAtWorld(this.playerX, this.playerZ);
    if (currentZone && this.mission?.kind === 'visit_landmark' && this.mission.landmark === currentZone) {
      this.advanceMission('visit_landmark', 1);
    }
    if (currentZone && this.waypointLandmark === currentZone) {
      this.waypointLandmark = null;
    }

    // Supply drop chopper & parachuting power-up crates
    this.updateSupplyDrops(dt);

    // Collisions with destructible props & pickups
    this.checkDestructibles();
    this.checkPickups(dt);
    this.checkHazards(dt);

    // Animate Ferris wheel & bank siren
    this.world.animateLandmarks(this.elapsed, dt);

    // Royale mode shrinking hazard ring
    if (this.playMode === 'royale') {
      this.royaleRadius = Math.max(24, this.royaleRadius - dt * 1.35);
      this.royaleRingMesh.scale.set(this.royaleRadius, 1, this.royaleRadius);
      this.royaleFloorRing.scale.setScalar(this.royaleRadius);
      const distToCenter = Math.hypot(this.playerX - this.royaleCenterX, this.playerZ - this.royaleCenterZ);
      this.royaleWarning = distToCenter > this.royaleRadius;
      if (this.royaleWarning) {
        this.royaleOutsideTimer += dt;
        if (this.onFoot) {
          if (this.royaleOutsideTimer > 4.5) {
            this.triggerBusted('ZONE');
            return;
          }
        } else {
          this.damagePlayer(dt * 11);
        }
      } else {
        this.royaleOutsideTimer = Math.max(0, this.royaleOutsideTimer - dt * 1.5);
        this.addScore(dt * 6);
      }
    } else {
      this.royaleWarning = false;
    }

    // Pulse special landmark car beacons & sky pillars
    for (const sp of this.specialCars) {
      if (!sp.alive) continue;
      const pulse = 0.92 + Math.sin(this.elapsed * 4) * 0.1;
      sp.beacon.scale.setScalar(pulse);
      (sp.pillar.material as THREE.MeshBasicMaterial).opacity = 0.13 + Math.sin(this.elapsed * 3.2) * 0.05;
    }

    // Update 3D ground guide arrow pointing to supply drop / waypoint / mission landmark
    let guideX: number | null = null;
    let guideZ: number | null = null;
    let guideColor = 0xfacc15;
    const landedDrop = this.supplyDrops.find((d) => d.alive && d.landed);
    if (landedDrop) {
      guideX = landedDrop.x;
      guideZ = landedDrop.z;
      guideColor = 0x4ade80;
    } else if (this.waypointLandmark) {
      const lm = LANDMARKS.find((l) => l.kind === this.waypointLandmark);
      if (lm) {
        guideX = lm.worldX;
        guideZ = lm.worldZ;
        guideColor = 0xfbbf24;
      }
    } else if (this.mission?.kind === 'visit_landmark' && this.mission.landmark) {
      const lm = LANDMARKS.find((l) => l.kind === this.mission?.landmark);
      if (lm) {
        guideX = lm.worldX;
        guideZ = lm.worldZ;
        guideColor = 0x38bdf8;
      }
    }
    if (guideX !== null && guideZ !== null) {
      const gdx = guideX - this.playerX;
      const gdz = guideZ - this.playerZ;
      if (Math.hypot(gdx, gdz) > 10) {
        this.guideArrowGroup.visible = true;
        this.guideArrowGroup.position.set(this.playerX, 0, this.playerZ);
        this.guideArrowGroup.rotation.y = Math.atan2(gdx, gdz);
        const cone = this.guideArrowGroup.children[0] as THREE.Mesh;
        (cone.material as THREE.MeshBasicMaterial).color.setHex(guideColor);
        cone.position.z = 4.1 + Math.sin(this.elapsed * 6) * 0.25;
      } else {
        this.guideArrowGroup.visible = false;
      }
    } else {
      this.guideArrowGroup.visible = false;
    }

    // Update civilians, zombies, police, helicopter, artillery shells
    this.updateCivilians(dt, speed);
    this.updateZombies(dt, speed);
    const nearestCopDist = this.updatePolice(dt, speed);
    this.updateHelicopter(dt);
    this.updateShells(dt, false);
    this.updateSpawners(dt);
    this.updateParticles(dt);
    this.updateSkids(dt);

    // Check hijack proximity if on foot
    this.updateHijackCandidate();

    // Check BUSTED pin logic (cops right on top of player while nearly stopped or on foot)
    if (nearestCopDist < (this.onFoot ? 3.0 : 4.2) && (this.onFoot || speed < 4.5) && this.playerY < 1.2) {
      this.bustedProgress += dt * (this.onFoot ? 0.85 : 0.48);
      if (this.bustedProgress >= 1) {
        this.triggerBusted('BUSTED');
        return;
      }
    } else {
      this.bustedProgress = Math.max(0, this.bustedProgress - dt * 0.7);
    }

    // Smooth damped chase camera with dynamic speed FOV & shake
    const lookAhead = this.onFoot ? 2.5 : Math.min(7.5, speed * 0.22);
    const targetTX = this.playerX + (this.playerVx / Math.max(1, speed || 1)) * lookAhead * 0.5;
    const targetTZ = this.playerZ + (this.playerVz / Math.max(1, speed || 1)) * lookAhead * 0.5;
    this.camTargetX = THREE.MathUtils.damp(this.camTargetX, targetTX, 6.5, dt);
    this.camTargetZ = THREE.MathUtils.damp(this.camTargetZ, targetTZ, 6.5, dt);

    const zoomOut = this.onFoot ? 0.86 : 1 + Math.min(0.28, speed / 120);
    const desiredCamX = this.camTargetX + 16 * zoomOut;
    const desiredCamY = (this.onFoot ? 21 : 27) * zoomOut;
    const desiredCamZ = this.camTargetZ + 26 * zoomOut;
    this.camX = THREE.MathUtils.damp(this.camX, desiredCamX, 5.2, dt);
    this.camY = THREE.MathUtils.damp(this.camY, desiredCamY, 5.2, dt);
    this.camZ = THREE.MathUtils.damp(this.camZ, desiredCamZ, 5.2, dt);

    // Subtle speed FOV widening + drift boost punch
    const targetFov = 44 + Math.min(9.5, speed * 0.19) + (nitroActive ? 5 : 0) + (this.driftBoostTimer > 0 ? 4.5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.01) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 8, dt);
    }

    this.camera.position.set(this.camX + shakeX, this.camY + shakeY, this.camZ);
    this.camera.lookAt(this.camTargetX, this.playerY * 0.35 + 1.0, this.camTargetZ);

    // Update continuous audio
    this.audio.updateContinuous({
      active: true,
      speedRatio: speed / Math.max(1, this.activeSpec.maxSpeed),
      drifting: isDrifting,
      nitroActive,
      onFoot: this.onFoot,
      nearestCopDist,
      hasHelicopter: this.heliActive,
      dt,
    });

    // Throttled HUD snapshot emit (~20Hz)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private resolveSolidCollisions(radius: number): void {
    for (const s of this.world.activeSolids) {
      const closestX = THREE.MathUtils.clamp(this.playerX, s.minX, s.maxX);
      const closestZ = THREE.MathUtils.clamp(this.playerZ, s.minZ, s.maxZ);
      const dx = this.playerX - closestX;
      const dz = this.playerZ - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        let nx = 0;
        let nz = 0;
        let push = 0;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          nx = dx / dist;
          nz = dz / dist;
          push = radius - dist;
        } else {
          // Player center is inside the AABB: push out along nearest edge
          const dLeft = this.playerX - s.minX;
          const dRight = s.maxX - this.playerX;
          const dTop = this.playerZ - s.minZ;
          const dBottom = s.maxZ - this.playerZ;
          const m = Math.min(dLeft, dRight, dTop, dBottom);
          if (m === dLeft) nx = -1;
          else if (m === dRight) nx = 1;
          else if (m === dTop) nz = -1;
          else nz = 1;
          push = m + radius;
        }
        this.playerX += nx * push;
        this.playerZ += nz * push;

        const vn = this.playerVx * nx + this.playerVz * nz;
        if (vn < 0) {
          const impact = Math.abs(vn);
          this.playerVx -= nx * vn * 1.45;
          this.playerVz -= nz * vn * 1.45;
          this.playerVx *= 0.84;
          this.playerVz *= 0.84;
          if (!this.onFoot && impact > 9) {
            this.damagePlayer((impact - 8) * 0.72);
            this.audio.playImpact(impact / 30);
            this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.75, impact / 40));
            this.spawnBurst(closestX, 1.0, closestZ, 0xfbbf24, 5);
          }
        }
      }
    }
  }

  private checkDestructibles(): void {
    const r = this.onFoot ? 0.9 : Math.max(this.activeSpec.halfWidth, 1.25) + 0.5;
    for (const item of this.world.activeDestructibles) {
      if (!item.alive) continue;
      const dx = this.playerX - item.x;
      const dz = this.playerZ - item.z;
      const hitDist = r + item.radius;
      if (dx * dx + dz * dz < hitDist * hitDist && this.playerY < 2.2) {
        item.alive = false;
        item.mesh.visible = false;
        const debrisColor =
          item.kind === 'hydrant'
            ? 0x38bdf8
            : item.kind === 'cactus'
              ? 0x2f855a
              : item.kind === 'cone'
                ? 0xf97316
                : item.kind === 'mailbox'
                  ? 0x2563eb
                  : 0xd9a066;
        this.spawnBurst(item.x, 1.0, item.z, debrisColor, item.kind === 'hydrant' ? 14 : 7);
        if (item.kind === 'hydrant') {
          // Iconic tall water geyser burst!
          this.spawnBurst(item.x, 2.2, item.z, 0xe0f2fe, 12);
          this.spawnSmoke(item.x, 1.8, item.z, 0xbae6fd);
        }
        this.audio.playImpact(item.kind === 'hydrant' ? 0.42 : 0.32);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);
        this.addScore(item.kind === 'hydrant' ? 50 : 35);
        this.bumpCombo();
        this.advanceMission('smash_props', 1);
        if (!this.activeSpec.canCrushProps) {
          this.playerVx *= 0.95;
          this.playerVz *= 0.95;
        }
      }
    }
  }

  private checkPickups(dt: number): void {
    const magnetRange =
      this.activePowerUp?.kind === 'magnet' ? (this.activePowerUp.level === 2 ? 26 : 16) : 0;
    for (const p of this.world.activePickups) {
      if (!p.alive) continue;
      p.phase += dt * 3.4;
      p.mesh.rotation.y += dt * 2.2;
      p.mesh.position.y = Math.sin(p.phase) * 0.25;

      let dx = this.playerX - p.x;
      let dz = this.playerZ - p.z;
      const distSq = dx * dx + dz * dz;
      if (p.kind === 'cash' && magnetRange > 0 && distSq < magnetRange * magnetRange && distSq > 1) {
        const dist = Math.sqrt(distSq);
        const pull = 28 * dt;
        const stepX = (dx / dist) * pull;
        const stepZ = (dz / dist) * pull;
        p.x += stepX;
        p.z += stepZ;
        p.mesh.position.x += stepX;
        p.mesh.position.z += stepZ;
        dx = this.playerX - p.x;
        dz = this.playerZ - p.z;
      }

      if (dx * dx + dz * dz < 6.8) {
        p.alive = false;
        p.mesh.visible = false;
        if (p.kind === 'cash') {
          const val = 10 + this.wantedStars * 2;
          this.cashEarned += val;
          this.save.totalCash += val;
          persistSaveData(this.save);
          this.onSaveUpdate({ ...this.save });
          this.addScore(50);
          this.audio.playCash();
          this.spawnBurst(p.x, 1.1, p.z, 0xfacc15, 7);
          this.advanceMission('collect_cash', 1);
        } else if (p.kind === 'repair') {
          this.playerHp = this.playerMaxHp;
          this.charHp = this.charMaxHp;
          this.carOnFire = false;
          this.fireTimer = 0;
          this.tirePoppedTimer = 0;
          this.audio.playRepair();
          this.spawnBurst(p.x, 1.1, p.z, 0x22c55e, 10);
        } else {
          this.playerNitro = 100;
          this.audio.playRepair();
          this.spawnBurst(p.x, 1.1, p.z, 0x06b6d4, 10);
        }
      }
    }
  }

  private updateSupplyDrops(dt: number): void {
    this.supplyTimer -= dt;
    if (this.supplyTimer <= 0 && !this.supplyChopperActive) {
      this.supplyTimer = 28 + Math.random() * 10;
      this.supplyChopperActive = true;
      this.supplyDroppedThisPass = false;
      const angle = Math.random() * Math.PI * 2;
      this.supplyChopperDirX = Math.cos(angle);
      this.supplyChopperDirZ = Math.sin(angle);
      this.supplyChopperX = this.playerX - this.supplyChopperDirX * 78;
      this.supplyChopperZ = this.playerZ - this.supplyChopperDirZ * 78;
      this.supplyChopper.group.visible = true;
    }

    if (this.supplyChopperActive) {
      this.supplyChopperX += this.supplyChopperDirX * 26 * dt;
      this.supplyChopperZ += this.supplyChopperDirZ * 26 * dt;
      this.supplyChopper.group.position.set(this.supplyChopperX, 28, this.supplyChopperZ);
      this.supplyChopper.group.rotation.y = Math.atan2(this.supplyChopperDirX, this.supplyChopperDirZ);
      this.supplyChopper.mainRotor.rotation.y += dt * 30;
      this.supplyChopper.tailRotor.rotation.x += dt * 36;

      const distToPlayer = Math.hypot(this.supplyChopperX - this.playerX, this.supplyChopperZ - this.playerZ);
      if (!this.supplyDroppedThisPass && distToPlayer < 26) {
        this.supplyDroppedThisPass = true;
        const bundle = buildSupplyCrateMesh();
        const dx = this.playerX + (Math.random() - 0.5) * 18;
        const dz = this.playerZ + (Math.random() - 0.5) * 18;
        bundle.group.position.set(dx, 26, dz);
        bundle.beacon.position.set(dx, 0.12, dz);
        this.scene.add(bundle.group);
        this.scene.add(bundle.beacon);
        this.supplyDrops.push({ bundle, x: dx, y: 26, z: dz, landed: false, life: 36, alive: true });
      }

      if (distToPlayer > 110 && this.supplyDroppedThisPass) {
        this.supplyChopperActive = false;
        this.supplyChopper.group.visible = false;
      }
    }

    for (let i = this.supplyDrops.length - 1; i >= 0; i--) {
      const d = this.supplyDrops[i];
      if (!d.alive) continue;
      if (!d.landed) {
        d.y = Math.max(0, d.y - 7.5 * dt);
        d.bundle.group.position.set(d.x, d.y, d.z);
        d.bundle.group.rotation.y += dt * 0.9;
        if (d.y <= 0.01) {
          d.landed = true;
          d.bundle.parachute.visible = false;
          this.spawnBurst(d.x, 0.5, d.z, 0x4ade80, 10);
        }
      } else {
        d.life -= dt;
        d.bundle.beacon.scale.setScalar(0.92 + Math.sin(this.elapsed * 6) * 0.12);
        if (d.life <= 0) {
          d.alive = false;
          this.scene.remove(d.bundle.group);
          this.scene.remove(d.bundle.beacon);
          this.supplyDrops.splice(i, 1);
          continue;
        }
      }

      if (d.y < 2.2) {
        const dist = Math.hypot(this.playerX - d.x, this.playerZ - d.z);
        if (dist < 4.2) {
          d.alive = false;
          this.scene.remove(d.bundle.group);
          this.scene.remove(d.bundle.beacon);
          this.supplyDrops.splice(i, 1);
          const chosen = POWERUP_LIST[Math.floor(Math.random() * POWERUP_LIST.length)];
          const duration = chosen === 'emp' ? 25 : chosen === 'shield' ? 12 : chosen === 'turbo' ? 10 : 14;
          const level: 1 | 2 = this.activePowerUp?.kind === chosen ? 2 : 1;
          this.activePowerUp = { kind: chosen, level, remaining: duration, duration };
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 25);
          this.audio.playUnlockSpin();
          this.spawnBurst(d.x, 1.3, d.z, 0x4ade80, 18);
          this.boostFlash = Math.max(this.boostFlash, 0.55);
          this.addScore(150);
          this.bumpCombo();
          const pName =
            chosen === 'shield'
              ? this.save.language === 'en' ? 'SHIELD!' : '방어막!'
              : chosen === 'turbo'
                ? this.save.language === 'en' ? 'TURBO BOOST!' : '터보 가속!'
                : chosen === 'magnet'
                  ? this.save.language === 'en' ? 'CASH MAGNET!' : '현금 자석!'
                  : this.save.language === 'en' ? 'EMP READY [Q]!' : 'EMP 장전 [Q]!';
          this.pushCallout(`${pName}${level === 2 ? ' Lv.2' : ''}`, '#4ADE80');
        }
      }
    }
  }

  private checkHazards(_dt: number): void {
    if (this.onFoot || this.playerY > 1.2) return;
    for (const h of this.hazards) {
      if (!h.alive) continue;
      const dx = this.playerX - h.x;
      const dz = this.playerZ - h.z;
      if (dx * dx + dz * dz < 9.5) {
        if (h.kind === 'roadblock') {
          h.alive = false;
          this.scene.remove(h.mesh);
          this.spawnBurst(h.x, 1.0, h.z, 0xef4444, 12);
          this.audio.playImpact(0.75);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
          if (!this.activeSpec.canCrushProps) {
            this.damagePlayer(14);
            this.playerVx *= 0.65;
            this.playerVz *= 0.65;
          }
          this.addScore(90);
          this.bumpCombo();
        } else {
          // Spike strip pops tires temporarily unless tank/monster!
          h.alive = false;
          this.scene.remove(h.mesh);
          if (!this.activeSpec.canCrushProps) {
            this.tirePoppedTimer = 5.0;
            this.damagePlayer(10);
            this.audio.playImpact(0.5);
            this.spawnBurst(h.x, 0.4, h.z, 0xf59e0b, 10);
          }
        }
      }
    }
  }

  private updatePolice(dt: number, playerSpeed: number): number {
    let nearestDist = 999;

    for (let i = 0; i < this.cops.length; i++) {
      const c = this.cops[i];
      if (!c.alive) continue;

      const dx = this.playerX - c.x;
      const dz = this.playerZ - c.z;
      const dist = Math.hypot(dx, dz);
      if (dist < nearestDist) nearestDist = dist;

      // Recycle if super far away
      if (dist > 130) {
        c.alive = false;
        this.scene.remove(c.bundle.group);
        continue;
      }

      // Flashing lightbars
      c.sirenPhase += dt * (c.kind === 'swat' ? 11 : 9);
      this.updateSirenLights(c.bundle, c.sirenPhase);

      // Lead target slightly for smart aggressive intercept feel
      const leadTime = Math.min(0.6, dist / 40);
      const tx = this.playerX + this.playerVx * leadTime;
      const tz = this.playerZ + this.playerVz * leadTime;
      const desiredYaw = Math.atan2(tx - c.x, tz - c.z);

      // Softly steer around nearest building obstacle
      let yawDiff = normalizeAngle(desiredYaw - c.yaw);
      const maxTurn = (c.kind === 'tank' ? 1.35 : c.kind === 'swat' ? 2.1 : 2.9) * dt;
      c.yaw += THREE.MathUtils.clamp(yawDiff, -maxTurn, maxTurn);

      // Separation from sibling cops so they don't stack identically
      let sepX = 0;
      let sepZ = 0;
      for (let j = 0; j < this.cops.length; j++) {
        if (i === j || !this.cops[j].alive) continue;
        const sx = c.x - this.cops[j].x;
        const sz = c.z - this.cops[j].z;
        const sd = Math.hypot(sx, sz);
        if (sd > 0.1 && sd < 6.0) {
          sepX += (sx / sd) * (6 - sd) * 2.1;
          sepZ += (sz / sd) * (6 - sd) * 2.1;
        }
      }

      const fwdX = Math.sin(c.yaw);
      const fwdZ = Math.cos(c.yaw);
      const rubberBand = dist > 38 ? 1.18 : 1.0;
      const spd = c.speedLimit * rubberBand * (this.wantedStars >= 3 ? 1.06 : 1.0);
      c.vx = THREE.MathUtils.damp(c.vx, fwdX * spd + sepX, 4.5, dt);
      c.vz = THREE.MathUtils.damp(c.vz, fwdZ * spd + sepZ, 4.5, dt);
      c.x += c.vx * dt;
      c.z += c.vz * dt;

      // Solid collision for cop (high-speed wall slams damage & wreck cops!)
      for (const s of this.world.activeSolids) {
        const cxp = THREE.MathUtils.clamp(c.x, s.minX, s.maxX);
        const czp = THREE.MathUtils.clamp(c.z, s.minZ, s.maxZ);
        const bdx = c.x - cxp;
        const bdz = c.z - czp;
        const bdSq = bdx * bdx + bdz * bdz;
        if (bdSq < 2.1 * 2.1) {
          const bd = Math.sqrt(bdSq) || 0.001;
          const nx = bdx / bd;
          const nz = bdz / bd;
          const push = 2.1 - bd;
          c.x += nx * push;
          c.z += nz * push;
          const vn = c.vx * nx + c.vz * nz;
          if (vn < -10) {
            const impact = Math.abs(vn);
            c.hp -= impact * 2.2;
            c.vx -= nx * vn * 1.4;
            c.vz -= nz * vn * 1.4;
            this.spawnBurst(cxp, 1.0, czp, 0xfbbf24, 5);
            if (c.hp <= 0) {
              this.wreckCop(c, 'wall', false);
              break;
            }
          }
          c.yaw += 0.42;
        }
      }
      if (!c.alive) continue;

      // Tank turret tracks player and fires telegraphed artillery shells!
      if (c.kind === 'tank' && c.bundle.turret) {
        const turretAngle = Math.atan2(this.playerX - c.x, this.playerZ - c.z) - c.yaw;
        c.bundle.turret.rotation.y = turretAngle;
        c.fireCooldown -= dt;
        if (c.fireCooldown <= 0 && dist < 56 && this.wantedStars >= 5) {
          c.fireCooldown = 4.2 + Math.random() * 1.8;
          this.spawnShellStrike(this.playerX + this.playerVx * 0.85, this.playerZ + this.playerVz * 0.85);
        }
      }

      // Near-miss bonus when player threads past a cop at high speed!
      if (c.nearMissCooldown > 0) c.nearMissCooldown -= dt;
      const hitR = (this.onFoot ? 0.8 : Math.max(this.activeSpec.halfWidth, 1.1)) + c.halfW;
      if (
        !this.onFoot &&
        c.nearMissCooldown <= 0 &&
        playerSpeed > 17 &&
        dist > hitR + 0.65 &&
        dist < hitR + 2.85 &&
        this.playerY < 1.8
      ) {
        c.nearMissCooldown = 2.6;
        this.playerNitro = Math.min(100, this.playerNitro + 14);
        this.addScore(90);
        this.bumpCombo();
        this.audio.playNearMiss();
        this.boostFlash = Math.max(this.boostFlash, 0.25);
        this.pushCallout(`${this.save.language === 'en' ? 'NEAR MISS!' : '아슬아슬!'} +90`, '#38BDF8');
      }

      // Collision with player!
      if (dist < hitR + 0.55 && this.playerY < 2.0) {
        const nx = dx / (dist || 0.001);
        const nz = dz / (dist || 0.001);
        const overlap = hitR + 0.55 - dist;
        this.playerX += nx * overlap * 0.6;
        this.playerZ += nz * overlap * 0.6;
        c.x -= nx * overlap * 0.4;
        c.z -= nz * overlap * 0.4;

        const relSpeed = Math.hypot(this.playerVx - c.vx, this.playerVz - c.vz);
        if (relSpeed > 3) {
          this.playerVx += nx * 7.5;
          this.playerVz += nz * 7.5;
          c.vx -= nx * 11.5 * this.activeSpec.mass;
          c.vz -= nz * 11.5 * this.activeSpec.mass;

          if (!this.onFoot) {
            const playerDmg = (relSpeed * 0.42) / Math.max(0.75, this.activeSpec.mass * 0.72);
            const copDmg = relSpeed * 1.45 * this.activeSpec.mass + (playerSpeed > 22 ? 28 : 0);
            this.damagePlayer(playerDmg * (c.kind === 'swat' ? 1.3 : c.kind === 'tank' ? 1.6 : 1));
            c.hp -= copDmg;
            this.audio.playImpact(Math.min(1, relSpeed / 24));
            this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.68, relSpeed / 32));
            this.spawnBurst((this.playerX + c.x) * 0.5, 1.0, (this.playerZ + c.z) * 0.5, 0xfbbf24, 7);

            if (c.hp <= 0) {
              this.wreckCop(c, 'direct', true);
              continue;
            }
          }
        }
      }

      // Cop-to-Cop hilarious pileup crashes!
      for (let j = i + 1; j < this.cops.length; j++) {
        const other = this.cops[j];
        if (!other.alive) continue;
        const px = other.x - c.x;
        const pz = other.z - c.z;
        const pd = Math.hypot(px, pz);
        const minR = c.halfW + other.halfW + 0.45;
        if (pd > 0.01 && pd < minR) {
          const nx = px / pd;
          const nz = pz / pd;
          const ov = (minR - pd) * 0.5;
          c.x -= nx * ov;
          c.z -= nz * ov;
          other.x += nx * ov;
          other.z += nz * ov;

          const rvx = c.vx - other.vx;
          const rvz = c.vz - other.vz;
          const relSpd = Math.hypot(rvx, rvz);
          if (relSpd > 8.5) {
            c.vx -= nx * 7.5;
            c.vz -= nz * 7.5;
            other.vx += nx * 7.5;
            other.vz += nz * 7.5;
            const dmg = relSpd * 1.9;
            c.hp -= dmg;
            other.hp -= dmg;
            this.spawnBurst((c.x + other.x) * 0.5, 1.0, (c.z + other.z) * 0.5, 0xfbbf24, 6);
            if (dist < 46) this.audio.playImpact(Math.min(0.85, relSpd / 28));
            if (c.hp <= 0) {
              this.wreckCop(c, 'pileup', false);
              if (other.hp <= 0) this.wreckCop(other, 'chain', false);
              break;
            } else if (other.hp <= 0) {
              this.wreckCop(other, 'pileup', false);
            }
          }
        }
      }
      if (!c.alive) continue;

      // Cops slamming into civilian traffic!
      for (const civ of this.civilians) {
        if (!civ.alive) continue;
        const cdx = civ.x - c.x;
        const cdz = civ.z - c.z;
        const cd = Math.hypot(cdx, cdz);
        if (cd > 0.01 && cd < c.halfW + 1.45) {
          const nx = cdx / cd;
          const nz = cdz / cd;
          civ.knocked = true;
          civ.vx = nx * 16 + c.vx * 0.4;
          civ.vz = nz * 16 + c.vz * 0.4;
          civ.spinVel = (Math.random() < 0.5 ? -1 : 1) * 5.5;
          c.hp -= 18;
          this.spawnBurst(civ.x, 1.0, civ.z, 0xe2e8f0, 5);
          if (c.hp <= 0) {
            this.wreckCop(c, 'pileup', false);
            break;
          }
        }
      }
      if (!c.alive) continue;

      c.bundle.group.position.set(c.x, 0, c.z);
      c.bundle.group.rotation.y = c.yaw;
      for (const w of c.bundle.wheels) w.rotation.x += (Math.hypot(c.vx, c.vz) / 0.45) * dt;
    }

    this.cops = this.cops.filter((c) => c.alive);
    return nearestDist;
  }

  private wreckCop(
    c: PoliceUnit,
    cause: 'direct' | 'pileup' | 'wall' | 'chain' | 'emp',
    allowHitstop: boolean,
  ): void {
    if (!c.alive) return;
    c.alive = false;
    this.scene.remove(c.bundle.group);
    this.copsWrecked += 1;
    this.advanceMission('wreck_cops', 1);

    const basePts =
      c.kind === 'tank' || c.kind === 'alien' ? 420 : c.kind === 'swat' || c.kind === 'humvee' ? 260 : 150;
    const causeBonus = cause === 'pileup' ? 80 : cause === 'chain' ? 110 : cause === 'wall' ? 60 : 0;
    const cashDrop = c.kind === 'tank' || c.kind === 'alien' ? 40 : c.kind === 'swat' || c.kind === 'humvee' ? 25 : 15;
    this.cashEarned += cashDrop;
    this.save.totalCash += cashDrop;
    persistSaveData(this.save);
    this.onSaveUpdate({ ...this.save });
    this.addScore(basePts + causeBonus);
    this.bumpCombo();

    this.audio.playExplosion();
    this.spawnBurst(c.x, 1.2, c.z, 0xf97316, 18);
    this.spawnBurst(c.x, 1.7, c.z, 0xfacc15, 12);
    this.spawnSmoke(c.x, 1.6, c.z, 0x334155);
    this.shakeIntensity = Math.max(this.shakeIntensity, cause === 'direct' ? 0.85 : 0.65);
    if (allowHitstop) this.hitstopTimer = 0.04;

    if (cause !== 'emp') {
      const label =
        cause === 'pileup'
          ? this.save.language === 'en' ? 'PILEUP!' : '연쇄 충돌!'
          : cause === 'chain'
            ? this.save.language === 'en' ? 'CHAIN BOOM!' : '연쇄 폭발!'
            : cause === 'wall'
              ? this.save.language === 'en' ? 'WALL SLAM!' : '벽 충돌!'
              : this.save.language === 'en' ? 'WRECKED!' : '격파!';
      const color =
        cause === 'chain' ? '#FB923C' : cause === 'pileup' ? '#FACC15' : cause === 'wall' ? '#F472B6' : '#F87171';
      this.pushCallout(`${label} +$${cashDrop}`, color);
    }

    // Blast wave damages & launches nearby cops for glorious chain reactions!
    if (cause !== 'emp') {
      for (const other of this.cops) {
        if (!other.alive || other.id === c.id) continue;
        const bdx = other.x - c.x;
        const bdz = other.z - c.z;
        const bd = Math.hypot(bdx, bdz);
        if (bd > 0.1 && bd < 9.5) {
          other.vx += (bdx / bd) * 14;
          other.vz += (bdz / bd) * 14;
          other.hp -= 68 * (1 - bd / 11);
          if (other.hp <= 0) {
            this.wreckCop(other, 'chain', false);
          }
        }
      }
    }
  }

  private pushCallout(text: string, color: string): void {
    this.callouts.unshift({ id: this.nextCalloutId++, text, color, ttl: 1.35 });
    if (this.callouts.length > 4) this.callouts.pop();
  }

  private updateSirenLights(bundle: VehicleMeshBundle, phase: number): void {
    if (!bundle.sirenLeft || !bundle.sirenRight) return;
    const redOn = Math.sin(phase) > 0;
    const lMat = bundle.sirenLeft.material as THREE.MeshStandardMaterial;
    const rMat = bundle.sirenRight.material as THREE.MeshStandardMaterial;
    lMat.emissiveIntensity = redOn ? 2.4 : 0.15;
    rMat.emissiveIntensity = redOn ? 0.15 : 2.4;
  }

  private updateCivilians(dt: number, playerSpeed = 0): void {
    for (const civ of this.civilians) {
      if (!civ.alive) continue;
      if (civ.nearMissCooldown > 0) civ.nearMissCooldown -= dt;
      if (civ.knocked) {
        civ.x += civ.vx * dt;
        civ.z += civ.vz * dt;
        civ.vx = THREE.MathUtils.damp(civ.vx, 0, 2.8, dt);
        civ.vz = THREE.MathUtils.damp(civ.vz, 0, 2.8, dt);
        civ.yaw += civ.spinVel * dt;
        civ.spinVel = THREE.MathUtils.damp(civ.spinVel, 0, 2.6, dt);
      } else {
        if (civ.axis === 'x') civ.x += civ.dir * civ.speed * dt;
        else civ.z += civ.dir * civ.speed * dt;
      }

      const dist = Math.hypot(civ.x - this.playerX, civ.z - this.playerZ);
      if (dist > 135) {
        civ.alive = false;
        this.scene.remove(civ.bundle.group);
        continue;
      }

      // Near-miss bonus on civilian traffic!
      if (
        this.mode === 'playing' &&
        !this.onFoot &&
        civ.nearMissCooldown <= 0 &&
        playerSpeed > 19 &&
        dist > 3.6 &&
        dist < 5.6 &&
        this.playerY < 1.8
      ) {
        civ.nearMissCooldown = 3.0;
        this.playerNitro = Math.min(100, this.playerNitro + 10);
        this.addScore(65);
        this.bumpCombo();
        this.audio.playNearMiss();
        this.pushCallout(`${this.save.language === 'en' ? 'NEAR MISS!' : '아슬아슬!'} +65`, '#7DD3FC');
      }

      // Smash civilian car with weighty knockback & spin!
      if (this.mode === 'playing' && dist < 3.4 && !this.onFoot && this.playerY < 1.8) {
        const rel = Math.max(8, Math.hypot(this.playerVx, this.playerVz));
        const nx = (civ.x - this.playerX) / (dist || 0.001);
        const nz = (civ.z - this.playerZ) / (dist || 0.001);
        civ.x += nx * 1.2;
        civ.z += nz * 1.2;
        civ.knocked = true;
        civ.vx = nx * (rel * 0.9 + 8) + this.playerVx * 0.45;
        civ.vz = nz * (rel * 0.9 + 8) + this.playerVz * 0.45;
        civ.spinVel = (Math.random() < 0.5 ? -1 : 1) * Math.min(9, rel * 0.35);
        this.playerVx *= 0.89;
        this.playerVz *= 0.89;
        this.damagePlayer(this.activeSpec.canCrushProps ? 1.5 : Math.min(9, rel * 0.2));
        this.audio.playImpact(0.5);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
        this.spawnBurst(civ.x, 1.0, civ.z, 0xe2e8f0, 7);
        this.addScore(55);
        this.bumpCombo();
      }

      civ.bundle.group.position.set(civ.x, 0, civ.z);
      civ.bundle.group.rotation.y = civ.yaw;
      const wheelSpd = civ.knocked ? Math.hypot(civ.vx, civ.vz) : civ.speed;
      for (const w of civ.bundle.wheels) w.rotation.x += (wheelSpd / 0.45) * dt;
    }
    this.civilians = this.civilians.filter((c) => c.alive);
  }

  private updateHelicopter(dt: number): void {
    const shouldHave = this.wantedStars >= 4;
    if (shouldHave && !this.heliActive) {
      this.heliActive = true;
      this.heliX = this.playerX + 45;
      this.heliZ = this.playerZ - 45;
      this.heliBundle.group.visible = true;
      this.heliBundle.beam.visible = true;
      this.heliBundle.spotlightTarget.visible = true;
    } else if (!shouldHave && this.heliActive) {
      this.heliActive = false;
      this.heliBundle.group.visible = false;
      this.heliBundle.beam.visible = false;
      this.heliBundle.spotlightTarget.visible = false;
    }

    if (!this.heliActive) return;

    this.heliAngle += dt * 0.52;
    const hoverX = this.playerX + Math.cos(this.heliAngle) * 16;
    const hoverZ = this.playerZ + Math.sin(this.heliAngle) * 16;
    this.heliX = THREE.MathUtils.damp(this.heliX, hoverX, 2.2, dt);
    this.heliZ = THREE.MathUtils.damp(this.heliZ, hoverZ, 2.2, dt);

    this.heliBundle.group.position.set(this.heliX, 24, this.heliZ);
    this.heliBundle.group.rotation.y = Math.atan2(this.playerX - this.heliX, this.playerZ - this.heliZ);
    this.heliBundle.mainRotor.rotation.y += dt * 28;
    this.heliBundle.tailRotor.rotation.x += dt * 36;

    // Spotlight aims at player with slight lag
    const spotX = THREE.MathUtils.lerp(this.heliX, this.playerX, 0.92);
    const spotZ = THREE.MathUtils.lerp(this.heliZ, this.playerZ, 0.92);
    this.heliBundle.spotlightTarget.position.set(spotX, 0.1, spotZ);
    this.heliBundle.beam.position.set((this.heliX + spotX) * 0.5, 24, (this.heliZ + spotZ) * 0.5);
    this.heliBundle.beam.lookAt(spotX, 0, spotZ);
    this.heliBundle.beam.rotateX(Math.PI / 2);
  }

  private spawnShellStrike(tx: number, tz: number): void {
    const radius = 5.4;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.35, radius, 28),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(tx, 0.14, tz);

    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 28),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(tx, 0.12, tz);
    fill.scale.setScalar(0.05);

    const shell = new THREE.Mesh(
      _particleGeo,
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    shell.position.set(tx, 30, tz);

    this.scene.add(ring);
    this.scene.add(fill);
    this.scene.add(shell);

    this.shells.push({ x: tx, z: tz, timer: 0, duration: 1.55, radius, ring, fill, shell });
  }

  private updateShells(dt: number, passive: boolean): void {
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.timer += dt;
      const t = Math.min(1, s.timer / s.duration);
      s.fill.scale.setScalar(t);
      s.shell.position.y = (1 - t) * 32;
      if (t >= 1) {
        this.scene.remove(s.ring);
        this.scene.remove(s.fill);
        this.scene.remove(s.shell);
        this.shells.splice(i, 1);

        if (!passive) {
          this.audio.playExplosion();
          this.spawnBurst(s.x, 1.0, s.z, 0xf97316, 18);
          this.spawnBurst(s.x, 1.4, s.z, 0xfacc15, 10);
          const dist = Math.hypot(this.playerX - s.x, this.playerZ - s.z);
          if (dist < s.radius + 1.0) {
            this.damagePlayer(this.onFoot ? 100 : 32);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.95);
            if (this.onFoot) {
              this.triggerBusted('BLASTED');
            }
          }
        }
      }
    }
  }

  private updateSpawners(dt: number): void {
    // Police spawner scales aggressively with wanted stars
    this.spawnTimer += dt;
    const maxCops = Math.min(10, 2 + this.wantedStars * 2);
    if (this.spawnTimer > (this.wantedStars >= 3 ? 2.2 : 3.2) && this.cops.length < maxCops) {
      this.spawnTimer = 0;
      const angle = this.playerYaw + Math.PI + (Math.random() - 0.5) * 1.9;
      const dist = 56 + Math.random() * 18;
      const sx = this.playerX + Math.sin(angle) * dist;
      const sz = this.playerZ + Math.cos(angle) * dist;

      let kind: PoliceUnit['kind'] = 'patrol';
      const roll = Math.random();
      if (this.wantedStars >= 10 && roll < 0.45) kind = 'alien';
      else if (this.wantedStars >= 8 && roll < 0.25) kind = 'tank';
      else if (this.wantedStars >= 6 && roll < 0.35) kind = 'humvee';
      else if (this.wantedStars >= 5 && roll < 0.28) kind = 'tank';
      else if (this.wantedStars >= 4 && roll < 0.45) kind = 'fbi';
      else if (this.wantedStars >= 3 && roll < 0.42) kind = 'swat';
      else if (this.wantedStars >= 2 && roll < 0.65) kind = 'interceptor';

      this.spawnPolice(kind, sx, sz);
    }

    // Civilian spawner keeps streets lively
    this.civSpawnTimer += dt;
    if (this.civSpawnTimer > 2.1 && this.civilians.length < 9) {
      this.civSpawnTimer = 0;
      this.spawnCivilian();
    }

    // Roadblocks & spike strips spawn ahead of the player at 2+ / 3+ stars
    this.hazardSpawnTimer += dt;
    if (this.wantedStars >= 2 && this.hazardSpawnTimer > 6.5 && this.hazards.length < 6) {
      this.hazardSpawnTimer = 0;
      const fwdX = Math.sin(this.playerYaw);
      const fwdZ = Math.cos(this.playerYaw);
      const dist = 54;
      const hx = this.playerX + fwdX * dist;
      const hz = this.playerZ + fwdZ * dist;
      const isSpikes = this.wantedStars >= 3 && Math.random() < 0.45;
      const mesh = isSpikes ? buildSpikeStripMesh() : buildRoadblockMesh();
      mesh.position.set(hx, 0, hz);
      mesh.rotation.y = this.playerYaw;
      this.scene.add(mesh);
      this.hazards.push({
        kind: isSpikes ? 'spikes' : 'roadblock',
        mesh,
        x: hx,
        z: hz,
        yaw: this.playerYaw,
        halfW: 3.0,
        halfL: 0.6,
        alive: true,
      });
    }

    // Recycle distant hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (!h.alive || Math.hypot(h.x - this.playerX, h.z - this.playerZ) > 105) {
        this.scene.remove(h.mesh);
        this.hazards.splice(i, 1);
      }
    }
  }

  private spawnPolice(kind: PoliceUnit['kind'], x: number, z: number): void {
    const shape: VehicleShape =
      kind === 'alien'
        ? 'spaceship'
        : kind === 'tank'
          ? 'tank'
          : kind === 'humvee'
            ? 'pickup'
            : kind === 'swat'
              ? 'swat'
              : kind === 'fbi'
                ? 'van'
                : kind === 'interceptor'
                  ? 'muscle'
                  : 'sedan';
    const bodyColor =
      kind === 'alien'
        ? '#6366F1'
        : kind === 'tank'
          ? '#3F6212'
          : kind === 'humvee'
            ? '#B45309'
            : kind === 'fbi'
              ? '#0F172A'
              : kind === 'swat'
                ? '#0F172A'
                : kind === 'interceptor'
                  ? '#1E293B'
                  : '#111827';
    const accentColor = kind === 'alien' ? '#34D399' : kind === 'tank' ? '#1F2937' : '#F8FAFC';
    const bundle = buildVehicleMesh(shape, bodyColor, accentColor, this.textures.contactShadow, kind);
    bundle.group.position.set(x, 0, z);
    this.scene.add(bundle.group);

    const maxHp =
      kind === 'alien'
        ? 190
        : kind === 'tank'
          ? 240
          : kind === 'humvee'
            ? 175
            : kind === 'swat'
              ? 140
              : kind === 'fbi'
                ? 115
                : kind === 'interceptor'
                  ? 95
                  : 70;
    const speedLimit =
      kind === 'alien'
        ? 33
        : kind === 'tank'
          ? 18
          : kind === 'humvee'
            ? 25
            : kind === 'swat'
              ? 23.5
              : kind === 'fbi'
                ? 28
                : kind === 'interceptor'
                  ? 29.5
                  : 25.5;
    this.cops.push({
      id: this.nextEntityId++,
      kind,
      bundle,
      x,
      z,
      vx: 0,
      vz: 0,
      yaw: Math.atan2(this.playerX - x, this.playerZ - z),
      hp: maxHp,
      maxHp,
      halfW: kind === 'alien' ? 1.5 : kind === 'tank' ? 1.45 : kind === 'swat' || kind === 'humvee' ? 1.3 : 1.05,
      halfL: kind === 'alien' ? 1.5 : kind === 'tank' ? 2.6 : kind === 'swat' || kind === 'humvee' ? 2.7 : 2.15,
      speedLimit,
      fireCooldown: 2.5 + Math.random() * 2,
      alive: true,
      sirenPhase: Math.random() * 10,
      nearMissCooldown: 0,
    });
  }

  private spawnCivilian(): void {
    const axis: 'x' | 'z' = Math.random() < 0.5 ? 'x' : 'z';
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    // Snap perpendicular coord to a valid road tile
    const baseCx = Math.round(this.playerX / CHUNK_SIZE);
    const baseCz = Math.round(this.playerZ / CHUNK_SIZE);
    const roadIdx = (axis === 'x' ? baseCz : baseCx) + (Math.random() < 0.5 ? 0 : 2);
    const evenIdx = roadIdx % 2 === 0 ? roadIdx : roadIdx + 1;
    const perpWorld = evenIdx * CHUNK_SIZE + (dir === 1 ? 4.2 : -4.2);
    const alongWorld = (axis === 'x' ? this.playerX : this.playerZ) + (Math.random() < 0.5 ? 65 : -65);

    const x = axis === 'x' ? alongWorld : perpWorld;
    const z = axis === 'z' ? alongWorld : perpWorld;
    const yaw = axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : dir === 1 ? 0 : Math.PI;
    const shape = CIVILIAN_SHAPES[Math.floor(Math.random() * CIVILIAN_SHAPES.length)];
    const color = CIVILIAN_COLORS[Math.floor(Math.random() * CIVILIAN_COLORS.length)];
    const bundle = buildVehicleMesh(shape, color, '#1E293B', this.textures.contactShadow);
    bundle.group.position.set(x, 0, z);
    bundle.group.rotation.y = yaw;
    this.scene.add(bundle.group);

    this.civilians.push({
      id: this.nextEntityId++,
      name: shape === 'van' ? 'City Van' : shape === 'pickup' ? 'Street Pickup' : shape === 'coupe' ? 'Sport Coupe' : 'Civilian Sedan',
      shape,
      bodyColor: color,
      bundle,
      x,
      z,
      vx: 0,
      vz: 0,
      yaw,
      spinVel: 0,
      knocked: false,
      speed: 11 + Math.random() * 5,
      axis,
      dir,
      hijackable: true,
      alive: true,
      nearMissCooldown: 0,
    });
  }

  private updateZombies(dt: number, playerSpeed: number): void {
    for (const z of this.zombies) {
      if (!z.alive) continue;
      const dx = this.playerX - z.x;
      const dz = this.playerZ - z.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 90) continue;

      z.yaw = Math.atan2(dx, dz);
      const moveSpd = z.big ? 3.8 : 4.6;
      z.x += Math.sin(z.yaw) * moveSpd * dt;
      z.z += Math.cos(z.yaw) * moveSpd * dt;
      z.phase += dt * 9;
      const swing = Math.sin(z.phase) * 0.55;
      z.bundle.leftLeg.rotation.x = swing;
      z.bundle.rightLeg.rotation.x = -swing;
      z.bundle.group.position.set(z.x, 0, z.z);
      z.bundle.group.rotation.y = z.yaw;

      const hitR = z.big ? 2.4 : 1.7;
      if (dist < hitR && this.playerY < 1.8) {
        if (this.onFoot) {
          if (Math.random() < 0.08) this.audio.playImpact(0.35);
          if (dist < 1.15) {
            this.bustedProgress += dt * 0.9;
            if (this.bustedProgress >= 1) this.triggerBusted('BUSTED');
          }
        } else if (playerSpeed > 5) {
          z.alive = false;
          this.scene.remove(z.bundle.group);
          this.spawnBurst(z.x, 1.1, z.z, 0x65a30d, z.big ? 18 : 10);
          this.audio.playImpact(0.45);
          this.addScore(z.big ? 260 : 95);
          this.cashEarned += z.big ? 25 : 8;
          this.save.totalCash += z.big ? 25 : 8;
          persistSaveData(this.save);
          this.onSaveUpdate({ ...this.save });
          this.bumpCombo();
          if (z.big && !this.activeSpec.canCrushProps) {
            this.damagePlayer(10);
          }
        }
      }
    }
    this.zombies = this.zombies.filter((z) => z.alive);
  }

  private updateHijackCandidate(): void {
    if (!this.onFoot) {
      this.nearestHijack = null;
      return;
    }
    let best: typeof this.nearestHijack = null;
    if (this.abandonedCar && this.abandonedCar.hp > 0) {
      const ab = this.abandonedCar;
      const d = Math.hypot(ab.x - this.playerX, ab.z - this.playerZ);
      if (d < 5.2) {
        const label = this.save.language === 'en' ? ab.spec.name : ab.spec.nameKo;
        best = { kind: 'abandoned', dist: d, name: label };
      }
    }
    for (const sp of this.specialCars) {
      if (!sp.alive) continue;
      const d = Math.hypot(sp.x - this.playerX, sp.z - this.playerZ);
      if (d < 6.4 && (!best || d < best.dist)) {
        const label = this.save.language === 'en' ? sp.spec.name : sp.spec.nameKo;
        best = { kind: 'special', ref: sp, dist: d, name: label };
      }
    }
    for (const civ of this.civilians) {
      const d = Math.hypot(civ.x - this.playerX, civ.z - this.playerZ);
      if (d < 5.5 && (!best || d < best.dist)) {
        best = { kind: 'civilian', ref: civ, dist: d, name: civ.name };
      }
    }
    for (const cop of this.cops) {
      const d = Math.hypot(cop.x - this.playerX, cop.z - this.playerZ);
      if (d < 5.5 && (!best || d < best.dist)) {
        const label =
          this.save.language === 'en'
            ? cop.kind === 'tank'
              ? 'Army Tank'
              : cop.kind === 'swat'
                ? 'SWAT Rig'
                : 'Police Cruiser'
            : cop.kind === 'tank'
              ? '군사 탱크'
              : cop.kind === 'swat'
                ? 'SWAT 장갑차'
                : '경찰차';
        best = { kind: 'cop', ref: cop, dist: d, name: label };
      }
    }
    this.nearestHijack = best;
  }

  private damagePlayer(amount: number): void {
    if (this.mode !== 'playing' || this.onFoot || amount <= 0) return;
    if (this.activePowerUp?.kind === 'shield') {
      const reduced = this.activePowerUp.level === 2 ? 0 : amount * 0.25;
      if (reduced <= 0) return;
      amount = reduced;
    }
    this.playerHp = Math.max(0, this.playerHp - amount);
    if (amount >= 4) {
      this.hitFlash = Math.min(0.85, this.hitFlash + amount * 0.032);
    }
    if (this.playerHp <= 0 && !this.carOnFire) {
      this.carOnFire = true;
      this.fireTimer = 0;
      this.hitFlash = 0.85;
      this.audio.playImpact(0.8);
      this.spawnBurst(this.playerX, 1.4, this.playerZ, 0xf97316, 12);
    }
  }

  private addScore(points: number): void {
    const mult = this.combo > 0 ? 1 + Math.min(4, this.combo) * 0.25 : 1;
    const gain = points * mult;
    this.score += gain;
    this.heatScore += points * 0.9;
  }

  private bumpCombo(): void {
    this.combo = Math.min(12, this.combo + 1);
    this.comboTimer = 1;
  }

  private triggerBusted(reason: string): void {
    if (this.mode === 'busted') return;
    this.mode = 'busted';
    this.bustedReason = reason;
    this.audio.playBusted();
    const finalScore = Math.floor(this.score);
    if (finalScore > this.save.bestScore) {
      this.save.bestScore = finalScore;
      persistSaveData(this.save);
      this.onSaveUpdate({ ...this.save });
    }
    this.emitHud();
  }

  private getParticleMaterial(colorHex: number): THREE.MeshBasicMaterial {
    let mat = this.particleMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.particleMats.set(colorHex, mat);
    }
    return mat;
  }

  private getSmokeMaterial(colorHex: number): THREE.MeshBasicMaterial {
    let mat = this.smokeMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.8 });
      this.smokeMats.set(colorHex, mat);
    }
    return mat;
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number): void {
    const mat = this.getParticleMaterial(colorHex);
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 140) break;
      const mesh = new THREE.Mesh(_particleGeo, mat);
      const scale = 0.55 + Math.random() * 0.95;
      mesh.scale.setScalar(scale);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      const angle = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 11;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 5 + Math.random() * 9,
        vz: Math.sin(angle) * spd,
        rotSpeed: (Math.random() - 0.5) * 14,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        gravity: 24,
        scale0: scale,
      });
    }
  }

  private spawnSmoke(x: number, y: number, z: number, colorHex: number): void {
    if (this.particles.length > 140) return;
    const mat = this.getSmokeMaterial(colorHex);
    const mesh = new THREE.Mesh(_particleGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.8);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 4.5 + Math.random() * 2.5,
      vz: (Math.random() - 0.5) * 2.2,
      rotSpeed: 3,
      life: 0,
      maxLife: 0.65,
      gravity: -2,
      scale0: 0.8,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.1, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rotSpeed * dt;
      p.mesh.rotation.y += p.rotSpeed * 0.7 * dt;
      const ratio = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale0 * ratio);
    }
  }

  private spawnSkid(x: number, z: number, yaw: number): void {
    if (this.skids.length > 85) {
      const oldest = this.skids.shift()!;
      this.scene.remove(oldest.mesh);
    }
    const mesh = new THREE.Mesh(_skidGeo, _skidMat);
    mesh.position.set(x, 0.04, z);
    mesh.rotation.y = yaw;
    this.scene.add(mesh);
    this.skids.push({ mesh, life: 5.5 });
  }

  private updateSkids(dt: number): void {
    for (let i = this.skids.length - 1; i >= 0; i--) {
      this.skids[i].life -= dt;
      if (this.skids[i].life <= 0) {
        this.scene.remove(this.skids[i].mesh);
        this.skids.splice(i, 1);
      }
    }
  }

  private emitHud(): void {
    const radarRange = 64;
    const blips: RadarBlip[] = [];

    for (const c of this.cops) {
      const dx = c.x - this.playerX;
      const dz = c.z - this.playerZ;
      if (Math.hypot(dx, dz) < radarRange) {
        blips.push({
          dx,
          dz,
          kind:
            c.kind === 'alien'
              ? 'alien'
              : c.kind === 'tank'
                ? 'tank'
                : c.kind === 'humvee'
                  ? 'humvee'
                  : c.kind === 'fbi'
                    ? 'fbi'
                    : c.kind === 'swat'
                      ? 'swat'
                      : 'cop',
        });
      }
    }
    if (this.heliActive) {
      const dx = this.heliX - this.playerX;
      const dz = this.heliZ - this.playerZ;
      if (Math.hypot(dx, dz) < radarRange) blips.push({ dx, dz, kind: 'heli' });
    }
    for (const d of this.supplyDrops) {
      if (!d.alive) continue;
      blips.push({ dx: d.x - this.playerX, dz: d.z - this.playerZ, kind: 'supply' });
    }
    for (const civ of this.civilians) {
      const dx = civ.x - this.playerX;
      const dz = civ.z - this.playerZ;
      if (Math.hypot(dx, dz) < radarRange) blips.push({ dx, dz, kind: 'civilian' });
    }
    for (const p of this.world.activePickups) {
      if (!p.alive) continue;
      const dx = p.x - this.playerX;
      const dz = p.z - this.playerZ;
      if (Math.hypot(dx, dz) < radarRange) {
        blips.push({ dx, dz, kind: p.kind === 'cash' ? 'cash' : 'repair' });
      }
    }

    for (const lm of LANDMARKS) {
      const dx = lm.worldX - this.playerX;
      const dz = lm.worldZ - this.playerZ;
      if (Math.hypot(dx, dz) < 150) {
        blips.push({ dx, dz, kind: 'landmark', color: lm.radarColor });
      }
    }
    for (const sp of this.specialCars) {
      if (!sp.alive) continue;
      const dx = sp.x - this.playerX;
      const dz = sp.z - this.playerZ;
      if (Math.hypot(dx, dz) < radarRange) {
        blips.push({ dx, dz, kind: 'special' });
      }
    }
    for (const z of this.zombies) {
      if (!z.alive) continue;
      const dx = z.x - this.playerX;
      const dz = z.z - this.playerZ;
      if (Math.hypot(dx, dz) < radarRange) {
        blips.push({ dx, dz, kind: 'zombie' });
      }
    }

    const starIdx = Math.min(WANTED_THRESHOLDS.length - 1, this.wantedStars - 1);
    const currT = WANTED_THRESHOLDS[starIdx];
    const nextT = WANTED_THRESHOLDS[starIdx + 1] ?? currT + 1500;
    const wantedProgress =
      this.wantedStars >= 10 ? 1 : THREE.MathUtils.clamp((this.heatScore - currT) / (nextT - currT), 0, 1);

    let waypointDist = 0;
    if (this.waypointLandmark) {
      const lm = LANDMARKS.find((l) => l.kind === this.waypointLandmark);
      if (lm) waypointDist = Math.round(Math.hypot(lm.worldX - this.playerX, lm.worldZ - this.playerZ));
    }

    _tmpVec.set(this.playerVx, 0, this.playerVz);
    const speedKmh = Math.round(_tmpVec.length() * 3.8);

    this.onHudUpdate({
      mode: this.mode,
      playMode: this.playMode,
      score: Math.floor(this.score),
      bestScore: Math.max(this.save.bestScore, Math.floor(this.score)),
      cashEarned: this.cashEarned,
      totalCash: this.save.totalCash,
      distance: Math.floor(this.distance),
      elapsed: this.elapsed,
      speedKmh,
      wantedStars: this.wantedStars,
      wantedProgress,
      alienInvasion: this.wantedStars >= 10,
      hp: Math.ceil(this.playerHp),
      maxHp: this.playerMaxHp,
      charHp: Math.ceil(this.charHp),
      charMaxHp: this.charMaxHp,
      nitro: Math.round(this.playerNitro),
      combo: this.combo,
      comboTimer: this.comboTimer,
      copsWrecked: this.copsWrecked,
      onFoot: this.onFoot,
      canHijack: Boolean(this.nearestHijack),
      hijackTargetName: this.nearestHijack?.name ?? '',
      carOnFire: this.carOnFire,
      bustedProgress: this.bustedProgress,
      bustedReason: this.bustedReason,
      biome: this.world.getBiomeAtWorld(this.playerX, this.playerZ),
      zone: this.world.getLandmarkAtWorld(this.playerX, this.playerZ),
      activeVehicleId: this.activeSpec.id,
      activeVehicleName: this.save.language === 'en' ? this.activeSpec.name : this.activeSpec.nameKo,
      activeVehicleLevel: this.save.vehicleLevels[this.activeSpec.id] ?? 1,
      selectedCharId: this.save.selectedCharId,
      airborne: this.playerY > 0.35,
      radarBlips: blips,
      playerYaw: this.playerYaw,
      muted: this.save.muted,
      isWaterWarning: this.waterTimer > 0.4,
      isSwimming: this.isSwimming,
      royaleRadius: this.royaleRadius,
      royaleCenterX: this.royaleCenterX,
      royaleCenterZ: this.royaleCenterZ,
      playerX: this.playerX,
      playerZ: this.playerZ,
      royaleWarning: this.royaleWarning,
      powerUp: this.activePowerUp ? { ...this.activePowerUp } : null,
      supplyIncoming: this.supplyChopperActive || this.supplyDrops.some((d) => !d.landed),
      mission: this.mission ? { ...this.mission } : null,
      missionToast: this.missionToast ? { ...this.missionToast } : null,
      waypointLandmark: this.waypointLandmark,
      waypointDist,
      driftCharge: this.driftCharge,
      driftTier: this.driftTier,
      nitroActive: this.lastNitroActive,
      hitFlash: this.hitFlash,
      boostFlash: this.boostFlash,
      callouts: this.callouts.map((c): HudCallout => ({ id: c.id, text: c.text, color: c.color })),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.clearDynamicEntities();
    this.particleMats.forEach((m) => m.dispose());
    this.particleMats.clear();
    this.smokeMats.forEach((m) => m.dispose());
    this.smokeMats.clear();
    this.world.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}
