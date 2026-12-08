import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInAnonymously,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  collection,
  deleteDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { OperatorProfile, WalkieRoom } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function ensureAnonymousSession(): Promise<{ user: User | null; anonymousDisabled: boolean }> {
  if (auth.currentUser) {
    return { user: auth.currentUser, anonymousDisabled: false };
  }
  try {
    const cred = await signInAnonymously(auth);
    return { user: cred.user, anonymousDisabled: false };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      return { user: null, anonymousDisabled: true };
    }
    return { user: null, anonymousDisabled: false };
  }
}

export async function signInWithGoogleAccount(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function saveProfileToFirestore(user: User, profile: OperatorProfile): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        callsign: profile.callsign.slice(0, 32),
        displayName: profile.displayName.slice(0, 64),
        preferredChannel: profile.preferredChannel.slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        callsign: profile.callsign.slice(0, 32),
        displayName: profile.displayName.slice(0, 64),
        preferredChannel: profile.preferredChannel.slice(0, 64),
        updatedAt: serverTimestamp(),
      });
    }

    if (user.email) {
      await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
        uid: user.uid,
        email: user.email.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicRoomsFromFirestore(): Promise<WalkieRoom[]> {
  const path = 'rooms';
  try {
    const q = query(collection(db, 'rooms'), where('type', '==', 'public'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        name: String(data.name || 'Channel'),
        type: data.type === 'private' ? 'private' : 'public',
        frequency: String(data.frequency || '144.390 MHz'),
        code: String(data.code || 'PUBLIC'),
        description: String(data.description || ''),
        peerCount: 0,
        isActive: Boolean(data.isActive),
        createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveRoomToFirestore(user: User, room: WalkieRoom): Promise<void> {
  const path = `rooms/${room.id}`;
  try {
    await setDoc(doc(db, 'rooms', room.id), {
      id: room.id,
      name: room.name.slice(0, 60),
      type: room.type,
      frequency: room.frequency.slice(0, 24),
      code: room.code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'PUBLIC',
      description: room.description.slice(0, 200),
      createdBy: user.uid,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchPrivateRoomByCodeFromFirestore(code: string): Promise<WalkieRoom | null> {
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const path = `rooms/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'rooms', normalized));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: String(data.id || snap.id),
      name: String(data.name || 'Private Room'),
      type: 'private',
      frequency: String(data.frequency || '147.000 MHz'),
      code: String(data.code || normalized),
      description: String(data.description || ''),
      peerCount: 0,
      isActive: Boolean(data.isActive),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function incrementGlobalStatInFirestore(
  field: 'totalInstalls' | 'totalVoiceClipsSent',
  amount = 1,
): Promise<void> {
  if (!auth.currentUser) return;
  const path = 'app_stats/global';
  try {
    const ref = doc(db, 'app_stats', 'global');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        totalInstalls: field === 'totalInstalls' ? amount : 0,
        totalVoiceClipsSent: field === 'totalVoiceClipsSent' ? amount : 0,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        [field]: increment(amount),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    // Non-blocking telemetry error handling
    console.warn('Stats sync skipped:', error instanceof Error ? error.message : String(error));
  }
}

export async function fetchGlobalStatsFromFirestore(): Promise<{
  totalInstalls: number;
  totalVoiceClipsSent: number;
} | null> {
  if (!auth.currentUser) return null;
  const path = 'app_stats/global';
  try {
    const snap = await getDoc(doc(db, 'app_stats', 'global'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      totalInstalls: typeof data.totalInstalls === 'number' ? data.totalInstalls : 0,
      totalVoiceClipsSent: typeof data.totalVoiceClipsSent === 'number' ? data.totalVoiceClipsSent : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitContactMessageToFirestore(payload: {
  id: string;
  name: string;
  email: string;
  message: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `contact_messages/${payload.id}`;
  try {
    await setDoc(doc(db, 'contact_messages', payload.id), {
      id: payload.id,
      senderUid: user.uid,
      name: payload.name.slice(0, 80),
      email: payload.email.slice(0, 120),
      message: payload.message.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteRoomFromFirestore(roomId: string): Promise<void> {
  if (!auth.currentUser) return;
  const path = `rooms/${roomId}`;
  try {
    await deleteDoc(doc(db, 'rooms', roomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
