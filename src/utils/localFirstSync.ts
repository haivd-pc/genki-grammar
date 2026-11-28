import type {
  DailyFocusEntry,
  ItemStudyRecord,
  StudyStoreState,
} from '../types/grammar';
import {
  isEmptyStudyState,
  mergeStudyStates,
  sanitizeStudyStateForFirestore,
} from './studySyncMerge';

export const CLOUD_SYNC_INTERVAL_MS = 3000;

export interface CoalescedSyncResult {
  state: StudyStoreState;
  hasChanges: boolean;
  cancelledItemIds: string[];
  changedFields: string[];
}

function recordsSemanticallyEqual(a: ItemStudyRecord, b: ItemStudyRecord): boolean {
  if (a.section !== b.section) return false;
  if (a.bookmarked !== b.bookmarked) return false;
  if (a.status !== b.status) return false;
  if (a.note !== b.note) return false;
  if (a.status === 'mastered') {
    const aLevel = a.srsLevel ?? 1;
    const bLevel = b.srsLevel ?? 1;
    if (aLevel !== bLevel) return false;
  }
  return true;
}

function recentSequencesEqual(
  a: StudyStoreState['recentIds'],
  b: StudyStoreState['recentIds']
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i].id !== b[i].id || a[i].section !== b[i].section) {
      return false;
    }
  }
  return true;
}

function dailyMapsEqual(
  a: Record<string, string[]>,
  b: Record<string, string[]>
): boolean {
  const aKeys = Object.keys(a).sort();
  const bKeys = Object.keys(b).sort();
  if (aKeys.length !== bKeys.length) return false;
  for (let i = 0; i < aKeys.length; i += 1) {
    const key = aKeys[i];
    if (key !== bKeys[i]) return false;
    const aSet = [...(a[key] ?? [])].sort();
    const bSet = [...(b[key] ?? [])].sort();
    if (aSet.length !== bSet.length) return false;
    for (let j = 0; j < aSet.length; j += 1) {
      if (aSet[j] !== bSet[j]) return false;
    }
  }
  return true;
}

function focusMapsEqual(
  a: Record<string, DailyFocusEntry>,
  b: Record<string, DailyFocusEntry>
): boolean {
  const aKeys = Object.keys(a).sort();
  const bKeys = Object.keys(b).sort();
  if (aKeys.length !== bKeys.length) return false;
  for (let i = 0; i < aKeys.length; i += 1) {
    const key = aKeys[i];
    if (key !== bKeys[i]) return false;
    if (a[key].seconds !== b[key].seconds || a[key].sessions !== b[key].sessions) {
      return false;
    }
  }
  return true;
}

/**
 * Compares the current local state against the last cloud-synced baseline and coalesces
 * rapid mutations within the sync window:
 * - If an item was toggled and reverted (e.g. bookmark -> unbookmark, status none -> review -> none,
 *   note typed -> erased) within the 3s window, it is treated as a net no-op.
 * - Spurious `dailyActivity` side-effects left behind by cancelled toggles are stripped so
 *   bookmark + unbookmark within 3s results in zero net change and zero cloud writes.
 */
