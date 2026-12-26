export type GameMode = 'menu' | 'playing' | 'paused' | 'busted';
export type GamePlayMode = 'classic' | 'royale';
export type Language = 'ko' | 'en';

export type VehicleRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mystery';

export type VehicleShape =
  | 'sedan'
  | 'coupe'
  | 'buggy'
  | 'pickup'
  | 'van'
  | 'muscle'
  | 'firetruck'
  | 'monster'
  | 'formula'
  | 'swat'
  | 'tank'
  | 'clown'
  | 'lambo'
  | 'zombie'
  | 'spaceship'
  | 'racer';

export type LandmarkKind =
  | 'bank'
  | 'airport'
  | 'army'
  | 'amusement'
  | 'circuit'
  | 'zombie'
  | 'industrial'
  | 'alien';

export interface VehicleSpec {
  id: string;
  name: string;
  nameKo: string;
  shape: VehicleShape;
  rarity: VehicleRarity;
  bodyColor: string;
  accentColor: string;
  maxSpeed: number;
  accel: number;
  handling: number;
  driftFactor: number;
  maxHp: number;
  mass: number;
  offroadFactor: number;
  nitroPower: number;
  stats: {
    speed: number;
    handling: number;
    armor: number;
    nitro: number;
  };
  halfWidth: number;
  halfLength: number;
  canCrushProps: boolean;
  isPoliceStyle?: 'patrol' | 'interceptor' | 'swat' | 'fbi' | 'humvee' | 'tank' | 'alien';
}

export type PowerUpKind = 'shield' | 'turbo' | 'magnet' | 'emp';

export interface ActivePowerUp {
  kind: PowerUpKind;
  level: 1 | 2;
  remaining: number;
  duration: number;
}

export type MissionKind =
  | 'wreck_cops'
  | 'collect_cash'
  | 'smash_props'
  | 'jump_ramps'
  | 'hijack_cars'
  | 'visit_landmark'
  | 'reach_wanted';

export interface MissionSnapshot {
  kind: MissionKind;
  progress: number;
  goal: number;
  rewardCash: number;
  landmark?: LandmarkKind;
}

export interface MissionToast {
  kind: MissionKind;
  rewardCash: number;
}

