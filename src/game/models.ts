import * as THREE from 'three';
import { CharacterSpec, VehicleShape } from './types';
import { ProceduralTextureSet } from './textures';

export interface VehicleMeshBundle {
  group: THREE.Group;
  bodyPivot: THREE.Group; // tilts/rolls with suspension & drifts
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  sirenLeft?: THREE.Mesh;
  sirenRight?: THREE.Mesh;
  turret?: THREE.Group;
  shadowPlane: THREE.Mesh;
  nitroFlameL?: THREE.Mesh;
  nitroFlameR?: THREE.Mesh;
}

export interface CharacterMeshBundle {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
}

export interface HelicopterBundle {
  group: THREE.Group;
  mainRotor: THREE.Object3D;
  tailRotor: THREE.Object3D;
  spotlightTarget: THREE.Mesh;
  beam: THREE.Mesh;
}

// Shared small geometries for crisp performance
const _unitBox = new THREE.BoxGeometry(1, 1, 1);
const _unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const _coneGeo = new THREE.ConeGeometry(0.5, 1, 8);
const _flameGeo = new THREE.ConeGeometry(0.18, 0.9, 6);
_flameGeo.rotateX(Math.PI / 2);

const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.88, metalness: 0.08 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.78 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.65 });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.85 });
const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.2 });
const headLightMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 0.85, roughness: 0.25 });
const tailLightMat = new THREE.MeshStandardMaterial({ color: 0xfca5a5, emissive: 0xef4444, emissiveIntensity: 0.8, roughness: 0.3 });
const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 });

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(_unitBox, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addWheel(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  radius: number,
  width: number,
  isFront: boolean,
  wheels: THREE.Object3D[],
  frontPivots: THREE.Object3D[],
): void {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  const wheelGroup = new THREE.Group();

  const tire = new THREE.Mesh(_unitCyl, tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.scale.set(radius * 2, width, radius * 2);
  tire.castShadow = true;
  wheelGroup.add(tire);

  const rim = new THREE.Mesh(_unitCyl, rimMat);
  rim.rotation.z = Math.PI / 2;
  rim.scale.set(radius * 1.15, width + 0.04, radius * 1.15);
  wheelGroup.add(rim);

  pivot.add(wheelGroup);
  parent.add(pivot);
  wheels.push(wheelGroup);
  if (isFront) frontPivots.push(pivot);
}

export function buildVehicleMesh(
  shape: VehicleShape,
  bodyColorHex: string,
  accentColorHex: string,
  contactShadowTex: THREE.Texture,
  isPolice?: 'patrol' | 'interceptor' | 'swat' | 'fbi' | 'humvee' | 'tank' | 'alien',
): VehicleMeshBundle {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bodyColorHex),
    roughness: shape === 'tank' ? 0.68 : 0.34,
    metalness: shape === 'tank' ? 0.35 : 0.42,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColorHex),
    roughness: 0.42,
    metalness: 0.3,
  });

  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];
  let sirenLeft: THREE.Mesh | undefined;
  let sirenRight: THREE.Mesh | undefined;
  let turret: THREE.Group | undefined;

  let shadowW = 2.9;
  let shadowL = 5.0;

  if (shape === 'sedan' || shape === 'coupe' || shape === 'muscle') {
    const isCoupe = shape === 'coupe' || shape === 'muscle';
    const len = shape === 'muscle' ? 4.5 : 4.2;
    const wid = isCoupe ? 2.1 : 1.98;
    const hullH = isCoupe ? 0.62 : 0.72;
    shadowW = wid + 0.9;
    shadowL = len + 1.0;

    // Lower chassis
    addBox(bodyPivot, wid, hullH, len, 0, 0.42 + hullH / 2, 0, bodyMat);
    // Front/rear bumpers
    addBox(bodyPivot, wid + 0.08, 0.24, 0.26, 0, 0.46, len / 2 + 0.05, chromeMat);
    addBox(bodyPivot, wid + 0.08, 0.24, 0.26, 0, 0.46, -len / 2 - 0.05, chromeMat);
    // Hood stripe / scoop
    if (shape === 'muscle') {
      addBox(bodyPivot, 0.48, 0.06, len * 0.96, 0, 0.42 + hullH + 0.03, 0, accentMat);
      addBox(bodyPivot, 0.72, 0.2, 0.95, 0, 0.42 + hullH + 0.1, 0.95, darkTrimMat);
    } else if (isCoupe) {
      addBox(bodyPivot, 0.36, 0.05, len * 0.95, 0, 0.42 + hullH + 0.025, 0, accentMat);
    }
    // Cabin greenhouse
    const cabLen = isCoupe ? 1.9 : 2.1;
    const cabH = isCoupe ? 0.56 : 0.64;
    addBox(bodyPivot, wid - 0.22, cabH, cabLen, 0, 0.42 + hullH + cabH / 2 - 0.02, -0.22, glassMat);
    addBox(bodyPivot, wid - 0.28, 0.12, cabLen - 0.14, 0, 0.42 + hullH + cabH, -0.22, isPolice === 'patrol' ? accentMat : bodyMat);
    // Spoiler for coupe/muscle
    if (isCoupe) {
      addBox(bodyPivot, wid - 0.1, 0.1, 0.38, 0, 0.42 + hullH + 0.34, -len / 2 + 0.28, accentMat);
      addBox(bodyPivot, 0.12, 0.32, 0.2, -wid / 2 + 0.32, 0.42 + hullH + 0.16, -len / 2 + 0.28, darkTrimMat);
      addBox(bodyPivot, 0.12, 0.32, 0.2, wid / 2 - 0.32, 0.42 + hullH + 0.16, -len / 2 + 0.28, darkTrimMat);
    }
    // Lights
    addBox(bodyPivot, 0.44, 0.2, 0.1, -wid / 2 + 0.34, 0.72, len / 2 + 0.02, headLightMat, false);
    addBox(bodyPivot, 0.44, 0.2, 0.1, wid / 2 - 0.34, 0.72, len / 2 + 0.02, headLightMat, false);
    addBox(bodyPivot, 0.48, 0.2, 0.1, -wid / 2 + 0.34, 0.72, -len / 2 - 0.02, tailLightMat, false);
    addBox(bodyPivot, 0.48, 0.2, 0.1, wid / 2 - 0.34, 0.72, -len / 2 - 0.02, tailLightMat, false);
    // Exhaust tips
    addBox(bodyPivot, 0.18, 0.14, 0.24, -0.46, 0.44, -len / 2 - 0.12, darkTrimMat);
    addBox(bodyPivot, 0.18, 0.14, 0.24, 0.46, 0.44, -len / 2 - 0.12, darkTrimMat);

    // Police / FBI lightbar
    if (isPolice === 'patrol' || isPolice === 'interceptor' || isPolice === 'fbi') {
      const barY = isPolice === 'fbi' ? 0.42 + hullH + 0.1 : 0.42 + hullH + cabH + 0.16;
      const barZ = isPolice === 'fbi' ? len / 2 + 0.04 : -0.18;
      if (isPolice !== 'fbi') {
        addBox(bodyPivot, 1.15, 0.08, 0.32, 0, barY - 0.04, barZ, darkTrimMat);
      }
      sirenLeft = addBox(
        bodyPivot,
        isPolice === 'fbi' ? 0.38 : 0.52,
        isPolice === 'fbi' ? 0.14 : 0.18,
        isPolice === 'fbi' ? 0.14 : 0.26,
        isPolice === 'fbi' ? -0.34 : -0.3,
        barY + (isPolice === 'fbi' ? 0 : 0.06),
        barZ,
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.6, roughness: 0.2 }),
        false,
      );
      sirenRight = addBox(
        bodyPivot,
        isPolice === 'fbi' ? 0.38 : 0.52,
        isPolice === 'fbi' ? 0.14 : 0.18,
        isPolice === 'fbi' ? 0.14 : 0.26,
        isPolice === 'fbi' ? 0.34 : 0.3,
        barY + (isPolice === 'fbi' ? 0 : 0.06),
        barZ,
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.6, roughness: 0.2 }),
        false,
      );
      // Push bar on front
      addBox(bodyPivot, 1.3, 0.48, 0.18, 0, 0.62, len / 2 + 0.2, darkTrimMat);
    }

    addWheel(group, -wid / 2 - 0.04, 0.38, len / 2 - 0.85, 0.38, 0.28, true, wheels, frontWheelPivots);
    addWheel(group, wid / 2 + 0.04, 0.38, len / 2 - 0.85, 0.38, 0.28, true, wheels, frontWheelPivots);
    addWheel(group, -wid / 2 - 0.04, 0.38, -len / 2 + 0.85, 0.38, 0.28, false, wheels, frontWheelPivots);
    addWheel(group, wid / 2 + 0.04, 0.38, -len / 2 + 0.85, 0.38, 0.28, false, wheels, frontWheelPivots);
  } else if (shape === 'buggy') {
    shadowW = 2.8;
    shadowL = 4.4;
    // Open chassis tub
    addBox(bodyPivot, 1.65, 0.48, 3.3, 0, 0.66, 0, bodyMat);
    addBox(bodyPivot, 1.25, 0.32, 1.2, 0, 0.86, 0.9, accentMat);
    // Roll cage bars
    addBox(bodyPivot, 0.12, 0.95, 0.12, -0.68, 1.32, 0.2, accentMat);
    addBox(bodyPivot, 0.12, 0.95, 0.12, 0.68, 1.32, 0.2, accentMat);
    addBox(bodyPivot, 0.12, 0.95, 0.12, -0.68, 1.32, -0.85, accentMat);
    addBox(bodyPivot, 0.12, 0.95, 0.12, 0.68, 1.32, -0.85, accentMat);
    addBox(bodyPivot, 1.48, 0.12, 1.2, 0, 1.78, -0.32, accentMat);
    // Engine block in back
    addBox(bodyPivot, 1.0, 0.5, 0.8, 0, 1.12, -1.25, chromeMat);
    addBox(bodyPivot, 0.35, 0.2, 0.1, -0.5, 0.72, 1.66, headLightMat, false);
    addBox(bodyPivot, 0.35, 0.2, 0.1, 0.5, 0.72, 1.66, headLightMat, false);
    addBox(bodyPivot, 0.35, 0.18, 0.1, -0.5, 0.72, -1.66, tailLightMat, false);
    addBox(bodyPivot, 0.35, 0.18, 0.1, 0.5, 0.72, -1.66, tailLightMat, false);
    // Wide off-road tires
    addWheel(group, -1.04, 0.46, 1.22, 0.46, 0.36, true, wheels, frontWheelPivots);
    addWheel(group, 1.04, 0.46, 1.22, 0.46, 0.36, true, wheels, frontWheelPivots);
    addWheel(group, -1.1, 0.52, -1.15, 0.52, 0.44, false, wheels, frontWheelPivots);
    addWheel(group, 1.1, 0.52, -1.15, 0.52, 0.44, false, wheels, frontWheelPivots);
  } else if (shape === 'pickup' || shape === 'monster') {
    const isMonster = shape === 'monster';
    const lift = isMonster ? 0.55 : 0.08;
    const wR = isMonster ? 0.84 : 0.48;
    shadowW = isMonster ? 3.8 : 3.2;
    shadowL = 5.4;

    addBox(bodyPivot, 2.25, 0.78, 4.7, 0, 0.62 + lift + 0.39, 0, bodyMat);
    // Cab
    addBox(bodyPivot, 2.08, 0.78, 1.85, 0, 0.62 + lift + 1.16, 0.38, glassMat);
    addBox(bodyPivot, 2.02, 0.16, 1.75, 0, 0.62 + lift + 1.56, 0.38, bodyMat);
    // Bed liner
    addBox(bodyPivot, 1.85, 0.25, 1.8, 0, 0.62 + lift + 0.72, -1.3, darkTrimMat);
    // Roll bar / light rack
    addBox(bodyPivot, 1.9, 0.14, 0.14, 0, 0.62 + lift + 1.68, -0.58, accentMat);
    addBox(bodyPivot, 0.14, 0.85, 0.14, -0.88, 0.62 + lift + 1.25, -0.58, accentMat);
    addBox(bodyPivot, 0.14, 0.85, 0.14, 0.88, 0.62 + lift + 1.25, -0.58, accentMat);
    // Bumpers & lights
    addBox(bodyPivot, 2.38, 0.3, 0.28, 0, 0.62 + lift + 0.1, 2.4, chromeMat);
    addBox(bodyPivot, 0.44, 0.24, 0.1, -0.72, 0.62 + lift + 0.45, 2.36, headLightMat, false);
    addBox(bodyPivot, 0.44, 0.24, 0.1, 0.72, 0.62 + lift + 0.45, 2.36, headLightMat, false);
    addBox(bodyPivot, 0.4, 0.28, 0.1, -0.84, 0.62 + lift + 0.48, -2.36, tailLightMat, false);
    addBox(bodyPivot, 0.4, 0.28, 0.1, 0.84, 0.62 + lift + 0.48, -2.36, tailLightMat, false);

    const wX = isMonster ? 1.38 : 1.18;
    addWheel(group, -wX, wR, 1.45, wR, isMonster ? 0.62 : 0.36, true, wheels, frontWheelPivots);
    addWheel(group, wX, wR, 1.45, wR, isMonster ? 0.62 : 0.36, true, wheels, frontWheelPivots);
    addWheel(group, -wX, wR, -1.45, wR, isMonster ? 0.62 : 0.36, false, wheels, frontWheelPivots);
    addWheel(group, wX, wR, -1.45, wR, isMonster ? 0.62 : 0.36, false, wheels, frontWheelPivots);
  } else if (shape === 'van' || shape === 'swat') {
    const isSwat = shape === 'swat' || isPolice === 'swat';
    const len = isSwat ? 5.5 : 5.0;
    const wid = isSwat ? 2.5 : 2.28;
    shadowW = wid + 1.0;
    shadowL = len + 1.0;

    // Lower armor skirt
    addBox(bodyPivot, wid, 0.82, len, 0, 0.86, 0, bodyMat);
    // Tall boxy upper cabin
    addBox(bodyPivot, wid - 0.08, 1.18, len - 0.5, 0, 1.82, -0.18, bodyMat);
    // Slanted windshield & side strip
    addBox(bodyPivot, wid - 0.24, 0.62, 0.25, 0, 1.88, len / 2 - 0.42, glassMat);
    addBox(bodyPivot, wid + 0.04, 0.16, len - 0.2, 0, 1.25, 0, accentMat);
    // Bullbar
    addBox(bodyPivot, wid - 0.2, 0.72, 0.28, 0, 0.88, len / 2 + 0.18, darkTrimMat);
    // Headlights/taillights
    addBox(bodyPivot, 0.42, 0.24, 0.1, -wid / 2 + 0.4, 0.92, len / 2 + 0.02, headLightMat, false);
    addBox(bodyPivot, 0.42, 0.24, 0.1, wid / 2 - 0.4, 0.92, len / 2 + 0.02, headLightMat, false);
    addBox(bodyPivot, 0.35, 0.42, 0.1, -wid / 2 + 0.3, 1.0, -len / 2 - 0.02, tailLightMat, false);
    addBox(bodyPivot, 0.35, 0.42, 0.1, wid / 2 - 0.3, 1.0, -len / 2 - 0.02, tailLightMat, false);

    if (isSwat) {
      addBox(bodyPivot, 1.25, 0.12, 0.34, 0, 2.48, 0.7, darkTrimMat);
      sirenLeft = addBox(
        bodyPivot,
        0.56,
        0.2,
        0.28,
        -0.32,
        2.58,
        0.7,
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.6, roughness: 0.2 }),
        false,
      );
      sirenRight = addBox(
        bodyPivot,
        0.56,
        0.2,
        0.28,
        0.32,
        2.58,
        0.7,
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.6, roughness: 0.2 }),
        false,
      );
      // Roof hatch
      addBox(bodyPivot, 0.9, 0.22, 0.9, 0, 2.5, -0.8, darkTrimMat);
    }

    addWheel(group, -wid / 2 - 0.04, 0.48, len / 2 - 1.05, 0.48, 0.36, true, wheels, frontWheelPivots);
    addWheel(group, wid / 2 + 0.04, 0.48, len / 2 - 1.05, 0.48, 0.36, true, wheels, frontWheelPivots);
    addWheel(group, -wid / 2 - 0.04, 0.48, -len / 2 + 1.05, 0.48, 0.36, false, wheels, frontWheelPivots);
    addWheel(group, wid / 2 + 0.04, 0.48, -len / 2 + 1.05, 0.48, 0.36, false, wheels, frontWheelPivots);
  } else if (shape === 'firetruck') {
    shadowW = 3.6;
    shadowL = 6.9;
    addBox(bodyPivot, 2.48, 0.9, 6.2, 0, 0.95, 0, bodyMat);
    addBox(bodyPivot, 2.4, 1.25, 2.0, 0, 1.98, 2.0, bodyMat);
    addBox(bodyPivot, 2.22, 0.62, 0.24, 0, 2.05, 2.95, glassMat);
    addBox(bodyPivot, 2.52, 0.22, 6.22, 0, 1.1, 0, accentMat);
    // Ladder on roof
    addBox(bodyPivot, 0.9, 0.24, 4.1, 0, 1.62, -0.8, chromeMat);
    // Lights
    sirenLeft = addBox(
      bodyPivot,
      0.56,
      0.2,
      0.28,
      -0.5,
      2.68,
      2.4,
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5, roughness: 0.2 }),
      false,
    );
    sirenRight = addBox(
      bodyPivot,
      0.56,
      0.2,
      0.28,
      0.5,
      2.68,
      2.4,
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xf8fafc, emissiveIntensity: 1.2, roughness: 0.2 }),
      false,
    );
    addBox(bodyPivot, 0.44, 0.26, 0.1, -0.85, 0.85, 3.12, headLightMat, false);
    addBox(bodyPivot, 0.44, 0.26, 0.1, 0.85, 0.85, 3.12, headLightMat, false);

    addWheel(group, -1.28, 0.52, 2.0, 0.52, 0.36, true, wheels, frontWheelPivots);
    addWheel(group, 1.28, 0.52, 2.0, 0.52, 0.36, true, wheels, frontWheelPivots);
    addWheel(group, -1.28, 0.52, -1.1, 0.52, 0.38, false, wheels, frontWheelPivots);
    addWheel(group, 1.28, 0.52, -1.1, 0.52, 0.38, false, wheels, frontWheelPivots);
    addWheel(group, -1.28, 0.52, -2.25, 0.52, 0.38, false, wheels, frontWheelPivots);
    addWheel(group, 1.28, 0.52, -2.25, 0.52, 0.38, false, wheels, frontWheelPivots);
  } else if (shape === 'formula') {
    shadowW = 3.0;
    shadowL = 5.4;
    // Sleek central monocoque
    addBox(bodyPivot, 0.96, 0.44, 4.4, 0, 0.5, 0, bodyMat);
    addBox(bodyPivot, 1.48, 0.34, 1.85, 0, 0.46, -0.25, bodyMat);
    // Front wing
    addBox(bodyPivot, 2.32, 0.14, 0.65, 0, 0.24, 2.18, accentMat);
    // Rear wing
    addBox(bodyPivot, 2.1, 0.14, 0.55, 0, 1.12, -2.02, accentMat);
    addBox(bodyPivot, 0.14, 0.68, 0.4, -0.68, 0.78, -2.0, accentMat);
    addBox(bodyPivot, 0.14, 0.68, 0.4, 0.68, 0.78, -2.0, accentMat);
    // Driver helmet + airbox
    addBox(bodyPivot, 0.48, 0.48, 0.48, 0, 0.88, -0.08, chromeMat);
    addBox(bodyPivot, 0.38, 0.45, 0.85, 0, 0.86, -0.78, bodyMat);
    // Open wheels
    addWheel(group, -1.04, 0.36, 1.48, 0.36, 0.34, true, wheels, frontWheelPivots);
    addWheel(group, 1.04, 0.36, 1.48, 0.36, 0.34, true, wheels, frontWheelPivots);
    addWheel(group, -1.1, 0.42, -1.48, 0.42, 0.48, false, wheels, frontWheelPivots);
    addWheel(group, 1.1, 0.42, -1.48, 0.42, 0.48, false, wheels, frontWheelPivots);
  } else if (shape === 'lambo' || shape === 'racer') {
    const isLambo = shape === 'lambo';
    shadowW = 3.1;
    shadowL = 5.4;
    // Ultra-low wedge supercar silhouette
    addBox(bodyPivot, 2.24, 0.48, 4.55, 0, 0.56, 0, bodyMat);
    addBox(bodyPivot, 1.98, 0.24, 1.25, 0, 0.78, 1.2, bodyMat);
    addBox(bodyPivot, 0.42, 0.05, 4.5, 0, 0.82, 0, accentMat);
    // Low aggressive canopy
    addBox(bodyPivot, 1.82, 0.44, 1.95, 0, 1.02, -0.15, glassMat);
    addBox(bodyPivot, 1.72, 0.1, 1.55, 0, 1.26, -0.25, bodyMat);
    // Side air intakes
    addBox(bodyPivot, 0.22, 0.36, 1.35, -1.12, 0.62, -0.65, darkTrimMat);
    addBox(bodyPivot, 0.22, 0.36, 1.35, 1.12, 0.62, -0.65, darkTrimMat);
    // Wide GT rear wing
    addBox(bodyPivot, 2.34, 0.1, 0.44, 0, 1.28, -2.05, accentMat);
    addBox(bodyPivot, 0.1, 0.46, 0.28, -0.78, 1.04, -2.02, darkTrimMat);
    addBox(bodyPivot, 0.1, 0.46, 0.28, 0.78, 1.04, -2.02, darkTrimMat);
    // Lights
    addBox(bodyPivot, 0.52, 0.12, 0.1, -0.74, 0.62, 2.28, headLightMat, false);
    addBox(bodyPivot, 0.52, 0.12, 0.1, 0.74, 0.62, 2.28, headLightMat, false);
    addBox(bodyPivot, 0.58, 0.12, 0.1, -0.72, 0.66, -2.28, tailLightMat, false);
    addBox(bodyPivot, 0.58, 0.12, 0.1, 0.72, 0.66, -2.28, tailLightMat, false);
    if (isLambo && (isPolice === 'interceptor' || isPolice === 'patrol')) {
      addBox(bodyPivot, 1.05, 0.08, 0.26, 0, 1.36, -0.22, darkTrimMat);
      sirenLeft = addBox(
        bodyPivot,
        0.46,
        0.16,
        0.22,
        -0.26,
        1.44,
        -0.22,
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.7, roughness: 0.2 }),
        false,
      );
      sirenRight = addBox(
        bodyPivot,
        0.46,
        0.16,
        0.22,
        0.26,
        1.44,
        -0.22,
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.7, roughness: 0.2 }),
        false,
      );
    }
    addWheel(group, -1.16, 0.36, 1.4, 0.36, 0.32, true, wheels, frontWheelPivots);
    addWheel(group, 1.16, 0.36, 1.4, 0.36, 0.32, true, wheels, frontWheelPivots);
    addWheel(group, -1.18, 0.4, -1.42, 0.4, 0.4, false, wheels, frontWheelPivots);
    addWheel(group, 1.18, 0.4, -1.42, 0.4, 0.4, false, wheels, frontWheelPivots);
  } else if (shape === 'clown') {
    shadowW = 2.8;
    shadowL = 4.2;
    // Playful tall boxy carnival car with polka dots & giant horn bow
    addBox(bodyPivot, 1.88, 0.85, 3.25, 0, 0.82, 0, bodyMat);
    addBox(bodyPivot, 1.74, 0.72, 1.85, 0, 1.56, -0.15, glassMat);
    addBox(bodyPivot, 1.82, 0.2, 1.92, 0, 1.98, -0.15, accentMat);
    // Giant clown red nose bumper
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25 }),
    );
    nose.position.set(0, 0.72, 1.72);
    bodyPivot.add(nose);
    // Big goofy polka-dots
    const dotMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 });
    addBox(bodyPivot, 0.08, 0.36, 0.36, -0.96, 0.9, 0.5, dotMat, false);
    addBox(bodyPivot, 0.08, 0.36, 0.36, 0.96, 0.9, -0.5, dotMat, false);
    // Spinning flower/propeller topper
    addBox(bodyPivot, 0.16, 0.4, 0.16, 0, 2.2, -0.15, chromeMat);
    addBox(bodyPivot, 1.1, 0.12, 0.22, 0, 2.42, -0.15, accentMat);
    // Oversized rear wheels
    addWheel(group, -1.04, 0.36, 1.0, 0.36, 0.3, true, wheels, frontWheelPivots);
    addWheel(group, 1.04, 0.36, 1.0, 0.36, 0.3, true, wheels, frontWheelPivots);
    addWheel(group, -1.1, 0.52, -1.05, 0.52, 0.38, false, wheels, frontWheelPivots);
    addWheel(group, 1.1, 0.52, -1.05, 0.52, 0.38, false, wheels, frontWheelPivots);
  } else if (shape === 'zombie') {
    shadowW = 3.6;
    shadowL = 6.0;
    // Heavy apocalyptic armored truck with spiked plow
    addBox(bodyPivot, 2.45, 0.96, 5.2, 0, 1.02, 0, bodyMat);
    addBox(bodyPivot, 2.32, 1.02, 2.2, 0, 1.92, 0.4, bodyMat);
    addBox(bodyPivot, 2.08, 0.46, 0.22, 0, 1.96, 1.48, glassMat);
    // Front wedge ramming plow
    addBox(bodyPivot, 2.8, 0.72, 0.6, 0, 0.68, 2.85, accentMat);
    for (let sx = -1.1; sx <= 1.11; sx += 0.55) {
      const sp = new THREE.Mesh(_coneGeo, chromeMat);
      sp.rotation.x = Math.PI / 2;
      sp.scale.set(0.28, 0.68, 0.28);
      sp.position.set(sx, 0.68, 3.28);
      bodyPivot.add(sp);
    }
    // Roof steel cage + hazard light
    addBox(bodyPivot, 1.8, 0.3, 1.8, 0, 2.52, -1.2, darkTrimMat);
    addBox(bodyPivot, 0.55, 0.28, 0.35, 0, 2.55, 0.85, new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 1.4 }));
    addWheel(group, -1.36, 0.6, 1.65, 0.6, 0.48, true, wheels, frontWheelPivots);
    addWheel(group, 1.36, 0.6, 1.65, 0.6, 0.48, true, wheels, frontWheelPivots);
    addWheel(group, -1.36, 0.64, -1.6, 0.64, 0.52, false, wheels, frontWheelPivots);
    addWheel(group, 1.36, 0.64, -1.6, 0.64, 0.52, false, wheels, frontWheelPivots);
  } else if (shape === 'spaceship') {
    shadowW = 4.0;
    shadowL = 4.0;
    // Hovering UFO saucer!
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.15, 0.55, 20), bodyMat);
    disc.position.y = 1.3;
    disc.castShadow = true;
    bodyPivot.add(disc);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.45, roughness: 0.12, metalness: 0.45 }),
    );
    dome.position.y = 1.54;
    bodyPivot.add(dome);
    // Glowing perimeter rim nodes
    const glowMat = new THREE.MeshStandardMaterial({ color: accentColorHex, emissive: accentColorHex, emissiveIntensity: 1.5, roughness: 0.2 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addBox(bodyPivot, 0.3, 0.2, 0.3, Math.cos(a) * 1.92, 1.24, Math.sin(a) * 1.92, glowMat, false);
    }
    // Soft underside tractor glow
    const hoverGlow = new THREE.Mesh(
      new THREE.CircleGeometry(1.2, 16),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
    );
    hoverGlow.rotation.x = -Math.PI / 2;
    hoverGlow.position.y = 0.25;
    bodyPivot.add(hoverGlow);
  } else {
    // TANK (player legendary or 5-star army tank)
    shadowW = 3.9;
    shadowL = 6.0;
    // Left & right armored treads
    addBox(bodyPivot, 0.72, 0.88, 5.2, -1.18, 0.46, 0, darkTrimMat);
    addBox(bodyPivot, 0.72, 0.88, 5.2, 1.18, 0.46, 0, darkTrimMat);
    // Road wheels inside treads
    for (let rz = -1.9; rz <= 1.9; rz += 0.95) {
      addWheel(group, -1.18, 0.38, rz, 0.36, 0.78, false, wheels, frontWheelPivots);
      addWheel(group, 1.18, 0.38, rz, 0.36, 0.78, false, wheels, frontWheelPivots);
    }
    // Main armored hull
    addBox(bodyPivot, 1.95, 0.82, 4.65, 0, 0.84, 0, bodyMat);
    addBox(bodyPivot, 1.55, 0.3, 0.6, 0, 0.92, 2.25, accentMat);
    // Rotating turret
    turret = new THREE.Group();
    turret.position.set(0, 1.52, -0.15);
    addBox(turret, 1.75, 0.74, 2.15, 0, 0, 0, bodyMat);
    addBox(turret, 0.56, 0.24, 0.56, -0.35, 0.44, -0.25, accentMat);
    // Cannon barrel
    const barrel = new THREE.Mesh(_unitCyl, darkTrimMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.scale.set(0.28, 2.85, 0.28);
    barrel.position.set(0, 0.05, 1.95);
    barrel.castShadow = true;
    turret.add(barrel);
    // Muzzle tip
    const muzzle = new THREE.Mesh(_unitCyl, chromeMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.scale.set(0.4, 0.34, 0.4);
    muzzle.position.set(0, 0.05, 3.3);
    turret.add(muzzle);

    bodyPivot.add(turret);
  }

  // Nitro flames (visible only when boosting)
  const flameL = new THREE.Mesh(_flameGeo, flameMat);
  flameL.position.set(-0.46, 0.48, -shadowL / 2 + 0.15);
  flameL.rotation.x = Math.PI;
  flameL.visible = false;
  bodyPivot.add(flameL);

  const flameR = new THREE.Mesh(_flameGeo, flameMat);
  flameR.position.set(0.46, 0.48, -shadowL / 2 + 0.15);
  flameR.rotation.x = Math.PI;
  flameR.visible = false;
  bodyPivot.add(flameR);

  // Soft contact shadow plane directly beneath vehicle
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowW, shadowL),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.05;
  group.add(shadowPlane);

  return {
    group,
    bodyPivot,
    wheels,
    frontWheelPivots,
    sirenLeft,
    sirenRight,
    turret,
    shadowPlane,
    nitroFlameL: flameL,
    nitroFlameR: flameR,
  };
}