export function coalescePendingStudyState(
  baselineRaw: StudyStoreState | null,
  currentRaw: StudyStoreState
): CoalescedSyncResult {
  const current = sanitizeStudyStateForFirestore(currentRaw);

  if (!baselineRaw) {
    return {
      state: current,
      hasChanges: !isEmptyStudyState(current),
      cancelledItemIds: [],
      changedFields: isEmptyStudyState(current) ? [] : ['initial'],
    };
  }

  const baseline = sanitizeStudyStateForFirestore(baselineRaw);
  const changedFields: string[] = [];
  const changedRecordIds = new Set<string>();
  const cancelledItemIds: string[] = [];

  // 1. Coalesce records semantically (ignore updatedAt churn when meaningful fields match)
  const coalescedRecords: Record<string, ItemStudyRecord> = {};
  const allRecordIds = new Set([
    ...Object.keys(baseline.records),
    ...Object.keys(current.records),
  ]);

  let recordsChanged = false;
  for (const id of allRecordIds) {
    const baseRec = baseline.records[id];
    const currRec = current.records[id];

    if (baseRec && currRec) {
      if (recordsSemanticallyEqual(baseRec, currRec)) {
        // Reverted back to original values -> preserve baseline record (including original updatedAt)
        coalescedRecords[id] = baseRec;
        if (baseRec.updatedAt !== currRec.updatedAt || baseRec.completedAt !== currRec.completedAt) {
          cancelledItemIds.push(id);
        }
      } else {
        coalescedRecords[id] = currRec;
        changedRecordIds.add(id);
        recordsChanged = true;
      }
    } else if (currRec && !baseRec) {
      coalescedRecords[id] = currRec;
      changedRecordIds.add(id);
      recordsChanged = true;
    } else if (baseRec && !currRec) {
      changedRecordIds.add(id);
      recordsChanged = true;
    }
  }
  if (recordsChanged) changedFields.push('records');

  // 2. Coalesce recentIds semantically (ignore visitedAt-only refresh when ordered IDs match)
  const recentChanged = !recentSequencesEqual(baseline.recentIds, current.recentIds);
  const coalescedRecentIds = recentChanged ? current.recentIds : baseline.recentIds;
  if (recentChanged) changedFields.push('recentIds');

  const newlyVisitedIds = new Set<string>();
  if (recentChanged) {
    const baseTopId = baseline.recentIds[0]?.id;
    const currTopId = current.recentIds[0]?.id;
    if (currTopId && currTopId !== baseTopId) {
      newlyVisitedIds.add(currTopId);
    }
    const baseRecentSet = new Set(baseline.recentIds.map((r) => r.id));
    for (const r of current.recentIds) {
      if (!baseRecentSet.has(r.id)) {
        newlyVisitedIds.add(r.id);
      }
    }
  }

  // 3. Check dailyCompletions
  const completionsChanged = !dailyMapsEqual(
    baseline.dailyCompletions,
    current.dailyCompletions
  );
  const coalescedDailyCompletions = completionsChanged
    ? current.dailyCompletions
    : baseline.dailyCompletions;
  if (completionsChanged) changedFields.push('dailyCompletions');

  const newlyCompletedIds = new Set<string>();
  for (const [dateKey, ids] of Object.entries(coalescedDailyCompletions)) {
    const baseIds = new Set(baseline.dailyCompletions[dateKey] ?? []);
    for (const id of ids) {
      if (!baseIds.has(id)) newlyCompletedIds.add(id);
    }
  }

  // 4. Clean spurious dailyActivity additions left by cancelled toggles (e.g. bookmark + unbookmark)
  const cleanedDailyActivity: Record<string, string[]> = {};
  const allActivityDates = new Set([
    ...Object.keys(baseline.dailyActivity),
    ...Object.keys(current.dailyActivity),
  ]);

  for (const dateKey of allActivityDates) {
    const baseIds = new Set(baseline.dailyActivity[dateKey] ?? []);
    const currIds = current.dailyActivity[dateKey] ?? [];
    const kept: string[] = [];

    for (const id of currIds) {
      if (baseIds.has(id)) {
        kept.push(id);
        continue;
      }
      // Keep new activity entry only if this item actually had a net change
      if (
        changedRecordIds.has(id) ||
        newlyVisitedIds.has(id) ||
        newlyCompletedIds.has(id)
      ) {
        kept.push(id);
      } else if (!cancelledItemIds.includes(id)) {
        cancelledItemIds.push(id);
      }
    }

    if (kept.length > 0) {
      cleanedDailyActivity[dateKey] = kept;
    }
  }

  const activityChanged = !dailyMapsEqual(baseline.dailyActivity, cleanedDailyActivity);
  const coalescedDailyActivity = activityChanged
    ? cleanedDailyActivity
    : baseline.dailyActivity;
  if (activityChanged) changedFields.push('dailyActivity');

  // 5. Check focusHistory, fontScale, dailyGoal
  const focusChanged = !focusMapsEqual(baseline.focusHistory, current.focusHistory);
  if (focusChanged) changedFields.push('focusHistory');

  const fontChanged = baseline.fontScale !== current.fontScale;
  if (fontChanged) changedFields.push('fontScale');

  const goalChanged = baseline.dailyGoal !== current.dailyGoal;
  if (goalChanged) changedFields.push('dailyGoal');

  const hasChanges = changedFields.length > 0;
  const coalescedState: StudyStoreState = hasChanges
    ? sanitizeStudyStateForFirestore({
        records: coalescedRecords,
        recentIds: coalescedRecentIds,
        fontScale: current.fontScale,
        dailyGoal: current.dailyGoal,
        dailyActivity: coalescedDailyActivity,
        dailyCompletions: coalescedDailyCompletions,
        focusHistory: focusChanged ? current.focusHistory : baseline.focusHistory,
      })
    : baseline;

  return {
    state: coalescedState,
    hasChanges,
    cancelledItemIds,
    changedFields,
  };
}

