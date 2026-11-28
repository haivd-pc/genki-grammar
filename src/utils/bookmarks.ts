import type {
  DailyFocusEntry,
  ItemStudyRecord,
  ReadingFontScale,
  StudyStatus,
  StudyStoreState,
} from '../types/grammar';

export const STORAGE_KEY = 'genki_grammar_map_study_v1';
const MAX_RECENT = 15;
export const DEFAULT_DAILY_GOAL = 3;
export const MIN_DAILY_GOAL = 1;
export const MAX_DAILY_GOAL = 30;
const MAX_ACTIVITY_DAYS = 30;
const MAX_COMPLETION_DAYS = 365;
export const SRS_INTERVAL_DAYS = [1, 3, 7, 14, 30, 60] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getLocalDateKey(now = Date.now()): string {
  const d = new Date(now);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function clampDailyGoal(goal: number): number {
  if (!Number.isFinite(goal)) return DEFAULT_DAILY_GOAL;
  return Math.min(MAX_DAILY_GOAL, Math.max(MIN_DAILY_GOAL, Math.round(goal)));
}

function pruneDailyMap(
  map: Record<string, string[]>,
  maxDays: number
): Record<string, string[]> {
  const keys = Object.keys(map).sort();
  if (keys.length <= maxDays) return map;
  const keep = keys.slice(-maxDays);
  const pruned: Record<string, string[]> = {};
  for (const k of keep) {
    pruned[k] = map[k];
  }
  return pruned;
}

function pruneDailyActivity(
  activity: Record<string, string[]>
): Record<string, string[]> {
  return pruneDailyMap(activity, MAX_ACTIVITY_DAYS);
}

function updateDailyCompletion(
  completions: Record<string, string[]>,
  itemId: string,
  completed: boolean,
  now: number
): Record<string, string[]> {
  const key = getLocalDateKey(now);
  const existing = completions[key] ?? [];
  if (completed) {
    if (existing.includes(itemId)) return completions;
    return pruneDailyMap(
      {
        ...completions,
        [key]: [...existing, itemId],
      },
      MAX_COMPLETION_DAYS
    );
  }
  if (!existing.includes(itemId)) return completions;
  const remaining = existing.filter((id) => id !== itemId);
  const next = { ...completions };
  if (remaining.length === 0) {
    delete next[key];
  } else {
    next[key] = remaining;
  }
  return next;
}

export function recordDailyReview(
  state: StudyStoreState,
  itemId: string,
  now = Date.now()
): StudyStoreState {
  const key = getLocalDateKey(now);
  const existing = state.dailyActivity[key] ?? [];
  if (existing.includes(itemId)) {
    return state;
  }
  const nextActivity = pruneDailyActivity({
    ...state.dailyActivity,
    [key]: [...existing, itemId],
  });
  return {
    ...state,
    dailyActivity: nextActivity,
  };
}

export function setDailyGoal(
  state: StudyStoreState,
  goal: number
): StudyStoreState {
  return {
    ...state,
    dailyGoal: clampDailyGoal(goal),
  };
}

export function recordFocusTime(
  state: StudyStoreState,
  seconds: number,
  completedSession = false,
  now = Date.now()
): StudyStoreState {
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  if (wholeSeconds === 0 && !completedSession) {
    return state;
  }
  const key = getLocalDateKey(now);
  const existing = state.focusHistory?.[key] ?? { seconds: 0, sessions: 0 };
  const nextHistory: Record<string, DailyFocusEntry> = {
    ...(state.focusHistory ?? {}),
    [key]: {
      seconds: existing.seconds + wholeSeconds,
      sessions: existing.sessions + (completedSession ? 1 : 0),
    },
  };
  const keys = Object.keys(nextHistory).sort();
  if (keys.length > MAX_COMPLETION_DAYS) {
    const keep = keys.slice(-MAX_COMPLETION_DAYS);
    const pruned: Record<string, DailyFocusEntry> = {};
    for (const k of keep) {
      pruned[k] = nextHistory[k];
    }
    return {
      ...state,
      focusHistory: pruned,
    };
  }
  return {
    ...state,
    focusHistory: nextHistory,
  };
}

export function createInitialStudyState(): StudyStoreState {
  return {
    records: {},
    recentIds: [],
    fontScale: 'md',
    dailyGoal: DEFAULT_DAILY_GOAL,
    dailyActivity: {},
    dailyCompletions: {},
    focusHistory: {},
  };
}

function getOrCreateRecord(
  state: StudyStoreState,
  id: string,
  section: 'A' | 'B' | 'C',
  now: number
): ItemStudyRecord {
  return (
    state.records[id] ?? {
      id,
      section,
      bookmarked: false,
      status: 'none',
      note: '',
      updatedAt: now,
    }
  );
}

function cleanupRecord(
  records: Record<string, ItemStudyRecord>,
  id: string,
  next: ItemStudyRecord
): Record<string, ItemStudyRecord> {
  const copy = { ...records };
  if (!next.bookmarked && next.status === 'none' && next.note.trim() === '') {
    delete copy[id];
  } else {
    copy[id] = next;
  }
  return copy;
}

export function toggleBookmark(
  state: StudyStoreState,
  id: string,
  section: 'A' | 'B' | 'C',
  now = Date.now()
): StudyStoreState {
  const cur = getOrCreateRecord(state, id, section, now);
  const next: ItemStudyRecord = {
    ...cur,
    bookmarked: !cur.bookmarked,
    updatedAt: now,
  };
  const updated: StudyStoreState = {
    ...state,
    records: cleanupRecord(state.records, id, next),
  };
  return next.bookmarked ? recordDailyReview(updated, id, now) : updated;
}

export function setStudyStatus(
  state: StudyStoreState,
  id: string,
  section: 'A' | 'B' | 'C',
  status: StudyStatus,
  now = Date.now()
): StudyStoreState {
  const cur = getOrCreateRecord(state, id, section, now);
  const next: ItemStudyRecord = {
    ...cur,
    status,
    updatedAt: now,
  };
  if (status === 'mastered') {
    const alreadyMastered = cur.status === 'mastered';
    next.completedAt = alreadyMastered && cur.completedAt ? cur.completedAt : now;
    next.srsLevel = alreadyMastered && cur.srsLevel ? cur.srsLevel : 1;
  } else {
    delete next.completedAt;
    delete next.srsLevel;
  }
  const nextCompletions = updateDailyCompletion(
    state.dailyCompletions,
    id,
    status === 'mastered',
    now
  );
  const updated: StudyStoreState = {
    ...state,
    records: cleanupRecord(state.records, id, next),
    dailyCompletions: nextCompletions,
  };
  return status !== 'none' ? recordDailyReview(updated, id, now) : updated;
}

export function confirmSrsReview(
  state: StudyStoreState,
  id: string,
  section: 'A' | 'B' | 'C',
  now = Date.now()
): StudyStoreState {
  const cur = getOrCreateRecord(state, id, section, now);
  const prevLevel =
    cur.status === 'mastered' && typeof cur.srsLevel === 'number' && cur.srsLevel >= 1
      ? cur.srsLevel
      : 0;
  const nextLevel = Math.min(SRS_INTERVAL_DAYS.length, prevLevel + 1);
  const next: ItemStudyRecord = {
    ...cur,
    status: 'mastered',
    updatedAt: now,
    completedAt: now,
    srsLevel: nextLevel,
  };
  const nextCompletions = updateDailyCompletion(state.dailyCompletions, id, true, now);
  const updated: StudyStoreState = {
    ...state,
    records: cleanupRecord(state.records, id, next),
    dailyCompletions: nextCompletions,
  };
  return recordDailyReview(updated, id, now);
}

export function setStudyNote(
  state: StudyStoreState,
  id: string,
  section: 'A' | 'B' | 'C',
  note: string,
  now = Date.now()
): StudyStoreState {
  const cur = getOrCreateRecord(state, id, section, now);
  const next: ItemStudyRecord = {
    ...cur,
    note,
    updatedAt: now,
  };
  const updated: StudyStoreState = {
    ...state,
    records: cleanupRecord(state.records, id, next),
  };
  return note.trim().length > 0 ? recordDailyReview(updated, id, now) : updated;
}

export function pushRecentVisit(
  state: StudyStoreState,
  id: string,
  section: 'A' | 'B' | 'C',
  now = Date.now()
): StudyStoreState {
  const filtered = state.recentIds.filter((r) => r.id !== id);
  const nextRecent = [{ id, section, visitedAt: now }, ...filtered].slice(0, MAX_RECENT);
  return recordDailyReview(
    {
      ...state,
      recentIds: nextRecent,
    },
    id,
    now
  );
}

export function setFontScale(
  state: StudyStoreState,
  fontScale: ReadingFontScale
): StudyStoreState {
  return { ...state, fontScale };
}

export function computeStudyStats(state: StudyStoreState) {
  const values = Object.values(state.records);
  return {
    totalBookmarked: values.filter((r) => r.bookmarked).length,
    totalReview: values.filter((r) => r.status === 'review').length,
    totalMastered: values.filter((r) => r.status === 'mastered').length,
    totalWithNotes: values.filter((r) => r.note.trim().length > 0).length,
    masteredA: values.filter((r) => r.section === 'A' && r.status === 'mastered').length,
    bookmarkedA: values.filter((r) => r.section === 'A' && r.bookmarked).length,
    bookmarkedB: values.filter((r) => r.section === 'B' && r.bookmarked).length,
    bookmarkedC: values.filter((r) => r.section === 'C' && r.bookmarked).length,
  };
}

export interface DailyGoalProgress {
  dateKey: string;
  goal: number;
  reviewedToday: number;
  reviewedIdsToday: string[];
  remaining: number;
  percent: number;
  goalMet: boolean;
  streakDays: number;
}

export function computeDailyGoalProgress(
  state: StudyStoreState,
  now = Date.now()
): DailyGoalProgress {
  const goal = clampDailyGoal(state.dailyGoal);
  const dateKey = getLocalDateKey(now);
  const reviewedIdsToday = state.dailyActivity[dateKey] ?? [];
  const reviewedToday = reviewedIdsToday.length;
  const remaining = Math.max(0, goal - reviewedToday);
  const percent = Math.min(100, Math.round((reviewedToday / goal) * 100));
  const goalMet = reviewedToday >= goal;

  // Compute consecutive-day streak meeting the current daily goal
  let streakDays = 0;
  const cursor = new Date(now);
  if (!goalMet) {
    cursor.setDate(cursor.getDate() - 1);
  }
  for (let i = 0; i < MAX_ACTIVITY_DAYS; i++) {
    const key = getLocalDateKey(cursor.getTime());
    const count = state.dailyActivity[key]?.length ?? 0;
    if (count >= goal) {
      streakDays += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  return {
    dateKey,
    goal,
    reviewedToday,
    reviewedIdsToday,
    remaining,
    percent,
    goalMet,
    streakDays,
  };
}

export interface StreakDayPoint {
  dateKey: string;
  dayLabel: string;
  completed: boolean;
  count: number;
  isToday: boolean;
}

export interface CompletionStreakSummary {
  currentStreak: number;
  longestStreak: number;
  completedTodayCount: number;
  completedToday: boolean;
  lastSevenDays: StreakDayPoint[];
  encouragement: string;
}

const VI_WEEKDAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

function parseDateKeyToLocalMidday(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function computeCompletionStreak(
  state: StudyStoreState,
  now = Date.now()
): CompletionStreakSummary {
  const completions = state.dailyCompletions ?? {};
  const todayKey = getLocalDateKey(now);
  const completedTodayCount = completions[todayKey]?.length ?? 0;
  const completedToday = completedTodayCount > 0;

  // Current streak: consecutive days with >= 1 completed topic ending today (or yesterday if not yet completed today)
  let currentStreak = 0;
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  if (!completedToday) {
    cursor.setDate(cursor.getDate() - 1);
  }
  for (let i = 0; i < MAX_COMPLETION_DAYS; i++) {
    const key = getLocalDateKey(cursor.getTime());
    if ((completions[key]?.length ?? 0) > 0) {
      currentStreak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Longest streak across all recorded completion days
  const activeKeys = Object.keys(completions)
    .filter((k) => (completions[k]?.length ?? 0) > 0)
    .sort();
  let longestStreak = 0;
  let running = 0;
  let prevDate: Date | null = null;
  for (const key of activeKeys) {
    const curDate = parseDateKeyToLocalMidday(key);
    if (prevDate) {
      const diffDays = Math.round(
        (curDate.getTime() - prevDate.getTime()) / (24 * 60 * 60 * 1000)
      );
      running = diffDays === 1 ? running + 1 : 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevDate = curDate;
  }
  longestStreak = Math.max(longestStreak, currentStreak);

  // Rolling 7-day strip ending today
  const lastSevenDays: StreakDayPoint[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const key = getLocalDateKey(d.getTime());
    const count = completions[key]?.length ?? 0;
    lastSevenDays.push({
      dateKey: key,
      dayLabel: VI_WEEKDAY_SHORT[d.getDay()],
      completed: count > 0,
      count,
      isToday: offset === 0,
    });
  }

  let encouragement = 'Đánh dấu ít nhất 1 mục “Đã nắm” hôm nay để bắt đầu chuỗi học.';
  if (completedToday) {
    if (currentStreak >= 7) {
      encouragement = `Nhịp học rất vững — bạn đã giữ chuỗi ${currentStreak} ngày liên tiếp!`;
    } else if (currentStreak >= 3) {
      encouragement = `Tuyệt vời! Bạn đã duy trì ${currentStreak} ngày liên tiếp hoàn thành ngữ pháp.`;
    } else {
      encouragement = `Đã giữ chuỗi hôm nay với ${completedTodayCount} mục đã nắm.`;
    }
  } else if (currentStreak > 0) {
    encouragement = `Đánh dấu 1 mục “Đã nắm” hôm nay để nối chuỗi lên ${currentStreak + 1} ngày.`;
  }

  return {
    currentStreak,
    longestStreak,
    completedTodayCount,
    completedToday,
    lastSevenDays,
    encouragement,
  };
}

export type SrsDueState = 'overdue' | 'due_today' | 'upcoming';

export interface SrsReviewInfo {
  level: number;
  maxLevel: number;
  intervalDays: number;
  nextIntervalDays: number;
  lastCompletedAt: number;
  nextReviewAt: number;
  nextReviewDateLabel: string;
  daysUntilDue: number;
  overdueDays: number;
  state: SrsDueState;
  isDue: boolean;
  shortLabel: string;
}

function startOfLocalDayMs(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function formatShortDateVi(ts: number): string {
  const d = new Date(ts);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}`;
}

export function computeSrsInfo(
  record: ItemStudyRecord | undefined,
  now = Date.now()
): SrsReviewInfo | null {
  if (!record || record.status !== 'mastered') return null;

  const maxLevel = SRS_INTERVAL_DAYS.length;
  const rawLevel = typeof record.srsLevel === 'number' && Number.isFinite(record.srsLevel)
    ? Math.round(record.srsLevel)
    : 1;
  const level = Math.min(maxLevel, Math.max(1, rawLevel));
  const intervalDays = SRS_INTERVAL_DAYS[level - 1];
  const nextIntervalDays = SRS_INTERVAL_DAYS[Math.min(level, maxLevel - 1)];

  const lastCompletedAt =
    typeof record.completedAt === 'number' && Number.isFinite(record.completedAt)
      ? record.completedAt
      : record.updatedAt;

  const nextReviewAt = startOfLocalDayMs(lastCompletedAt) + intervalDays * DAY_MS;
  const todayStart = startOfLocalDayMs(now);
  const daysUntilDue = Math.round((nextReviewAt - todayStart) / DAY_MS);
  const overdueDays = Math.max(0, -daysUntilDue);

  let state: SrsDueState = 'upcoming';
  let shortLabel = `Ôn lại sau ${daysUntilDue} ngày`;
  if (daysUntilDue < 0) {
    state = 'overdue';
    shortLabel = `Quá hạn ${overdueDays} ngày`;
  } else if (daysUntilDue === 0) {
    state = 'due_today';
    shortLabel = 'Đến hạn ôn hôm nay';
  }

  return {
    level,
    maxLevel,
    intervalDays,
    nextIntervalDays,
    lastCompletedAt,
    nextReviewAt,
    nextReviewDateLabel: formatShortDateVi(nextReviewAt),
    daysUntilDue,
    overdueDays,
    state,
    isDue: daysUntilDue <= 0,
    shortLabel,
  };
}

export function getDueSrsRecords(
  state: StudyStoreState,
  now = Date.now()
): Array<{ record: ItemStudyRecord; srs: SrsReviewInfo }> {
  const due: Array<{ record: ItemStudyRecord; srs: SrsReviewInfo }> = [];
  for (const record of Object.values(state.records)) {
    const srs = computeSrsInfo(record, now);
    if (srs && srs.isDue) {
      due.push({ record, srs });
    }
  }
  return due.sort((a, b) => a.srs.daysUntilDue - b.srs.daysUntilDue);
}

export interface ProgressBucket {
  mastered: number;
  review: number;
  total: number;
  percent: number;
  reviewPercent: number;
}

export interface StudyProgressSummary {
  overall: ProgressBucket;
  sectionA: ProgressBucket;
  sectionB: ProgressBucket;
  sectionC: ProgressBucket;
  genkiI: ProgressBucket;
  genkiII: ProgressBucket;
  nextSuggestedAId: string | null;
  motivationMessage: string;
}

function makeBucket(mastered: number, review: number, total: number): ProgressBucket {
  const safeTotal = Math.max(0, total);
  const clampedMastered = Math.min(mastered, safeTotal);
  const clampedReview = Math.min(review, Math.max(0, safeTotal - clampedMastered));
  const percent = safeTotal > 0 ? Math.round((clampedMastered / safeTotal) * 100) : 0;
  const reviewPercent = safeTotal > 0 ? Math.round((clampedReview / safeTotal) * 100) : 0;
  return {
    mastered: clampedMastered,
    review: clampedReview,
    total: safeTotal,
    percent,
    reviewPercent,
  };
}

export function computeProgressSummary(
  state: StudyStoreState,
  catalog: {
    aIds: string[];
    genkiIIds: string[];
    genkiIIIds: string[];
    totalB: number;
    totalC: number;
  }
): StudyProgressSummary {
  const records = state.records;
  const values = Object.values(records);

  const countSection = (sec: 'A' | 'B' | 'C') => ({
    mastered: values.filter((r) => r.section === sec && r.status === 'mastered').length,
    review: values.filter((r) => r.section === sec && r.status === 'review').length,
  });

  const countIds = (ids: string[]) => {
    let mastered = 0;
    let review = 0;
    for (const id of ids) {
      const status = records[id]?.status;
      if (status === 'mastered') mastered += 1;
      else if (status === 'review') review += 1;
    }
    return { mastered, review };
  };

  const aCounts = countSection('A');
  const bCounts = countSection('B');
  const cCounts = countSection('C');
  const g1Counts = countIds(catalog.genkiIIds);
  const g2Counts = countIds(catalog.genkiIIIds);

  const totalTopics = catalog.aIds.length + catalog.totalB + catalog.totalC;
  const overallMastered = aCounts.mastered + bCounts.mastered + cCounts.mastered;
  const overallReview = aCounts.review + bCounts.review + cCounts.review;
  const overall = makeBucket(overallMastered, overallReview, totalTopics);

  // Suggest first in-review A item, or first unmastered A item in syllabus order
  const firstReviewA = catalog.aIds.find((id) => records[id]?.status === 'review') ?? null;
  const firstUnmasteredA =
    catalog.aIds.find((id) => records[id]?.status !== 'mastered') ?? null;
  const nextSuggestedAId = firstReviewA ?? firstUnmasteredA;

  let motivationMessage =
    'Đánh dấu “Đang ôn” hoặc “Đã nắm” trong mỗi mục ngữ pháp để theo dõi hành trình học của bạn.';
  if (overall.percent === 100) {
    motivationMessage =
      'Xuất sắc! Bạn đã hoàn thành toàn bộ hệ thống ngữ pháp GENKI I & II và các nhóm đối chiếu.';
  } else if (overall.percent >= 75) {
    motivationMessage =
      'Chặng nước rút — rà soát lại các mục Đang ôn để khóa chặt kiến thức trước khi tổng kết.';
  } else if (overall.percent >= 40) {
    motivationMessage =
      'Tiến độ rất ổn định — tiếp tục giữ nhịp mỗi ngày để hoàn thiện phần còn lại.';
  } else if (overallMastered > 0 || overallReview > 0) {
    motivationMessage =
      'Khởi đầu tốt — duy trì ôn đều 2–3 mẫu mỗi ngày sẽ giúp nhớ bền và ít nhầm lẫn.';
  }

  return {
    overall,
    sectionA: makeBucket(aCounts.mastered, aCounts.review, catalog.aIds.length),
    sectionB: makeBucket(bCounts.mastered, bCounts.review, catalog.totalB),
    sectionC: makeBucket(cCounts.mastered, cCounts.review, catalog.totalC),
    genkiI: makeBucket(g1Counts.mastered, g1Counts.review, catalog.genkiIIds.length),
    genkiII: makeBucket(g2Counts.mastered, g2Counts.review, catalog.genkiIIIds.length),
    nextSuggestedAId,
    motivationMessage,
  };
}

export function serializeStudyState(state: StudyStoreState): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      ...state,
    },
    null,
    2
  );
}

export function parseStudyState(raw: string): StudyStoreState | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const validFont: ReadingFontScale =
      parsed.fontScale === 'sm' || parsed.fontScale === 'lg' ? parsed.fontScale : 'md';

    const cleanRecords: Record<string, ItemStudyRecord> = {};
    if (parsed.records && typeof parsed.records === 'object') {
      for (const [id, rec] of Object.entries(parsed.records)) {
        if (!rec || typeof rec !== 'object') continue;
        const r = rec as Partial<ItemStudyRecord>;
        const sec = r.section === 'A' || r.section === 'B' || r.section === 'C' ? r.section : null;
        if (!sec) continue;
        const status: StudyStatus =
          r.status === 'review' || r.status === 'mastered' ? r.status : 'none';
        const bookmarked = Boolean(r.bookmarked);
        const note = typeof r.note === 'string' ? r.note : '';
        if (bookmarked || status !== 'none' || note.trim() !== '') {
          const updatedAt = typeof r.updatedAt === 'number' ? r.updatedAt : Date.now();
          const cleaned: ItemStudyRecord = {
            id,
            section: sec,
            bookmarked,
            status,
            note,
            updatedAt,
          };
          if (status === 'mastered') {
            cleaned.completedAt =
              typeof r.completedAt === 'number' && Number.isFinite(r.completedAt)
                ? r.completedAt
                : updatedAt;
            cleaned.srsLevel =
              typeof r.srsLevel === 'number' && Number.isFinite(r.srsLevel)
                ? Math.min(SRS_INTERVAL_DAYS.length, Math.max(1, Math.round(r.srsLevel)))
                : 1;
          }
          cleanRecords[id] = cleaned;
        }
      }
    }

    const cleanRecent = Array.isArray(parsed.recentIds)
      ? parsed.recentIds
          .filter(
            (x: unknown): x is { id: string; section: 'A' | 'B' | 'C'; visitedAt: number } =>
              Boolean(
                x &&
                  typeof x === 'object' &&
                  typeof (x as { id?: unknown }).id === 'string' &&
                  ['A', 'B', 'C'].includes(String((x as { section?: unknown }).section))
              )
          )
          .slice(0, MAX_RECENT)
      : [];

    const dailyGoal =
      typeof parsed.dailyGoal === 'number'
        ? clampDailyGoal(parsed.dailyGoal)
        : DEFAULT_DAILY_GOAL;

    const cleanActivity: Record<string, string[]> = {};
    if (parsed.dailyActivity && typeof parsed.dailyActivity === 'object') {
      for (const [dateKey, ids] of Object.entries(parsed.dailyActivity)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Array.isArray(ids)) continue;
        const uniqueIds = Array.from(
          new Set(ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
        );
        if (uniqueIds.length > 0) {
          cleanActivity[dateKey] = uniqueIds;
        }
      }
    }

    const cleanCompletions: Record<string, string[]> = {};
    if (parsed.dailyCompletions && typeof parsed.dailyCompletions === 'object') {
      for (const [dateKey, ids] of Object.entries(parsed.dailyCompletions)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Array.isArray(ids)) continue;
        const uniqueIds = Array.from(
          new Set(ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
        );
        if (uniqueIds.length > 0) {
          cleanCompletions[dateKey] = uniqueIds;
        }
      }
    }

    const cleanFocusHistory: Record<string, DailyFocusEntry> = {};
    if (parsed.focusHistory && typeof parsed.focusHistory === 'object') {
      for (const [dateKey, entry] of Object.entries(parsed.focusHistory)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !entry || typeof entry !== 'object') continue;
        const e = entry as Partial<DailyFocusEntry>;
        const seconds =
          typeof e.seconds === 'number' && Number.isFinite(e.seconds) && e.seconds > 0
            ? Math.floor(e.seconds)
            : 0;
        const sessions =
          typeof e.sessions === 'number' && Number.isFinite(e.sessions) && e.sessions > 0
            ? Math.floor(e.sessions)
            : 0;
        if (seconds > 0 || sessions > 0) {
          cleanFocusHistory[dateKey] = { seconds, sessions };
        }
      }
    }
    const focusKeys = Object.keys(cleanFocusHistory).sort();
    const prunedFocusHistory: Record<string, DailyFocusEntry> = {};
    for (const k of focusKeys.slice(-MAX_COMPLETION_DAYS)) {
      prunedFocusHistory[k] = cleanFocusHistory[k];
    }

    return {
      records: cleanRecords,
      recentIds: cleanRecent,
      fontScale: validFont,
      dailyGoal,
      dailyActivity: pruneDailyActivity(cleanActivity),
      dailyCompletions: pruneDailyMap(cleanCompletions, MAX_COMPLETION_DAYS),
      focusHistory: prunedFocusHistory,
    };
  } catch {
    return null;
  }
}

export function loadStudyStateFromStorage(): StudyStoreState {
  if (typeof window === 'undefined') return createInitialStudyState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialStudyState();
    return parseStudyState(raw) ?? createInitialStudyState();
  } catch {
    return createInitialStudyState();
  }
}

export function saveStudyStateToStorage(state: StudyStoreState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