export function buildCharacterMesh(spec?: CharacterSpec): CharacterMeshBundle {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: spec ? new THREE.Color(spec.skinColor) : 0xfcd3a1, roughness: 0.7 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: spec ? new THREE.Color(spec.jacketColor) : 0xf97316, roughness: 0.6 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: spec ? new THREE.Color(spec.pantsColor) : 0x1e293b, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: spec ? new THREE.Color(spec.hairColor) : 0x1f2937, roughness: 0.85 });
  const accMat = new THREE.MeshStandardMaterial({
    color: spec?.accessoryColor ? new THREE.Color(spec.accessoryColor) : 0xfacc15,
    roughness: 0.45,
    metalness: spec?.accessory === 'crown' ? 0.75 : 0.2,
  });

  // Torso
  addBox(group, 0.66, 0.72, 0.36, 0, 1.04, 0, jacketMat);
  // Head + sunglasses + hair
  addBox(group, 0.52, 0.52, 0.52, 0, 1.66, 0, skinMat);
  addBox(group, 0.56, 0.18, 0.56, 0, 1.92, -0.02, hairMat);
  addBox(group, 0.48, 0.14, 0.08, 0, 1.68, 0.25, darkTrimMat, false);

  // Accessories from Character Select catalog
  const acc = spec?.accessory ?? 'none';
  if (acc === 'cap') {
    addBox(group, 0.58, 0.2, 0.58, 0, 1.98, 0, accMat);
    addBox(group, 0.54, 0.08, 0.3, 0, 1.92, 0.36, accMat);
  } else if (acc === 'helmet') {
    addBox(group, 0.64, 0.6, 0.62, 0, 1.72, 0, accMat);
    addBox(group, 0.52, 0.22, 0.12, 0, 1.72, 0.3, glassMat, false);
  } else if (acc === 'cop_hat') {
    addBox(group, 0.62, 0.22, 0.62, 0, 2.02, 0, accMat);
    addBox(group, 0.56, 0.08, 0.28, 0, 1.92, 0.34, darkTrimMat);
    addBox(group, 0.14, 0.14, 0.06, 0, 2.03, 0.32, new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8 }), false);
  } else if (acc === 'clown_hair') {
    addBox(group, 0.22, 0.28, 0.44, -0.34, 1.82, 0, accMat);
    addBox(group, 0.22, 0.28, 0.44, 0.34, 1.82, 0, accMat);
    addBox(group, 0.14, 0.14, 0.14, 0, 1.6, 0.3, new THREE.MeshStandardMaterial({ color: 0xef4444 }), false);
  } else if (acc === 'crown') {
    addBox(group, 0.58, 0.24, 0.58, 0, 2.05, 0, accMat);
    addBox(group, 0.12, 0.16, 0.12, -0.22, 2.22, 0.22, accMat);
    addBox(group, 0.12, 0.2, 0.12, 0, 2.24, 0.22, accMat);
    addBox(group, 0.12, 0.16, 0.12, 0.22, 2.22, 0.22, accMat);
  } else if (acc === 'alien_antenna') {
    addBox(group, 0.08, 0.36, 0.08, -0.18, 2.1, 0, hairMat);
    addBox(group, 0.08, 0.36, 0.08, 0.18, 2.1, 0, hairMat);
    addBox(group, 0.16, 0.16, 0.16, -0.18, 2.32, 0, accMat);
    addBox(group, 0.16, 0.16, 0.16, 0.18, 2.32, 0, accMat);
  } else if (acc === 'visor') {
    addBox(group, 0.62, 0.28, 0.62, 0, 1.98, 0, darkTrimMat);
    addBox(group, 0.52, 0.18, 0.1, 0, 1.7, 0.27, new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.9 }), false);
  } else if (acc === 'bandana') {
    addBox(group, 0.58, 0.14, 0.58, 0, 1.88, 0, accMat);
    addBox(group, 0.52, 0.18, 0.12, 0, 1.54, 0.24, accMat, false);
  }

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.46, 1.32, 0);
  addBox(leftArm, 0.22, 0.62, 0.22, 0, -0.26, 0, jacketMat);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.46, 1.32, 0);
  addBox(rightArm, 0.22, 0.62, 0.22, 0, -0.26, 0, jacketMat);
  group.add(rightArm);

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.68, 0);
  addBox(leftLeg, 0.24, 0.66, 0.26, 0, -0.33, 0, pantsMat);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.68, 0);
  addBox(rightLeg, 0.24, 0.66, 0.26, 0, -0.33, 0, pantsMat);
  group.add(rightLeg);

  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

