import * as THREE from 'three';
import {
  buildAirportTower,
  buildArmyGuardTower,
  buildAsteroid,
  buildBankBuilding,
  buildBuildingMesh,
  buildCircuitGrandstand,
  buildDestructibleProp,
  buildFerrisWheel,
  buildIndustrialWarehouse,
  buildMissileRack,
  buildPickupMesh,
  buildRampMesh,
  buildRuinedBuilding,
  buildSmallPlane,
  buildTileMaterialSet,
  buildTreeMesh,
} from './models';
import { ProceduralTextureSet } from './textures';
import { LandmarkKind } from './types';

export type Biome = 'city' | 'park' | 'desert' | 'coast';

export const CHUNK_SIZE = 32; // Each tile is 32x32 world units
const VIEW_RADIUS = 4;        // Stream 9x9 tiles around player

export interface LandmarkDef {
  kind: LandmarkKind;
  cx: number;
  cz: number;
  worldX: number;
  worldZ: number;
  radius: number;
  vehicleId: string;
  vehicleOffsetX: number;
  vehicleOffsetZ: number;
  radarColor: string;
}

export const LANDMARKS: LandmarkDef[] = [
  { kind: 'bank', cx: 1, cz: -1, worldX: 32, worldZ: -32, radius: 22, vehicleId: 'lambo_cop', vehicleOffsetX: 9.5, vehicleOffsetZ: 11, radarColor: '#38BDF8' },
  { kind: 'amusement', cx: -1, cz: 1, worldX: -32, worldZ: 32, radius: 22, vehicleId: 'clown_car', vehicleOffsetX: 9.5, vehicleOffsetZ: 10.5, radarColor: '#EC4899' },
  { kind: 'army', cx: -3, cz: -1, worldX: -96, worldZ: -32, radius: 24, vehicleId: 'hover_tank', vehicleOffsetX: 8.5, vehicleOffsetZ: 9.5, radarColor: '#84CC16' },
  { kind: 'airport', cx: 3, cz: 1, worldX: 96, worldZ: 32, radius: 24, vehicleId: 'formula_racer', vehicleOffsetX: -7.5, vehicleOffsetZ: 11, radarColor: '#06B6D4' },
  { kind: 'circuit', cx: 1, cz: -3, worldX: 32, worldZ: -96, radius: 24, vehicleId: 'circuit_gt', vehicleOffsetX: 0, vehicleOffsetZ: 10, radarColor: '#F43F5E' },
  { kind: 'zombie', cx: -3, cz: 3, worldX: -96, worldZ: 96, radius: 26, vehicleId: 'zombie_smasher', vehicleOffsetX: 9.5, vehicleOffsetZ: 10.5, radarColor: '#65A30D' },
  { kind: 'industrial', cx: 3, cz: -3, worldX: 96, worldZ: -96, radius: 24, vehicleId: 'fire_engine', vehicleOffsetX: -8.5, vehicleOffsetZ: 10.5, radarColor: '#F97316' },
  { kind: 'alien', cx: 3, cz: 3, worldX: 96, worldZ: 96, radius: 24, vehicleId: 'alien_ufo', vehicleOffsetX: 0, vehicleOffsetZ: 0, radarColor: '#A855F7' },
];

export const ZOMBIE_ZONE_DEF = LANDMARKS.find((l) => l.kind === 'zombie')!;

const LANDMARK_BY_CHUNK = new Map<string, LandmarkDef>();
for (const lm of LANDMARKS) {
  LANDMARK_BY_CHUNK.set(`${lm.cx},${lm.cz}`, lm);
}

export interface SolidBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface DestructibleItem {
  id: number;
  mesh: THREE.Group;
  x: number;
  z: number;
  radius: number;
  kind: 'hydrant' | 'lamp' | 'fence' | 'crate' | 'cone' | 'mailbox' | 'cactus';
  alive: boolean;
}

export interface RampItem {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  halfW: number;
  halfL: number;
}

export interface PickupItem {
  id: number;
  mesh: THREE.Group;
  x: number;
  z: number;
  kind: 'cash' | 'repair' | 'nitro';
  alive: boolean;
  phase: number;
}

interface AnimatedLandmarkRef {
  kind: 'ferris' | 'bank_siren';
  wheel?: THREE.Group;
  sirenL?: THREE.Mesh;
  sirenR?: THREE.Mesh;
}

