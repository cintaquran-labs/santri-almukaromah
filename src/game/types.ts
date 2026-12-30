export type GamePhase = 'menu' | 'intro' | 'playing' | 'paused' | 'caught' | 'gameover';

export type AvatarKind = 'santri' | 'santriwati' | 'custom';

export type HatStyle = 'peci_black' | 'peci_white' | 'sorban' | 'glasses';

export type VehicleId = 'foot' | 'bicycle' | 'motorcycle' | 'horse' | 'rocket';

export interface VehicleDef {
  id: VehicleId;
  name: string;
  description: string;
  cost: number; // 0 = default starter
  upgradeBaseCost: number; // cost for Lv.2 = base, Lv.3 = base * 2
  baseMultiplier: number;
  levelStepBonus: number;
}

export interface CharacterCustomization {
  avatarKind: AvatarKind;
  robeColorId: string;
  accentColorId: string;
  hatStyle: HatStyle;
  displayName: string;
}

export interface ColorOption {
  id: string;
  label: string;
  hex: string;
  cost: number; // 0 = free starter
}

export interface HatOption {
  id: HatStyle;
  label: string;
  cost: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  check: (stats: RunSummary, profile: PlayerProgress) => boolean;
}

export interface DailyRewardDef {
  day: number;
  coins: number;
  label: string;
}

export interface RunSummary {
  score: number;
  distance: number;
  coinsCollected: number;
  jumpsAndSlides: number;
  powerUpsUsed: number;
  nightMode: boolean;
  usedCustomHero: boolean;
  caughtReason: 'obstacle' | 'ustadz';
  isNewBest: boolean;
  newlyUnlockedAchievements: string[];
  stageReached?: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  distance: number;
  coinsRun: number;
  speedMultiplier: number;
  ustadzDanger: number; // 0 = safe/far, 1 = right behind (caught)
  shieldActive: boolean;
  boostTimer: number; // seconds left
  magnetTimer: number; // seconds left
  stumbleFlash: boolean;
  nightMode: boolean;
  showHint: boolean;
  introBeat?: 0 | 1 | 2;
  stageNumber: number;
  stageIndex: number; // 0..3 visual theme
  stageName: string;
  stageProgress: number; // 0..1
  stageTargetDist: number;
  stageCurrentDist: number;
  vehicleId: VehicleId;
  vehicleLevel: number;
}

export interface PlayerProgress {
  bestScore: number;
  bestDistance: number;
  coins: number;
  totalRuns: number;
  unlockedColors: string[];
  unlockedAccents: string[];
  unlockedHats: HatStyle[];
  unlockedAchievements: string[];
  dailyStreak: number;
  lastDailyClaim: string; // YYYY-MM-DD or ''
  customization: CharacterCustomization;
  soundMuted: boolean;
  musicEnabled: boolean;
  nightMode: boolean;
  hasCustomHeroImage: boolean;
  unlockedVehicles: VehicleId[];
  equippedVehicle: VehicleId;
  vehicleLevels: Record<VehicleId, number>;
}

export interface LeaderboardEntry {
  id: string;
  uid: string;
  displayName: string;
  avatarKind: AvatarKind;
  robeColor: string;
  bestScore: number;
  bestDistance: number;
  nightRun: boolean;
  updatedAt?: Date | null;
}

export const ROBE_COLORS: ColorOption[] = [
  { id: 'blue', label: 'Biru Santri', hex: '#2563eb', cost: 0 },
  { id: 'ivory', label: 'Putih Bersih', hex: '#f1f5f9', cost: 0 },
  { id: 'emerald', label: 'Hijau Zamrud', hex: '#10b981', cost: 0 },
  { id: 'sage', label: 'Sage Pesantren', hex: '#5c8374', cost: 80 },
  { id: 'navy', label: 'Biru Malam', hex: '#1e3a5f', cost: 120 },
  { id: 'amber', label: 'Krem Emas', hex: '#d4a373', cost: 180 },
  { id: 'maroon', label: 'Maroon Elegan', hex: '#7f2b3f', cost: 250 },
];

