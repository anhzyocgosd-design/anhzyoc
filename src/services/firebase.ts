import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  runTransaction,
  collection,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { LeaderboardRecord, RunSummary } from '../game/types';
import {
  BOMB_UNIT_PRICE,
  DEFAULT_PAINT_CONFIG,
  MAX_BOMB_COUNT,
  PAINT_CHANGE_PRICE,
  arePaintConfigsEqual,
  getGarageItemById,
  sanitizeGarageItemList,
  sanitizePaintConfig,
  toggleGarageItemEquip,
  type GarageItemId,
  type PlayerGarageProfile,
  type TukTukPaintConfig,
} from '../game/garageItems';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const NICKNAME_MIN_LEN = 2;
export const NICKNAME_MAX_LEN = 20;
export const NICKNAME_REGEX = /^[a-zA-Z0-9 _-]+$/;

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
  path: string | null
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

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function normalizeNicknameSlug(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '_');
}

export function validateNicknameFormat(raw: string): { valid: boolean; clean: string; error?: string } {
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (clean.length < NICKNAME_MIN_LEN) {
    return { valid: false, clean, error: `Nickname must be at least ${NICKNAME_MIN_LEN} characters.` };
  }
  if (clean.length > NICKNAME_MAX_LEN) {
    return { valid: false, clean, error: `Nickname must be at most ${NICKNAME_MAX_LEN} characters.` };
  }
  if (!NICKNAME_REGEX.test(clean)) {
    return {
      valid: false,
      clean,
      error: 'Use only letters, numbers, spaces, underscores (_) or hyphens (-).',
    };
  }
  return { valid: true, clean };
}

function sanitizePlayerName(user: User, preferredNickname?: string | null): string {
  const raw = (
    preferredNickname ||
    user.displayName ||
    user.email?.split('@')[0] ||
    'TukTukDriver'
  ).trim();
  return raw.slice(0, 48) || 'TukTukDriver';
}

export const SEED_LEADERBOARD: LeaderboardRecord[] = [
  {
    uid: 'seed-somchai',
    playerName: 'Somchai Turbo',
    score: 9450,
    distanceMeters: 2180,
    maxDriftCombo: 1840,
    gatesCleared: 15,
    isSeed: true,
  },
  {
    uid: 'seed-nonglak',
    playerName: 'Nonglak Drift',
    score: 6820,
    distanceMeters: 1620,
    maxDriftCombo: 1290,
    gatesCleared: 11,
    isSeed: true,
  },
  {
    uid: 'seed-bangkok',
    playerName: 'Bangkok Express',
    score: 4350,
    distanceMeters: 1080,
    maxDriftCombo: 860,
    gatesCleared: 7,
    isSeed: true,
  },
];

