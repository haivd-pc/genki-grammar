import type { GrammarAItem, StudyStoreState } from '../types/grammar';
import { computeSrsInfo } from './bookmarks';
import { buildGuidedStudyPath } from './studyPath';

export type FlashcardDeckMode = 'smart' | 'due_srs' | 'in_review' | 'lesson' | 'custom';

export interface FlashcardDeckOptions {
  mode: FlashcardDeckMode;
  lesson?: number;
  customIds?: string[];
  limit?: number;
  now?: number;
}

export interface FlashcardDeckResult {
  mode: FlashcardDeckMode;
  title: string;
  subtitle: string;
  items: GrammarAItem[];
  totalAvailable: number;
}

export interface FlashcardDeckCounts {
  dueSrsCount: number;
  inReviewCount: number;
  unlockedLesson: number;
  unlockedLessonRemaining: number;
  unlockedLessonTotal: number;
  smartCount: number;
}

const DEFAULT_DECK_LIMIT = 12;

export function summarizeFlashcardDeckCounts(
  state: StudyStoreState,
  grammarA: GrammarAItem[],
  now = Date.now()
): FlashcardDeckCounts {
  let dueSrsCount = 0;
  let inReviewCount = 0;

  for (const item of grammarA) {
    const rec = state.records[item.id];
    const srs = computeSrsInfo(rec, now);
    if (srs?.isDue) {
      dueSrsCount += 1;
    } else if (rec?.status === 'review') {
      inReviewCount += 1;
    }
  }

  const guidedPath = buildGuidedStudyPath(state, grammarA, now);
  const unlockedLesson = guidedPath.unlockedLesson;
  const unlockedLessonTotal = guidedPath.currentLessonTotal;
  const unlockedLessonRemaining = guidedPath.currentLessonRemaining;

  const smartDeck = buildFlashcardDeck(state, grammarA, { mode: 'smart', now });

  return {
    dueSrsCount,
    inReviewCount,
    unlockedLesson,
    unlockedLessonRemaining,
    unlockedLessonTotal,
    smartCount: smartDeck.items.length,
  };
}

export function buildFlashcardDeck(
  state: StudyStoreState,
  grammarA: GrammarAItem[],
  options: FlashcardDeckOptions
): FlashcardDeckResult {
  const now = options.now ?? Date.now();
  const limit = Math.max(1, options.limit ?? DEFAULT_DECK_LIMIT);
  const byId = new Map(grammarA.map((item) => [item.id, item]));

  if (options.mode === 'custom' && options.customIds && options.customIds.length > 0) {
    const uniqueItems: GrammarAItem[] = [];
    const seen = new Set<string>();
    for (const id of options.customIds) {
      if (seen.has(id)) continue;
      const found = byId.get(id);
      if (found) {
        seen.add(id);
        uniqueItems.push(found);
      }
    }
    return {
      mode: 'custom',
      title: 'Bộ thẻ theo bộ lọc hiện tại',
      subtitle: `${Math.min(uniqueItems.length, limit)}/${uniqueItems.length} mục từ danh sách đang xem`,
      items: uniqueItems.slice(0, limit),
      totalAvailable: uniqueItems.length,
    };
  }

  if (options.mode === 'due_srs') {
    const dueWithOverdue = grammarA
      .map((item) => {
        const srs = computeSrsInfo(state.records[item.id], now);
        return srs?.isDue ? { item, overdueDays: srs.overdueDays } : null;
      })
      .filter((entry): entry is { item: GrammarAItem; overdueDays: number } => entry !== null)
      .sort((a, b) => b.overdueDays - a.overdueDays || a.item.id.localeCompare(b.item.id));

    const allDue = dueWithOverdue.map((e) => e.item);
    return {
      mode: 'due_srs',
      title: 'Ôn thẻ đến hạn SRS',
      subtitle:
        allDue.length > 0
          ? `${allDue.length} mục đã đến lịch nhắc lại`
          : 'Hiện chưa có mục nào đến hạn SRS',
      items: allDue.slice(0, limit),
      totalAvailable: allDue.length,
    };
  }

  if (options.mode === 'in_review') {
    const reviewItems = grammarA.filter(
      (item) => state.records[item.id]?.status === 'review'
    );
    return {
      mode: 'in_review',
      title: 'Ôn mục đang đánh dấu “Đang ôn”',
      subtitle:
        reviewItems.length > 0
          ? `${reviewItems.length} mục đang ôn tập`
          : 'Bạn chưa đánh dấu mục nào ở trạng thái Đang ôn',
      items: reviewItems.slice(0, limit),
      totalAvailable: reviewItems.length,
    };
  }

  if (options.mode === 'lesson') {
    const targetLesson =
      options.lesson ?? buildGuidedStudyPath(state, grammarA, now).unlockedLesson;
    const lessonItems = grammarA.filter((item) => item.lesson === targetLesson);
    const padded = String(targetLesson).padStart(2, '0');
    return {
      mode: 'lesson',
      title: `Ôn thẻ Bài ${padded}`,
      subtitle: `${lessonItems.length} mục ngữ pháp trong Bài ${padded}`,
      items: lessonItems.slice(0, limit),
      totalAvailable: lessonItems.length,
    };
  }

  // Default 'smart' mode: due SRS -> in-review -> unmastered in unlocked lesson -> unlocked lesson items
  const unlockedLesson = buildGuidedStudyPath(state, grammarA, now).unlockedLesson;
  const picked: GrammarAItem[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: GrammarAItem) => {
    if (seen.has(item.id) || picked.length >= limit) return;
    seen.add(item.id);
    picked.push(item);
  };

  // 1. Due SRS items (most overdue first)
  const dueEntries = grammarA
    .map((item) => {
      const srs = computeSrsInfo(state.records[item.id], now);
      return srs?.isDue ? { item, overdueDays: srs.overdueDays } : null;
    })
    .filter((entry): entry is { item: GrammarAItem; overdueDays: number } => entry !== null)
    .sort((a, b) => b.overdueDays - a.overdueDays || a.item.id.localeCompare(b.item.id));

  for (const entry of dueEntries) pushUnique(entry.item);

  // 2. Items marked "Đang ôn"
  for (const item of grammarA) {
    if (state.records[item.id]?.status === 'review') {
      pushUnique(item);
    }
  }

  // 3. Unmastered items in currently unlocked lesson (and next lesson if space remains)
  for (const item of grammarA) {
    if (item.lesson === unlockedLesson && state.records[item.id]?.status !== 'mastered') {
      pushUnique(item);
    }
  }

  // 4. Fallback: all items in unlocked lesson so the deck is never empty even when all 137 are mastered
  if (picked.length === 0) {
    for (const item of grammarA) {
      if (item.lesson === unlockedLesson) {
        pushUnique(item);
      }
    }
  }

  if (picked.length === 0) {
    for (const item of grammarA.slice(0, limit)) {
      pushUnique(item);
    }
  }

  const padded = String(unlockedLesson).padStart(2, '0');
  const subtitle =
    dueEntries.length > 0
      ? `Ưu tiên ${dueEntries.length} mục đến hạn SRS cùng Bài ${padded}`
      : `Gợi ý nhanh từ mục đang ôn và Bài ${padded}`;

  return {
    mode: 'smart',
    title: 'Ôn tập đề xuất hôm nay',
    subtitle,
    items: picked,
    totalAvailable: picked.length,
  };
}
