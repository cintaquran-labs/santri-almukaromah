import { DAILY_REWARDS, HatStyle, PlayerProgress, VehicleId } from './types';

const STORAGE_KEY = 'santri_al_mukaromah_progress_v1';
const IDB_NAME = 'santri_al_mukaromah_media';
const IDB_STORE = 'heroes';
const HERO_KEY = 'custom_hero_avatar';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB per PRD
const MAX_TEX_DIM = 512; // 512x512 max per PRD

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(): string {
  const prev = new Date();
  prev.setDate(prev.getDate() - 1);
  const y = prev.getFullYear();
  const m = String(prev.getMonth() + 1).padStart(2, '0');
  const d = String(prev.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDefaultProgress(): PlayerProgress {
  return {
    bestScore: 0,
    bestDistance: 0,
    coins: 50,
    totalRuns: 0,
    unlockedColors: ['blue', 'ivory', 'emerald'],
    unlockedAccents: ['charcoal', 'teal'],
    unlockedHats: ['peci_black'] as HatStyle[],
    unlockedAchievements: [],
    dailyStreak: 0,
    lastDailyClaim: '',
    customization: {
      avatarKind: 'santri',
      robeColorId: 'blue',
      accentColorId: 'charcoal',
      hatStyle: 'peci_black',
      displayName: 'Santri',
    },
    soundMuted: false,
    musicEnabled: true,
    nightMode: true,
    hasCustomHeroImage: false,
    unlockedVehicles: ['foot'],
    equippedVehicle: 'foot',
    vehicleLevels: {
      foot: 1,
      bicycle: 1,
      motorcycle: 1,
      horse: 1,
      rocket: 1,
    },
  };
}

export function loadProgress(): PlayerProgress {
  const fallback = getDefaultProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress> & { _blueOutfitV2?: boolean };
    const shouldApplyBlue = !parsed._blueOutfitV2;
    const mergedCustomization = {
      ...fallback.customization,
      ...(parsed.customization ?? {}),
      ...(shouldApplyBlue ? { robeColorId: 'blue' } : {}),
    };
    const next: PlayerProgress = {
      ...fallback,
      ...parsed,
      unlockedColors: Array.isArray(parsed.unlockedColors)
        ? Array.from(new Set(['blue', 'ivory', 'emerald', ...parsed.unlockedColors]))
        : fallback.unlockedColors,
      unlockedAccents: Array.isArray(parsed.unlockedAccents)
        ? Array.from(new Set(['charcoal', 'teal', ...parsed.unlockedAccents]))
        : fallback.unlockedAccents,
      unlockedHats: Array.isArray(parsed.unlockedHats)
        ? (Array.from(new Set(['peci_black', ...parsed.unlockedHats])) as HatStyle[])
        : fallback.unlockedHats,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      unlockedVehicles: Array.isArray(parsed.unlockedVehicles)
        ? (Array.from(new Set(['foot', ...parsed.unlockedVehicles])) as VehicleId[])
        : fallback.unlockedVehicles,
      equippedVehicle: parsed.equippedVehicle ?? 'foot',
      vehicleLevels: {
        ...fallback.vehicleLevels,
        ...(parsed.vehicleLevels ?? {}),
      },
      customization: mergedCustomization,
    };
    if (shouldApplyBlue) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...next, _blueOutfitV2: true }));
      } catch {
        // Ignore storage write failure
      }
    }
    return next;
  } catch {
    return fallback;
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...progress, _blueOutfitV2: true }),
    );
  } catch {
    // Ignore storage quota issues on restricted browsers
  }
}

export function canClaimDaily(progress: PlayerProgress): boolean {
  return progress.lastDailyClaim !== getTodayKey();
}

export function getNextDailyDay(progress: PlayerProgress): number {
  const today = getTodayKey();
  if (progress.lastDailyClaim === today) {
    return ((progress.dailyStreak - 1 + DAILY_REWARDS.length) % DAILY_REWARDS.length) + 1;
  }
  const yesterday = getYesterdayKey();
  const nextStreak = progress.lastDailyClaim === yesterday ? progress.dailyStreak + 1 : 1;
  return ((nextStreak - 1) % DAILY_REWARDS.length) + 1;
}

export function claimDailyReward(progress: PlayerProgress): {
  updated: PlayerProgress;
  rewardCoins: number;
  day: number;
} | null {
  const today = getTodayKey();
  if (progress.lastDailyClaim === today) return null;
  const yesterday = getYesterdayKey();
  const newStreak = progress.lastDailyClaim === yesterday ? progress.dailyStreak + 1 : 1;
  const day = ((newStreak - 1) % DAILY_REWARDS.length) + 1;
  const reward = DAILY_REWARDS[day - 1];
  const updated: PlayerProgress = {
    ...progress,
    coins: progress.coins + reward.coins,
    dailyStreak: newStreak,
    lastDailyClaim: today,
  };
  saveProgress(updated);
  return { updated, rewardCoins: reward.coins, day };
}

// IndexedDB helpers for local-only custom hero image storage (PRD §6 & §7)
function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCustomHeroDataUrl(dataUrl: string): Promise<void> {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(dataUrl, HERO_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadCustomHeroDataUrl(): Promise<string | null> {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(HERO_KEY);
      req.onsuccess = () => {
        db.close();
        resolve(typeof req.result === 'string' ? req.result : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function clearCustomHeroDataUrl(): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(HERO_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Validates image file type & size (max 5MB), resizes preserving aspect ratio
 * to max 512x512 inside a clean transparent/rounded PNG canvas, then stores locally.
 */
export async function processAndSaveCustomHero(file: File): Promise<string> {
  const allowed = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Format gambar harus PNG, JPG, atau WebP.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file maksimal 5 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gambar tidak dapat dibaca.'));
      el.src = objectUrl;
    });

    const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
    let drawW = MAX_TEX_DIM;
    let drawH = MAX_TEX_DIM;
    if (ratio >= 1) {
      drawH = Math.round(MAX_TEX_DIM / ratio);
    } else {
      drawW = Math.round(MAX_TEX_DIM * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = MAX_TEX_DIM;
    canvas.height = MAX_TEX_DIM;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas gambar tidak tersedia.');

    ctx.clearRect(0, 0, MAX_TEX_DIM, MAX_TEX_DIM);

    // Draw clean aspect-preserved rounded badge framing
    const dx = Math.round((MAX_TEX_DIM - drawW) / 2);
    const dy = Math.round((MAX_TEX_DIM - drawH) / 2);
    ctx.drawImage(img, dx, dy, drawW, drawH);

    const dataUrl = canvas.toDataURL('image/png', 0.92);
    await saveCustomHeroDataUrl(dataUrl);
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 28);
  return cleaned.length >= 2 ? cleaned : 'Santri';
}