export const ACCENT_COLORS: ColorOption[] = [
  { id: 'charcoal', label: 'Hitam Tenun', hex: '#1f2937', cost: 0 },
  { id: 'teal', label: 'Toska Tua', hex: '#0f766e', cost: 0 },
  { id: 'indigo', label: 'Nila Halus', hex: '#3730a3', cost: 90 },
  { id: 'burgundy', label: 'Merah Bata', hex: '#881337', cost: 140 },
  { id: 'sand', label: 'Krem Pasir', hex: '#c2a878', cost: 180 },
];

export const HAT_OPTIONS: HatOption[] = [
  { id: 'peci_black', label: 'Peci Hitam', cost: 0 },
  { id: 'peci_white', label: 'Peci Putih', cost: 60 },
  { id: 'sorban', label: 'Sorban Bahu', cost: 140 },
  { id: 'glasses', label: 'Kacamata', cost: 100 },
];

export const DAILY_REWARDS: DailyRewardDef[] = [
  { day: 1, coins: 30, label: 'Salam Pagi' },
  { day: 2, coins: 50, label: 'Semangat Ilmu' },
  { day: 3, coins: 80, label: 'Istiqomah' },
  { day: 4, coins: 110, label: 'Tekun Berlari' },
  { day: 5, coins: 150, label: 'Langkah Barokah' },
  { day: 6, coins: 200, label: 'Pejuang Subuh' },
  { day: 7, coins: 320, label: 'Santri Teladan' },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_steps',
    title: 'Langkah Pertama',
    description: 'Berlari sejauh 250 meter dalam satu sesi.',
    rewardCoins: 40,
    check: (run) => run.distance >= 250,
  },
  {
    id: 'steady_runner',
    title: 'Pelari Andal',
    description: 'Capai jarak 1.000 meter tanpa tertangkap.',
    rewardCoins: 100,
    check: (run) => run.distance >= 1000,
  },
  {
    id: 'night_guardian',
    title: 'Penjaga Malam',
    description: 'Berlari minimal 400 meter di Mode Malam pesantren.',
    rewardCoins: 80,
    check: (run) => run.nightMode && run.distance >= 400,
  },
  {
    id: 'barokah_collector',
    title: 'Kolektor Barokah',
    description: 'Kumpulkan 60 koin dalam satu sesi lari.',
    rewardCoins: 90,
    check: (run) => run.coinsCollected >= 60,
  },
  {
    id: 'exemplary_score',
    title: 'Skor Teladan',
    description: 'Raih skor 2.500 poin atau lebih.',
    rewardCoins: 120,
    check: (run) => run.score >= 2500,
  },
  {
    id: 'agile_move',
    title: 'Lincah Menghindar',
    description: 'Lakukan 20 lompat atau menunduk dalam satu lari.',
    rewardCoins: 60,
    check: (run) => run.jumpsAndSlides >= 20,
  },
  {
    id: 'blessed_power',
    title: 'Sahabat Perisai',
    description: 'Ambil 3 item power-up dalam satu sesi.',
    rewardCoins: 70,
    check: (run) => run.powerUpsUsed >= 3,
  },
  {
    id: 'own_style',
    title: 'Gaya Sendiri',
    description: 'Selesaikan satu lari menggunakan foto Custom Hero.',
    rewardCoins: 85,
    check: (run) => run.usedCustomHero,
  },
];

export function getRobeHex(id: string): string {
  return ROBE_COLORS.find((c) => c.id === id)?.hex ?? '#2563eb';
}

export function getAccentHex(id: string): string {
  return ACCENT_COLORS.find((c) => c.id === id)?.hex ?? '#1f2937';
}