export async function getUserProfileNickname(uid: string): Promise<string | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (typeof data.nickname === 'string' && data.nickname.trim().length >= NICKNAME_MIN_LEN) {
      return data.nickname.trim();
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkNicknameAvailable(
  rawNickname: string,
  currentUid?: string | null
): Promise<{ available: boolean; reason?: string }> {
  const fmt = validateNicknameFormat(rawNickname);
  if (!fmt.valid) {
    return { available: false, reason: fmt.error };
  }
  const slug = normalizeNicknameSlug(fmt.clean);
  if (SEED_LEADERBOARD.some((s) => normalizeNicknameSlug(s.playerName) === slug)) {
    return {
      available: false,
      reason: `"${fmt.clean}" is already taken. Please choose another nickname.`,
    };
  }
  const path = `nicknames/${slug}`;
  try {
    const snap = await getDoc(doc(db, 'nicknames', slug));
    if (!snap.exists()) {
      return { available: true };
    }
    const ownerUid = String(snap.data().uid || '');
    if (currentUid && ownerUid === currentUid) {
      return { available: true };
    }
    return {
      available: false,
      reason: `"${fmt.clean}" is already taken by another racer. Please pick a different nickname.`,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function claimUniqueNickname(user: User, rawNickname: string): Promise<string> {
  if (!user.emailVerified || !user.email) {
    throw new Error('Please sign in with a verified Google account first.');
  }

  const fmt = validateNicknameFormat(rawNickname);
  if (!fmt.valid) {
    throw new Error(fmt.error || 'Invalid nickname.');
  }
  const cleanNickname = fmt.clean;
  const newSlug = normalizeNicknameSlug(cleanNickname);

  if (SEED_LEADERBOARD.some((s) => normalizeNicknameSlug(s.playerName) === newSlug)) {
    throw new Error(`Nickname "${cleanNickname}" is already taken. Please choose another.`);
  }

  const nickRef = doc(db, 'nicknames', newSlug);
  const userRef = doc(db, 'users', user.uid);
  const lbRef = doc(db, 'leaderboard', user.uid);
  const photoURL = user.photoURL && user.photoURL.length <= 512 ? user.photoURL : undefined;

  try {
    await runTransaction(db, async (tx) => {
      const nickSnap = await tx.get(nickRef);
      if (nickSnap.exists() && String(nickSnap.data().uid || '') !== user.uid) {
        throw new Error('DUPLICATE_NICKNAME');
      }

      const userSnap = await tx.get(userRef);
      const lbSnap = await tx.get(lbRef);

      let oldSlug: string | null = null;
      if (userSnap.exists()) {
        const prevNick = userSnap.data().nickname;
        if (typeof prevNick === 'string' && prevNick.trim().length > 0) {
          const candidateOld = normalizeNicknameSlug(prevNick);
          if (candidateOld !== newSlug) {
            oldSlug = candidateOld;
          }
        }
      }

      if (oldSlug) {
        const oldNickRef = doc(db, 'nicknames', oldSlug);
        const oldNickSnap = await tx.get(oldNickRef);
        if (oldNickSnap.exists() && String(oldNickSnap.data().uid || '') === user.uid) {
          tx.delete(oldNickRef);
        }
      }

      if (!nickSnap.exists()) {
        tx.set(nickRef, {
          uid: user.uid,
          nickname: cleanNickname,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (!userSnap.exists()) {
        tx.set(userRef, {
          uid: user.uid,
          email: user.email!.slice(0, 160),
          displayName: cleanNickname,
          nickname: cleanNickname,
          ...(photoURL ? { photoURL } : {}),
          bestScore: 0,
          totalRuns: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(userRef, {
          displayName: cleanNickname,
          nickname: cleanNickname,
          ...(photoURL ? { photoURL } : {}),
          updatedAt: serverTimestamp(),
        });
      }

      if (lbSnap.exists()) {
        tx.update(lbRef, {
          playerName: cleanNickname,
          ...(photoURL ? { photoURL } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'DUPLICATE_NICKNAME') {
      throw new Error(`Nickname "${cleanNickname}" is already taken! Please choose another.`);
    }
    handleFirestoreError(error, OperationType.WRITE, `nicknames/${newSlug}`);
  }

  return cleanNickname;
}

export async function fetchLeaderboard(): Promise<LeaderboardRecord[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('score', '>=', 0),
      orderBy('score', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    const live: LeaderboardRecord[] = [];
    snap.forEach((d) => {
      const data = d.data();
      live.push({
        uid: String(data.uid || d.id),
        playerName: String(data.playerName || 'Driver'),
        photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
        score: Number(data.score || 0),
        distanceMeters: Number(data.distanceMeters || 0),
        maxDriftCombo: Number(data.maxDriftCombo || 0),
        gatesCleared: Number(data.gatesCleared || 0),
      });
    });
    return live;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getUserBestScore(uid: string): Promise<number> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return 0;
    return Number(snap.data().bestScore || 0);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitRunScore(
  user: User,
  summary: RunSummary,
  preferredNickname?: string | null
): Promise<{ savedNewBest: boolean; bestScore: number }> {
  if (!user.emailVerified || !user.email) {
    throw new Error('Please sign in with a verified Google account to save scores.');
  }

  const cleanScore = Math.min(10000000, Math.max(0, Math.round(summary.score)));
  const cleanDistance = Math.min(10000000, Math.max(0, Math.round(summary.distanceMeters)));
  const cleanCombo = Math.min(100000, Math.max(0, Math.round(summary.maxDriftCombo)));
  const cleanGates = Math.min(100000, Math.max(0, Math.round(summary.gatesCleared)));

  // 1. Read or update private user profile
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  let existingUser;
  try {
    existingUser = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const storedNickname =
    existingUser.exists() && typeof existingUser.data().nickname === 'string'
      ? String(existingUser.data().nickname)
      : null;
  const resolvedName = sanitizePlayerName(user, preferredNickname || storedNickname);
  const rawDisplay = (preferredNickname || storedNickname || user.displayName || resolvedName).trim();
  const displayName = (rawDisplay.length >= 1 ? rawDisplay : resolvedName).slice(0, 64);
  const photoURL = user.photoURL && user.photoURL.length <= 512 ? user.photoURL : undefined;

  let currentBest = cleanScore;
  try {
    if (!existingUser.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email.slice(0, 160),
        displayName,
        ...(preferredNickname ? { nickname: preferredNickname } : {}),
        ...(photoURL ? { photoURL } : {}),
        bestScore: cleanScore,
        totalRuns: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prevData = existingUser.data();
      const prevBest = Number(prevData.bestScore || 0);
      currentBest = Math.max(prevBest, cleanScore);
      await updateDoc(userRef, {
        displayName,
        ...(photoURL ? { photoURL } : {}),
        bestScore: currentBest,
        totalRuns: Number(prevData.totalRuns || 0) + 1,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existingUser.exists() ? OperationType.UPDATE : OperationType.CREATE,
      userPath
    );
  }

  // 2. Create or update public leaderboard entry if score is higher or new
  const lbPath = `leaderboard/${user.uid}`;
  const lbRef = doc(db, 'leaderboard', user.uid);
  let existingLb;
  try {
    existingLb = await getDoc(lbRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, lbPath);
  }

  let savedNewBest = false;
  try {
    if (!existingLb.exists()) {
      await setDoc(lbRef, {
        uid: user.uid,
        playerName: resolvedName,
        ...(photoURL ? { photoURL } : {}),
        score: cleanScore,
        distanceMeters: cleanDistance,
        maxDriftCombo: cleanCombo,
        gatesCleared: cleanGates,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      savedNewBest = true;
    } else {
      const prevScore = Number(existingLb.data().score || 0);
      if (cleanScore >= prevScore) {
        await updateDoc(lbRef, {
          playerName: resolvedName,
          ...(photoURL ? { photoURL } : {}),
          score: cleanScore,
          distanceMeters: cleanDistance,
          maxDriftCombo: cleanCombo,
          gatesCleared: cleanGates,
          updatedAt: serverTimestamp(),
        });
        savedNewBest = cleanScore > prevScore;
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existingLb.exists() ? OperationType.UPDATE : OperationType.CREATE,
      lbPath
    );
  }

  return { savedNewBest, bestScore: currentBest };
}

const GUEST_GARAGE_STORAGE_KEY = 'tuktuk_guest_garage_v1';
const USER_GARAGE_CACHE_PREFIX = 'tuktuk_user_garage_v1_';

function createEmptyGarageProfile(): PlayerGarageProfile {
  return {
    coins: 0,
    ownedItems: [],
    equippedItems: [],
    bombCount: 0,
    paintConfig: { ...DEFAULT_PAINT_CONFIG },
  };
}

function normalizeGarageProfile(raw: Partial<PlayerGarageProfile> | null | undefined): PlayerGarageProfile {
  const coins = Math.min(10000000, Math.max(0, Math.floor(Number(raw?.coins || 0))));
  const ownedItems = sanitizeGarageItemList(raw?.ownedItems);
  const equippedItems = sanitizeGarageItemList(raw?.equippedItems).filter((id) =>
    ownedItems.includes(id)
  );
  const bombCount = Math.min(MAX_BOMB_COUNT, Math.max(0, Math.floor(Number(raw?.bombCount || 0))));
  const paintConfig = sanitizePaintConfig(raw?.paintConfig);
  return { coins, ownedItems, equippedItems, bombCount, paintConfig };
}

export function loadLocalGarageProfile(uid?: string | null): PlayerGarageProfile {
  if (typeof window === 'undefined') {
    return createEmptyGarageProfile();
  }
  const key = uid ? `${USER_GARAGE_CACHE_PREFIX}${uid}` : GUEST_GARAGE_STORAGE_KEY;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return createEmptyGarageProfile();
    return normalizeGarageProfile(JSON.parse(raw) as Partial<PlayerGarageProfile>);
  } catch {
    return createEmptyGarageProfile();
  }
}

export function saveLocalGarageProfile(
  profile: PlayerGarageProfile,
  uid?: string | null
): PlayerGarageProfile {
  const clean = normalizeGarageProfile(profile);
  if (typeof window === 'undefined') return clean;
  const key = uid ? `${USER_GARAGE_CACHE_PREFIX}${uid}` : GUEST_GARAGE_STORAGE_KEY;
  try {
    window.localStorage.setItem(key, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
  return clean;
}

export async function getUserGarageProfile(user: User): Promise<PlayerGarageProfile> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const photoURL = user.photoURL && user.photoURL.length <= 512 ? user.photoURL : undefined;

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    const data = snap.data();
    const profile = normalizeGarageProfile({
      coins: Number(data.coins || 0),
      ownedItems: data.ownedItems as GarageItemId[],
      equippedItems: data.equippedItems as GarageItemId[],
      bombCount: Number(data.bombCount || 0),
      paintConfig: data.paintConfig as TukTukPaintConfig | undefined,
    });
    return saveLocalGarageProfile(profile, user.uid);
  }

  if (user.emailVerified && user.email) {
    // Seed brand-new user account with any coins/items/paint earned as guest on this device
    const guest = loadLocalGarageProfile(null);
    const displayName = sanitizePlayerName(user, null);
    try {
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email.slice(0, 160),
        displayName,
        ...(photoURL ? { photoURL } : {}),
        bestScore: 0,
        totalRuns: 0,
        coins: guest.coins,
        ownedItems: guest.ownedItems,
        equippedItems: guest.equippedItems,
        bombCount: guest.bombCount,
        paintConfig: guest.paintConfig,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      saveLocalGarageProfile(createEmptyGarageProfile(), null);
      return saveLocalGarageProfile(guest, user.uid);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  }
  return loadLocalGarageProfile(user.uid);
}

export async function awardCoinsToUser(user: User, deltaCoins: number): Promise<PlayerGarageProfile> {
  const cleanDelta = Math.max(0, Math.floor(deltaCoins));
  const userPath = `users/${user.uid}`;
  if (cleanDelta <= 0) {
    return getUserGarageProfile(user);
  }
  if (!user.emailVerified || !user.email) {
    const cached = loadLocalGarageProfile(user.uid);
    return saveLocalGarageProfile({ ...cached, coins: cached.coins + cleanDelta }, user.uid);
  }

  const userRef = doc(db, 'users', user.uid);
  const photoURL = user.photoURL && user.photoURL.length <= 512 ? user.photoURL : undefined;

  try {
    const nextProfile = await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        const created: PlayerGarageProfile = {
          coins: Math.min(10000000, cleanDelta),
          ownedItems: [],
          equippedItems: [],
          bombCount: 0,
          paintConfig: { ...DEFAULT_PAINT_CONFIG },
        };
        tx.set(userRef, {
          uid: user.uid,
          email: user.email!.slice(0, 160),
          displayName: sanitizePlayerName(user, null),
          ...(photoURL ? { photoURL } : {}),
          bestScore: 0,
          totalRuns: 0,
          coins: created.coins,
          ownedItems: [],
          equippedItems: [],
          bombCount: 0,
          paintConfig: created.paintConfig,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return created;
      }

      const prev = snap.data();
      const current = normalizeGarageProfile({
        coins: Number(prev.coins || 0),
        ownedItems: prev.ownedItems as GarageItemId[],
        equippedItems: prev.equippedItems as GarageItemId[],
        bombCount: Number(prev.bombCount || 0),
        paintConfig: prev.paintConfig as TukTukPaintConfig | undefined,
      });
      const updatedCoins = Math.min(10000000, current.coins + cleanDelta);
      tx.update(userRef, {
        coins: updatedCoins,
        ownedItems: current.ownedItems,
        equippedItems: current.equippedItems,
        bombCount: current.bombCount,
        updatedAt: serverTimestamp(),
      });
      return {
        ...current,
        coins: updatedCoins,
      };
    });
    return saveLocalGarageProfile(nextProfile, user.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function purchaseGarageItemInFirestore(
  user: User,
  itemId: GarageItemId
): Promise<PlayerGarageProfile> {
  if (!user.emailVerified || !user.email) {
    throw new Error('Please sign in with a verified Google account first.');
  }
  const item = getGarageItemById(itemId);
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const photoURL = user.photoURL && user.photoURL.length <= 512 ? user.photoURL : undefined;

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('INSUFFICIENT_COINS');
      }
      const prev = snap.data();
      const current = normalizeGarageProfile({
        coins: Number(prev.coins || 0),
        ownedItems: prev.ownedItems as GarageItemId[],
        equippedItems: prev.equippedItems as GarageItemId[],
        bombCount: Number(prev.bombCount || 0),
        paintConfig: prev.paintConfig as TukTukPaintConfig | undefined,
      });
      if (current.ownedItems.includes(itemId)) {
        return current;
      }
      if (current.coins < item.price) {
        throw new Error('INSUFFICIENT_COINS');
      }

      const nextCoins = Math.max(0, current.coins - item.price);
      const nextOwned: GarageItemId[] = [...current.ownedItems, itemId];
      const nextEquipped = toggleGarageItemEquip(current.equippedItems, itemId).filter((id) =>
        nextOwned.includes(id)
      );

      tx.update(userRef, {
        ...(photoURL ? { photoURL } : {}),
        coins: nextCoins,
        ownedItems: nextOwned,
        equippedItems: nextEquipped,
        updatedAt: serverTimestamp(),
      });
      return {
        coins: nextCoins,
        ownedItems: nextOwned,
        equippedItems: nextEquipped,
        bombCount: current.bombCount,
        paintConfig: current.paintConfig,
      };
    });
    return saveLocalGarageProfile(result, user.uid);
  } catch (error) {
    if (error instanceof Error && error.message === 'INSUFFICIENT_COINS') {
      throw new Error(`Not enough coins for ${item.nameEn} (${item.price} coins).`);
    }
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function saveEquippedItemsInFirestore(
  user: User,
  equippedItems: GarageItemId[]
): Promise<PlayerGarageProfile> {
  if (!user.emailVerified || !user.email) {
    const cached = loadLocalGarageProfile(user.uid);
    const nextEquipped = sanitizeGarageItemList(equippedItems).filter((id) =>
      cached.ownedItems.includes(id)
    );
    return saveLocalGarageProfile({ ...cached, equippedItems: nextEquipped }, user.uid);
  }
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        return createEmptyGarageProfile();
      }
      const prev = snap.data();
      const current = normalizeGarageProfile({
        coins: Number(prev.coins || 0),
        ownedItems: prev.ownedItems as GarageItemId[],
        equippedItems: prev.equippedItems as GarageItemId[],
        bombCount: Number(prev.bombCount || 0),
        paintConfig: prev.paintConfig as TukTukPaintConfig | undefined,
      });
      const nextEquipped = sanitizeGarageItemList(equippedItems).filter((id) =>
        current.ownedItems.includes(id)
      );
      tx.update(userRef, {
        equippedItems: nextEquipped,
        updatedAt: serverTimestamp(),
      });
      return {
        ...current,
        equippedItems: nextEquipped,
      };
    });
    return saveLocalGarageProfile(result, user.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function purchasePaintChangeInFirestore(
  user: User,
  nextPaintConfig: TukTukPaintConfig,
  price = PAINT_CHANGE_PRICE
): Promise<PlayerGarageProfile> {
  if (!user.emailVerified || !user.email) {
    throw new Error('Please sign in with a verified Google account first.');
  }
  const cleanPaint = sanitizePaintConfig(nextPaintConfig);
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const photoURL = user.photoURL && user.photoURL.length <= 512 ? user.photoURL : undefined;

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('INSUFFICIENT_COINS');
      }
      const prev = snap.data();
      const current = normalizeGarageProfile({
        coins: Number(prev.coins || 0),
        ownedItems: prev.ownedItems as GarageItemId[],
        equippedItems: prev.equippedItems as GarageItemId[],
        bombCount: Number(prev.bombCount || 0),
        paintConfig: prev.paintConfig as TukTukPaintConfig | undefined,
      });
      if (arePaintConfigsEqual(current.paintConfig, cleanPaint)) {
        return current;
      }
      if (current.coins < price) {
        throw new Error('INSUFFICIENT_COINS');
      }

      const nextCoins = Math.max(0, current.coins - price);
      tx.update(userRef, {
        ...(photoURL ? { photoURL } : {}),
        coins: nextCoins,
        paintConfig: cleanPaint,
        updatedAt: serverTimestamp(),
      });
      return {
        ...current,
        coins: nextCoins,
        paintConfig: cleanPaint,
      };
    });
    return saveLocalGarageProfile(result, user.uid);
  } catch (error) {
    if (error instanceof Error && error.message === 'INSUFFICIENT_COINS') {
      throw new Error(`Not enough coins to apply paint (${price} coins).`);
    }
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function purchaseBombInFirestore(user: User): Promise<PlayerGarageProfile> {
  if (!user.emailVerified || !user.email) {
    throw new Error('Please sign in with a verified Google account first.');
  }
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const photoURL = user.photoURL && user.photoURL.length <= 512 ? user.photoURL : undefined;

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('INSUFFICIENT_COINS');
      }
      const prev = snap.data();
      const current = normalizeGarageProfile({
        coins: Number(prev.coins || 0),
        ownedItems: prev.ownedItems as GarageItemId[],
        equippedItems: prev.equippedItems as GarageItemId[],
        bombCount: Number(prev.bombCount || 0),
        paintConfig: prev.paintConfig as TukTukPaintConfig | undefined,
      });
      if (current.bombCount >= MAX_BOMB_COUNT) {
        throw new Error('MAX_BOMBS_REACHED');
      }
      if (current.coins < BOMB_UNIT_PRICE) {
        throw new Error('INSUFFICIENT_COINS');
      }

      const nextCoins = Math.max(0, current.coins - BOMB_UNIT_PRICE);
      const nextBombCount = Math.min(MAX_BOMB_COUNT, current.bombCount + 1);

      tx.update(userRef, {
        ...(photoURL ? { photoURL } : {}),
        coins: nextCoins,
        bombCount: nextBombCount,
        updatedAt: serverTimestamp(),
      });
      return {
        ...current,
        coins: nextCoins,
        bombCount: nextBombCount,
      };
    });
    return saveLocalGarageProfile(result, user.uid);
  } catch (error) {
    if (error instanceof Error && error.message === 'INSUFFICIENT_COINS') {
      throw new Error(`Not enough coins for a bomb (${BOMB_UNIT_PRICE} coins).`);
    }
    if (error instanceof Error && error.message === 'MAX_BOMBS_REACHED') {
      throw new Error(`Maximum bomb capacity (${MAX_BOMB_COUNT}) reached.`);
    }
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function consumeBombInFirestore(user: User): Promise<PlayerGarageProfile> {
  if (!user.emailVerified || !user.email) {
    const cached = loadLocalGarageProfile(user.uid);
    return saveLocalGarageProfile(
      { ...cached, bombCount: Math.max(0, cached.bombCount - 1) },
      user.uid
    );
  }
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        return createEmptyGarageProfile();
      }
      const prev = snap.data();
      const current = normalizeGarageProfile({
        coins: Number(prev.coins || 0),
        ownedItems: prev.ownedItems as GarageItemId[],
        equippedItems: prev.equippedItems as GarageItemId[],
        bombCount: Number(prev.bombCount || 0),
        paintConfig: prev.paintConfig as TukTukPaintConfig | undefined,
      });
      const nextBombCount = Math.max(0, current.bombCount - 1);
      if (nextBombCount !== current.bombCount) {
        tx.update(userRef, {
          bombCount: nextBombCount,
          updatedAt: serverTimestamp(),
        });
      }
      return {
        ...current,
        bombCount: nextBombCount,
      };
    });
    return saveLocalGarageProfile(result, user.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}
