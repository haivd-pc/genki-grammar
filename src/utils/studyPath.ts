import type { GrammarAItem, GrammarBook, StudyStoreState } from '../types/grammar';
import { computeSrsInfo } from './bookmarks';

export type GuidedStepReason =
  | 'in_review'
  | 'srs_due'
  | 'next_new'
  | 'earlier_gap'
  | 'next_lesson_preview';

export interface GuidedStudyStep {
  stepNumber: 1 | 2 | 3;
  item: GrammarAItem;
  reason: GuidedStepReason;
  reasonLabel: string;
  isPreview: boolean;
}

export interface LessonUnlockStatus {
  lesson: number;
  book: GrammarBook;
  total: number;
  mastered: number;
  review: number;
  isComplete: boolean;
  isUnlocked: boolean;
  isCurrent: boolean;
}

export interface GuidedStudyPathSummary {
  unlockedLesson: number;
  unlockedBook: GrammarBook;
  currentLessonTotal: number;
  currentLessonMastered: number;
  currentLessonRemaining: number;
  currentLessonPercent: number;
  nextLockedLesson: number | null;
  completedLessonsCount: number;
  totalLessonsCount: number;
  allMastered: boolean;
  steps: GuidedStudyStep[];
  neighborLessons: LessonUnlockStatus[];
}

const TOTAL_LESSONS = 23;