interface WorldChunk {
  cx: number;
  cz: number;
  group: THREE.Group;
  biome: Biome;
  isRoadX: boolean;
  isRoadZ: boolean;
  isWater: boolean;
  solids: SolidBox[];
  destructibles: DestructibleItem[];
  ramps: RampItem[];
  pickups: PickupItem[];
  animated: AnimatedLandmarkRef[];
}

function hash2D(x: number, z: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967295;
  };
}

export class EndlessWorld {
  private scene: THREE.Scene;
  private textures: ProceduralTextureSet;
  private tileMats: ReturnType<typeof buildTileMaterialSet>;
  private chunks = new Map<string, WorldChunk>();
  private tileGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE);
  private nextId = 1;
  private lastCenterCx = Number.NaN;
  private lastCenterCz = Number.NaN;

  public activeSolids: SolidBox[] = [];
  public activeDestructibles: DestructibleItem[] = [];
  public activeRamps: RampItem[] = [];
  public activePickups: PickupItem[] = [];
  private activeAnimated: AnimatedLandmarkRef[] = [];

  constructor(scene: THREE.Scene, textures: ProceduralTextureSet) {
    this.scene = scene;
    this.textures = textures;
    this.tileGeo.rotateX(-Math.PI / 2);
    this.tileMats = buildTileMaterialSet(textures);
  }

  public getBiomeAt(cx: number, cz: number): Biome {
    const dist = Math.hypot(cx, cz);
    if (dist < 2.8) return 'city';
    const n = Math.sin(cx * 0.28 + 1.2) * Math.cos(cz * 0.26 - 0.7) + 0.35 * Math.sin((cx + cz) * 0.14);
    if (n > 0.55) return 'desert';
    if (n < -0.58 && dist > 4.2) return 'coast';
    if (n < -0.18) return 'park';
    return 'city';
  }

  public getBiomeAtWorld(x: number, z: number): Biome {
    return this.getBiomeAt(Math.round(x / CHUNK_SIZE), Math.round(z / CHUNK_SIZE));
  }

  public getLandmarkAtWorld(x: number, z: number): LandmarkKind | null {
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.worldX, z - lm.worldZ) <= lm.radius) {
        return lm.kind;
      }
    }
    return null;
  }

  public isRoadTile(cx: number, cz: number): { roadX: boolean; roadZ: boolean } {
    const roadX = Math.abs(cz) % 2 === 0;
    const roadZ = Math.abs(cx) % 2 === 0;
    return { roadX, roadZ };
  }

  public isRoadAtWorld(x: number, z: number): boolean {
    const cx = Math.round(x / CHUNK_SIZE);
    const cz = Math.round(z / CHUNK_SIZE);
    const key = `${cx},${cz}`;
    const chunk = this.chunks.get(key);
    if (!chunk || chunk.isWater) return false;
    return chunk.isRoadX || chunk.isRoadZ;
  }

  public isWaterAtWorld(x: number, z: number): boolean {
    const cx = Math.round(x / CHUNK_SIZE);
    const cz = Math.round(z / CHUNK_SIZE);
    const chunk = this.chunks.get(`${cx},${cz}`);
    return Boolean(chunk?.isWater);
  }

  public animateLandmarks(timeSec: number, dt: number): void {
    for (const anim of this.activeAnimated) {
      if (anim.kind === 'ferris' && anim.wheel) {
        anim.wheel.rotation.z += dt * 0.35;
      } else if (anim.kind === 'bank_siren' && anim.sirenL && anim.sirenR) {
        const flash = Math.sin(timeSec * 10) > 0;
        (anim.sirenL.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 2.6 : 0.15;
        (anim.sirenR.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.15 : 2.6;
      }
    }
  }

  public update(playerX: number, playerZ: number): void {
    const centerCx = Math.round(playerX / CHUNK_SIZE);
    const centerCz = Math.round(playerZ / CHUNK_SIZE);
    if (centerCx === this.lastCenterCx && centerCz === this.lastCenterCz) return;
    this.lastCenterCx = centerCx;
    this.lastCenterCz = centerCz;

    const needed = new Set<string>();
    for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx++) {
      for (let dz = -VIEW_RADIUS; dz <= VIEW_RADIUS; dz++) {
        const cx = centerCx + dx;
        const cz = centerCz + dz;
        const key = `${cx},${cz}`;
        needed.add(key);
        if (!this.chunks.has(key)) {
          const chunk = this.createChunk(cx, cz);
          this.chunks.set(key, chunk);
          this.scene.add(chunk.group);
        }
      }
    }

    for (const [key, chunk] of this.chunks.entries()) {
      if (!needed.has(key)) {
        this.scene.remove(chunk.group);
        this.chunks.delete(key);
      }
    }

    this.activeSolids = [];
    this.activeDestructibles = [];
    this.activeRamps = [];
    this.activePickups = [];
    this.activeAnimated = [];

    for (const chunk of this.chunks.values()) {
      for (const s of chunk.solids) this.activeSolids.push(s);
      for (const d of chunk.destructibles) if (d.alive) this.activeDestructibles.push(d);
      for (const r of chunk.ramps) this.activeRamps.push(r);
      for (const p of chunk.pickups) if (p.alive) this.activePickups.push(p);
      for (const a of chunk.animated) this.activeAnimated.push(a);
    }
  }

  public reset(): void {
    for (const chunk of this.chunks.values()) {
      this.scene.remove(chunk.group);
    }
    this.chunks.clear();
    this.lastCenterCx = Number.NaN;
    this.lastCenterCz = Number.NaN;
    this.update(0, 0);
  }

  private createChunk(cx: number, cz: number): WorldChunk {
    const group = new THREE.Group();
    const worldX = cx * CHUNK_SIZE;
    const worldZ = cz * CHUNK_SIZE;
    group.position.set(worldX, 0, worldZ);

    const landmark = LANDMARK_BY_CHUNK.get(`${cx},${cz}`);
    const biome = this.getBiomeAt(cx, cz);
    const { roadX, roadZ } = this.isRoadTile(cx, cz);
    const isWater = !landmark && biome === 'coast' && !roadX && !roadZ && hash2D(cx + 11, cz - 7) < 0.55;

    const solids: SolidBox[] = [];
    const destructibles: DestructibleItem[] = [];
    const ramps: RampItem[] = [];
    const pickups: PickupItem[] = [];
    const animated: AnimatedLandmarkRef[] = [];

    const rand = seededRand(Math.floor(hash2D(cx, cz) * 0xffffffff));

    let mat = this.tileMats.cityGround;
    if (isWater) {
      mat = this.tileMats.water;
    } else if (roadX && roadZ) {
      mat = this.tileMats.intersection;
    } else if (roadX) {
      mat = this.tileMats.roadX;
    } else if (roadZ) {
      mat = this.tileMats.roadZ;
    } else if (landmark) {
      if (landmark.kind === 'amusement') mat = this.tileMats.parkGrass;
      else if (landmark.kind === 'alien') mat = this.tileMats.desertSand;
      else mat = this.tileMats.cityGround;
    } else if (biome === 'park' || biome === 'coast') {
      mat = this.tileMats.parkGrass;
    } else if (biome === 'desert') {
      mat = this.tileMats.desertSand;
    }

    const tileMesh = new THREE.Mesh(this.tileGeo, mat);
    tileMesh.receiveShadow = true;
    tileMesh.position.y = isWater ? -0.35 : 0;
    group.add(tileMesh);

    const addProp = (
      kind: DestructibleItem['kind'],
      lx: number,
      lz: number,
      rotY = 0,
    ) => {
      const mesh = kind === 'cactus' ? buildTreeMesh('cactus') : buildDestructibleProp(kind);
      mesh.position.set(lx, 0, lz);
      mesh.rotation.y = rotY;
      group.add(mesh);
      destructibles.push({
        id: this.nextId++,
        mesh,
        x: worldX + lx,
        z: worldZ + lz,
        radius: kind === 'fence' ? 1.5 : 0.75,
        kind,
        alive: true,
      });
    };

    const addPickup = (kind: PickupItem['kind'], lx: number, lz: number) => {
      const mesh = buildPickupMesh(kind);
      mesh.position.set(lx, 0, lz);
      group.add(mesh);
      pickups.push({
        id: this.nextId++,
        mesh,
        x: worldX + lx,
        z: worldZ + lz,
        kind,
        alive: true,
        phase: rand() * Math.PI * 2,
      });
    };

    if (landmark) {
      this.populateLandmark(landmark, group, worldX, worldZ, solids, animated, addProp, addPickup);
    } else if (!isWater && (roadX || roadZ)) {
      if (!(cx === 0 && cz === 0)) {
        if (roadX && roadZ) {
          addProp('lamp', -13.5, -13.5, -Math.PI / 4);
          addProp('lamp', 13.5, 13.5, (Math.PI * 3) / 4);
          if (rand() < 0.45) addProp('hydrant', 13.5, -13.5, 0);
          if (rand() < 0.55) addPickup('cash', 0, 0);
          else if (rand() < 0.25) addPickup('repair', (rand() - 0.5) * 6, (rand() - 0.5) * 6);
        } else {
          if (rand() < 0.28) {
            const ramp = buildRampMesh();
            if (roadX) {
              const dir = rand() < 0.5 ? 1 : -1;
              ramp.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
              group.add(ramp);
              ramps.push({ x: worldX, z: worldZ, dirX: dir, dirZ: 0, halfW: 2.5, halfL: 3.4 });
              addPickup('cash', dir * 6, 0);
            } else {
              const dir = rand() < 0.5 ? 1 : -1;
              ramp.rotation.y = dir === 1 ? 0 : Math.PI;
              group.add(ramp);
              ramps.push({ x: worldX, z: worldZ, dirX: 0, dirZ: dir, halfW: 2.5, halfL: 3.4 });
              addPickup('cash', 0, dir * 6);
            }
          } else if (rand() < 0.5) {
            const count = 2 + Math.floor(rand() * 2);
            for (let i = 0; i < count; i++) {
              const off = (i - (count - 1) / 2) * 5.2;
              addPickup('cash', roadX ? off : 0, roadZ ? off : 0);
            }
          } else if (rand() < 0.16) {
            addPickup('nitro', 0, 0);
          }

          if (rand() < 0.45) {
            const side = rand() < 0.5 ? -13.2 : 13.2;
            addProp('cone', roadX ? (rand() - 0.5) * 14 : side, roadZ ? (rand() - 0.5) * 14 : side);
          }
          if (rand() < 0.35) {
            const side = rand() < 0.5 ? -14 : 14;
            addProp('mailbox', roadX ? 7 : side, roadZ ? 7 : side);
          }
        }
      }
    } else if (!isWater) {
      if (biome === 'city') {
        const roofPalette = [0x475569, 0x334155, 0x991b1b, 0x1e40af, 0xb45309, 0x0f766e, 0x6b7280];
        const bCount = rand() < 0.35 ? 2 : 1;
        if (bCount === 1) {
          const w = 13 + rand() * 8;
          const d = 13 + rand() * 8;
          const h = 10 + rand() * 24;
          const facade = this.textures.windowFacades[Math.floor(rand() * this.textures.windowFacades.length)];
          const roof = roofPalette[Math.floor(rand() * roofPalette.length)];
          const b = buildBuildingMesh(w, h, d, facade, roof);
          group.add(b);
          solids.push({ minX: worldX - w / 2, maxX: worldX + w / 2, minZ: worldZ - d / 2, maxZ: worldZ + d / 2, height: h });
        } else {
          const offsets = [[-7.2, -5.5], [7.2, 5.5]];
          for (const [ox, oz] of offsets) {
            const w = 8.5 + rand() * 3.5;
            const d = 9.5 + rand() * 3.5;
            const h = 8 + rand() * 18;
            const facade = this.textures.windowFacades[Math.floor(rand() * this.textures.windowFacades.length)];
            const roof = roofPalette[Math.floor(rand() * roofPalette.length)];
            const b = buildBuildingMesh(w, h, d, facade, roof);
            b.position.set(ox, 0, oz);
            group.add(b);
            solids.push({
              minX: worldX + ox - w / 2,
              maxX: worldX + ox + w / 2,
              minZ: worldZ + oz - d / 2,
              maxZ: worldZ + oz + d / 2,
              height: h,
            });
          }
        }
        if (rand() < 0.65) addProp('crate', -12.5, 11.5);
        if (rand() < 0.55) addProp('hydrant', 12.8, -11.5);
        if (rand() < 0.5) addProp('fence', 0, 14.2);
      } else if (biome === 'park') {
        const treeCount = 4 + Math.floor(rand() * 4);
        for (let i = 0; i < treeCount; i++) {
          const tx = (rand() - 0.5) * 22;
          const tz = (rand() - 0.5) * 22;
          const tree = buildTreeMesh(rand() < 0.45 ? 'pine' : 'oak');
          tree.scale.setScalar(0.85 + rand() * 0.45);
          tree.position.set(tx, 0, tz);
          group.add(tree);
          solids.push({ minX: worldX + tx - 0.9, maxX: worldX + tx + 0.9, minZ: worldZ + tz - 0.9, maxZ: worldZ + tz + 0.9, height: 4 });
        }
        addProp('fence', -11, 13.5);
        addProp('fence', 11, -13.5);
        if (rand() < 0.38) addPickup('cash', 0, 0);
      } else if (biome === 'desert') {
        if (rand() < 0.45) {
          const rw = 8 + rand() * 6;
          const rd = 8 + rand() * 6;
          const rh = 4.5 + rand() * 7;
          const rock = new THREE.Mesh(
            new THREE.BoxGeometry(rw, rh, rd),
            new THREE.MeshStandardMaterial({ color: 0xb97a56, roughness: 0.94 }),
          );
          rock.position.y = rh / 2;
          rock.castShadow = true;
          rock.receiveShadow = true;
          group.add(rock);
          solids.push({ minX: worldX - rw / 2, maxX: worldX + rw / 2, minZ: worldZ - rd / 2, maxZ: worldZ + rd / 2, height: rh });
        }
        const cactiCount = 3 + Math.floor(rand() * 3);
        for (let i = 0; i < cactiCount; i++) {
          const cxp = (rand() - 0.5) * 24;
          const czp = (rand() - 0.5) * 24;
          if (Math.hypot(cxp, czp) < 7) continue;
          addProp('cactus', cxp, czp, rand() * Math.PI);
        }
        if (rand() < 0.4) addProp('crate', -10, 10);
      } else {
        for (let i = 0; i < 3; i++) {
          const tx = (rand() - 0.5) * 20;
          const tz = (rand() - 0.5) * 20;
          const palm = buildTreeMesh('palm');
          palm.position.set(tx, 0, tz);
          group.add(palm);
          solids.push({ minX: worldX + tx - 0.65, maxX: worldX + tx + 0.65, minZ: worldZ + tz - 0.65, maxZ: worldZ + tz + 0.65, height: 5 });
        }
        if (rand() < 0.4) addProp('crate', 8, -8);
      }
    }

    return { cx, cz, group, biome, isRoadX: roadX, isRoadZ: roadZ, isWater, solids, destructibles, ramps, pickups, animated };
  }

  private populateLandmark(
    lm: LandmarkDef,
    group: THREE.Group,
    worldX: number,
    worldZ: number,
    solids: SolidBox[],
    animated: AnimatedLandmarkRef[],
    addProp: (kind: DestructibleItem['kind'], lx: number, lz: number, rotY?: number) => void,
    addPickup: (kind: PickupItem['kind'], lx: number, lz: number) => void,
  ): void {
    if (lm.kind === 'bank') {
      const bank = buildBankBuilding();
      bank.group.position.set(0, 0, -2.5);
      group.add(bank.group);
      solids.push({ minX: worldX - 8, maxX: worldX + 8, minZ: worldZ - 9.5, maxZ: worldZ + 4.5, height: 11 });
      animated.push({ kind: 'bank_siren', sirenL: bank.sirenL, sirenR: bank.sirenR });
      addPickup('cash', -6, 11);
      addPickup('cash', 0, 11);
      addPickup('cash', 6, 11);
    } else if (lm.kind === 'amusement') {
      const ferris = buildFerrisWheel();
      ferris.group.position.set(-2, 0, -3);
      group.add(ferris.group);
      solids.push({ minX: worldX - 6.5, maxX: worldX + 2.5, minZ: worldZ - 6, maxZ: worldZ + 0, height: 20 });
      animated.push({ kind: 'ferris', wheel: ferris.wheel });
      addProp('fence', -10, 12);
      addProp('fence', 10, 12);
      addPickup('nitro', -9, 8);
      addPickup('cash', 0, 11);
    } else if (lm.kind === 'army') {
      const tower = buildArmyGuardTower();
      tower.position.set(-9, 0, -8);
      group.add(tower);
      solids.push({ minX: worldX - 11.4, maxX: worldX - 6.6, minZ: worldZ - 10.4, maxZ: worldZ - 5.6, height: 12 });
      const rack = buildMissileRack();
      rack.position.set(7.5, 0, -8);
      group.add(rack);
      solids.push({ minX: worldX + 5.5, maxX: worldX + 9.5, minZ: worldZ - 9.5, maxZ: worldZ - 6.5, height: 6 });
      addProp('crate', -10, 6);
      addProp('crate', -6, 6);
      addPickup('repair', 0, 2);
    } else if (lm.kind === 'airport') {
      const tower = buildAirportTower();
      tower.position.set(-8.5, 0, -8);
      group.add(tower);
      solids.push({ minX: worldX - 11.2, maxX: worldX - 5.8, minZ: worldZ - 10.7, maxZ: worldZ - 5.3, height: 19 });
      const plane = buildSmallPlane();
      plane.position.set(6, 0, -4);
      plane.rotation.y = Math.PI * 0.25;
      group.add(plane);
      solids.push({ minX: worldX + 3, maxX: worldX + 9, minZ: worldZ - 7, maxZ: worldZ - 1, height: 3 });
      addProp('cone', -12, 12);
      addProp('cone', 12, 12);
      addPickup('nitro', 0, 10);
    } else if (lm.kind === 'circuit') {
      const stand = buildCircuitGrandstand();
      stand.position.set(0, 0, -7);
      group.add(stand);
      solids.push({ minX: worldX - 9, maxX: worldX + 9, minZ: worldZ - 11.5, maxZ: worldZ - 2.5, height: 9 });
      addProp('cone', -12, 9);
      addProp('cone', 12, 9);
      addPickup('nitro', -8, 10);
      addPickup('cash', 8, 10);
    } else if (lm.kind === 'zombie') {
      const ruin = buildRuinedBuilding();
      ruin.position.set(-4, 0, -5);
      group.add(ruin);
      solids.push({ minX: worldX - 10, maxX: worldX + 2, minZ: worldZ - 9.5, maxZ: worldZ - 0.5, height: 10 });
      addProp('fence', -12, 12);
      addProp('fence', -6, 12);
      addProp('fence', 12, -12);
      addProp('crate', 8, -4);
      addPickup('repair', 10, 4);
    } else if (lm.kind === 'industrial') {
      const wh = buildIndustrialWarehouse();
      wh.position.set(1, 0, -5);
      group.add(wh);
      solids.push({ minX: worldX - 6.5, maxX: worldX + 8.5, minZ: worldZ - 10.5, maxZ: worldZ + 0.5, height: 10 });
      addProp('crate', -11, 4);
      addProp('crate', 11, 6);
      addProp('hydrant', 12, 11);
      addPickup('repair', 0, 11);
    } else if (lm.kind === 'alien') {
      const crater = new THREE.Mesh(
        new THREE.RingGeometry(4.5, 9.5, 24),
        new THREE.MeshBasicMaterial({ color: 0x312e81, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
      );
      crater.rotation.x = -Math.PI / 2;
      crater.position.y = 0.06;
      group.add(crater);
      const a1 = buildAsteroid(1.2);
      a1.position.set(-9, 1.5, -8);
      group.add(a1);
      solids.push({ minX: worldX - 11.2, maxX: worldX - 6.8, minZ: worldZ - 10.2, maxZ: worldZ - 5.8, height: 4 });
      const a2 = buildAsteroid(0.95);
      a2.position.set(10, 1.2, -7);
      group.add(a2);
      solids.push({ minX: worldX + 8, maxX: worldX + 12, minZ: worldZ - 9, maxZ: worldZ - 5, height: 3 });
      const a3 = buildAsteroid(1.0);
      a3.position.set(-8, 1.2, 9);
      group.add(a3);
      solids.push({ minX: worldX - 10, maxX: worldX - 6, minZ: worldZ + 7, maxZ: worldZ + 11, height: 3 });
      addPickup('nitro', 0, 10);
      addPickup('cash', 8, 8);
    }
  }

  public dispose(): void {
    for (const chunk of this.chunks.values()) {
      this.scene.remove(chunk.group);
    }
    this.chunks.clear();
    this.tileGeo.dispose();
    Object.values(this.tileMats).forEach((m) => m.dispose());
  }
}
