import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AccountController,
  AuthAccountUser,
  CloudSyncState,
} from './components/AccountMenu';
import { AchievementsModal } from './components/AchievementsModal';
import { BookmarksView } from './components/BookmarksView';
import { ContrastCView } from './components/ContrastCView';
import {
  FlashcardModal,
  type FlashcardLaunchConfig,
} from './components/FlashcardModal';
import type { FocusSessionController } from './components/FocusSessionCard';
import { GrammarAView } from './components/GrammarAView';
import { GrammarBView } from './components/GrammarBView';
import { Header } from './components/Header';
import { OverviewView } from './components/OverviewView';
import { QuickSearchModal } from './components/QuickSearchModal';
import { aByGroup, aByLesson, dataset, getSectionForId } from './data/grammarData';
import { auth } from './firebase';
import { scrollWindowSafely } from './hooks/useDialogScrollLock';
import {
  clearLocalStudyRecord,
  getUserProfileKey,
  GUEST_PROFILE_KEY,
  readLocalStudyRecord,
  writeLocalStudyRecord,
} from './services/localStudyDb';
import {
  loadOrInitializeCloudProgress,
  saveCloudProgress,
  signInWithGoogle,
  signOutGoogle,
  subscribeCloudProgress,
} from './services/studySync';
import type {
  NavTarget,
  ReadingFontScale,
  SectionTab,
  StudyStatus,
  StudyStoreState,
} from './types/grammar';
import {
  computeStudyStats,
  confirmSrsReview,
  createInitialStudyState,
  loadStudyStateFromStorage,
  pushRecentVisit,
  recordFocusTime,
  setDailyGoal,
  setFontScale,
  setStudyNote,
  setStudyStatus,
  toggleBookmark,
} from './utils/bookmarks';
import {
  formatCountdown,
  getModeDurationMs,
  type FocusTimerMode,
  type FocusTimerStatus,
} from './utils/focusTimer';
import {
  CLOUD_SYNC_INTERVAL_MS,
  coalescePendingStudyState,
  LocalFirstSyncScheduler,
} from './utils/localFirstSync';
import {
  loadUserCacheFromStorage,
  studyStatesEqual,
} from './utils/studySyncMerge';

interface HistoryEntry {
  tab: SectionTab;
  itemId?: string;
}

function parseInitialHash(): NavTarget {
  if (typeof window === 'undefined') return { tab: 'overview' };
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw) return { tab: 'overview' };
  const [prefix, id] = raw.split('/');
  if (prefix === 'A') return { tab: 'grammarA', itemId: id || 'A-L01-01' };
  if (prefix === 'B') return { tab: 'grammarB', itemId: id || 'B-L01-E01' };
  if (prefix === 'C') return { tab: 'contrastC', itemId: id || 'C01' };
  if (prefix === 'bookmarks') return { tab: 'bookmarks' };
  return { tab: 'overview' };
}