export function buildZombieMesh(big = false): CharacterMeshBundle {
  const group = new THREE.Group();
  const s = big ? 1.48 : 1.0;
  const skinMat = new THREE.MeshStandardMaterial({ color: big ? 0x4d7c0f : 0x65a30d, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: big ? 0x581c87 : 0x334155, roughness: 0.9 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.4 });

  addBox(group, 0.68, 0.72, 0.36, 0, 1.04, 0, shirtMat);
  addBox(group, 0.54, 0.54, 0.54, 0, 1.66, 0, skinMat);
  addBox(group, 0.12, 0.1, 0.08, -0.14, 1.7, 0.26, eyeMat, false);
  addBox(group, 0.12, 0.1, 0.08, 0.14, 1.7, 0.26, eyeMat, false);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.46, 1.32, 0.1);
  leftArm.rotation.x = -Math.PI * 0.45;
  addBox(leftArm, 0.22, 0.66, 0.22, 0, -0.26, 0, skinMat);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.46, 1.32, 0.1);
  rightArm.rotation.x = -Math.PI * 0.45;
  addBox(rightArm, 0.22, 0.66, 0.22, 0, -0.26, 0, skinMat);
  group.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.68, 0);
  addBox(leftLeg, 0.24, 0.66, 0.26, 0, -0.33, 0, pantsMat);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.68, 0);
  addBox(rightLeg, 0.24, 0.66, 0.26, 0, -0.33, 0, pantsMat);
  group.add(rightLeg);

  group.scale.setScalar(s);
  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

