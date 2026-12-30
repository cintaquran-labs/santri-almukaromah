import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { AvatarKind, LeaderboardEntry, PlayerProgress } from '../game/types';
import { sanitizeDisplayName } from '../game/storage';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on nonexistent test doc still proves Firestore is reachable
    return true;
  }
}

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function fetchGlobalLeaderboard(maxItems = 25): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('bestScore', '>=', 0),
      where('bestScore', '<=', 10000000),
      orderBy('bestScore', 'desc'),
      limit(Math.min(50, Math.max(1, maxItems))),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const data = docSnap.data();
      const rawUpdated = data.updatedAt;
      const updatedDate =
        rawUpdated && typeof rawUpdated.toDate === 'function' ? rawUpdated.toDate() : null;
      return {
        id: docSnap.id,
        uid: String(data.uid ?? docSnap.id),
        displayName: String(data.displayName ?? 'Santri'),
        avatarKind:
          data.avatarKind === 'santriwati' || data.avatarKind === 'custom'
            ? (data.avatarKind as AvatarKind)
            : 'santri',
        robeColor: typeof data.robeColor === 'string' ? data.robeColor : '#10b981',
        bestScore: Math.max(0, Math.floor(Number(data.bestScore) || 0)),
        bestDistance: Math.max(0, Math.floor(Number(data.bestDistance) || 0)),
        nightRun: Boolean(data.nightRun),
        updatedAt: updatedDate,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitLeaderboardScore(payload: {
  displayName: string;
  avatarKind: AvatarKind;
  robeColor: string;
  score: number;
  distance: number;
  nightRun: boolean;
}): Promise<{ updated: boolean; bestScore: number }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk dengan Google untuk menyimpan skor ke leaderboard global.');
  }
  const safeName = sanitizeDisplayName(payload.displayName || user.displayName || 'Santri');
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(payload.robeColor) ? payload.robeColor : '#10b981';
  const safeScore = Math.max(0, Math.min(10_000_000, Math.floor(payload.score)));
  const safeDist = Math.max(0, Math.min(1_000_000, Math.floor(payload.distance)));
  const path = 'leaderboard';
  const ref = doc(db, path, user.uid);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: safeName,
        avatarKind: payload.avatarKind,
        robeColor: safeHex,
        bestScore: safeScore,
        bestDistance: safeDist,
        nightRun: Boolean(payload.nightRun),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { updated: true, bestScore: safeScore };
    }

    const existing = existingSnap.data();
    const prevScore = Math.max(0, Math.floor(Number(existing.bestScore) || 0));
    const prevDist = Math.max(0, Math.floor(Number(existing.bestDistance) || 0));
    const nextScore = Math.max(prevScore, safeScore);
    const nextDist = safeScore >= prevScore ? Math.max(prevDist, safeDist) : prevDist;

    await updateDoc(ref, {
      displayName: safeName,
      avatarKind: payload.avatarKind,
      robeColor: safeHex,
      bestScore: nextScore,
      bestDistance: nextDist,
      nightRun: safeScore >= prevScore ? Boolean(payload.nightRun) : Boolean(existing.nightRun),
      updatedAt: serverTimestamp(),
    });
    return { updated: safeScore > prevScore, bestScore: nextScore };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${user.uid}`);
  }
}

export async function syncUserProgress(local: PlayerProgress): Promise<Partial<PlayerProgress> | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const path = 'users';
  const ref = doc(db, path, user.uid);

  try {
    const snap = await getDoc(ref);
    const safeName = sanitizeDisplayName(local.customization.displayName || user.displayName || 'Santri');
    const safeBestScore = Math.max(0, Math.min(10_000_000, Math.floor(local.bestScore)));
    const safeBestDist = Math.max(0, Math.min(1_000_000, Math.floor(local.bestDistance)));
    const safeCoins = Math.max(0, Math.min(10_000_000, Math.floor(local.coins)));
    const safeRuns = Math.max(0, Math.min(1_000_000, Math.floor(local.totalRuns)));
    const safeStreak = Math.max(0, Math.min(3650, Math.floor(local.dailyStreak)));
    const safeDate = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(local.lastDailyClaim)
      ? local.lastDailyClaim
      : '';
    const safeAchievements = local.unlockedAchievements.slice(0, 20);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: safeName,
        bestScore: safeBestScore,
        bestDistance: safeBestDist,
        coins: safeCoins,
        totalRuns: safeRuns,
        dailyStreak: safeStreak,
        lastDailyClaim: safeDate,
        unlockedAchievements: safeAchievements,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return null;
    }

    const remote = snap.data();
    const mergedBestScore = Math.max(safeBestScore, Math.floor(Number(remote.bestScore) || 0));
    const mergedBestDist = Math.max(safeBestDist, Math.floor(Number(remote.bestDistance) || 0));
    const mergedCoins = Math.max(safeCoins, Math.floor(Number(remote.coins) || 0));
    const mergedRuns = Math.max(safeRuns, Math.floor(Number(remote.totalRuns) || 0));
    const mergedStreak = Math.max(safeStreak, Math.floor(Number(remote.dailyStreak) || 0));
    const remoteAch = Array.isArray(remote.unlockedAchievements)
      ? remote.unlockedAchievements.filter((a): a is string => typeof a === 'string')
      : [];
    const mergedAchievements = Array.from(new Set([...safeAchievements, ...remoteAch])).slice(0, 20);
    const remoteDate = typeof remote.lastDailyClaim === 'string' ? remote.lastDailyClaim : '';
    const mergedDate = safeDate >= remoteDate ? safeDate : remoteDate;

    await updateDoc(ref, {
      displayName: safeName,
      bestScore: mergedBestScore,
      bestDistance: mergedBestDist,
      coins: mergedCoins,
      totalRuns: mergedRuns,
      dailyStreak: mergedStreak,
      lastDailyClaim: mergedDate,
      unlockedAchievements: mergedAchievements,
      updatedAt: serverTimestamp(),
    });

    return {
      bestScore: mergedBestScore,
      bestDistance: mergedBestDist,
      coins: mergedCoins,
      totalRuns: mergedRuns,
      dailyStreak: mergedStreak,
      lastDailyClaim: mergedDate,
      unlockedAchievements: mergedAchievements,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${user.uid}`);
  }
}