export default function App() {
  const initialTarget = parseInitialHash();

  const [activeTab, setActiveTab] = useState<SectionTab>(initialTarget.tab);
  const [selectedAId, setSelectedAId] = useState<string>(
    initialTarget.tab === 'grammarA' && initialTarget.itemId
      ? initialTarget.itemId
      : 'A-L01-01'
  );
  const [selectedBId, setSelectedBId] = useState<string>(
    initialTarget.tab === 'grammarB' && initialTarget.itemId
      ? initialTarget.itemId
      : 'B-L01-E01'
  );
  const [selectedCId, setSelectedCId] = useState<string>(
    initialTarget.tab === 'contrastC' && initialTarget.itemId
      ? initialTarget.itemId
      : 'C01'
  );

  const [externalLessonFilter, setExternalLessonFilter] = useState<number | null>(null);
  const [externalGroupFilter, setExternalGroupFilter] = useState<string | null>(null);
  const [externalTagFilter, setExternalTagFilter] = useState<string | null>(null);

  const [navHistory, setNavHistory] = useState<HistoryEntry[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [flashcardOpen, setFlashcardOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [flashcardConfig, setFlashcardConfig] = useState<FlashcardLaunchConfig>({
    mode: 'smart',
  });
  const [recallMode, setRecallMode] = useState(false);
  const [studyState, setStudyState] = useState<StudyStoreState>(() =>
    loadStudyStateFromStorage()
  );

  // Firebase Auth & Firestore cloud sync state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [syncState, setSyncState] = useState<CloudSyncState>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const cloudReadyUidRef = useRef<string | null>(null);
  const syncSchedulerRef = useRef<LocalFirstSyncScheduler | null>(null);
  const guestBaselineRef = useRef<StudyStoreState>(studyState);
  const guestSettleTimerRef = useRef<number | null>(null);
  const lastSyncedAtRef = useRef<number | null>(lastSyncedAt);
  lastSyncedAtRef.current = lastSyncedAt;
  const studyStateRef = useRef<StudyStoreState>(studyState);
  studyStateRef.current = studyState;

  // Persistent Pomodoro Focus Session timer state (runs seamlessly across grammar tabs)
  const [focusMode, setFocusMode] = useState<FocusTimerMode>('focus');
  const [focusStatus, setFocusStatus] = useState<FocusTimerStatus>('idle');
  const [focusRemainingMs, setFocusRemainingMs] = useState<number>(() =>
    getModeDurationMs('focus')
  );
  const [unflushedFocusSeconds, setUnflushedFocusSeconds] = useState(0);
  const focusEndsAtRef = useRef<number | null>(null);
  const focusLastFlushedAtRef = useRef<number | null>(null);

  // Format human-friendly Vietnamese sync/auth error messages
  const formatSyncError = useCallback((error: unknown): string => {
    const raw = error instanceof Error ? error.message : String(error);
    if (raw.includes('Quota exceeded')) {
      return 'Đã chạm giới hạn lượt đọc miễn phí trong ngày của Firestore. Hạn mức sẽ đặt lại vào ngày mai.';
    }
    if (raw.includes('popup-blocked')) {
      return 'Trình duyệt đang chặn cửa sổ đăng nhập Google. Vui lòng cho phép popup rồi thử lại.';
    }
    if (raw.includes('network-request-failed') || raw.includes('offline')) {
      return 'Không có kết nối mạng — tiến độ vẫn được lưu tạm trên trình duyệt.';
    }
    return 'Chưa thể đồng bộ với đám mây. Dữ liệu vẫn được giữ trên máy của bạn.';
  }, []);

  // Hydrate guest progress from IndexedDB on initial mount if available
  useEffect(() => {
    let active = true;
    void readLocalStudyRecord(GUEST_PROFILE_KEY).then((record) => {
      if (!active || auth.currentUser) return;
      if (record && !studyStatesEqual(record.state, studyStateRef.current)) {
        guestBaselineRef.current = record.state;
        setStudyState(record.state);
      } else {
        guestBaselineRef.current = studyStateRef.current;
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Track Firebase Auth session & wire Local-First IndexedDB + 3s Coalescing Cloud Sync
  useEffect(() => {
    let unsubscribeSnapshot: (() => void) | null = null;
    let cancelled = false;

    const disposeScheduler = () => {
      if (syncSchedulerRef.current) {
        syncSchedulerRef.current.dispose();
        syncSchedulerRef.current = null;
      }
    };

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
      }
      disposeScheduler();

      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        const wasSignedIn = cloudReadyUidRef.current !== null;
        cloudReadyUidRef.current = null;
        setSyncState('idle');
        setSyncError(null);
        if (wasSignedIn) {
          const fallbackGuest = loadStudyStateFromStorage();
          guestBaselineRef.current = fallbackGuest;
          setStudyState(fallbackGuest);
          void readLocalStudyRecord(GUEST_PROFILE_KEY).then((record) => {
            if (cancelled || auth.currentUser) return;
            if (record) {
              guestBaselineRef.current = record.state;
              setStudyState(record.state);
            }
          });
        }
        return;
      }

      const profileKey = getUserProfileKey(user.uid);
      // 1) Synchronous instant hydration from hot mirror so UI never lags
      const hotCached = loadUserCacheFromStorage(user.uid);
      if (hotCached) {
        setStudyState(hotCached);
      }

      setSyncState('loading');
      setSyncError(null);

      // 2) Read durable local IndexedDB record first, then reconcile with Firestore
      void Promise.all([
        readLocalStudyRecord(profileKey),
        readLocalStudyRecord(GUEST_PROFILE_KEY),
      ])
        .then(async ([localUserRecord, localGuestRecord]) => {
          if (cancelled || auth.currentUser?.uid !== user.uid) return;

          if (localUserRecord) {
            setStudyState(localUserRecord.state);
          }

          const guestState = localGuestRecord?.state ?? loadStudyStateFromStorage();
          const { state: syncedState, mergedFromGuest } =
            await loadOrInitializeCloudProgress(user, guestState, localUserRecord);

          if (cancelled || auth.currentUser?.uid !== user.uid) return;

          cloudReadyUidRef.current = user.uid;
          const now = Date.now();
          setStudyState(syncedState);
          void writeLocalStudyRecord({
            profileKey,
            state: syncedState,
            lastSyncedState: syncedState,
            dirty: false,
            updatedAt: now,
            lastSyncedAt: now,
          });

          if (mergedFromGuest) {
            void clearLocalStudyRecord(GUEST_PROFILE_KEY);
          }

          // Initialize 3-second local-first coalescing cloud sync scheduler
          const scheduler = new LocalFirstSyncScheduler({
            intervalMs: CLOUD_SYNC_INTERVAL_MS,
            initialBaseline: syncedState,
            initialState: syncedState,
            onFlush: async (coalescedState) => {
              await saveCloudProgress(user.uid, coalescedState);
              const syncedAt = Date.now();
              void writeLocalStudyRecord({
                profileKey,
                state: studyStateRef.current,
                lastSyncedState: coalescedState,
                dirty: !studyStatesEqual(studyStateRef.current, coalescedState),
                updatedAt: syncedAt,
                lastSyncedAt: syncedAt,
              });
              if (!cancelled && cloudReadyUidRef.current === user.uid) {
                setLastSyncedAt(syncedAt);
              }
            },
            onCoalescedNoOp: (cleanState) => {
              // Strip cancelled side-effects (e.g. bookmark + unbookmark within 3s) cleanly in local DB
              if (cancelled || cloudReadyUidRef.current !== user.uid) return;
              const ts = Date.now();
              void writeLocalStudyRecord({
                profileKey,
                state: cleanState,
                lastSyncedState: cleanState,
                dirty: false,
                updatedAt: ts,
                lastSyncedAt: ts,
              });
              setStudyState((prev) =>
                studyStatesEqual(prev, cleanState) ? prev : cleanState
              );
            },
            onStatusChange: (status, err) => {
              if (cancelled || cloudReadyUidRef.current !== user.uid) return;
              if (status === 'syncing') {
                setSyncState('syncing');
                setSyncError(null);
              } else if (status === 'synced' || status === 'idle' || status === 'pending') {
                // Keep UI calm while local-first edits batch quietly during the 3s window
                setSyncState('synced');
                setSyncError(null);
              } else if (status === 'error') {
                setSyncState('error');
                setSyncError(formatSyncError(err));
              }
            },
          });

          syncSchedulerRef.current = scheduler;
          setSyncState('synced');
          setLastSyncedAt(now);

          unsubscribeSnapshot = subscribeCloudProgress(
            user.uid,
            (remoteState) => {
              if (cancelled || auth.currentUser?.uid !== user.uid) return;
              const reconciled = scheduler.acceptRemoteState(remoteState);
              const hasPending = scheduler.hasPendingChanges();
              const ts = Date.now();
              void writeLocalStudyRecord({
                profileKey,
                state: reconciled,
                lastSyncedState: remoteState,
                dirty: hasPending,
                updatedAt: ts,
                lastSyncedAt: ts,
              });
              setStudyState((prev) =>
                studyStatesEqual(prev, reconciled) ? prev : reconciled
              );
              if (!hasPending) {
                setSyncState('synced');
                setLastSyncedAt(ts);
              }
            },
            (err) => {
              if (cancelled) return;
              setSyncState('error');
              setSyncError(formatSyncError(err));
            }
          );
        })
        .catch((err) => {
          if (cancelled) return;
          setSyncState('error');
          setSyncError(formatSyncError(err));
        });
    });

    return () => {
      cancelled = true;
      disposeScheduler();
      unsubscribeAuth();
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, [formatSyncError]);

  // Local-first persistence: write EVERY change immediately to local DB (0ms UI latency),
  // then aggregate & sync net changes to Firestore every 3 seconds (cancelling net no-ops).
  useEffect(() => {
    const uid = firebaseUser?.uid ?? null;
    const now = Date.now();

    if (!uid) {
      // Guest local-first persistence to IndexedDB + localStorage mirror
      void writeLocalStudyRecord({
        profileKey: GUEST_PROFILE_KEY,
        state: studyState,
        lastSyncedState: null,
        dirty: false,
        updatedAt: now,
        lastSyncedAt: null,
      });

      // Coalesce rapid self-cancelling actions (e.g. bookmark + unbookmark within 3s) for guests too
      const guestCoalesced = coalescePendingStudyState(guestBaselineRef.current, studyState);
      if (!guestCoalesced.hasChanges) {
        if (guestSettleTimerRef.current !== null) {
          window.clearTimeout(guestSettleTimerRef.current);
          guestSettleTimerRef.current = null;
        }
        if (
          guestCoalesced.cancelledItemIds.length > 0 &&
          !studyStatesEqual(studyState, guestCoalesced.state)
        ) {
          setStudyState(guestCoalesced.state);
        }
        return;
      }

      if (guestSettleTimerRef.current === null) {
        guestSettleTimerRef.current = window.setTimeout(() => {
          guestSettleTimerRef.current = null;
          const settled = coalescePendingStudyState(
            guestBaselineRef.current,
            studyStateRef.current
          );
          guestBaselineRef.current = settled.state;
          if (!studyStatesEqual(studyStateRef.current, settled.state)) {
            setStudyState(settled.state);
          }
        }, CLOUD_SYNC_INTERVAL_MS);
      }
      return;
    }

    const profileKey = getUserProfileKey(uid);
    const scheduler = syncSchedulerRef.current;

    if (cloudReadyUidRef.current !== uid || !scheduler) {
      return;
    }

    const baseline = scheduler.getBaseline();
    const coalesced = coalescePendingStudyState(baseline, studyState);

    // Priority 1: Always commit immediately to local DB (IndexedDB + localStorage)
    void writeLocalStudyRecord({
      profileKey,
      state: coalesced.hasChanges ? studyState : coalesced.state,
      lastSyncedState: baseline,
      dirty: coalesced.hasChanges,
      updatedAt: now,
      lastSyncedAt: lastSyncedAtRef.current,
    });

    // Priority 2: Feed into 3-second batch coalescing scheduler (0 cloud writes if net no-op)
    scheduler.notifyLocalChange(studyState);
  }, [studyState, firebaseUser]);

  // Flush any net pending local-first batch cleanly when the tab hides or closes
  useEffect(() => {
    const flushPending = () => {
      const scheduler = syncSchedulerRef.current;
      if (scheduler && scheduler.hasPendingChanges()) {
        void scheduler.flushNow().catch(() => {
          // Safe: changes remain durably saved in IndexedDB with dirty=true
        });
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPending();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flushPending);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flushPending);
      if (guestSettleTimerRef.current !== null) {
        window.clearTimeout(guestSettleTimerRef.current);
        guestSettleTimerRef.current = null;
      }
    };
  }, []);

  const handleSignInGoogle = useCallback(async () => {
    setSigningIn(true);
    setSyncError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string } | null)?.code ?? '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setSyncState('error');
        setSyncError(formatSyncError(err));
      }
    } finally {
      setSigningIn(false);
    }
  }, [formatSyncError]);

  const handleManualSync = useCallback(async () => {
    const uid = firebaseUser?.uid;
    const scheduler = syncSchedulerRef.current;
    if (!uid || cloudReadyUidRef.current !== uid || !scheduler) return;
    setSyncState('syncing');
    setSyncError(null);
    try {
      const result = await scheduler.flushNow();
      if (!result.synced) {
        // Already up to date (or all rapid edits cancelled out to no-op)
        setSyncState('synced');
      }
      setLastSyncedAt(Date.now());
    } catch (err) {
      setSyncState('error');
      setSyncError(formatSyncError(err));
    }
  }, [firebaseUser, formatSyncError]);

  const handleSignOutGoogle = useCallback(async () => {
    const uid = firebaseUser?.uid;
    const scheduler = syncSchedulerRef.current;
    if (uid && cloudReadyUidRef.current === uid && scheduler?.hasPendingChanges()) {
      try {
        await scheduler.flushNow();
      } catch {
        // Proceed with sign-out; unsynced changes remain durable in IndexedDB
      }
    }
    try {
      await signOutGoogle();
    } catch (err) {
      setSyncState('error');
      setSyncError(formatSyncError(err));
    }
  }, [firebaseUser, formatSyncError]);

  const accountController = useMemo<AccountController>(() => {
    const user: AuthAccountUser | null = firebaseUser
      ? {
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName ?? '',
          email: firebaseUser.email ?? '',
          photoURL: firebaseUser.photoURL ?? '',
        }
      : null;

    return {
      user,
      authReady,
      signingIn,
      syncState,
      syncError,
      lastSyncedAt,
      onSignIn: () => void handleSignInGoogle(),
      onSignOut: () => void handleSignOutGoogle(),
      onManualSync: () => void handleManualSync(),
    };
  }, [
    firebaseUser,
    authReady,
    signingIn,
    syncState,
    syncError,
    lastSyncedAt,
    handleSignInGoogle,
    handleSignOutGoogle,
    handleManualSync,
  ]);

  // Flush any elapsed focus seconds to studyState.focusHistory
  const flushFocusSegment = useCallback(
    (completedSession: boolean, now = Date.now(), stopTracking = true) => {
      if (focusMode !== 'focus' || focusLastFlushedAtRef.current === null) {
        if (stopTracking) {
          focusLastFlushedAtRef.current = null;
          setUnflushedFocusSeconds(0);
        }
        return;
      }
      const elapsedSec = Math.max(
        0,
        completedSession
          ? Math.round((now - focusLastFlushedAtRef.current) / 1000)
          : Math.floor((now - focusLastFlushedAtRef.current) / 1000)
      );
      if (elapsedSec > 0 || completedSession) {
        setStudyState((prev) => recordFocusTime(prev, elapsedSec, completedSession, now));
      }
      if (stopTracking) {
        focusLastFlushedAtRef.current = null;
        setUnflushedFocusSeconds(0);
      } else if (elapsedSec > 0) {
        focusLastFlushedAtRef.current += elapsedSec * 1000;
        setUnflushedFocusSeconds(0);
      }
    },
    [focusMode]
  );

  // Drive live countdown and periodic persistence while timer is running
  useEffect(() => {
    if (focusStatus !== 'running') return;
    const intervalId = window.setInterval(() => {
      const endsAt = focusEndsAtRef.current;
      if (endsAt === null) return;
      const now = Date.now();
      const nextRem = Math.max(0, endsAt - now);

      if (nextRem <= 0) {
        focusEndsAtRef.current = null;
        flushFocusSegment(true, now, true);
        setFocusRemainingMs(0);
        setFocusStatus('completed');
        return;
      }

      setFocusRemainingMs(nextRem);
      if (focusMode === 'focus' && focusLastFlushedAtRef.current !== null) {
        const pendingSec = Math.max(0, Math.floor((now - focusLastFlushedAtRef.current) / 1000));
        if (pendingSec >= 60) {
          flushFocusSegment(false, now, false);
        } else {
          setUnflushedFocusSeconds(pendingSec);
        }
      }
    }, 250);

    return () => window.clearInterval(intervalId);
  }, [focusStatus, focusMode, flushFocusSegment]);

  const handleFocusStart = useCallback(() => {
    const now = Date.now();
    const startMs =
      focusStatus === 'completed' || focusRemainingMs <= 0
        ? getModeDurationMs(focusMode)
        : focusRemainingMs;
    focusEndsAtRef.current = now + startMs;
    focusLastFlushedAtRef.current = focusMode === 'focus' ? now : null;
    setFocusRemainingMs(startMs);
    setUnflushedFocusSeconds(0);
    setFocusStatus('running');
  }, [focusMode, focusRemainingMs, focusStatus]);

  const handleFocusPause = useCallback(() => {
    if (focusStatus !== 'running') return;
    const now = Date.now();
    const nextRem =
      focusEndsAtRef.current !== null
        ? Math.max(0, focusEndsAtRef.current - now)
        : focusRemainingMs;
    focusEndsAtRef.current = null;
    flushFocusSegment(false, now, true);
    setFocusRemainingMs(nextRem);
    setFocusStatus('paused');
  }, [focusRemainingMs, focusStatus, flushFocusSegment]);

  const handleFocusReset = useCallback(() => {
    const now = Date.now();
    if (focusStatus === 'running') {
      flushFocusSegment(false, now, true);
    } else {
      focusLastFlushedAtRef.current = null;
      setUnflushedFocusSeconds(0);
    }
    focusEndsAtRef.current = null;
    setFocusRemainingMs(getModeDurationMs(focusMode));
    setFocusStatus('idle');
  }, [focusMode, focusStatus, flushFocusSegment]);

  const handleFocusSelectMode = useCallback(
    (nextMode: FocusTimerMode) => {
      if (nextMode === focusMode && focusStatus !== 'completed') return;
      const now = Date.now();
      if (focusStatus === 'running') {
        flushFocusSegment(false, now, true);
      } else {
        focusLastFlushedAtRef.current = null;
        setUnflushedFocusSeconds(0);
      }
      focusEndsAtRef.current = null;
      setFocusMode(nextMode);
      setFocusRemainingMs(getModeDurationMs(nextMode));
      setFocusStatus('idle');
    },
    [focusMode, focusStatus, flushFocusSegment]
  );

  const focusTimer = useMemo<FocusSessionController>(
    () => ({
      mode: focusMode,
      status: focusStatus,
      remainingMs: focusRemainingMs,
      unflushedFocusSeconds,
      onStart: handleFocusStart,
      onPause: handleFocusPause,
      onReset: handleFocusReset,
      onSelectMode: handleFocusSelectMode,
    }),
    [
      focusMode,
      focusStatus,
      focusRemainingMs,
      unflushedFocusSeconds,
      handleFocusStart,
      handleFocusPause,
      handleFocusReset,
      handleFocusSelectMode,
    ]
  );

  const activeFocusIndicator = useMemo(() => {
    if (focusStatus === 'running' || focusStatus === 'paused') {
      return {
        formattedTime: formatCountdown(focusRemainingMs),
        mode: focusMode,
        status: focusStatus,
      };
    }
    return null;
  }, [focusMode, focusRemainingMs, focusStatus]);

  // Update URL hash for bookmarkable deep links
  useEffect(() => {
    let hash = '#overview';
    if (activeTab === 'grammarA') hash = `#A/${selectedAId}`;
    else if (activeTab === 'grammarB') hash = `#B/${selectedBId}`;
    else if (activeTab === 'contrastC') hash = `#C/${selectedCId}`;
    else if (activeTab === 'bookmarks') hash = '#bookmarks';

    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  }, [activeTab, selectedAId, selectedBId, selectedCId]);

  // Sync state when navigating via URL hash or browser history
  useEffect(() => {
    const onHashChange = () => {
      const target = parseInitialHash();
      setActiveTab(target.tab);
      if (target.tab === 'grammarA' && target.itemId) setSelectedAId(target.itemId);
      if (target.tab === 'grammarB' && target.itemId) setSelectedBId(target.itemId);
      if (target.tab === 'contrastC' && target.itemId) setSelectedCId(target.itemId);
      scrollWindowSafely(0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Global keyboard shortcuts: Cmd/Ctrl + K or "/" opens quick search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setFlashcardOpen(false);
        setAchievementsOpen(false);
        setSearchOpen((v) => !v);
        return;
      }
      if (e.key === '/' && !searchOpen && !flashcardOpen && !achievementsOpen) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          setSearchOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, flashcardOpen, achievementsOpen]);

  const recordVisit = useCallback((id: string) => {
    const sec = getSectionForId(id);
    if (!sec) return;
    setStudyState((prev) => pushRecentVisit(prev, id, sec));
  }, []);

  const pushCurrentToHistory = useCallback(() => {
    const currentItemId =
      activeTab === 'grammarA'
        ? selectedAId
        : activeTab === 'grammarB'
          ? selectedBId
          : activeTab === 'contrastC'
            ? selectedCId
            : undefined;
    setNavHistory((prev) => [...prev.slice(-19), { tab: activeTab, itemId: currentItemId }]);
  }, [activeTab, selectedAId, selectedBId, selectedCId]);

  const handleNavigate = useCallback(
    (target: NavTarget) => {
      pushCurrentToHistory();

      if (target.tab === 'grammarA') {
        let nextAId = target.itemId;
        if (target.lessonFilter !== undefined && target.lessonFilter !== null) {
          setExternalLessonFilter(target.lessonFilter);
          setExternalGroupFilter(null);
          setExternalTagFilter(null);
          const firstInLesson = aByLesson.get(target.lessonFilter)?.[0];
          if (!nextAId && firstInLesson) nextAId = firstInLesson.id;
        } else if (target.groupFilter !== undefined && target.groupFilter !== null) {
          setExternalLessonFilter(null);
          setExternalGroupFilter(target.groupFilter);
          setExternalTagFilter(null);
          const firstInGroup = aByGroup.get(target.groupFilter)?.[0];
          if (!nextAId && firstInGroup) nextAId = firstInGroup.id;
        } else if (target.tagFilter !== undefined && target.tagFilter !== null) {
          setExternalLessonFilter(null);
          setExternalGroupFilter(null);
          setExternalTagFilter(target.tagFilter);
          const tagObj = dataset.crossGroupTags.find((t) => t.id === target.tagFilter);
          if (!nextAId && tagObj?.aRefs[0]) nextAId = tagObj.aRefs[0];
        } else if (nextAId) {
          setExternalLessonFilter(null);
          setExternalGroupFilter(null);
          setExternalTagFilter(null);
        }

        if (nextAId) {
          setSelectedAId(nextAId);
          recordVisit(nextAId);
        }
      } else if (target.tab === 'grammarB') {
        if (target.itemId) {
          setSelectedBId(target.itemId);
          recordVisit(target.itemId);
        }
      } else if (target.tab === 'contrastC') {
        if (target.itemId) {
          setSelectedCId(target.itemId);
          recordVisit(target.itemId);
        }
      }

      setActiveTab(target.tab);
      scrollWindowSafely(0);
    },
    [pushCurrentToHistory, recordVisit]
  );

  const handleGoBack = useCallback(() => {
    setNavHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setActiveTab(last.tab);
      if (last.tab === 'grammarA' && last.itemId) setSelectedAId(last.itemId);
      if (last.tab === 'grammarB' && last.itemId) setSelectedBId(last.itemId);
      if (last.tab === 'contrastC' && last.itemId) setSelectedCId(last.itemId);
      scrollWindowSafely(0);
      return prev.slice(0, -1);
    });
  }, []);

  const handleSelectTab = useCallback((tab: SectionTab) => {
    setActiveTab(tab);
    scrollWindowSafely(0);
  }, []);

  const handleSelectA = useCallback(
    (id: string) => {
      setSelectedAId(id);
      recordVisit(id);
      scrollWindowSafely(0);
    },
    [recordVisit]
  );

  const handleSelectB = useCallback(
    (id: string) => {
      setSelectedBId(id);
      recordVisit(id);
      scrollWindowSafely(0);
    },
    [recordVisit]
  );

  const handleSelectC = useCallback(
    (id: string) => {
      setSelectedCId(id);
      recordVisit(id);
      scrollWindowSafely(0);
    },
    [recordVisit]
  );

  const handleToggleBookmark = useCallback((id: string, section: 'A' | 'B' | 'C') => {
    setStudyState((prev) => toggleBookmark(prev, id, section));
  }, []);

  const handleChangeStatus = useCallback(
    (id: string, section: 'A' | 'B' | 'C', status: StudyStatus) => {
      setStudyState((prev) => setStudyStatus(prev, id, section, status));
    },
    []
  );

  const handleConfirmSrsReview = useCallback((id: string, section: 'A' | 'B' | 'C') => {
    setStudyState((prev) => confirmSrsReview(prev, id, section));
  }, []);

  const handleChangeNote = useCallback(
    (id: string, section: 'A' | 'B' | 'C', note: string) => {
      setStudyState((prev) => setStudyNote(prev, id, section, note));
    },
    []
  );

  const handleChangeFontScale = useCallback((scale: ReadingFontScale) => {
    setStudyState((prev) => setFontScale(prev, scale));
  }, []);

  const handleChangeDailyGoal = useCallback((goal: number) => {
    setStudyState((prev) => setDailyGoal(prev, goal));
  }, []);

  const handleOpenFlashcards = useCallback((config: FlashcardLaunchConfig) => {
    setSearchOpen(false);
    setAchievementsOpen(false);
    setFlashcardConfig(config);
    setFlashcardOpen(true);
  }, []);

  const handleOpenAchievements = useCallback(() => {
    setSearchOpen(false);
    setFlashcardOpen(false);
    setAchievementsOpen(true);
  }, []);

  const handleToggleRecallMode = useCallback(() => {
    setRecallMode((v) => !v);
  }, []);

  const shortcutsBlocked = searchOpen || flashcardOpen || achievementsOpen;
  const stats = computeStudyStats(studyState);

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <Header
        activeTab={activeTab}
        bookmarkCount={stats.totalBookmarked}
        activeFocusIndicator={activeFocusIndicator}
        account={accountController}
        onSelectTab={handleSelectTab}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <main className="flex-1">
        {activeTab === 'overview' && (
          <OverviewView
            studyState={studyState}
            fontScale={studyState.fontScale}
            focusTimer={focusTimer}
            onNavigate={handleNavigate}
            onOpenSearch={() => setSearchOpen(true)}
            onOpenFlashcards={handleOpenFlashcards}
            onOpenAchievements={handleOpenAchievements}
            onChangeDailyGoal={handleChangeDailyGoal}
          />
        )}

        {activeTab === 'grammarA' && (
          <GrammarAView
            selectedId={selectedAId}
            initialLessonFilter={externalLessonFilter}
            initialGroupFilter={externalGroupFilter}
            initialTagFilter={externalTagFilter}
            studyState={studyState}
            fontScale={studyState.fontScale}
            recallMode={recallMode}
            shortcutsBlocked={shortcutsBlocked}
            canGoBack={navHistory.length > 0}
            onGoBack={handleGoBack}
            onSelectItem={handleSelectA}
            onNavigate={handleNavigate}
            onClearExternalFilters={() => {
              setExternalLessonFilter(null);
              setExternalGroupFilter(null);
              setExternalTagFilter(null);
            }}
            onToggleRecallMode={handleToggleRecallMode}
            onOpenFlashcards={handleOpenFlashcards}
            onToggleBookmark={handleToggleBookmark}
            onChangeStatus={handleChangeStatus}
            onConfirmSrsReview={handleConfirmSrsReview}
            onChangeNote={handleChangeNote}
            onChangeFontScale={handleChangeFontScale}
          />
        )}

        {activeTab === 'grammarB' && (
          <GrammarBView
            selectedId={selectedBId}
            studyState={studyState}
            fontScale={studyState.fontScale}
            recallMode={recallMode}
            shortcutsBlocked={shortcutsBlocked}
            canGoBack={navHistory.length > 0}
            onGoBack={handleGoBack}
            onSelectItem={handleSelectB}
            onNavigate={handleNavigate}
            onToggleRecallMode={handleToggleRecallMode}
            onToggleBookmark={handleToggleBookmark}
            onChangeStatus={handleChangeStatus}
            onConfirmSrsReview={handleConfirmSrsReview}
            onChangeNote={handleChangeNote}
            onChangeFontScale={handleChangeFontScale}
          />
        )}

        {activeTab === 'contrastC' && (
          <ContrastCView
            selectedId={selectedCId}
            studyState={studyState}
            fontScale={studyState.fontScale}
            recallMode={recallMode}
            shortcutsBlocked={shortcutsBlocked}
            canGoBack={navHistory.length > 0}
            onGoBack={handleGoBack}
            onSelectItem={handleSelectC}
            onNavigate={handleNavigate}
            onToggleRecallMode={handleToggleRecallMode}
            onToggleBookmark={handleToggleBookmark}
            onChangeStatus={handleChangeStatus}
            onConfirmSrsReview={handleConfirmSrsReview}
            onChangeNote={handleChangeNote}
            onChangeFontScale={handleChangeFontScale}
          />
        )}

        {activeTab === 'bookmarks' && (
          <BookmarksView
            studyState={studyState}
            account={accountController}
            onNavigate={handleNavigate}
            onToggleBookmark={handleToggleBookmark}
            onChangeStatus={handleChangeStatus}
            onConfirmSrsReview={handleConfirmSrsReview}
            onImportState={(next) => setStudyState(next)}
            onResetAll={() => setStudyState(createInitialStudyState())}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-hairline bg-paper">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-ink-muted">
          <p>
            GENKI I &amp; II (3rd Edition) — Master Grammar Map &amp; Contrast Reference
          </p>
          <p className="tabular-nums">
            137 mục A · {dataset.grammarB.length} hồ sơ B · 30 nhóm đối chiếu C · Bản biên soạn{' '}
            {dataset.meta.compiledDate}
          </p>
        </div>
      </footer>

      <QuickSearchModal
        open={searchOpen}
        studyState={studyState}
        onClose={() => setSearchOpen(false)}
        onNavigate={handleNavigate}
      />

      <FlashcardModal
        open={flashcardOpen}
        launchConfig={flashcardConfig}
        studyState={studyState}
        onClose={() => setFlashcardOpen(false)}
        onNavigate={handleNavigate}
        onChangeStatus={handleChangeStatus}
        onConfirmSrsReview={handleConfirmSrsReview}
      />

      <AchievementsModal
        open={achievementsOpen}
        studyState={studyState}
        onClose={() => setAchievementsOpen(false)}
      />
    </div>
  );
}