export function buildHelicopterMesh(): HelicopterBundle {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.55 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 });

  // Fuselage
  addBox(group, 2.2, 1.7, 4.4, 0, 0, 0, hullMat);
  addBox(group, 1.9, 1.0, 1.2, 0, 0.1, 2.1, glassMat);
  addBox(group, 2.26, 0.22, 4.42, 0, -0.15, 0, stripeMat);
  // Tail boom + fin
  addBox(group, 0.72, 0.65, 4.2, 0, 0.25, -3.8, hullMat);
  addBox(group, 0.22, 1.65, 0.95, 0, 0.85, -5.6, stripeMat);
  // Skids
  addBox(group, 0.18, 0.18, 4.2, -1.15, -1.25, 0.2, chromeMat);
  addBox(group, 0.18, 0.18, 4.2, 1.15, -1.25, 0.2, chromeMat);
  addBox(group, 0.14, 0.55, 0.14, -1.15, -0.95, 1.1, chromeMat);
  addBox(group, 0.14, 0.55, 0.14, 1.15, -0.95, 1.1, chromeMat);
  addBox(group, 0.14, 0.55, 0.14, -1.15, -0.95, -0.9, chromeMat);
  addBox(group, 0.14, 0.55, 0.14, 1.15, -0.95, -0.9, chromeMat);

  // Main rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.15, 0.2);
  addBox(mainRotor, 0.28, 0.35, 0.28, 0, -0.1, 0, chromeMat);
  addBox(mainRotor, 10.5, 0.08, 0.42, 0, 0.06, 0, rotorMat, false);
  addBox(mainRotor, 0.42, 0.08, 10.5, 0, 0.06, 0, rotorMat, false);
  group.add(mainRotor);

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.28, 0.65, -5.6);
  addBox(tailRotor, 0.08, 2.0, 0.24, 0, 0, 0, rotorMat, false);
  group.add(tailRotor);

  // Translucent searchlight cone (placed in world space by engine)
  const beamGeo = new THREE.ConeGeometry(5.6, 26, 20, 1, true);
  beamGeo.translate(0, -13, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, -0.9, 1.8);

  const spotlightTarget = new THREE.Mesh(
    new THREE.CircleGeometry(5.4, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  spotlightTarget.rotation.x = -Math.PI / 2;
  spotlightTarget.position.y = 0.08;

  return { group, mainRotor, tailRotor, spotlightTarget, beam };
}

export function buildBuildingMesh(
  w: number,
  h: number,
  d: number,
  facadeTex: THREE.CanvasTexture,
  roofColor: number,
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.78, metalness: 0.08 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.85, metalness: 0.05 });

  const body = new THREE.Mesh(_unitBox, [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat]);
  body.scale.set(w, h, d);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Roof parapet lip + AC units for iconic voxel city detail
  addBox(g, w + 0.35, 0.55, d + 0.35, 0, h + 0.22, 0, roofMat);
  if (h > 10) {
    addBox(g, w * 0.32, 1.15, d * 0.32, -w * 0.18, h + 0.8, d * 0.12, darkTrimMat);
    if (h > 18) {
      addBox(g, 0.18, 4.2, 0.18, w * 0.22, h + 2.3, -d * 0.22, chromeMat, false);
    }
  } else {
    // Storefront awning on shorter buildings
    addBox(g, w * 0.88, 0.35, 1.25, 0, 3.2, d / 2 + 0.5, new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.6 }));
  }

  return g;
}

