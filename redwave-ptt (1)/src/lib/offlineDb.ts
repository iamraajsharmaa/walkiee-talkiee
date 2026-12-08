import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  CustomVoiceClip,
  FriendContact,
  OperatorProfile,
  QueuedContactMessage,
  QueuedVoiceClip,
  TimeCapsuleClip,
  WalkieRoom,
} from '../types';

interface RedWaveDB extends DBSchema {
  profile: {
    key: string;
    value: OperatorProfile;
  };
  rooms: {
    key: string;
    value: WalkieRoom;
  };
  outbox_clips: {
    key: string;
    value: QueuedVoiceClip;
  };
  contact_outbox: {
    key: string;
    value: QueuedContactMessage;
  };
  custom_voices: {
    key: string;
    value: CustomVoiceClip;
  };
  friends: {
    key: string;
    value: FriendContact;
  };
  time_capsules: {
    key: string;
    value: TimeCapsuleClip;
  };
}

let dbPromise: Promise<IDBPDatabase<RedWaveDB>> | null = null;

function getOfflineDb(): Promise<IDBPDatabase<RedWaveDB>> {
  if (!dbPromise) {
    dbPromise = openDB<RedWaveDB>('redwave-ptt-offline', 3, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('profile')) {
          db.createObjectStore('profile');
        }
        if (!db.objectStoreNames.contains('rooms')) {
          db.createObjectStore('rooms', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('outbox_clips')) {
          db.createObjectStore('outbox_clips', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('contact_outbox')) {
          db.createObjectStore('contact_outbox', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('custom_voices')) {
          db.createObjectStore('custom_voices', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('friends')) {
          db.createObjectStore('friends', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('time_capsules')) {
          db.createObjectStore('time_capsules', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function getCachedProfile(): Promise<OperatorProfile | null> {
  try {
    const db = await getOfflineDb();
    return (await db.get('profile', 'current')) || null;
  } catch {
    return null;
  }
}

export async function saveCachedProfile(profile: OperatorProfile): Promise<void> {
  try {
    const db = await getOfflineDb();
    await db.put('profile', profile, 'current');
  } catch {
    // Ignore storage errors
  }
}

export async function getCachedRooms(): Promise<WalkieRoom[]> {
  try {
    const db = await getOfflineDb();
    return await db.getAll('rooms');
  } catch {
    return [];
  }
}

export async function saveCachedRooms(rooms: WalkieRoom[]): Promise<void> {
  try {
    const db = await getOfflineDb();
    const tx = db.transaction('rooms', 'readwrite');
    for (const room of rooms) {
      await tx.store.put(room);
    }
    await tx.done;
  } catch {
    // Ignore
  }
}

export async function queueVoiceClipOffline(clip: QueuedVoiceClip): Promise<void> {
  const db = await getOfflineDb();
  await db.put('outbox_clips', clip);
}

export async function getQueuedVoiceClips(): Promise<QueuedVoiceClip[]> {
  try {
    const db = await getOfflineDb();
    const all = await db.getAll('outbox_clips');
    return all.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function removeQueuedVoiceClip(id: string): Promise<void> {
  try {
    const db = await getOfflineDb();
    await db.delete('outbox_clips', id);
  } catch {
    // Ignore
  }
}

export async function queueContactMessageOffline(msg: QueuedContactMessage): Promise<void> {
  const db = await getOfflineDb();
  await db.put('contact_outbox', msg);
}

export async function getQueuedContactMessages(): Promise<QueuedContactMessage[]> {
  try {
    const db = await getOfflineDb();
    return await db.getAll('contact_outbox');
  } catch {
    return [];
  }
}

export async function removeQueuedContactMessage(id: string): Promise<void> {
  try {
    const db = await getOfflineDb();
    await db.delete('contact_outbox', id);
  } catch {
    // Ignore
  }
}

export async function getCustomVoices(): Promise<CustomVoiceClip[]> {
  try {
    const db = await getOfflineDb();
    const all = await db.getAll('custom_voices');
    return all.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function saveCustomVoice(clip: CustomVoiceClip): Promise<void> {
  const db = await getOfflineDb();
  await db.put('custom_voices', clip);
}

export async function deleteCustomVoice(id: string): Promise<void> {
  const db = await getOfflineDb();
  await db.delete('custom_voices', id);
}

export async function getSavedFriends(): Promise<FriendContact[]> {
  try {
    const db = await getOfflineDb();
    return await db.getAll('friends');
  } catch {
    return [];
  }
}

export async function saveFriendContact(friend: FriendContact): Promise<void> {
  const db = await getOfflineDb();
  await db.put('friends', friend);
}

export async function deleteFriendContact(id: string): Promise<void> {
  const db = await getOfflineDb();
  await db.delete('friends', id);
}

export async function getSavedTimeCapsules(): Promise<TimeCapsuleClip[]> {
  try {
    const db = await getOfflineDb();
    const all = await db.getAll('time_capsules');
    return all.sort((a, b) => a.unlockAt - b.unlockAt);
  } catch {
    return [];
  }
}

export async function saveTimeCapsuleOffline(capsule: TimeCapsuleClip): Promise<void> {
  try {
    const db = await getOfflineDb();
    await db.put('time_capsules', capsule);
  } catch {
    // Ignore storage error
  }
}

export async function deleteTimeCapsuleOffline(id: string): Promise<void> {
  try {
    const db = await getOfflineDb();
    await db.delete('time_capsules', id);
  } catch {
    // Ignore storage error
  }
}