export interface CharacterSpec {
  id: string;
  name: string;
  nameKo: string;
  rarity: VehicleRarity;
  skinColor: string;
  jacketColor: string;
  pantsColor: string;
  hairColor: string;
  accessory: 'none' | 'cap' | 'helmet' | 'cop_hat' | 'clown_hair' | 'crown' | 'alien_antenna' | 'visor' | 'bandana';
  accessoryColor?: string;
}

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'starter_sedan',
    name: 'Metro Sedan',
    nameKo: '메트로 세단',
    shape: 'sedan',
    rarity: 'common',
    bodyColor: '#2563EB',
    accentColor: '#E2E8F0',
    maxSpeed: 31,
    accel: 24,
    handling: 2.8,
    driftFactor: 0.90,
    maxHp: 100,
    mass: 1.0,
    offroadFactor: 0.78,
    nitroPower: 1.42,
    stats: { speed: 62, handling: 68, armor: 52, nitro: 60 },
    halfWidth: 1.05,
    halfLength: 2.15,
    canCrushProps: false,
  },
  {
    id: 'drift_coupe',
    name: 'Apex Coupe',
    nameKo: '에이펙스 쿠페',
    shape: 'coupe',
    rarity: 'common',
    bodyColor: '#F59E0B',
    accentColor: '#1E293B',
    maxSpeed: 35,
    accel: 29,
    handling: 3.15,
    driftFactor: 0.935,
    maxHp: 85,
    mass: 0.92,
    offroadFactor: 0.74,
    nitroPower: 1.50,
    stats: { speed: 78, handling: 82, armor: 42, nitro: 74 },
    halfWidth: 1.08,
    halfLength: 2.2,
    canCrushProps: false,
  },
  {
    id: 'desert_buggy',
    name: 'Dune Runner',
    nameKo: '듄 러너',
    shape: 'buggy',
    rarity: 'common',
    bodyColor: '#10B981',
    accentColor: '#0F172A',
    maxSpeed: 32,
    accel: 27,
    handling: 3.25,
    driftFactor: 0.91,
    maxHp: 90,
    mass: 0.85,
    offroadFactor: 0.98,
    nitroPower: 1.46,
    stats: { speed: 68, handling: 88, armor: 45, nitro: 66 },
    halfWidth: 1.12,
    halfLength: 1.95,
    canCrushProps: false,
  },
  {
    id: 'ridge_pickup',
    name: 'Canyon 4x4',
    nameKo: '캐니언 4x4',
    shape: 'pickup',
    rarity: 'rare',
    bodyColor: '#DC2626',
    accentColor: '#F8FAFC',
    maxSpeed: 30,
    accel: 25,
    handling: 2.6,
    driftFactor: 0.89,
    maxHp: 135,
    mass: 1.45,
    offroadFactor: 0.93,
    nitroPower: 1.40,
    stats: { speed: 60, handling: 60, armor: 72, nitro: 58 },
    halfWidth: 1.18,
    halfLength: 2.45,
    canCrushProps: true,
  },
  {
    id: 'armored_van',
    name: 'Vault Van',
    nameKo: '볼트 밴',
    shape: 'van',
    rarity: 'rare',
    bodyColor: '#334155',
    accentColor: '#CBD5E1',
    maxSpeed: 28.5,
    accel: 21,
    handling: 2.35,
    driftFactor: 0.86,
    maxHp: 175,
    mass: 1.9,
    offroadFactor: 0.82,
    nitroPower: 1.38,
    stats: { speed: 54, handling: 48, armor: 85, nitro: 52 },
    halfWidth: 1.22,
    halfLength: 2.6,
    canCrushProps: true,
  },
  {
    id: 'muscle_gt',
    name: 'Inferno GT',
    nameKo: '인페르노 GT',
    shape: 'muscle',
    rarity: 'rare',
    bodyColor: '#EA580C',
    accentColor: '#111827',
    maxSpeed: 37.5,
    accel: 32,
    handling: 2.95,
    driftFactor: 0.94,
    maxHp: 105,
    mass: 1.1,
    offroadFactor: 0.76,
    nitroPower: 1.56,
    stats: { speed: 86, handling: 76, armor: 55, nitro: 84 },
    halfWidth: 1.12,
    halfLength: 2.35,
    canCrushProps: false,
  },
  {
    id: 'getaway_coupe',
    name: 'Getaway Coupe',
    nameKo: '은행 탈출차',
    shape: 'coupe',
    rarity: 'rare',
    bodyColor: '#111827',
    accentColor: '#FACC15',
    maxSpeed: 38.5,
    accel: 34,
    handling: 3.25,
    driftFactor: 0.935,
    maxHp: 110,
    mass: 1.05,
    offroadFactor: 0.78,
    nitroPower: 1.58,
    stats: { speed: 88, handling: 85, armor: 54, nitro: 86 },
    halfWidth: 1.08,
    halfLength: 2.25,
    canCrushProps: false,
  },
  {
    id: 'fire_engine',
    name: 'Blaze Engine',
    nameKo: '소방차',
    shape: 'firetruck',
    rarity: 'epic',
    bodyColor: '#EF4444',
    accentColor: '#F8FAFC',
    maxSpeed: 30,
    accel: 23,
    handling: 2.25,
    driftFactor: 0.87,
    maxHp: 220,
    mass: 2.5,
    offroadFactor: 0.88,
    nitroPower: 1.44,
    stats: { speed: 62, handling: 44, armor: 92, nitro: 68 },
    halfWidth: 1.35,
    halfLength: 3.15,
    canCrushProps: true,
  },
  {
    id: 'monster_4x4',
    name: 'Titan Monster',
    nameKo: '타이탄 몬스터',
    shape: 'monster',
    rarity: 'epic',
    bodyColor: '#7C3AED',
    accentColor: '#FACC15',
    maxSpeed: 32.5,
    accel: 26,
    handling: 2.7,
    driftFactor: 0.90,
    maxHp: 195,
    mass: 2.2,
    offroadFactor: 1.0,
    nitroPower: 1.48,
    stats: { speed: 70, handling: 64, armor: 88, nitro: 74 },
    halfWidth: 1.5,
    halfLength: 2.55,
    canCrushProps: true,
  },
  {
    id: 'circuit_gt',
    name: 'Circuit GT',
    nameKo: '서킷 GT',
    shape: 'racer',
    rarity: 'epic',
    bodyColor: '#E11D48',
    accentColor: '#F8FAFC',
    maxSpeed: 40.5,
    accel: 36,
    handling: 3.4,
    driftFactor: 0.92,
    maxHp: 95,
    mass: 0.96,
    offroadFactor: 0.72,
    nitroPower: 1.6,
    stats: { speed: 94, handling: 92, armor: 46, nitro: 90 },
    halfWidth: 1.16,
    halfLength: 2.38,
    canCrushProps: false,
  },
  {
    id: 'formula_racer',
    name: 'Vortex F1',
    nameKo: '볼텍스 F1',
    shape: 'formula',
    rarity: 'epic',
    bodyColor: '#06B6D4',
    accentColor: '#0F172A',
    maxSpeed: 42,
    accel: 39,
    handling: 3.45,
    driftFactor: 0.915,
    maxHp: 75,
    mass: 0.78,
    offroadFactor: 0.72,
    nitroPower: 1.62,
    stats: { speed: 99, handling: 96, armor: 36, nitro: 95 },
    halfWidth: 1.15,
    halfLength: 2.4,
    canCrushProps: false,
  },
  {
    id: 'clown_car',
    name: 'Clown Car',
    nameKo: '광대 카',
    shape: 'clown',
    rarity: 'mystery',
    bodyColor: '#EC4899',
    accentColor: '#FACC15',
    maxSpeed: 34,
    accel: 30,
    handling: 3.65,
    driftFactor: 0.95,
    maxHp: 120,
    mass: 1.0,
    offroadFactor: 0.9,
    nitroPower: 1.56,
    stats: { speed: 75, handling: 99, armor: 60, nitro: 88 },
    halfWidth: 1.05,
    halfLength: 1.95,
    canCrushProps: false,
  },
  {
    id: 'swat_rig',
    name: 'Aegis SWAT',
    nameKo: 'SWAT 장갑차',
    shape: 'swat',
    rarity: 'legendary',
    bodyColor: '#1E293B',
    accentColor: '#38BDF8',
    maxSpeed: 33.5,
    accel: 27,
    handling: 2.55,
    driftFactor: 0.88,
    maxHp: 260,
    mass: 2.7,
    offroadFactor: 0.94,
    nitroPower: 1.5,
    stats: { speed: 74, handling: 60, armor: 96, nitro: 80 },
    halfWidth: 1.32,
    halfLength: 2.85,
    canCrushProps: true,
    isPoliceStyle: 'swat',
  },
  {
    id: 'lambo_cop',
    name: 'Lambo Interceptor',
    nameKo: '람보 경찰차',
    shape: 'lambo',
    rarity: 'legendary',
    bodyColor: '#0F172A',
    accentColor: '#38BDF8',
    maxSpeed: 43,
    accel: 39,
    handling: 3.5,
    driftFactor: 0.93,
    maxHp: 135,
    mass: 1.2,
    offroadFactor: 0.8,
    nitroPower: 1.65,
    stats: { speed: 100, handling: 95, armor: 66, nitro: 96 },
    halfWidth: 1.18,
    halfLength: 2.38,
    canCrushProps: false,
    isPoliceStyle: 'interceptor',
  },
  {
    id: 'zombie_smasher',
    name: 'Zombie Smasher',
    nameKo: '좀비 스매셔',
    shape: 'zombie',
    rarity: 'legendary',
    bodyColor: '#3F6212',
    accentColor: '#DC2626',
    maxSpeed: 33,
    accel: 28,
    handling: 2.5,
    driftFactor: 0.87,
    maxHp: 280,
    mass: 3.0,
    offroadFactor: 0.98,
    nitroPower: 1.5,
    stats: { speed: 72, handling: 58, armor: 98, nitro: 78 },
    halfWidth: 1.4,
    halfLength: 2.85,
    canCrushProps: true,
  },
  {
    id: 'hover_tank',
    name: 'Ironclad Tank',
    nameKo: '아이언 탱크',
    shape: 'tank',
    rarity: 'legendary',
    bodyColor: '#4D7C0F',
    accentColor: '#1F2937',
    maxSpeed: 29,
    accel: 24,
    handling: 2.6,
    driftFactor: 0.82,
    maxHp: 320,
    mass: 3.4,
    offroadFactor: 1.0,
    nitroPower: 1.42,
    stats: { speed: 58, handling: 62, armor: 100, nitro: 72 },
    halfWidth: 1.48,
    halfLength: 2.75,
    canCrushProps: true,
    isPoliceStyle: 'tank',
  },
  {
    id: 'alien_ufo',
    name: 'Star Saucer',
    nameKo: 'UFO 우주선',
    shape: 'spaceship',
    rarity: 'mystery',
    bodyColor: '#6366F1',
    accentColor: '#34D399',
    maxSpeed: 44,
    accel: 42,
    handling: 3.8,
    driftFactor: 0.96,
    maxHp: 220,
    mass: 2.4,
    offroadFactor: 1.0,
    nitroPower: 1.7,
    stats: { speed: 100, handling: 100, armor: 86, nitro: 100 },
    halfWidth: 1.55,
    halfLength: 1.55,
    canCrushProps: true,
  },
];