export function buildTreeMesh(style: 'oak' | 'pine' | 'cactus' | 'palm'): THREE.Group {
  const g = new THREE.Group();
  if (style === 'cactus') {
    const mat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.85 });
    addBox(g, 0.62, 3.2, 0.62, 0, 1.6, 0, mat);
    addBox(g, 0.9, 0.45, 0.45, 0.68, 2.0, 0, mat);
    addBox(g, 0.45, 0.95, 0.45, 0.92, 2.45, 0, mat);
    addBox(g, 0.85, 0.45, 0.45, -0.66, 1.4, 0, mat);
    addBox(g, 0.45, 0.85, 0.45, -0.88, 1.8, 0, mat);
    return g;
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.92 });
  if (style === 'pine') {
    addBox(g, 0.55, 2.2, 0.55, 0, 1.1, 0, trunkMat);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x276749, roughness: 0.82 });
    const c1 = new THREE.Mesh(_coneGeo, leafMat);
    c1.scale.set(3.2, 3.2, 3.2);
    c1.position.y = 3.2;
    c1.castShadow = true;
    g.add(c1);
    const c2 = new THREE.Mesh(_coneGeo, leafMat);
    c2.scale.set(2.3, 2.7, 2.3);
    c2.position.y = 4.9;
    c2.castShadow = true;
    g.add(c2);
  } else if (style === 'palm') {
    addBox(g, 0.45, 5.2, 0.45, 0, 2.6, 0, trunkMat);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.72 });
    for (let i = 0; i < 4; i++) {
      const frond = addBox(g, 2.8, 0.22, 0.72, 0, 5.3, 0, leafMat);
      frond.rotation.y = (i * Math.PI) / 2;
      frond.rotation.z = -0.2;
    }
  } else {
    addBox(g, 0.65, 2.8, 0.65, 0, 1.4, 0, trunkMat);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x38a169, roughness: 0.82 });
    addBox(g, 2.9, 2.1, 2.9, 0, 3.7, 0, leafMat);
    addBox(g, 2.0, 1.4, 2.0, 0, 5.0, 0, new THREE.MeshStandardMaterial({ color: 0x48bb78, roughness: 0.8 }));
  }
  return g;
}