/**
 * Reconciles an incoming remote Firestore snapshot when the local client still has
 * unsynced edits inside the 3-second local-first batch window so rapid user actions
 * are never overwritten by older cloud snapshots.
 */
export function reconcileRemoteWithLocalPending(
  baselineRaw: StudyStoreState | null,
  localCurrentRaw: StudyStoreState,
  remoteRaw: StudyStoreState
): StudyStoreState {
  const remote = sanitizeStudyStateForFirestore(remoteRaw);
  const pending = coalescePendingStudyState(baselineRaw, localCurrentRaw);

  if (!pending.hasChanges) {
    return remote;
  }

  // Merge base non-record maps while giving explicit local precedence to locally mutated records
  const merged = mergeStudyStates(pending.state, remote);
  const baseline = baselineRaw ? sanitizeStudyStateForFirestore(baselineRaw) : null;

  const finalRecords: Record<string, ItemStudyRecord> = { ...merged.records };
  const allIds = new Set([
    ...(baseline ? Object.keys(baseline.records) : []),
    ...Object.keys(pending.state.records),
  ]);

  for (const id of allIds) {
    const baseRec = baseline?.records[id];
    const localRec = pending.state.records[id];
    const locallyChanged =
      (Boolean(baseRec) !== Boolean(localRec)) ||
      (baseRec && localRec && !recordsSemanticallyEqual(baseRec, localRec));

    if (locallyChanged) {
      if (localRec) {
        finalRecords[id] = localRec;
      } else {
        delete finalRecords[id];
      }
    }
  }

  return sanitizeStudyStateForFirestore({
    ...merged,
    records: finalRecords,
    fontScale: pending.changedFields.includes('fontScale')
      ? pending.state.fontScale
      : remote.fontScale,
    dailyGoal: pending.changedFields.includes('dailyGoal')
      ? pending.state.dailyGoal
      : remote.dailyGoal,
  });
}

export type SyncBatchStatus = 'idle' | 'pending' | 'syncing' | 'synced' | 'error';

export interface LocalFirstSyncSchedulerOptions {
  intervalMs?: number;
  initialBaseline: StudyStoreState | null;
  initialState: StudyStoreState;
  onFlush: (state: StudyStoreState) => Promise<void>;
  onCoalescedNoOp?: (cleanState: StudyStoreState) => void;
  onStatusChange?: (status: SyncBatchStatus, error?: unknown) => void;
  scheduleTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  cancelTimer?: (id: ReturnType<typeof setTimeout>) => void;
}

/**
 * Local-first 3-second batch sync scheduler.
 * - Accumulates rapid local mutations into a 3-second batch window starting from the first dirty edit.
 * - Coalesces net changes against the last cloud-synced baseline before writing.
 * - Cancels cloud writes completely (0 writes) when mutations within the 3s window negate each other.
 */
export class LocalFirstSyncScheduler {
  private readonly intervalMs: number;
  private readonly onFlush: (state: StudyStoreState) => Promise<void>;
  private readonly onCoalescedNoOp?: (cleanState: StudyStoreState) => void;
  private readonly onStatusChange?: (status: SyncBatchStatus, error?: unknown) => void;
  private readonly scheduleTimer: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  private readonly cancelTimer: (id: ReturnType<typeof setTimeout>) => void;

  private baseline: StudyStoreState | null;
  private latest: StudyStoreState;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private flushing = false;
  private disposed = false;
  private inFlightPromise: Promise<{ synced: boolean }> | null = null;