export const CHARACTERS: CharacterSpec[] = [
  {
    id: 'street_runner',
    name: 'Street Runner',
    nameKo: '스트리트 러너',
    rarity: 'common',
    skinColor: '#FCD3A1',
    jacketColor: '#F97316',
    pantsColor: '#1E293B',
    hairColor: '#1F2937',
    accessory: 'none',
  },
  {
    id: 'skater_kid',
    name: 'Skater',
    nameKo: '스케이터',
    rarity: 'common',
    skinColor: '#FDE68A',
    jacketColor: '#3B82F6',
    pantsColor: '#334155',
    hairColor: '#78350F',
    accessory: 'cap',
    accessoryColor: '#EF4444',
  },
  {
    id: 'bank_robber',
    name: 'Heist Bandit',
    nameKo: '은행 털이범',
    rarity: 'rare',
    skinColor: '#FCD3A1',
    jacketColor: '#111827',
    pantsColor: '#1F2937',
    hairColor: '#0F172A',
    accessory: 'bandana',
    accessoryColor: '#DC2626',
  },
  {
    id: 'pro_racer',
    name: 'Circuit Ace',
    nameKo: '레이서',
    rarity: 'rare',
    skinColor: '#FDE68A',
    jacketColor: '#E11D48',
    pantsColor: '#F8FAFC',
    hairColor: '#1E293B',
    accessory: 'helmet',
    accessoryColor: '#F8FAFC',
  },
  {
    id: 'officer_max',
    name: 'Officer Max',
    nameKo: '경찰관 맥스',
    rarity: 'rare',
    skinColor: '#EAB676',
    jacketColor: '#1D4ED8',
    pantsColor: '#0F172A',
    hairColor: '#1F2937',
    accessory: 'cop_hat',
    accessoryColor: '#1E3A8A',
  },
  {
    id: 'carnival_clown',
    name: 'Jester',
    nameKo: '서커스 광대',
    rarity: 'epic',
    skinColor: '#F8FAFC',
    jacketColor: '#EC4899',
    pantsColor: '#FACC15',
    hairColor: '#EF4444',
    accessory: 'clown_hair',
    accessoryColor: '#EF4444',
  },
  {
    id: 'spec_ops',
    name: 'SWAT Agent',
    nameKo: '특수요원',
    rarity: 'epic',
    skinColor: '#D6A57C',
    jacketColor: '#0F172A',
    pantsColor: '#1E293B',
    hairColor: '#020617',
    accessory: 'visor',
    accessoryColor: '#38BDF8',
  },
  {
    id: 'king_smash',
    name: 'Road King',
    nameKo: '로드 킹',
    rarity: 'legendary',
    skinColor: '#FCD3A1',
    jacketColor: '#7C3AED',
    pantsColor: '#1E1B4B',
    hairColor: '#F59E0B',
    accessory: 'crown',
    accessoryColor: '#FACC15',
  },
  {
    id: 'star_alien',
    name: 'Zorb Alien',
    nameKo: '외계인 조브',
    rarity: 'mystery',
    skinColor: '#34D399',
    jacketColor: '#4F46E5',
    pantsColor: '#312E81',
    hairColor: '#10B981',
    accessory: 'alien_antenna',
    accessoryColor: '#6EE7B7',
  },
];

