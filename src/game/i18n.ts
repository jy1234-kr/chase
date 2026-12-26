import { LandmarkKind, Language, VehicleRarity } from './types';

export interface Strings {
  subtitle: string;
  play: string;
  garage: string;
  classic: string;
  royale: string;
  best: string;
  vehicles: string;
  characters: string;
  controlsHint: string;
  onFoot: string;
  gettingBusted: string;
  carOnFire: string;
  waterWarning: string;
  royaleWarning: string;
  exitCar: string;
  approachCar: string;
  hijackPrefix: string;
  airborne: string;
  paused: string;
  resume: string;
  restart: string;
  mainMenu: string;
  playAgain: string;
  menu: string;
  score: string;
  cashEarned: string;
  distance: string;
  survived: string;
  copsWrecked: string;
  peakWanted: string;
  starsUnit: string;
  newBest: string;
  spinReady: string;
  unlockedCount: string;
  cashLabel: string;
  unlockCrate: string;
  bonusSpin: string;
  spinning: string;
  selected: string;
  alreadyOwned: string;
  unlocked: string;
  dismiss: string;
  speed: string;
  handling: string;
  armor: string;
  nitro: string;
  drift: string;
  alienInvasion: string;
  swimmingWarning: string;
  supplyDrop: string;
  missionLabel: string;
  missionComplete: string;
  mapTitle: string;
  mapHint: string;
  clearWaypoint: string;
  upgradeKit: string;
  upgradeBtn: string;
  maxLevel: string;
  kitReceived: string;
  powerUps: Record<'shield' | 'turbo' | 'magnet' | 'emp', string>;
  missions: Record<'wreck_cops' | 'collect_cash' | 'smash_props' | 'jump_ramps' | 'hijack_cars' | 'visit_landmark' | 'reach_wanted', string>;
  bustedReasons: Record<string, string>;
  biomes: Record<'city' | 'park' | 'desert' | 'coast', string>;
  landmarks: Record<LandmarkKind, string>;
  rarities: Record<VehicleRarity, string>;
  callouts: {
    wrecked: string;
    pileup: string;
    wallSlam: string;
    chain: string;
    nearMiss: string;
    driftBoost: string;
    superDrift: string;
    stuntLand: string;
    wantedUp: string;
    empBlast: string;
    driftCharge: string;
    driftSuper: string;
  };
}

const KO: Strings = {
  subtitle: '오픈월드 경찰 추격 액션',
  play: '플레이',
  garage: '차고',
  classic: '클래식 추격',
  royale: '로얄 서바이벌',
  best: '최고',
  vehicles: '차량',
  characters: '캐릭터',
  controlsHint: 'WASD / 방향키 운전 · Space 드리프트 · Shift 니트로 · F / E 내리기·탈취',
  onFoot: '도보 탈출 중',
  gettingBusted: '체포 직전!',
  carOnFire: '차량 화재 — F 키로 탈출하세요',
  waterWarning: '깊은 물 — 육지로 돌아가세요',
  royaleWarning: '위험 구역 — 안전 원 안으로 이동하세요',
  exitCar: '차 내리기 [F]',
  approachCar: '차량에 접근하세요',
  hijackPrefix: '탈취',
  airborne: '점프!',
  paused: '일시 정지',
  resume: '계속하기',
  restart: '다시 시작',
  mainMenu: '메인 메뉴',
  playAgain: '다시 플레이',
  menu: '메뉴',
  score: '점수',
  cashEarned: '획득 현금',
  distance: '이동 거리',
  survived: '생존 시간',
  copsWrecked: '격파 경찰',
  peakWanted: '최고 수배',
  starsUnit: '성',
  newBest: '신기록 달성!',
  spinReady: '뽑기 가능',
  unlockedCount: '보유',
  cashLabel: '현금',
  unlockCrate: '상자 뽑기',
  bonusSpin: '보너스 뽑기',
  spinning: '뽑는 중...',
  selected: '선택됨',
  alreadyOwned: '중복 보유',
  unlocked: '획득!',
  dismiss: '닫기',
  speed: '속도',
  handling: '조향',
  armor: '내구도',
  nitro: '니트로',
  drift: '드리프트',
  alienInvasion: '외계인 침공!',
  swimmingWarning: '수영 중 — 육지로 헤엄쳐 나가세요',
  supplyDrop: '보급 상자 투하!',
  missionLabel: '미션',
  missionComplete: '미션 완료',
  mapTitle: '월드 맵',
  mapHint: '랜드마크를 클릭해 목적지를 지정하세요',
  clearWaypoint: '목적지 해제',
  upgradeKit: '강화 키트',
  upgradeBtn: '강화',
  maxLevel: '최고 레벨',
  kitReceived: '강화 키트 +1',
  powerUps: {
    shield: '에너지 방어막',
    turbo: '터보 가속',
    magnet: '현금 자석',
    emp: 'EMP 충격파 [Q]',
  },
  missions: {
    wreck_cops: '추격 차량 격파',
    collect_cash: '현금 줍기',
    smash_props: '기물 파손',
    jump_ramps: '점프대 도약',
    hijack_cars: '차량 탈취',
    visit_landmark: '목적지 도달',
    reach_wanted: '수배 단계 달성',
  },
  bustedReasons: {
    BUSTED: '체포됨',
    WRECKED: '차량 폭발',
    KO: '체력 소진',
    DROWNED: '익사',
    BLASTED: '포격 피격',
    ABDUCTED: '외계인 격파',
    ZONE: '구역 이탈',
  },
  biomes: {
    city: '도심',
    park: '공원',
    desert: '사막',
    coast: '해안',
  },
  landmarks: {
    bank: '중앙 은행',
    airport: '공항 활주로',
    army: '군사 기지',
    amusement: '놀이공원',
    circuit: '레이싱 서킷',
    zombie: '좀비 격리구역',
    industrial: '산업 단지',
    alien: 'UFO 추락지',
  },
  rarities: {
    common: '일반',
    rare: '희귀',
    epic: '에픽',
    legendary: '전설',
    mystery: '미스터리',
  },
  callouts: {
    wrecked: '격파!',
    pileup: '연쇄 충돌!',
    wallSlam: '벽 충돌!',
    chain: '연쇄 폭발!',
    nearMiss: '아슬아슬!',
    driftBoost: '드리프트 부스트!',
    superDrift: '슈퍼 드리프트!',
    stuntLand: '멋진 착지!',
    wantedUp: '수배 상승',
    empBlast: 'EMP 방출!',
    driftCharge: '부스트 장전',
    driftSuper: '슈퍼 부스트!',
  },
};