export function buildGuidedStudyPath(
  state: StudyStoreState,
  grammarA: GrammarAItem[],
  now = Date.now()
): GuidedStudyPathSummary {
  const byLesson = new Map<number, GrammarAItem[]>();
  for (const item of grammarA) {
    const list = byLesson.get(item.lesson) ?? [];
    list.push(item);
    byLesson.set(item.lesson, list);
  }
  for (const list of byLesson.values()) {
    list.sort((a, b) => a.sectionNum - b.sectionNum);
  }

  // Compute per-lesson mastery & activity counts
  const lessonMap = new Map<
    number,
    {
      lesson: number;
      book: GrammarBook;
      total: number;
      mastered: number;
      review: number;
      isComplete: boolean;
    }
  >();

  let highestActiveLesson = 0;
  let completedLessonsCount = 0;

  for (let lesson = 1; lesson <= TOTAL_LESSONS; lesson++) {
    const items = byLesson.get(lesson) ?? [];
    const book: GrammarBook = items[0]?.book ?? (lesson <= 12 ? 'GENKI I' : 'GENKI II');
    let mastered = 0;
    let review = 0;
    for (const item of items) {
      const st = state.records[item.id]?.status;
      if (st === 'mastered') mastered += 1;
      else if (st === 'review') review += 1;
    }
    const total = items.length;
    const isComplete = total > 0 && mastered === total;
    if (isComplete) completedLessonsCount += 1;
    if (mastered > 0 || review > 0) highestActiveLesson = lesson;

    lessonMap.set(lesson, {
      lesson,
      book,
      total,
      mastered,
      review,
      isComplete,
    });
  }

  // Determine the currently unlocked lesson frontier:
  // 1) Start at Lesson 1 and advance through consecutive completed lessons.
  // 2) Respect jump-ahead progress: if the learner already studied lesson K, lesson K is unlocked
  //    (and K+1 unlocks once K is completed).
  let sequentialUnlocked = 1;
  while (
    sequentialUnlocked < TOTAL_LESSONS &&
    lessonMap.get(sequentialUnlocked)?.isComplete
  ) {
    sequentialUnlocked += 1;
  }

  let activeFrontier = highestActiveLesson;
  if (
    activeFrontier > 0 &&
    activeFrontier < TOTAL_LESSONS &&
    lessonMap.get(activeFrontier)?.isComplete
  ) {
    activeFrontier += 1;
  }

  const unlockedLesson = Math.min(
    TOTAL_LESSONS,
    Math.max(1, sequentialUnlocked, activeFrontier)
  );
  const currentMeta = lessonMap.get(unlockedLesson)!;
  const allMastered = completedLessonsCount === TOTAL_LESSONS;

  // Build ordered candidate recommendations (up to 3 unique items)
  const picked: Array<{
    item: GrammarAItem;
    reason: GuidedStepReason;
    reasonLabel: string;
    isPreview: boolean;
  }> = [];
  const pickedIds = new Set<string>();

  const addCandidate = (
    item: GrammarAItem,
    reason: GuidedStepReason,
    reasonLabel: string,
    isPreview = false
  ) => {
    if (picked.length >= 3 || pickedIds.has(item.id)) return;
    pickedIds.add(item.id);
    picked.push({ item, reason, reasonLabel, isPreview });
  };

  const currentItems = byLesson.get(unlockedLesson) ?? [];

  // Priority 1: Items marked "Đang ôn" inside the currently unlocked lesson
  for (const item of currentItems) {
    if (state.records[item.id]?.status === 'review') {
      addCandidate(item, 'in_review', 'Đang ôn tập');
    }
  }

  // Priority 2: Unstarted items in the currently unlocked lesson (in syllabus order)
  for (const item of currentItems) {
    const st = state.records[item.id]?.status ?? 'none';
    if (st === 'none') {
      addCandidate(item, 'next_new', `Học mới · Bài ${String(item.lesson).padStart(2, '0')}`);
    }
  }

  // Priority 3: SRS-due mastered items across unlocked lessons (most overdue first)
  if (picked.length < 3) {
    const dueCandidates: Array<{ item: GrammarAItem; daysUntilDue: number; shortLabel: string }> = [];
    for (let lesson = 1; lesson <= unlockedLesson; lesson++) {
      for (const item of byLesson.get(lesson) ?? []) {
        const srs = computeSrsInfo(state.records[item.id], now);
        if (srs && srs.isDue) {
          dueCandidates.push({
            item,
            daysUntilDue: srs.daysUntilDue,
            shortLabel: srs.shortLabel,
          });
        }
      }
    }
    dueCandidates.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
    for (const c of dueCandidates) {
      addCandidate(c.item, 'srs_due', `Ôn SRS · ${c.shortLabel}`);
    }
  }

  // Priority 4: Earlier unlocked lessons with unfinished items (review first, then unstarted)
  if (picked.length < 3 && unlockedLesson > 1) {
    for (let lesson = 1; lesson < unlockedLesson; lesson++) {
      for (const item of byLesson.get(lesson) ?? []) {
        if (state.records[item.id]?.status === 'review') {
          addCandidate(
            item,
            'in_review',
            `Đang ôn · Bài ${String(item.lesson).padStart(2, '0')}`
          );
        }
      }
    }
    for (let lesson = 1; lesson < unlockedLesson; lesson++) {
      for (const item of byLesson.get(lesson) ?? []) {
        const st = state.records[item.id]?.status ?? 'none';
        if (st === 'none') {
          addCandidate(
            item,
            'earlier_gap',
            `Bổ khuyết · Bài ${String(item.lesson).padStart(2, '0')}`
          );
        }
      }
    }
  }

  // Priority 5: Lookahead into the next lesson to keep a 3-step roadmap when finishing current lesson
  if (picked.length < 3 && unlockedLesson < TOTAL_LESSONS) {
    for (let lesson = unlockedLesson + 1; lesson <= TOTAL_LESSONS && picked.length < 3; lesson++) {
      for (const item of byLesson.get(lesson) ?? []) {
        const st = state.records[item.id]?.status ?? 'none';
        if (st !== 'mastered') {
          addCandidate(
            item,
            'next_lesson_preview',
            `Mở tiếp ở Bài ${String(item.lesson).padStart(2, '0')}`,
            true
          );
        }
      }
    }
  }

  const steps: GuidedStudyStep[] = picked.map((entry, idx) => ({
    stepNumber: (idx + 1) as 1 | 2 | 3,
    ...entry,
  }));

  // Compact neighbor lesson ribbon (up to 4 lessons centered around unlockedLesson)
  const startLesson = Math.max(1, Math.min(unlockedLesson - 1, TOTAL_LESSONS - 3));
  const endLesson = Math.min(TOTAL_LESSONS, startLesson + 3);
  const neighborLessons: LessonUnlockStatus[] = [];
  for (let lesson = startLesson; lesson <= endLesson; lesson++) {
    const meta = lessonMap.get(lesson)!;
    neighborLessons.push({
      ...meta,
      isUnlocked: lesson <= unlockedLesson,
      isCurrent: lesson === unlockedLesson,
    });
  }

  const currentLessonRemaining = Math.max(0, currentMeta.total - currentMeta.mastered);
  const currentLessonPercent =
    currentMeta.total > 0
      ? Math.round((currentMeta.mastered / currentMeta.total) * 100)
      : 0;

  return {
    unlockedLesson,
    unlockedBook: currentMeta.book,
    currentLessonTotal: currentMeta.total,
    currentLessonMastered: currentMeta.mastered,
    currentLessonRemaining,
    currentLessonPercent,
    nextLockedLesson: unlockedLesson < TOTAL_LESSONS ? unlockedLesson + 1 : null,
    completedLessonsCount,
    totalLessonsCount: TOTAL_LESSONS,
    allMastered,
    steps,
    neighborLessons,
  };
}