export const RARITY_COLORS: Record<VehicleRarity, string> = {
  common: '#94A3B8',
  rare: '#38BDF8',
  epic: '#A78BFA',
  legendary: '#F59E0B',
  mystery: '#EC4899',
};

export interface RadarBlip {
  dx: number;
  dz: number;
  kind: 'cop' | 'swat' | 'fbi' | 'humvee' | 'tank' | 'alien' | 'heli' | 'civilian' | 'cash' | 'repair' | 'supply' | 'landmark' | 'special' | 'zombie';
  color?: string;
}

export interface HudCallout {
  id: number;
  text: string;
  color: string;
}

export interface HudSnapshot {
  mode: GameMode;
  playMode: GamePlayMode;
  score: number;
  bestScore: number;
  cashEarned: number;
  totalCash: number;
  distance: number;
  elapsed: number;
  speedKmh: number;
  wantedStars: number; // 1..10 (10 = Alien Invasion)
  wantedProgress: number;
  alienInvasion: boolean;
  hp: number;
  maxHp: number;
  charHp: number;
  charMaxHp: number;
  nitro: number;
  combo: number;
  comboTimer: number;
  copsWrecked: number;
  onFoot: boolean;
  canHijack: boolean;
  hijackTargetName: string;
  carOnFire: boolean;
  bustedProgress: number;
  bustedReason: string;
  biome: 'city' | 'park' | 'desert' | 'coast';
  zone: LandmarkKind | null;
  activeVehicleId: string;
  activeVehicleName: string;
  activeVehicleLevel: number;
  selectedCharId: string;
  airborne: boolean;
  radarBlips: RadarBlip[];
  playerYaw: number;
  muted: boolean;
  isWaterWarning: boolean;
  isSwimming: boolean;
  royaleRadius: number;
  royaleCenterX: number;
  royaleCenterZ: number;
  playerX: number;
  playerZ: number;
  royaleWarning: boolean;
  powerUp: ActivePowerUp | null;
  supplyIncoming: boolean;
  mission: MissionSnapshot | null;
  missionToast: MissionToast | null;
  waypointLandmark: LandmarkKind | null;
  waypointDist: number;
  driftCharge: number;
  driftTier: 0 | 1 | 2;
  nitroActive: boolean;
  hitFlash: number;
  boostFlash: number;
  callouts: HudCallout[];
}