export const VEHICLES: VehicleDef[] = [
  {
    id: 'foot',
    name: 'Lari Kaki',
    description: 'Langkah lincah bawaan tanpa kendaraan.',
    cost: 0,
    upgradeBaseCost: 60,
    baseMultiplier: 1.0,
    levelStepBonus: 0.06,
  },
  {
    id: 'bicycle',
    name: 'Sepeda',
    description: 'Kayuhan cepat dengan bunyi bel kring yang ceria.',
    cost: 80,
    upgradeBaseCost: 90,
    baseMultiplier: 1.18,
    levelStepBonus: 0.08,
  },
  {
    id: 'motorcycle',
    name: 'Sepeda Motor',
    description: 'Mesin bertenaga dengan deru gas mantap.',
    cost: 220,
    upgradeBaseCost: 160,
    baseMultiplier: 1.38,
    levelStepBonus: 0.09,
  },
  {
    id: 'horse',
    name: 'Kuda',
    description: 'Derap kuda tangguh dengan lompatan lebih tinggi.',
    cost: 420,
    upgradeBaseCost: 240,
    baseMultiplier: 1.56,
    levelStepBonus: 0.1,
  },
  {
    id: 'rocket',
    name: 'Rocket Pack',
    description: 'Semburan jet super cepat melayang di atas genangan.',
    cost: 750,
    upgradeBaseCost: 340,
    baseMultiplier: 1.78,
    levelStepBonus: 0.12,
  },
];

export const MAX_VEHICLE_LEVEL = 3;

export function getVehicleDef(id: VehicleId): VehicleDef {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

export function getVehicleUpgradeCost(id: VehicleId, currentLevel: number): number {
  const def = getVehicleDef(id);
  return def.upgradeBaseCost * Math.max(1, currentLevel);
}

export function getVehicleSpeedMultiplier(id: VehicleId, level = 1): number {
  const def = getVehicleDef(id);
  const clamped = Math.max(1, Math.min(MAX_VEHICLE_LEVEL, level));
  return Number((def.baseMultiplier + (clamped - 1) * def.levelStepBonus).toFixed(2));
}

export interface StageDef {
  id: number;
  name: string;
  length: number;
  groundDayHex: number;
  groundNightHex: number;
  lawnDayHex: number;
  lawnNightHex: number;
  accentHex: string;
}

export const STAGES: StageDef[] = [
  {
    id: 0,
    name: 'Halaman Masjid',
    length: 250,
    groundDayHex: 0x527a57,
    groundNightHex: 0x0d2124,
    lawnDayHex: 0x628c63,
    lawnNightHex: 0x10282b,
    accentHex: '#10b981',
  },
  {
    id: 1,
    name: 'Koridor Asrama',
    length: 300,
    groundDayHex: 0x8f7156,
    groundNightHex: 0x21191a,
    lawnDayHex: 0xa18367,
    lawnNightHex: 0x291e1e,
    accentHex: '#d97706',
  },
  {
    id: 2,
    name: 'Taman Kurma',
    length: 350,
    groundDayHex: 0x3b6e55,
    groundNightHex: 0x0b211b,
    lawnDayHex: 0x4b8064,
    lawnNightHex: 0x0f2d24,
    accentHex: '#2dd4bf',
  },
  {
    id: 3,
    name: 'Alun-Alun Emas',
    length: 400,
    groundDayHex: 0x8d8267,
    groundNightHex: 0x1b1d2e,
    lawnDayHex: 0xa39779,
    lawnNightHex: 0x23263a,
    accentHex: '#eab308',
  },
];

export interface StageStatus {
  stageNumber: number; // 1-indexed unlimited lap counter
  stageIndex: number; // 0..3 visual theme index
  stage: StageDef;
  stageCurrentDist: number;
  stageTargetDist: number;
  stageProgress: number; // 0..1
}

export function getStageStatus(totalDistance: number): StageStatus {
  const safeDist = Math.max(0, totalDistance);
  let remaining = safeDist;
  let stageNumber = 1;
  let idx = 0;

  // Cycle seamlessly through stages as distance climbs forever
  while (remaining >= STAGES[idx].length) {
    remaining -= STAGES[idx].length;
    stageNumber += 1;
    idx = (idx + 1) % STAGES.length;
  }

  const stage = STAGES[idx];
  return {
    stageNumber,
    stageIndex: idx,
    stage,
    stageCurrentDist: Math.floor(remaining),
    stageTargetDist: stage.length,
    stageProgress: Math.min(1, Math.max(0, remaining / stage.length)),
  };
}
