import type { StudyStoreState } from '../types/grammar';
import {
  loadStudyStateFromStorage,
  saveStudyStateToStorage,
} from '../utils/bookmarks';
import {
  clearGuestStorage,
  loadUserCacheFromStorage,
  sanitizeStudyStateForFirestore,
  saveUserCacheToStorage,
} from '../utils/studySyncMerge';

const DB_NAME = 'genki_grammar_local_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'study_profiles';

export const GUEST_PROFILE_KEY = 'guest';

export function getUserProfileKey(uid: string): string {
  return `user:${uid}`;
}

export interface LocalStudyRecord {
  profileKey: string;
  state: StudyStoreState;
  lastSyncedState: StudyStoreState | null;
  dirty: boolean;
  updatedAt: number;
  lastSyncedAt: number | null;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

export function isIndexedDbAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openLocalDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'profileKey' });
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        dbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function mirrorToLocalStorage(profileKey: string, state: StudyStoreState): void {
  if (profileKey === GUEST_PROFILE_KEY) {
    saveStudyStateToStorage(state);
    return;
  }
  if (profileKey.startsWith('user:')) {
    const uid = profileKey.slice('user:'.length);
    if (uid) {
      saveUserCacheToStorage(uid, state);
    }
  }
}

function readFallbackFromLocalStorage(profileKey: string): LocalStudyRecord | null {
  if (profileKey === GUEST_PROFILE_KEY) {
    const state = loadStudyStateFromStorage();
    return {
      profileKey,
      state,
      lastSyncedState: null,
      dirty: false,
      updatedAt: Date.now(),
      lastSyncedAt: null,
    };
  }
  if (profileKey.startsWith('user:')) {
    const uid = profileKey.slice('user:'.length);
    const cached = uid ? loadUserCacheFromStorage(uid) : null;
    if (!cached) return null;
    return {
      profileKey,
      state: cached,
      lastSyncedState: null,
      dirty: false,
      updatedAt: Date.now(),
      lastSyncedAt: null,
    };
  }
  return null;
}

/**
 * Reads a study profile record from the local IndexedDB database,
 * migrating seamlessly from localStorage if IndexedDB does not yet hold it.
 */
export async function readLocalStudyRecord(
  profileKey: string
): Promise<LocalStudyRecord | null> {
  const db = await openLocalDb();
  if (!db) {
    return readFallbackFromLocalStorage(profileKey);
  }

  return new Promise<LocalStudyRecord | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(profileKey);

      req.onsuccess = () => {
        const result = req.result as LocalStudyRecord | undefined;
        if (result && result.state) {
          resolve({
            profileKey: result.profileKey,
            state: sanitizeStudyStateForFirestore(result.state),
            lastSyncedState: result.lastSyncedState
              ? sanitizeStudyStateForFirestore(result.lastSyncedState)
              : null,
            dirty: Boolean(result.dirty),
            updatedAt:
              typeof result.updatedAt === 'number' && Number.isFinite(result.updatedAt)
                ? result.updatedAt
                : Date.now(),
            lastSyncedAt:
              typeof result.lastSyncedAt === 'number' && Number.isFinite(result.lastSyncedAt)
                ? result.lastSyncedAt
                : null,
          });
          return;
        }
        // Seamless one-time fallback migration from existing localStorage cache
        resolve(readFallbackFromLocalStorage(profileKey));
      };

      req.onerror = () => {
        resolve(readFallbackFromLocalStorage(profileKey));
      };
    } catch {
      resolve(readFallbackFromLocalStorage(profileKey));
    }
  });
}

/**
 * Writes a study profile immediately to localStorage (synchronous zero-delay mirror)
 * and commits the structured record (including dirty/sync metadata) to IndexedDB.
 */
export async function writeLocalStudyRecord(record: LocalStudyRecord): Promise<void> {
  const cleanState = sanitizeStudyStateForFirestore(record.state);
  const cleanLastSynced = record.lastSyncedState
    ? sanitizeStudyStateForFirestore(record.lastSyncedState)
    : null;

  // Synchronous hot mirror for instant reload hydration
  mirrorToLocalStorage(record.profileKey, cleanState);

  const db = await openLocalDb();
  if (!db) return;

  const payload: LocalStudyRecord = {
    profileKey: record.profileKey,
    state: cleanState,
    lastSyncedState: cleanLastSynced,
    dirty: Boolean(record.dirty),
    updatedAt: record.updatedAt,
    lastSyncedAt: record.lastSyncedAt,
  };

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearLocalStudyRecord(profileKey: string): Promise<void> {
  if (profileKey === GUEST_PROFILE_KEY) {
    clearGuestStorage();
  }
  const db = await openLocalDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(profileKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}