export interface SaveData {
  bestScore: number;
  totalCash: number;
  unlockedIds: string[];
  selectedVehicleId: string;
  vehicleLevels: Record<string, number>;
  upgradeKits: Record<VehicleRarity, number>;
  unlockedCharIds: string[];
  selectedCharId: string;
  missionsCompleted: number;
  language: Language;
  lastGameMode: GamePlayMode;
  muted: boolean;
}

const SAVE_KEY = 'wanted_pursuit_3d_save_v1';

export const EMPTY_UPGRADE_KITS: Record<VehicleRarity, number> = {
  common: 0,
  rare: 0,
  epic: 0,
  legendary: 0,
  mystery: 0,
};

export const DEFAULT_SAVE: SaveData = {
  bestScore: 0,
  totalCash: 150,
  unlockedIds: ['starter_sedan'],
  selectedVehicleId: 'starter_sedan',
  vehicleLevels: { starter_sedan: 1 },
  upgradeKits: { ...EMPTY_UPGRADE_KITS },
  unlockedCharIds: ['street_runner'],
  selectedCharId: 'street_runner',
  missionsCompleted: 0,
  language: 'ko',
  lastGameMode: 'classic',
  muted: false,
};

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, vehicleLevels: { ...DEFAULT_SAVE.vehicleLevels }, upgradeKits: { ...EMPTY_UPGRADE_KITS } };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const unlockedIds =
      Array.isArray(parsed.unlockedIds) && parsed.unlockedIds.length > 0
        ? Array.from(new Set(['starter_sedan', ...parsed.unlockedIds]))
        : ['starter_sedan'];
    const selectedVehicleId =
      typeof parsed.selectedVehicleId === 'string' &&
      unlockedIds.includes(parsed.selectedVehicleId)
        ? parsed.selectedVehicleId
        : 'starter_sedan';
    const vehicleLevels: Record<string, number> = {};
    if (parsed.vehicleLevels && typeof parsed.vehicleLevels === 'object') {
      for (const [k, v] of Object.entries(parsed.vehicleLevels)) {
        if (typeof v === 'number') vehicleLevels[k] = Math.max(1, Math.min(5, Math.floor(v)));
      }
    }
    for (const id of unlockedIds) {
      if (!vehicleLevels[id]) vehicleLevels[id] = 1;
    }
    const upgradeKits: Record<VehicleRarity, number> = { ...EMPTY_UPGRADE_KITS };
    if (parsed.upgradeKits && typeof parsed.upgradeKits === 'object') {
      (['common', 'rare', 'epic', 'legendary', 'mystery'] as VehicleRarity[]).forEach((r) => {
        const val = parsed.upgradeKits?.[r];
        if (typeof val === 'number') upgradeKits[r] = Math.max(0, Math.floor(val));
      });
    }
    const unlockedCharIds =
      Array.isArray(parsed.unlockedCharIds) && parsed.unlockedCharIds.length > 0
        ? Array.from(new Set(['street_runner', ...parsed.unlockedCharIds]))
        : ['street_runner'];
    const selectedCharId =
      typeof parsed.selectedCharId === 'string' &&
      unlockedCharIds.includes(parsed.selectedCharId)
        ? parsed.selectedCharId
        : 'street_runner';
    const language: Language = parsed.language === 'en' ? 'en' : 'ko';
    const lastGameMode: GamePlayMode = parsed.lastGameMode === 'royale' ? 'royale' : 'classic';
    return {
      bestScore: typeof parsed.bestScore === 'number' ? Math.max(0, Math.floor(parsed.bestScore)) : 0,
      totalCash: typeof parsed.totalCash === 'number' ? Math.max(0, Math.floor(parsed.totalCash)) : 150,
      unlockedIds,
      selectedVehicleId,
      vehicleLevels,
      upgradeKits,
      unlockedCharIds,
      selectedCharId,
      missionsCompleted: typeof parsed.missionsCompleted === 'number' ? Math.max(0, Math.floor(parsed.missionsCompleted)) : 0,
      language,
      lastGameMode,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE, vehicleLevels: { ...DEFAULT_SAVE.vehicleLevels }, upgradeKits: { ...EMPTY_UPGRADE_KITS } };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota or privacy mode — ignore gracefully
  }
}

export function getVehicleById(id: string): VehicleSpec {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

export function getCharacterById(id: string): CharacterSpec {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}
