import { initializeApp, getApps } from 'firebase/app';
import {
  getDatabase,
  limitToLast,
  onChildAdded,
  onValue,
  push,
  query,
  ref,
  remove,
  runTransaction,
  set,
  type Database,
} from 'firebase/database';
import firebaseConfig from '../../firebase-applet-config.json';

/**
 * Clean Firebase Realtime Database configuration.
 * Add your Firebase Realtime Database URL in `.env` as:
 *   VITE_FIREBASE_DATABASE_URL="https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com"
 * Or set `databaseURL` directly in firebaseRealtimePlaceholderConfig below
 * when hosting statically on Cloudflare Pages / packaging via PWABuilder.
 */
export const firebaseRealtimePlaceholderConfig = {
  apiKey: firebaseConfig.apiKey || 'YOUR_FIREBASE_API_KEY',
  authDomain: firebaseConfig.authDomain || 'YOUR_PROJECT_ID.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    (firebaseConfig as { databaseURL?: string }).databaseURL ||
    '',
  projectId: firebaseConfig.projectId || 'YOUR_PROJECT_ID',
  appId: firebaseConfig.appId || 'YOUR_FIREBASE_APP_ID',
};

const CLIP_TTL_MS = 60_000; // Auto-delete clips older than 60 seconds

let rtdbInstance: Database | null = null;

export function isRealtimeDbConfigured(): boolean {
  const url = firebaseRealtimePlaceholderConfig.databaseURL.trim();
  return url.startsWith('https://') && !url.includes('YOUR_PROJECT_ID');
}

function getRealtimeDb(): Database | null {
  if (!isRealtimeDbConfigured()) return null;
  if (rtdbInstance) return rtdbInstance;

  try {
    const app =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp(firebaseRealtimePlaceholderConfig, 'walkiee-rtdb');
    rtdbInstance = getDatabase(app, firebaseRealtimePlaceholderConfig.databaseURL);
    return rtdbInstance;
  } catch {
    return null;
  }
}

export interface RtdbVoiceClip {
  id: string;
  senderId: string;
  callsign: string;
  audioBase64: string;
  createdAt: number;
}

/**
 * Push a compressed Base64 voice clip to Firebase Realtime Database
 * under `channels/<roomId>/clips` (zero Firebase Storage required).
 */
