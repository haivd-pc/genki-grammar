import {
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type { StudyStoreState } from '../types/grammar';
import {
  extractStudyStateFromDocData,
  isEmptyStudyState,
  mergeStudyStates,
  sanitizeStudyStateForFirestore,
  studyStatesEqual,
} from '../utils/studySyncMerge';
import {
  coalescePendingStudyState,
  reconcileRemoteWithLocalPending,
} from '../utils/localFirstSync';
import type { LocalStudyRecord } from './localStudyDb';

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

function getUserProfilePath(uid: string): string {
  return `users/${uid}`;
}

function getStudyProgressPath(uid: string): string {
  return `users/${uid}/progress/study`;
}

/**
 * Ensures the private parent document `/users/{uid}` exists and stays fresh
 * before accessing `/users/{uid}/progress/study` (satisfies Master Gate invariant).
 */
export async function ensureUserProfile(user: User): Promise<void> {
  const path = getUserProfilePath(user.uid);
  const ref = doc(db, 'users', user.uid);

  const displayName = (user.displayName ?? '').slice(0, 120);
  const email = (user.email ?? '').slice(0, 254);
  const photoURL = (user.photoURL ?? '').slice(0, 512);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    try {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return;
  }

  const prev = snap.data();
  if (
    prev.displayName !== displayName ||
    prev.email !== email ||
    prev.photoURL !== photoURL
  ) {
    try {
      await updateDoc(ref, {
        displayName,
        email,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

/**
 * Hydrates cloud progress on sign-in, reconciling any dirty local-first IndexedDB edits
 * and merging unsynced guest local progress once without overwriting recent offline work.
 */
export async function loadOrInitializeCloudProgress(
  user: User,
  localGuestState: StudyStoreState,
  localUserRecord: LocalStudyRecord | null = null
): Promise<{ state: StudyStoreState; mergedFromGuest: boolean }> {
  await ensureUserProfile(user);

  const path = getStudyProgressPath(user.uid);
  const ref = doc(db, 'users', user.uid, 'progress', 'study');

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const sanitizedGuest = sanitizeStudyStateForFirestore(localGuestState);
  const hasGuestProgress = !isEmptyStudyState(sanitizedGuest);
  const hasDirtyLocal = Boolean(
    localUserRecord?.dirty &&
      coalescePendingStudyState(localUserRecord.lastSyncedState, localUserRecord.state).hasChanges
  );

  if (!snap.exists()) {
    const initialState = hasDirtyLocal
      ? hasGuestProgress
        ? mergeStudyStates(sanitizedGuest, localUserRecord!.state)
        : sanitizeStudyStateForFirestore(localUserRecord!.state)
      : sanitizedGuest;

    try {
      await setDoc(ref, {
        ownerId: user.uid,
        ...initialState,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return { state: initialState, mergedFromGuest: hasGuestProgress };
  }

  const remoteState = extractStudyStateFromDocData(snap.data());
  let nextState = remoteState;

  if (hasDirtyLocal && localUserRecord) {
    nextState = reconcileRemoteWithLocalPending(
      localUserRecord.lastSyncedState,
      localUserRecord.state,
      nextState
    );
  }

  if (hasGuestProgress) {
    nextState = mergeStudyStates(sanitizedGuest, nextState);
  }

  if (!studyStatesEqual(nextState, remoteState)) {
    try {
      await updateDoc(ref, {
        ...nextState,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  return { state: nextState, mergedFromGuest: hasGuestProgress };
}

/**
 * Persists the learner's sanitized study progress to Firestore.
 */
export async function saveCloudProgress(
  uid: string,
  state: StudyStoreState
): Promise<void> {
  const path = getStudyProgressPath(uid);
  const ref = doc(db, 'users', uid, 'progress', 'study');
  const sanitized = sanitizeStudyStateForFirestore(state);

  try {
    await updateDoc(ref, {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === 'not-found') {
      try {
        await setDoc(ref, {
          ownerId: uid,
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Subscribes to real-time updates of the learner's cloud study progress across tabs/devices.
 */
export function subscribeCloudProgress(
  uid: string,
  onData: (state: StudyStoreState) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = getStudyProgressPath(uid);
  const ref = doc(db, 'users', uid, 'progress', 'study');

  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) return;
      const remoteState = extractStudyStateFromDocData(snapshot.data());
      onData(remoteState);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}