export function buildDestructibleProp(kind: 'hydrant' | 'lamp' | 'fence' | 'crate' | 'cone' | 'mailbox'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'hydrant') {
    const m = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45, metalness: 0.35 });
    addBox(g, 0.44, 0.92, 0.44, 0, 0.46, 0, m);
    addBox(g, 0.56, 0.16, 0.56, 0, 0.92, 0, m);
    addBox(g, 0.68, 0.2, 0.2, 0, 0.62, 0, chromeMat);
  } else if (kind === 'lamp') {
    addBox(g, 0.22, 4.4, 0.22, 0, 2.2, 0, darkTrimMat);
    addBox(g, 1.1, 0.16, 0.22, 0.42, 4.35, 0, darkTrimMat);
    addBox(g, 0.42, 0.16, 0.28, 0.86, 4.24, 0, headLightMat, false);
  } else if (kind === 'fence') {
    const wood = new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.9 });
    addBox(g, 2.6, 0.18, 0.12, 0, 0.85, 0, wood);
    addBox(g, 2.6, 0.18, 0.12, 0, 0.45, 0, wood);
    addBox(g, 0.18, 1.1, 0.18, -1.05, 0.55, 0, wood);
    addBox(g, 0.18, 1.1, 0.18, 1.05, 0.55, 0, wood);
  } else if (kind === 'crate') {
    const wood = new THREE.MeshStandardMaterial({ color: 0xb7791f, roughness: 0.88 });
    addBox(g, 1.1, 1.1, 1.1, 0, 0.55, 0, wood);
    addBox(g, 1.16, 0.14, 1.16, 0, 0.95, 0, darkTrimMat);
  } else if (kind === 'cone') {
    const c = new THREE.Mesh(_coneGeo, new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }));
    c.scale.set(0.62, 0.85, 0.62);
    c.position.y = 0.42;
    c.castShadow = true;
    g.add(c);
    addBox(g, 0.68, 0.08, 0.68, 0, 0.04, 0, darkTrimMat);
  } else {
    const blue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5, metalness: 0.3 });
    addBox(g, 0.55, 1.05, 0.48, 0, 0.52, 0, blue);
    addBox(g, 0.57, 0.12, 0.5, 0, 1.05, 0, chromeMat);
  }
  return g;
}

export function buildRampMesh(): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-3.2, 0);
  shape.lineTo(3.2, 0);
  shape.lineTo(3.2, 2.05);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 4.8, bevelEnabled: false });
  geo.translate(0, 0, -2.4);
  geo.rotateY(-Math.PI / 2); // ramp goes up along +Z
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55, metalness: 0.15 });
  const mesh = new THREE.Mesh(geo, rampMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);

  // Dark arrow stripes on ramp top
  addBox(g, 4.9, 0.12, 0.3, 0, 2.06, 3.05, darkTrimMat);
  return g;
}

