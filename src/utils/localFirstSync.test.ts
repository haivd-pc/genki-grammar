import assert from 'node:assert/strict';
import test from 'node:test';
import type { StudyStoreState } from '../types/grammar';
import {
  createInitialStudyState,
  setDailyGoal,
  setFontScale,
  setStudyNote,
  setStudyStatus,
  toggleBookmark,
} from './bookmarks';
import {
  CLOUD_SYNC_INTERVAL_MS,
  coalescePendingStudyState,
  LocalFirstSyncScheduler,
  reconcileRemoteWithLocalPending,
} from './localFirstSync';

test('bookmark then unbookmark same fresh item within 3s cancels out to zero cloud writes', async () => {
  const t0 = new Date('2026-11-28T10:00:00Z').getTime();
  const baseline = createInitialStudyState();

  const flushCalls: StudyStoreState[] = [];
  let scheduledFn: (() => void) | null = null;
  let scheduledMs = 0;
  let clearedCount = 0;

  const scheduler = new LocalFirstSyncScheduler({
    initialBaseline: baseline,
    initialState: baseline,
    onFlush: async (state) => {
      flushCalls.push(state);
    },
    scheduleTimer: (fn, ms) => {
      scheduledFn = fn;
      scheduledMs = ms;
      return 1 as unknown as ReturnType<typeof setTimeout>;
    },
    cancelTimer: () => {
      scheduledFn = null;
      clearedCount += 1;
    },
  });

  // t = 0.0s: User clicks bookmark on A-L01-01
  const afterBookmark = toggleBookmark(baseline, 'A-L01-01', 'A', t0 + 100);
  scheduler.notifyLocalChange(afterBookmark);
  assert.equal(scheduledMs, CLOUD_SYNC_INTERVAL_MS);
  assert.equal(scheduler.hasPendingChanges(), true);

  // t = 1.2s: User clicks unbookmark on A-L01-01 within the 3s window
  const afterUnbookmark = toggleBookmark(afterBookmark, 'A-L01-01', 'A', t0 + 1200);
  scheduler.notifyLocalChange(afterUnbookmark);

  // Net result must be treated as no operation: timer cancelled, 0 pending changes, 0 cloud writes
  assert.equal(scheduler.hasPendingChanges(), false);
  assert.equal(clearedCount, 1);
  assert.equal(scheduledFn, null);

  const flushResult = await scheduler.flushNow();
  assert.equal(flushResult.synced, false);
  assert.equal(flushCalls.length, 0);
});

test('bookmark + unbookmark on an item with existing review status preserves baseline updatedAt and skips sync', () => {
  const t0 = new Date('2026-11-28T08:00:00Z').getTime();
  const baseline = setStudyStatus(createInitialStudyState(), 'A-L01-02', 'A', 'review', t0);

  const step1 = toggleBookmark(baseline, 'A-L01-02', 'A', t0 + 5000);
  const step2 = toggleBookmark(step1, 'A-L01-02', 'A', t0 + 6500);

  const result = coalescePendingStudyState(baseline, step2);
  assert.equal(result.hasChanges, false);
  assert.equal(result.state.records['A-L01-02'].updatedAt, t0);
  assert.ok(result.cancelledItemIds.includes('A-L01-02'));
});

test('status toggle + revert, note edit + erase, and preference revert all coalesce to no-op', () => {
  const t0 = new Date('2026-11-28T09:00:00Z').getTime();
  const baseline = createInitialStudyState();

  let curr = setStudyStatus(baseline, 'A-L02-01', 'A', 'mastered', t0 + 100);
  curr = setStudyStatus(curr, 'A-L02-01', 'A', 'none', t0 + 500);
  curr = setStudyNote(curr, 'A-L02-02', 'A', 'Ghi chú tạm', t0 + 800);
  curr = setStudyNote(curr, 'A-L02-02', 'A', '', t0 + 1200);
  curr = setFontScale(curr, 'lg');
  curr = setFontScale(curr, 'md');
  curr = setDailyGoal(curr, 8);
  curr = setDailyGoal(curr, 3);

  const coalesced = coalescePendingStudyState(baseline, curr);
  assert.equal(coalesced.hasChanges, false);
  assert.deepEqual(coalesced.state.records, {});
  assert.deepEqual(coalesced.state.dailyActivity, {});
  assert.deepEqual(coalesced.state.dailyCompletions, {});
});