export async function publishBase64ClipToRtdb(
  roomId: string,
  senderId: string,
  callsign: string,
  audioBase64: string,
): Promise<boolean> {
  const db = getRealtimeDb();
  if (!db) return false;
  if (audioBase64.length > 512_000) return false;

  try {
    const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'general';
    const clipsRef = ref(db, `channels/${safeRoom}/clips`);
    await push(clipsRef, {
      senderId,
      callsign: callsign.slice(0, 32),
      audioBase64,
      createdAt: Date.now(),
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Subscribe to live Base64 voice clips in `channels/<roomId>/clips`
 * and automatically prune any node older than 60 seconds.
 */
export function subscribeToRtdbClips(
  roomId: string,
  selfSenderId: string,
  onClip: (clip: RtdbVoiceClip) => void,
): () => void {
  const db = getRealtimeDb();
  if (!db) return () => {};

  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'general';
  const clipsRef = ref(db, `channels/${safeRoom}/clips`);
  const recentQuery = query(clipsRef, limitToLast(20));

  const unsubscribe = onChildAdded(recentQuery, (snapshot) => {
    const val = snapshot.val() as
      | { senderId?: string; callsign?: string; audioBase64?: string; createdAt?: number }
      | null;
    if (!val || !snapshot.key) return;

    const createdAt = typeof val.createdAt === 'number' ? val.createdAt : 0;
    const ageMs = Date.now() - createdAt;

    // Auto-delete nodes older than 60 seconds to keep RTDB free & clean
    if (ageMs > CLIP_TTL_MS) {
      void remove(ref(db, `channels/${safeRoom}/clips/${snapshot.key}`)).catch(() => {});
      return;
    }

    // Schedule auto-cleanup at 60s mark
    const remainingMs = Math.max(1000, CLIP_TTL_MS - ageMs);
    window.setTimeout(() => {
      void remove(ref(db, `channels/${safeRoom}/clips/${snapshot.key}`)).catch(() => {});
    }, remainingMs);

    if (val.senderId === selfSenderId || typeof val.audioBase64 !== 'string') {
      return;
    }

    onClip({
      id: snapshot.key,
      senderId: String(val.senderId || 'peer'),
      callsign: String(val.callsign || 'Operator'),
      audioBase64: val.audioBase64,
      createdAt,
    });
  });

  return () => {
    unsubscribe();
  };
}

export interface RtdbTimeCapsule {
  id: string;
  roomId: string;
  senderCallsign: string;
  label: string;
  audioDataUrl: string;
  createdAt: number;
  unlockAt: number;
}

/**
 * Push a scheduled Time Capsule voice clip (exempt from the 60s auto-purge).
 */
export async function publishTimeCapsuleToRtdb(capsule: RtdbTimeCapsule): Promise<boolean> {
  const db = getRealtimeDb();
  if (!db) return false;
  if (capsule.audioDataUrl.length > 512_000) return false;

  try {
    const safeRoom = capsule.roomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'general';
    const capsulesRef = ref(db, `channels/${safeRoom}/capsules`);
    await push(capsulesRef, {
      id: capsule.id,
      senderCallsign: capsule.senderCallsign.slice(0, 32),
      label: capsule.label.slice(0, 60),
      audioDataUrl: capsule.audioDataUrl,
      createdAt: capsule.createdAt,
      unlockAt: capsule.unlockAt,
      isTimeCapsule: true,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Subscribe to scheduled Time Capsules in `channels/<roomId>/capsules`.
 * Scheduled capsules are EXEMPT from the 60s auto-delete rule and only
 * auto-expire 24 hours AFTER their unlockAt timestamp.
 */
export function subscribeToRtdbCapsules(
  roomId: string,
  onCapsule: (capsule: RtdbTimeCapsule) => void,
): () => void {
  const db = getRealtimeDb();
  if (!db) return () => {};

  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'general';
  const capsulesRef = ref(db, `channels/${safeRoom}/capsules`);
  const recentQuery = query(capsulesRef, limitToLast(25));

  const unsubscribe = onChildAdded(recentQuery, (snapshot) => {
    const val = snapshot.val() as
      | {
          id?: string;
          senderCallsign?: string;
          label?: string;
          audioDataUrl?: string;
          createdAt?: number;
          unlockAt?: number;
          isTimeCapsule?: boolean;
        }
      | null;
    if (!val || !snapshot.key || typeof val.audioDataUrl !== 'string') return;

    const unlockAt = typeof val.unlockAt === 'number' ? val.unlockAt : Date.now() + 60_000;
    const expireAfterMs = 24 * 60 * 60 * 1000;
    if (Date.now() > unlockAt + expireAfterMs) {
      void remove(ref(db, `channels/${safeRoom}/capsules/${snapshot.key}`)).catch(() => {});
      return;
    }

    onCapsule({
      id: String(val.id || snapshot.key),
      roomId: safeRoom,
      senderCallsign: String(val.senderCallsign || 'Operator'),
      label: String(val.label || 'Time Capsule'),
      audioDataUrl: val.audioDataUrl,
      createdAt: typeof val.createdAt === 'number' ? val.createdAt : Date.now(),
      unlockAt,
    });
  });

  return () => {
    unsubscribe();
  };
}

const SNAP_TTL_MS = 10_000; // Auto-delete reaction snaps after 10 seconds

export interface RtdbReactionSnap {
  id: string;
  roomId: string;
  senderId: string;
  senderCallsign: string;
  imageDataUrl: string;
  createdAt: number;
  expiresAt: number;
}

export async function publishReactionSnapToRtdb(snap: RtdbReactionSnap): Promise<boolean> {
  const db = getRealtimeDb();
  if (!db) return false;
  if (snap.imageDataUrl.length > 128_000) return false;

  try {
    const safeRoom = snap.roomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'general';
    const snapsRef = ref(db, `channels/${safeRoom}/snaps`);
    await push(snapsRef, {
      id: snap.id,
      senderId: snap.senderId,
      senderCallsign: snap.senderCallsign.slice(0, 32),
      imageDataUrl: snap.imageDataUrl,
      createdAt: snap.createdAt,
      expiresAt: snap.expiresAt,
    });
    return true;
  } catch {
    return false;
  }
}

export function subscribeToRtdbSnaps(
  roomId: string,
  selfSenderId: string,
  onSnap: (snap: RtdbReactionSnap) => void,
): () => void {
  const db = getRealtimeDb();
  if (!db) return () => {};

  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'general';
  const snapsRef = ref(db, `channels/${safeRoom}/snaps`);
  const recentQuery = query(snapsRef, limitToLast(10));

  const unsubscribe = onChildAdded(recentQuery, (snapshot) => {
    const val = snapshot.val() as
      | {
          id?: string;
          senderId?: string;
          senderCallsign?: string;
          imageDataUrl?: string;
          createdAt?: number;
          expiresAt?: number;
        }
      | null;
    if (!val || !snapshot.key || typeof val.imageDataUrl !== 'string') return;

    const createdAt = typeof val.createdAt === 'number' ? val.createdAt : 0;
    const ageMs = Date.now() - createdAt;
    if (ageMs > SNAP_TTL_MS) {
      void remove(ref(db, `channels/${safeRoom}/snaps/${snapshot.key}`)).catch(() => {});
      return;
    }

    const remainingMs = Math.max(500, SNAP_TTL_MS - ageMs);
    window.setTimeout(() => {
      void remove(ref(db, `channels/${safeRoom}/snaps/${snapshot.key}`)).catch(() => {});
    }, remainingMs);

    if (val.senderId === selfSenderId) return;

    onSnap({
      id: String(val.id || snapshot.key),
      roomId: safeRoom,
      senderId: String(val.senderId || 'peer'),
      senderCallsign: String(val.senderCallsign || 'Operator'),
      imageDataUrl: val.imageDataUrl,
      createdAt,
      expiresAt: createdAt + SNAP_TTL_MS,
    });
  });

  return () => {
    unsubscribe();
  };
}

export interface RtdbSquadPoll {
  id: string;
  roomId: string;
  creatorCallsign: string;
  question: string;
  optionA: string;
  optionB: string;
  votesA: number;
  votesB: number;
  createdAt: number;
  endsAt: number;
}

export async function publishPollToRtdb(poll: RtdbSquadPoll): Promise<boolean> {
  const db = getRealtimeDb();
  if (!db) return false;
  try {
    const safeRoom = poll.roomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'general';
    await set(ref(db, `channels/${safeRoom}/active_poll`), poll);
    return true;
  } catch {
    return false;
  }
}

export async function votePollInRtdb(roomId: string, pollId: string, choice: 'A' | 'B'): Promise<void> {
  const db = getRealtimeDb();
  if (!db) return;
  try {
    const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'general';
    const pollRef = ref(db, `channels/${safeRoom}/active_poll`);
    await runTransaction(pollRef, (current: RtdbSquadPoll | null) => {
      if (!current || current.id !== pollId) return current;
      if (choice === 'A') {
        current.votesA = (current.votesA || 0) + 1;
      } else {
        current.votesB = (current.votesB || 0) + 1;
      }
      return current;
    });
  } catch {
    // Ignore transaction error
  }
}

export function subscribeToRtdbPoll(
  roomId: string,
  onPoll: (poll: RtdbSquadPoll | null) => void,
): () => void {
  const db = getRealtimeDb();
  if (!db) return () => {};
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'general';
  const pollRef = ref(db, `channels/${safeRoom}/active_poll`);
  const unsubscribe = onValue(pollRef, (snapshot) => {
    const val = snapshot.val() as RtdbSquadPoll | null;
    if (!val || Date.now() > (val.endsAt || 0) + 300_000) {
      onPoll(null);
      return;
    }
    onPoll(val);
  });
  return () => {
    unsubscribe();
  };
}

export interface RtdbVoiceBlast {
  blastId: string;
  senderId: string;
  senderCallsign: string;
  presetId?: string;
  label: string;
  emoji: string;
  isCustom: boolean;
  audioDataUrl?: string;
  sentAt: number;
}

export async function publishBlastToRtdb(roomId: string, blast: RtdbVoiceBlast): Promise<boolean> {
  const db = getRealtimeDb();
  if (!db) return false;
  if (blast.audioDataUrl && blast.audioDataUrl.length > 768_000) return false;
  try {
    const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'chai';
    const blastsRef = ref(db, `channels/${safeRoom}/blasts`);
    await push(blastsRef, blast);
    return true;
  } catch {
    return false;
  }
}

export function subscribeToRtdbBlasts(
  roomId: string,
  selfSenderId: string,
  onBlast: (blast: RtdbVoiceBlast) => void,
): () => void {
  const db = getRealtimeDb();
  if (!db) return () => {};
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'chai';
  const blastsRef = ref(db, `channels/${safeRoom}/blasts`);
  const recentQuery = query(blastsRef, limitToLast(12));

  const unsubscribe = onChildAdded(recentQuery, (snapshot) => {
    const val = snapshot.val() as Partial<RtdbVoiceBlast> | null;
    if (!val || !snapshot.key) return;
    const sentAt = typeof val.sentAt === 'number' ? val.sentAt : 0;
    const ageMs = Date.now() - sentAt;
    if (ageMs > CLIP_TTL_MS) {
      void remove(ref(db, `channels/${safeRoom}/blasts/${snapshot.key}`)).catch(() => {});
      return;
    }
    const remainingMs = Math.max(1000, CLIP_TTL_MS - ageMs);
    window.setTimeout(() => {
      void remove(ref(db, `channels/${safeRoom}/blasts/${snapshot.key}`)).catch(() => {});
    }, remainingMs);

    if (val.senderId === selfSenderId) return;
    onBlast({
      blastId: String(val.blastId || snapshot.key),
      senderId: String(val.senderId || 'peer'),
      senderCallsign: String(val.senderCallsign || 'Friend'),
      presetId: val.presetId,
      label: String(val.label || 'Quick Voice'),
      emoji: String(val.emoji || '🎙️'),
      isCustom: Boolean(val.isCustom),
      audioDataUrl: val.audioDataUrl,
      sentAt,
    });
  });

  return () => {
    unsubscribe();
  };
}