export function buildPickupMesh(kind: 'cash' | 'repair' | 'nitro'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'cash') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.72,
    });
    const bill = addBox(g, 1.25, 0.42, 0.72, 0, 1.15, 0, goldMat);
    bill.castShadow = true;
    addBox(g, 0.34, 0.48, 0.76, 0, 1.15, 0, new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 }), false);
  } else if (kind === 'repair') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x22c55e, emissiveIntensity: 0.25, roughness: 0.35 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x22c55e, emissiveIntensity: 0.5 });
    addBox(g, 1.2, 1.2, 1.2, 0, 1.15, 0, whiteMat);
    addBox(g, 0.28, 0.8, 1.28, 0, 1.15, 0, greenMat, false);
    addBox(g, 0.8, 0.28, 1.28, 0, 1.15, 0, greenMat, false);
    addBox(g, 1.28, 0.28, 0.8, 0, 1.15, 0, greenMat, false);
    addBox(g, 1.28, 0.8, 0.28, 0, 1.15, 0, greenMat, false);
  } else {
    const cyanMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.75, roughness: 0.2, metalness: 0.65 });
    const c = new THREE.Mesh(_unitCyl, cyanMat);
    c.scale.set(0.76, 1.4, 0.76);
    c.position.y = 1.2;
    c.castShadow = true;
    g.add(c);
    addBox(g, 0.35, 0.24, 0.35, 0, 2.0, 0, chromeMat);
  }
  return g;
}

export function buildRoadblockMesh(): THREE.Group {
  const g = new THREE.Group();
  const stripeWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const stripeRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.3, roughness: 0.55 });
  addBox(g, 4.4, 0.72, 0.48, 0, 0.92, 0, stripeWhite);
  addBox(g, 1.1, 0.74, 0.5, -1.35, 0.92, 0, stripeRed);
  addBox(g, 1.1, 0.74, 0.5, 0.85, 0.92, 0, stripeRed);
  addBox(g, 0.22, 1.2, 0.22, -1.9, 0.6, 0, darkTrimMat);
  addBox(g, 0.22, 1.2, 0.22, 1.9, 0.6, 0, darkTrimMat);
  return g;
}

export function buildSpikeStripMesh(): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 7.6, 0.14, 0.72, 0, 0.08, 0, new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 }), false);
  for (let x = -3.2; x <= 3.2; x += 0.8) {
    const spike = new THREE.Mesh(_coneGeo, chromeMat);
    spike.scale.set(0.24, 0.36, 0.24);
    spike.position.set(x, 0.28, 0);
    g.add(spike);
  }
  return g;
}

export function buildTileMaterialSet(textures: ProceduralTextureSet) {
  return {
    roadX: new THREE.MeshStandardMaterial({ map: textures.asphaltRoadX, roughness: 0.92, metalness: 0.04 }),
    roadZ: new THREE.MeshStandardMaterial({ map: textures.asphaltRoadZ, roughness: 0.92, metalness: 0.04 }),
    intersection: new THREE.MeshStandardMaterial({ map: textures.asphaltIntersection, roughness: 0.92, metalness: 0.04 }),
    cityGround: new THREE.MeshStandardMaterial({ map: textures.cityGround, roughness: 0.88, metalness: 0.03 }),
    parkGrass: new THREE.MeshStandardMaterial({ map: textures.parkGrass, roughness: 0.94, metalness: 0.02 }),
    desertSand: new THREE.MeshStandardMaterial({ map: textures.desertSand, roughness: 0.96, metalness: 0.02 }),
    water: new THREE.MeshStandardMaterial({ map: textures.waterTex, roughness: 0.18, metalness: 0.35 }),
  };
}

// ---------- Wanted 2 Iconic Landmark Models ----------

export function buildBankBuilding(): { group: THREE.Group; sirenL: THREE.Mesh; sirenR: THREE.Mesh } {
  const g = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.08 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.6 });
  const vaultDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });

  addBox(g, 16, 10, 14, 0, 5, 0, marble);
  addBox(g, 17, 1.2, 15, 0, 10.6, 0, vaultDark);
  addBox(g, 14, 0.8, 12, 0, 11.6, 0, trim);
  // Classical columns along front (+Z)
  for (let cx = -6; cx <= 6.1; cx += 3) {
    addBox(g, 1.1, 8.8, 1.1, cx, 4.4, 7.2, marble);
  }
  addBox(g, 14.5, 1.2, 2.2, 0, 9.2, 7.2, marble);
  // Golden bank vault door / sign
  addBox(g, 4.2, 4.5, 0.4, 0, 2.25, 7.05, vaultDark);
  addBox(g, 5.2, 1.2, 0.4, 0, 10.6, 7.6, trim);

  const sirenL = addBox(
    g,
    1.1,
    0.85,
    1.1,
    -2.5,
    12.4,
    5.8,
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.0 }),
    false,
  );
  const sirenR = addBox(
    g,
    1.1,
    0.85,
    1.1,
    2.5,
    12.4,
    5.8,
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 2.0 }),
    false,
  );
  return { group: g, sirenL, sirenR };
}

export function buildAirportTower(): THREE.Group {
  const g = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
  const red = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
  addBox(g, 4.8, 16, 4.8, 0, 8, 0, concrete);
  addBox(g, 7.6, 3.2, 7.6, 0, 17.6, 0, glassMat);
  addBox(g, 8.2, 0.8, 8.2, 0, 19.6, 0, red);
  addBox(g, 0.4, 5.2, 0.4, 0, 22.5, 0, chromeMat, false);
  return g;
}

export function buildSmallPlane(): THREE.Group {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.25 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 });
  addBox(g, 1.8, 1.6, 7.2, 0, 1.6, 0, white);
  addBox(g, 10.6, 0.26, 2.1, 0, 1.8, 0.5, white);
  addBox(g, 3.8, 0.24, 1.3, 0, 1.7, -3.1, blue);
  addBox(g, 0.28, 2.2, 1.4, 0, 2.6, -3.0, blue);
  addBox(g, 0.22, 2.6, 0.22, 0, 1.6, 3.85, darkTrimMat);
  return g;
}

export function buildArmyGuardTower(): THREE.Group {
  const g = new THREE.Group();
  const olive = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 });
  addBox(g, 0.6, 9, 0.6, -1.8, 4.5, -1.8, darkTrimMat);
  addBox(g, 0.6, 9, 0.6, 1.8, 4.5, -1.8, darkTrimMat);
  addBox(g, 0.6, 9, 0.6, -1.8, 4.5, 1.8, darkTrimMat);
  addBox(g, 0.6, 9, 0.6, 1.8, 4.5, 1.8, darkTrimMat);
  addBox(g, 4.8, 2.4, 4.8, 0, 10.2, 0, olive);
  addBox(g, 5.4, 0.5, 5.4, 0, 11.7, 0, darkTrimMat);
  return g;
}

export function buildMissileRack(): THREE.Group {
  const g = new THREE.Group();
  const olive = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.78 });
  const tip = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });
  addBox(g, 3.8, 1.2, 2.4, 0, 0.6, 0, olive);
  for (let x = -1.1; x <= 1.15; x += 1.1) {
    const body = new THREE.Mesh(_unitCyl, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
    body.scale.set(0.6, 4.6, 0.6);
    body.position.set(x, 3.4, 0);
    body.rotation.x = 0.28;
    body.castShadow = true;
    g.add(body);
    const nose = new THREE.Mesh(_coneGeo, tip);
    nose.scale.set(0.64, 1.2, 0.64);
    nose.position.set(x, 5.9, 0.7);
    nose.rotation.x = 0.28;
    g.add(nose);
  }
  return g;
}

