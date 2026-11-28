import type {
  DailyFocusEntry,
  ItemStudyRecord,
  ReadingFontScale,
  StudyStatus,
  StudyStoreState,
} from '../types/grammar';
import {
  DEFAULT_DAILY_GOAL,
  MAX_DAILY_GOAL,
  MIN_DAILY_GOAL,
  SRS_INTERVAL_DAYS,
  STORAGE_KEY,
  createInitialStudyState,
  parseStudyState,
} from './bookmarks';

const MAX_RECORDS = 250;
const MAX_NOTE_LENGTH = 2000;
const MAX_RECENT_IDS = 15;
const MAX_ACTIVITY_DAYS = 30;
const MAX_HISTORY_DAYS = 365;
const USER_CACHE_PREFIX = 'genki_grammar_map_study_uid_';

function clampInt(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

export function isEmptyStudyState(state: StudyStoreState): boolean {
  return (
    Object.keys(state.records).length === 0 &&
    state.recentIds.length === 0 &&
    Object.keys(state.dailyActivity).length === 0 &&
    Object.keys(state.dailyCompletions).length === 0 &&
    Object.keys(state.focusHistory).length === 0
  );
}

/**
 * Guarantees outgoing StudyStoreState strictly obeys firebase-blueprint.json & firestore.rules
 * volumetric and structural limits with zero `undefined` field values.
 */
export function sanitizeStudyStateForFirestore(state: StudyStoreState): StudyStoreState {
  const fontScale: ReadingFontScale =
    state.fontScale === 'sm' || state.fontScale === 'lg' ? state.fontScale : 'md';
  const dailyGoal = clampInt(state.dailyGoal, MIN_DAILY_GOAL, MAX_DAILY_GOAL, DEFAULT_DAILY_GOAL);

  // Sanitize & cap records map (<= 250)
  const recordEntries = Object.entries(state.records ?? {})
    .filter(([id, rec]) => Boolean(id && id.length <= 64 && rec && typeof rec === 'object'))
    .sort((a, b) => (b[1].updatedAt ?? 0) - (a[1].updatedAt ?? 0))
    .slice(0, MAX_RECORDS);

  const records: Record<string, ItemStudyRecord> = {};
  for (const [id, rec] of recordEntries) {
    const section = rec.section === 'A' || rec.section === 'B' || rec.section === 'C' ? rec.section : null;
    if (!section) continue;
    const status: StudyStatus =
      rec.status === 'review' || rec.status === 'mastered' ? rec.status : 'none';
    const bookmarked = Boolean(rec.bookmarked);
    const note =
      typeof rec.note === 'string' ? rec.note.slice(0, MAX_NOTE_LENGTH) : '';
    if (!bookmarked && status === 'none' && note.trim() === '') continue;

    const updatedAt = Number.isFinite(rec.updatedAt) ? Math.floor(rec.updatedAt) : Date.now();
    const clean: ItemStudyRecord = {
      id: id.slice(0, 64),
      section,
      bookmarked,
      status,
      note,
      updatedAt,
    };
    if (status === 'mastered') {
      clean.completedAt =
        typeof rec.completedAt === 'number' && Number.isFinite(rec.completedAt)
          ? Math.floor(rec.completedAt)
          : updatedAt;
      clean.srsLevel = clampInt(
        typeof rec.srsLevel === 'number' ? rec.srsLevel : 1,
        1,
        SRS_INTERVAL_DAYS.length,
        1
      );
    }
    records[clean.id] = clean;
  }

  // Sanitize & cap recentIds (<= 15)
  const seenRecent = new Set<string>();
  const recentIds: Array<{ id: string; section: 'A' | 'B' | 'C'; visitedAt: number }> = [];
  for (const item of state.recentIds ?? []) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.id !== 'string' || item.id.trim() === '') continue;
    const cleanId = item.id.trim().slice(0, 64);
    if (seenRecent.has(cleanId)) continue;
    if (item.section !== 'A' && item.section !== 'B' && item.section !== 'C') continue;
    seenRecent.add(cleanId);
    recentIds.push({
      id: cleanId,
      section: item.section,
      visitedAt: Number.isFinite(item.visitedAt) ? Math.floor(item.visitedAt) : Date.now(),
    });
    if (recentIds.length >= MAX_RECENT_IDS) break;
  }

  // Sanitize date-keyed string-array maps
  const sanitizeDailyIds = (
    map: Record<string, string[]> | undefined,
    maxDays: number
  ): Record<string, string[]> => {
    const validEntries = Object.entries(map ?? {})
      .filter(([key, ids]) => /^\d{4}-\d{2}-\d{2}$/.test(key) && Array.isArray(ids))
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-maxDays);

    const out: Record<string, string[]> = {};
    for (const [key, ids] of validEntries) {
      const unique = Array.from(
        new Set(
          ids
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((x) => x.trim().slice(0, 64))
        )
      ).slice(0, MAX_RECORDS);
      if (unique.length > 0) out[key] = unique;
    }
    return out;
  };

  const dailyActivity = sanitizeDailyIds(state.dailyActivity, MAX_ACTIVITY_DAYS);
  const dailyCompletions = sanitizeDailyIds(state.dailyCompletions, MAX_HISTORY_DAYS);

  // Sanitize focusHistory (<= 365 days)
  const focusEntries = Object.entries(state.focusHistory ?? {})
    .filter(([key, entry]) => /^\d{4}-\d{2}-\d{2}$/.test(key) && Boolean(entry && typeof entry === 'object'))
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-MAX_HISTORY_DAYS);

  const focusHistory: Record<string, DailyFocusEntry> = {};
  for (const [key, entry] of focusEntries) {
    const seconds = Number.isFinite(entry.seconds) && entry.seconds > 0 ? Math.floor(entry.seconds) : 0;
    const sessions = Number.isFinite(entry.sessions) && entry.sessions > 0 ? Math.floor(entry.sessions) : 0;
    if (seconds > 0 || sessions > 0) {
      focusHistory[key] = { seconds, sessions };
    }
  }

  return {
    records,
    recentIds,
    fontScale,
    dailyGoal,
    dailyActivity,
    dailyCompletions,
    focusHistory,
  };
}