const EN: Strings = {
  subtitle: 'Open-World Police Chase',
  play: 'Play',
  garage: 'Garage',
  classic: 'Classic',
  royale: 'Royale',
  best: 'Best',
  vehicles: 'Vehicles',
  characters: 'Characters',
  controlsHint: 'WASD / Arrows Drive · Space Drift · Shift Nitro · F / E Exit & Hijack',
  onFoot: 'On Foot',
  gettingBusted: 'Getting busted',
  carOnFire: 'Vehicle on fire — Press F to bail out',
  waterWarning: 'Deep water — Return to shore',
  royaleWarning: 'Hazard zone — Get inside the safe ring',
  exitCar: 'Exit Car [F]',
  approachCar: 'Approach Car',
  hijackPrefix: 'Hijack',
  airborne: 'Airborne',
  paused: 'Paused',
  resume: 'Resume',
  restart: 'Restart',
  mainMenu: 'Main Menu',
  playAgain: 'Play Again',
  menu: 'Menu',
  score: 'Score',
  cashEarned: 'Cash Earned',
  distance: 'Distance',
  survived: 'Survived',
  copsWrecked: 'Cops Wrecked',
  peakWanted: 'Peak Wanted',
  starsUnit: 'Stars',
  newBest: 'New Best Score',
  spinReady: 'Spin Ready',
  unlockedCount: 'unlocked',
  cashLabel: 'Cash',
  unlockCrate: 'Unlock Crate',
  bonusSpin: 'Bonus Spin',
  spinning: 'Spinning...',
  selected: 'Selected',
  alreadyOwned: 'Already owned',
  unlocked: 'Unlocked',
  dismiss: 'Dismiss',
  speed: 'Speed',
  handling: 'Handling',
  armor: 'Armor',
  nitro: 'Nitro',
  drift: 'Drift',
  alienInvasion: 'Alien Invasion!',
  swimmingWarning: 'Swimming — Swim back to shore',
  supplyDrop: 'Supply Crate Dropped',
  missionLabel: 'Mission',
  missionComplete: 'Mission Complete',
  mapTitle: 'World Map',
  mapHint: 'Click a landmark to set your waypoint',
  clearWaypoint: 'Clear Pin',
  upgradeKit: 'Upgrade Kit',
  upgradeBtn: 'Upgrade',
  maxLevel: 'Max Level',
  kitReceived: 'Upgrade Kit +1',
  powerUps: {
    shield: 'Shield',
    turbo: 'Turbo Boost',
    magnet: 'Cash Magnet',
    emp: 'EMP Pulse [Q]',
  },
  missions: {
    wreck_cops: 'Wreck Pursuers',
    collect_cash: 'Collect Cash',
    smash_props: 'Smash Props',
    jump_ramps: 'Hit Jump Ramps',
    hijack_cars: 'Hijack Vehicles',
    visit_landmark: 'Reach Landmark',
    reach_wanted: 'Reach Wanted Lv.',
  },
  bustedReasons: {
    BUSTED: 'BUSTED',
    WRECKED: 'WRECKED',
    KO: 'KNOCKED OUT',
    DROWNED: 'DROWNED',
    BLASTED: 'BLASTED',
    ABDUCTED: 'ZAPPED',
    ZONE: 'OUT OF ZONE',
  },
  biomes: {
    city: 'City',
    park: 'Park',
    desert: 'Desert',
    coast: 'Coast',
  },
  landmarks: {
    bank: 'Central Bank',
    airport: 'Airport Runway',
    army: 'Army Base',
    amusement: 'Amusement Park',
    circuit: 'Race Circuit',
    zombie: 'Zombie Zone',
    industrial: 'Industrial Yard',
    alien: 'UFO Crash Site',
  },
  rarities: {
    common: 'Common',
    rare: 'Rare',
    epic: 'Epic',
    legendary: 'Legendary',
    mystery: 'Mystery',
  },
  callouts: {
    wrecked: 'WRECKED!',
    pileup: 'PILEUP!',
    wallSlam: 'WALL SLAM!',
    chain: 'CHAIN BOOM!',
    nearMiss: 'NEAR MISS!',
    driftBoost: 'DRIFT BOOST!',
    superDrift: 'SUPER DRIFT!',
    stuntLand: 'STUNT LAND!',
    wantedUp: 'WANTED',
    empBlast: 'EMP BLAST!',
    driftCharge: 'BOOST READY',
    driftSuper: 'SUPER READY!',
  },
};

export function getStrings(lang: Language): Strings {
  return lang === 'en' ? EN : KO;
}