test('multiple rapid edits within 3s batch into a single cloud write while dropping cancelled items', async () => {
  const t0 = new Date('2026-11-28T11:00:00Z').getTime();
  const baseline = createInitialStudyState();

  const flushCalls: StudyStoreState[] = [];
  const timerRef: { fn: (() => void) | null } = { fn: null };
  let scheduleCount = 0;

  const scheduler = new LocalFirstSyncScheduler({
    initialBaseline: baseline,
    initialState: baseline,
    onFlush: async (state) => {
      flushCalls.push(state);
    },
    scheduleTimer: (fn) => {
      scheduleCount += 1;
      timerRef.fn = fn;
      return scheduleCount as unknown as ReturnType<typeof setTimeout>;
    },
    cancelTimer: () => {
      timerRef.fn = null;
    },
  });

  // Rapid sequence within 3s:
  // 1) Bookmark A-L01-01, then unbookmark A-L01-01 (should cancel out)
  // 2) Bookmark A-L01-02 (kept)
  // 3) Mark A-L01-03 mastered (kept)
  // 4) Change daily goal to 6 (kept)
  let s = toggleBookmark(baseline, 'A-L01-01', 'A', t0 + 100);
  scheduler.notifyLocalChange(s);

  s = toggleBookmark(s, 'A-L01-02', 'A', t0 + 400);
  scheduler.notifyLocalChange(s);

  s = toggleBookmark(s, 'A-L01-01', 'A', t0 + 900);
  scheduler.notifyLocalChange(s);

  s = setStudyStatus(s, 'A-L01-03', 'A', 'mastered', t0 + 1500);
  scheduler.notifyLocalChange(s);

  s = setDailyGoal(s, 6);
  scheduler.notifyLocalChange(s);

  // Timer should have been scheduled ONCE for the entire 3s batch window (not reset/re-scheduled 5 times)
  assert.equal(scheduleCount, 1);
  assert.equal(flushCalls.length, 0);

  // Fire the 3s timer
  assert.ok(timerRef.fn);
  timerRef.fn();
  // Wait a microtask for async flush
  await new Promise((r) => setTimeout(r, 0));

  assert.equal(flushCalls.length, 1);
  const synced = flushCalls[0];
  assert.equal(synced.records['A-L01-01'], undefined);
  assert.equal(synced.records['A-L01-02']?.bookmarked, true);
  assert.equal(synced.records['A-L01-03']?.status, 'mastered');
  assert.equal(synced.dailyGoal, 6);

  // Cancelled A-L01-01 should not pollute dailyActivity
  const allActivityIds = Object.values(synced.dailyActivity).flat();
  assert.equal(allActivityIds.includes('A-L01-01'), false);
  assert.equal(allActivityIds.includes('A-L01-02'), true);
  assert.equal(allActivityIds.includes('A-L01-03'), true);
});

test('reconcileRemoteWithLocalPending preserves pending local edits while adopting non-conflicting remote updates', () => {
  const t0 = new Date('2026-11-28T12:00:00Z').getTime();
  const baseline = toggleBookmark(createInitialStudyState(), 'A-L01-01', 'A', t0);

  // Local user unbookmarked A-L01-01 (still inside 3s local-first window)
  const localPending = toggleBookmark(baseline, 'A-L01-01', 'A', t0 + 1000);

  // Meanwhile, another device bookmarked A-L05-01 and sent a snapshot
  const remoteSnapshot = toggleBookmark(baseline, 'A-L05-01', 'A', t0 + 800);

  const reconciled = reconcileRemoteWithLocalPending(baseline, localPending, remoteSnapshot);

  // Local unbookmark of A-L01-01 is NOT clobbered by remote snapshot
  assert.equal(reconciled.records['A-L01-01'], undefined);
  // Remote bookmark of A-L05-01 IS preserved
  assert.equal(reconciled.records['A-L05-01']?.bookmarked, true);
});