export function buildFerrisWheel(): { group: THREE.Group; wheel: THREE.Group } {
  const group = new THREE.Group();
  const supportMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.5 });
  const rimMatPink = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.35, metalness: 0.3 });
  const podColors = [0xef4444, 0xfacc15, 0x38bdf8, 0x22c55e, 0xa855f7, 0xf97316];

  // A-frame support legs
  const leg1 = addBox(group, 0.7, 13.5, 0.7, -3.2, 6.2, 2.2, supportMat);
  leg1.rotation.z = -0.22;
  const leg2 = addBox(group, 0.7, 13.5, 0.7, 3.2, 6.2, 2.2, supportMat);
  leg2.rotation.z = 0.22;
  const leg3 = addBox(group, 0.7, 13.5, 0.7, -3.2, 6.2, -2.2, supportMat);
  leg3.rotation.z = -0.22;
  const leg4 = addBox(group, 0.7, 13.5, 0.7, 3.2, 6.2, -2.2, supportMat);
  leg4.rotation.z = 0.22;

  const wheel = new THREE.Group();
  wheel.position.set(0, 12.2, 0);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.38, 8, 24), rimMatPink);
  wheel.add(ring);

  const spokes = 8;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const spoke = addBox(wheel, 0.26, 17, 0.26, 0, 0, 0, supportMat, false);
    spoke.rotation.z = a;
    const gx = Math.cos(a) * 8.5;
    const gy = Math.sin(a) * 8.5;
    addBox(
      wheel,
      1.6,
      1.6,
      2.2,
      gx,
      gy,
      0,
      new THREE.MeshStandardMaterial({ color: podColors[i % podColors.length], roughness: 0.4 }),
      false,
    );
  }
  group.add(wheel);
  return { group, wheel };
}

export function buildCircuitGrandstand(): THREE.Group {
  const g = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
  const roofRed = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 });
  addBox(g, 18, 2.2, 3.4, 0, 1.1, 2.4, concrete);
  addBox(g, 18, 4.4, 3.4, 0, 2.2, -0.4, concrete);
  addBox(g, 18, 6.6, 3.4, 0, 3.3, -3.2, concrete);
  addBox(g, 19, 0.7, 9.6, 0, 9.2, -0.2, roofRed);
  addBox(g, 0.5, 9, 0.5, -8.5, 4.5, 3.6, darkTrimMat);
  addBox(g, 0.5, 9, 0.5, 8.5, 4.5, 3.6, darkTrimMat);
  return g;
}

export function buildRuinedBuilding(): THREE.Group {
  const g = new THREE.Group();
  const grime = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.96 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.95 });
  addBox(g, 12, 7.5, 9, 0, 3.75, 0, grime);
  addBox(g, 6, 4.2, 5, -2.5, 9.2, -1.5, grime);
  addBox(g, 12.6, 0.8, 9.6, 0, 7.5, 0, dark);
  // Broken wooden planks boarding up door
  const wood = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  addBox(g, 4.2, 0.5, 0.3, 0, 2.2, 4.6, wood, false);
  addBox(g, 4.2, 0.5, 0.3, 0, 1.3, 4.6, wood, false);
  return g;
}

export function buildIndustrialWarehouse(): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.4 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55 });
  addBox(g, 15, 7.5, 11, 0, 3.75, 0, steel);
  addBox(g, 15.6, 0.9, 11.6, 0, 7.8, 0, orange);
  addBox(g, 5.2, 4.8, 0.3, 0, 2.4, 5.55, darkTrimMat);
  // Smokestack chimney
  const stack = new THREE.Mesh(_unitCyl, darkTrimMat);
  stack.scale.set(1.8, 12, 1.8);
  stack.position.set(5.4, 9.5, -3.2);
  stack.castShadow = true;
  g.add(stack);
  return g;
}

export function buildAsteroid(scale = 1): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.2 * scale, 0),
    new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.95, metalness: 0.1 }),
  );
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export interface SupplyCrateBundle {
  group: THREE.Group;
  parachute: THREE.Group;
  beacon: THREE.Mesh;
}

export function buildSupplyCrateMesh(): SupplyCrateBundle {
  const group = new THREE.Group();
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55, metalness: 0.25 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.35, roughness: 0.35 });

  // Reinforced supply crate
  addBox(group, 1.9, 1.5, 1.9, 0, 0.75, 0, crateMat);
  addBox(group, 2.02, 0.24, 2.02, 0, 0.75, 0, stripeMat, false);
  addBox(group, 0.28, 1.56, 2.02, 0, 0.75, 0, darkTrimMat, false);
  addBox(group, 2.02, 1.56, 0.28, 0, 0.75, 0, darkTrimMat, false);

  // Parachute canopy while falling
  const parachute = new THREE.Group();
  parachute.position.y = 1.6;
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75, side: THREE.DoubleSide });
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    canopyMat,
  );
  canopy.position.y = 3.2;
  parachute.add(canopy);
  // Red cross panel accent
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(2.48, 0.14, 6, 18),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 3.22;
  parachute.add(band);
  // 4 rigging lines
  for (const sx of [-1.4, 1.4]) {
    for (const sz of [-1.4, 1.4]) {
      const rope = addBox(parachute, 0.06, 3.6, 0.06, sx * 0.55, 1.6, sz * 0.55, darkTrimMat, false);
      rope.rotation.z = sx > 0 ? -0.32 : 0.32;
      rope.rotation.x = sz > 0 ? 0.32 : -0.32;
    }
  }
  group.add(parachute);

  // Ground beacon ring
  const beacon = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.85, 24),
    new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
  );
  beacon.rotation.x = -Math.PI / 2;
  beacon.position.y = 0.12;

  return { group, parachute, beacon };
}

export function buildSupplyChopperMesh(): { group: THREE.Group; mainRotor: THREE.Object3D; tailRotor: THREE.Object3D } {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48, metalness: 0.25 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.2 });

  addBox(group, 2.5, 2.0, 5.8, 0, 0, 0, hullMat);
  addBox(group, 2.6, 0.42, 5.9, 0, -0.25, 0, stripeMat, false);
  addBox(group, 2.1, 1.0, 1.4, 0, 0.35, 2.5, glassMat, false);
  // Twin tail boom
  addBox(group, 0.72, 0.72, 4.8, 0, 0.35, -5.0, hullMat);
  addBox(group, 0.25, 1.6, 1.1, 0, 0.8, -7.2, stripeMat);
  // Skids
  addBox(group, 0.2, 0.2, 4.8, -1.2, -1.5, 0.2, darkTrimMat, false);
  addBox(group, 0.2, 0.2, 4.8, 1.2, -1.5, 0.2, darkTrimMat, false);
  addBox(group, 0.16, 0.65, 0.16, -1.2, -1.15, 1.2, darkTrimMat, false);
  addBox(group, 0.16, 0.65, 0.16, 1.2, -1.15, 1.2, darkTrimMat, false);
  addBox(group, 0.16, 0.65, 0.16, -1.2, -1.15, -1.0, darkTrimMat, false);
  addBox(group, 0.16, 0.65, 0.16, 1.2, -1.15, -1.0, darkTrimMat, false);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.38, 0.1);
  addBox(mainRotor, 12.2, 0.1, 0.42, 0, 0, 0, darkTrimMat, false);
  addBox(mainRotor, 0.42, 0.1, 12.2, 0, 0, 0, darkTrimMat, false);
  group.add(mainRotor);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.32, 0.8, -7.2);
  addBox(tailRotor, 0.1, 2.4, 0.24, 0, 0, 0, darkTrimMat, false);
  group.add(tailRotor);

  return { group, mainRotor, tailRotor };
}

export function buildShieldBubble(): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.26,
    wireframe: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3.15, 18, 14), mat);
  mesh.position.y = 1.25;
  mesh.visible = false;
  return mesh;
}

