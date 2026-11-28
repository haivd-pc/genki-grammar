import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookmarksView } from './components/BookmarksView';
import { ContrastCView } from './components/ContrastCView';
import type { FocusSessionController } from './components/FocusSessionCard';
import { GrammarAView } from './components/GrammarAView';
import { GrammarBView } from './components/GrammarBView';
import { Header } from './components/Header';
import { OverviewView } from './components/OverviewView';
import { QuickSearchModal } from './components/QuickSearchModal';
import { aByGroup, aByLesson, dataset, getSectionForId } from './data/grammarData';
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
  saveStudyStateToStorage,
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
  const [studyState, setStudyState] = useState<StudyStoreState>(() =>
    loadStudyStateFromStorage()
  );

  // Persistent Pomodoro Focus Session timer state (runs seamlessly across grammar tabs)
  const [focusMode, setFocusMode] = useState<FocusTimerMode>('focus');
  const [focusStatus, setFocusStatus] = useState<FocusTimerStatus>('idle');
  const [focusRemainingMs, setFocusRemainingMs] = useState<number>(() =>
    getModeDurationMs('focus')
  );
  const [unflushedFocusSeconds, setUnflushedFocusSeconds] = useState(0);
  const focusEndsAtRef = useRef<number | null>(null);
  const focusLastFlushedAtRef = useRef<number | null>(null);

  // Persist study state cleanly to localStorage
  useEffect(() => {
    saveStudyStateToStorage(studyState);
  }, [studyState]);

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
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Global keyboard shortcuts: Cmd/Ctrl + K or "/" opens quick search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }
      if (e.key === '/' && !searchOpen) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          setSearchOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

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
      window.scrollTo(0, 0);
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
      window.scrollTo(0, 0);
      return prev.slice(0, -1);
    });
  }, []);

  const handleSelectTab = useCallback((tab: SectionTab) => {
    setActiveTab(tab);
    window.scrollTo(0, 0);
  }, []);

  const handleSelectA = useCallback(
    (id: string) => {
      setSelectedAId(id);
      recordVisit(id);
      window.scrollTo(0, 0);
    },
    [recordVisit]
  );

  const handleSelectB = useCallback(
    (id: string) => {
      setSelectedBId(id);
      recordVisit(id);
      window.scrollTo(0, 0);
    },
    [recordVisit]
  );

  const handleSelectC = useCallback(
    (id: string) => {
      setSelectedCId(id);
      recordVisit(id);
      window.scrollTo(0, 0);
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

  const stats = computeStudyStats(studyState);

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <Header
        activeTab={activeTab}
        bookmarkCount={stats.totalBookmarked}
        activeFocusIndicator={activeFocusIndicator}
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
            canGoBack={navHistory.length > 0}
            onGoBack={handleGoBack}
            onSelectItem={handleSelectA}
            onNavigate={handleNavigate}
            onClearExternalFilters={() => {
              setExternalLessonFilter(null);
              setExternalGroupFilter(null);
              setExternalTagFilter(null);
            }}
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
            canGoBack={navHistory.length > 0}
            onGoBack={handleGoBack}
            onSelectItem={handleSelectB}
            onNavigate={handleNavigate}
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
            canGoBack={navHistory.length > 0}
            onGoBack={handleGoBack}
            onSelectItem={handleSelectC}
            onNavigate={handleNavigate}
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
    </div>
  );
}