  constructor(options: LocalFirstSyncSchedulerOptions) {
    this.intervalMs = options.intervalMs ?? CLOUD_SYNC_INTERVAL_MS;
    this.baseline = options.initialBaseline
      ? sanitizeStudyStateForFirestore(options.initialBaseline)
      : null;
    this.latest = sanitizeStudyStateForFirestore(options.initialState);
    this.onFlush = options.onFlush;
    this.onCoalescedNoOp = options.onCoalescedNoOp;
    this.onStatusChange = options.onStatusChange;
    this.scheduleTimer = options.scheduleTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.cancelTimer = options.cancelTimer ?? ((id) => clearTimeout(id));
  }

  getBaseline(): StudyStoreState | null {
    return this.baseline;
  }

  hasPendingChanges(): boolean {
    return coalescePendingStudyState(this.baseline, this.latest).hasChanges;
  }

  notifyLocalChange(nextState: StudyStoreState): void {
    if (this.disposed) return;
    this.latest = sanitizeStudyStateForFirestore(nextState);

    const coalesced = coalescePendingStudyState(this.baseline, this.latest);
    if (!coalesced.hasChanges) {
      // Mutations within the 3s window cancelled each other out -> no cloud sync needed
      this.clearScheduledTimer();
      if (coalesced.cancelledItemIds.length > 0 && this.onCoalescedNoOp) {
        this.latest = coalesced.state;
        this.onCoalescedNoOp(coalesced.state);
      }
      if (!this.flushing) {
        this.onStatusChange?.('synced');
      }
      return;
    }

    if (!this.flushing) {
      this.onStatusChange?.('pending');
      this.ensureTimerScheduled();
    }
  }

  acceptRemoteState(remoteState: StudyStoreState): StudyStoreState {
    const cleanRemote = sanitizeStudyStateForFirestore(remoteState);
    if (!this.hasPendingChanges() && !this.flushing) {
      this.baseline = cleanRemote;
      this.latest = cleanRemote;
      this.clearScheduledTimer();
      return cleanRemote;
    }

    const reconciled = reconcileRemoteWithLocalPending(
      this.baseline,
      this.latest,
      cleanRemote
    );
    this.baseline = cleanRemote;
    this.latest = reconciled;

    if (!this.hasPendingChanges()) {
      this.clearScheduledTimer();
    } else if (!this.flushing) {
      this.ensureTimerScheduled();
    }
    return reconciled;
  }

  async flushNow(): Promise<{ synced: boolean }> {
    if (this.disposed) return { synced: false };
    this.clearScheduledTimer();

    if (this.flushing && this.inFlightPromise) {
      await this.inFlightPromise;
      if (!this.hasPendingChanges()) {
        return { synced: false };
      }
    }

    const coalesced = coalescePendingStudyState(this.baseline, this.latest);
    if (!coalesced.hasChanges) {
      if (coalesced.cancelledItemIds.length > 0 && this.onCoalescedNoOp) {
        this.latest = coalesced.state;
        this.onCoalescedNoOp(coalesced.state);
      }
      this.onStatusChange?.('synced');
      return { synced: false };
    }

    const payloadToSync = coalesced.state;
    this.flushing = true;
    this.onStatusChange?.('syncing');

    const run = (async () => {
      try {
        await this.onFlush(payloadToSync);
        if (this.disposed) return { synced: false };
        this.baseline = payloadToSync;
        this.flushing = false;
        this.inFlightPromise = null;

        // If user made more rapid edits while upload was in flight, schedule next 3s batch
        if (this.hasPendingChanges()) {
          this.onStatusChange?.('pending');
          this.ensureTimerScheduled();
        } else {
          this.onStatusChange?.('synced');
        }
        return { synced: true };
      } catch (err) {
        this.flushing = false;
        this.inFlightPromise = null;
        if (!this.disposed) {
          this.onStatusChange?.('error', err);
        }
        throw err;
      }
    })();

    this.inFlightPromise = run;
    return run;
  }

  dispose(): void {
    this.disposed = true;
    this.clearScheduledTimer();
  }

  private ensureTimerScheduled(): void {
    if (this.timerId !== null || this.disposed) return;
    this.timerId = this.scheduleTimer(() => {
      this.timerId = null;
      void this.flushNow().catch(() => {
        // Error already forwarded to onStatusChange('error', err)
      });
    }, this.intervalMs);
  }

  private clearScheduledTimer(): void {
    if (this.timerId !== null) {
      this.cancelTimer(this.timerId);
      this.timerId = null;
    }
  }
}