/**
 * Deterministically merges unsynced local guest progress with existing remote cloud progress
 * so learners never lose bookmarks, notes, SRS intervals, streaks, or focus sessions on sign-in.
 */
export function mergeStudyStates(
  localRaw: StudyStoreState,
  remoteRaw: StudyStoreState
): StudyStoreState {
  const local = sanitizeStudyStateForFirestore(localRaw);
  const remote = sanitizeStudyStateForFirestore(remoteRaw);

  if (isEmptyStudyState(local)) return remote;
  if (isEmptyStudyState(remote)) return local;

  // Merge item records (prefer newer updatedAt, preserve notes and max SRS progression)
  const mergedRecords: Record<string, ItemStudyRecord> = { ...remote.records };
  for (const [id, localRec] of Object.entries(local.records)) {
    const remoteRec = mergedRecords[id];
    if (!remoteRec) {
      mergedRecords[id] = localRec;
      continue;
    }
    const primary = localRec.updatedAt >= remoteRec.updatedAt ? localRec : remoteRec;
    const secondary = primary === localRec ? remoteRec : localRec;
    const merged: ItemStudyRecord = {
      ...primary,
      bookmarked: primary.bookmarked || secondary.bookmarked,
      note: primary.note.trim().length > 0 ? primary.note : secondary.note,
    };
    if (merged.status === 'mastered') {
      const localSrs = localRec.status === 'mastered' ? (localRec.srsLevel ?? 1) : 0;
      const remoteSrs = remoteRec.status === 'mastered' ? (remoteRec.srsLevel ?? 1) : 0;
      merged.srsLevel = Math.max(1, localSrs, remoteSrs);
      merged.completedAt = Math.max(
        localRec.completedAt ?? 0,
        remoteRec.completedAt ?? 0,
        merged.updatedAt
      );
    } else {
      delete merged.completedAt;
      delete merged.srsLevel;
    }
    mergedRecords[id] = merged;
  }

  // Merge recentIds (deduplicate by id, keep latest visitedAt)
  const recentMap = new Map<string, { id: string; section: 'A' | 'B' | 'C'; visitedAt: number }>();
  for (const item of [...remote.recentIds, ...local.recentIds]) {
    const prev = recentMap.get(item.id);
    if (!prev || item.visitedAt > prev.visitedAt) {
      recentMap.set(item.id, item);
    }
  }
  const recentIds = Array.from(recentMap.values())
    .sort((a, b) => b.visitedAt - a.visitedAt)
    .slice(0, MAX_RECENT_IDS);

  // Merge date-keyed string-array maps (set union per date)
  const mergeDailyMap = (
    a: Record<string, string[]>,
    b: Record<string, string[]>
  ): Record<string, string[]> => {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    const out: Record<string, string[]> = {};
    for (const key of keys) {
      const merged = Array.from(new Set([...(a[key] ?? []), ...(b[key] ?? [])]));
      if (merged.length > 0) out[key] = merged;
    }
    return out;
  };

  // Merge focusHistory (take max per day to avoid double-counting or shrinking)
  const focusKeys = new Set([
    ...Object.keys(remote.focusHistory),
    ...Object.keys(local.focusHistory),
  ]);
  const focusHistory: Record<string, DailyFocusEntry> = {};
  for (const key of focusKeys) {
    const r = remote.focusHistory[key];
    const l = local.focusHistory[key];
    focusHistory[key] = {
      seconds: Math.max(r?.seconds ?? 0, l?.seconds ?? 0),
      sessions: Math.max(r?.sessions ?? 0, l?.sessions ?? 0),
    };
  }

  return sanitizeStudyStateForFirestore({
    records: mergedRecords,
    recentIds,
    fontScale: remote.fontScale,
    dailyGoal: remote.dailyGoal,
    dailyActivity: mergeDailyMap(remote.dailyActivity, local.dailyActivity),
    dailyCompletions: mergeDailyMap(remote.dailyCompletions, local.dailyCompletions),
    focusHistory,
  });
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

export function studyStatesEqual(a: StudyStoreState, b: StudyStoreState): boolean {
  return (
    stableStringify(sanitizeStudyStateForFirestore(a)) ===
    stableStringify(sanitizeStudyStateForFirestore(b))
  );
}

export function getUserStorageKey(uid: string): string {
  return `${USER_CACHE_PREFIX}${uid}`;
}

export function loadUserCacheFromStorage(uid: string): StudyStoreState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getUserStorageKey(uid));
    if (!raw) return null;
    return parseStudyState(raw);
  } catch {
    return null;
  }
}

export function saveUserCacheToStorage(uid: string, state: StudyStoreState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getUserStorageKey(uid), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearGuestStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function extractStudyStateFromDocData(data: Record<string, unknown>): StudyStoreState {
  const parsed = parseStudyState(JSON.stringify(data));
  return parsed ? sanitizeStudyStateForFirestore(parsed) : createInitialStudyState();
}
