import type { GrammarAItem, StudyStoreState } from '../types/grammar';
import {
  computeCompletionStreak,
  computeDailyGoalProgress,
  computeStudyStats,
} from './bookmarks';
import { computeFocusStats } from './focusTimer';
import { buildGuidedStudyPath } from './studyPath';

export type AchievementCategory = 'progress' | 'mastery' | 'consistency' | 'habits';
export type AchievementFilter = 'all' | AchievementCategory | 'unlocked';

export type AchievementIconKey =
  | 'sparkles'
  | 'compass'
  | 'award'
  | 'trophy'
  | 'graduation'
  | 'crown'
  | 'book'
  | 'layers'
  | 'message'
  | 'scale'
  | 'shield'
  | 'star'
  | 'flame'
  | 'timer'
  | 'target'
  | 'repeat'
  | 'pen';

export interface AchievementBadge {
  id: string;
  category: AchievementCategory;
  categoryLabel: string;
  title: string;
  description: string;
  icon: AchievementIconKey;
  current: number;
  target: number;
  unit: string;
  percent: number;
  unlocked: boolean;
}

export interface AchievementCategoryMeta {
  id: AchievementCategory;
  label: string;
  unlocked: number;
  total: number;
}

export interface AchievementsSummary {
  unlockedCount: number;
  totalCount: number;
  percent: number;
  items: AchievementBadge[];
  categories: AchievementCategoryMeta[];
}

const CATEGORY_ORDER: AchievementCategory[] = [
  'progress',
  'mastery',
  'consistency',
  'habits',
];

const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  progress: 'Tiến độ',
  mastery: 'Chuyên sâu',
  consistency: 'Chuỗi & Tập trung',
  habits: 'Thói quen',
};

function makeBadge(params: {
  id: string;
  category: AchievementCategory;
  title: string;
  description: string;
  icon: AchievementIconKey;
  rawValue: number;
  target: number;
  unit: string;
}): AchievementBadge {
  const safeTarget = Math.max(0, Math.floor(params.target));
  const safeValue = Math.max(0, Math.floor(params.rawValue));
  const current = Math.min(safeTarget, safeValue);
  const percent =
    safeTarget > 0 ? Math.min(100, Math.round((current / safeTarget) * 100)) : 0;
  return {
    id: params.id,
    category: params.category,
    categoryLabel: CATEGORY_LABELS[params.category],
    title: params.title,
    description: params.description,
    icon: params.icon,
    current,
    target: safeTarget,
    unit: params.unit,
    percent,
    unlocked: safeTarget > 0 && safeValue >= safeTarget,
  };
}

export function computeAchievements(
  state: StudyStoreState,
  grammarA: GrammarAItem[],
  now = Date.now()
): AchievementsSummary {
  const stats = computeStudyStats(state);
  const streak = computeCompletionStreak(state, now);
  const dailyGoal = computeDailyGoalProgress(state, now);
  const focus = computeFocusStats(state.focusHistory, now);
  const path = buildGuidedStudyPath(state, grammarA, now);

  const records = Object.values(state.records);
  const masteredB = records.filter((r) => r.section === 'B' && r.status === 'mastered').length;
  const masteredC = records.filter((r) => r.section === 'C' && r.status === 'mastered').length;
  const srsReviewedCount = records.filter(
    (r) => r.status === 'mastered' && typeof r.srsLevel === 'number' && r.srsLevel >= 2
  ).length;

  const genkiIItems = grammarA.filter((item) => item.book === 'GENKI I');
  const genkiIIItems = grammarA.filter((item) => item.book === 'GENKI II');
  const genkiIMastered = genkiIItems.filter(
    (item) => state.records[item.id]?.status === 'mastered'
  ).length;
  const genkiIIMastered = genkiIIItems.filter(
    (item) => state.records[item.id]?.status === 'mastered'
  ).length;
  const hardMasteredCount = grammarA.filter(
    (item) => item.difficulty === 3 && state.records[item.id]?.status === 'mastered'
  ).length;

  const dailyGoalMetDays = Object.values(state.dailyActivity ?? {}).filter(
    (ids) => Array.isArray(ids) && ids.length >= dailyGoal.goal
  ).length;

  const bestStreak = Math.max(streak.currentStreak, streak.longestStreak);

  const items: AchievementBadge[] = [
    // Progress (6)
    makeBadge({
      id: 'first-topic',
      category: 'progress',
      title: 'Khởi đầu vững chắc',
      description: 'Đánh dấu “Đã nắm” mục ngữ pháp đầu tiên',
      icon: 'sparkles',
      rawValue: stats.totalMastered,
      target: 1,
      unit: 'mục',
    }),
    makeBadge({
      id: 'mastered-10',
      category: 'progress',
      title: 'Bước chạy đà',
      description: 'Hoàn thành 10 mục ngữ pháp bất kỳ (A, B, C)',
      icon: 'compass',
      rawValue: stats.totalMastered,
      target: 10,
      unit: 'mục',
    }),
    makeBadge({
      id: 'mastered-50',
      category: 'progress',
      title: '50 mục ngữ pháp đã nắm',
      description: 'Hoàn thành 50 mục ngữ pháp bất kỳ (A, B, C)',
      icon: 'award',
      rawValue: stats.totalMastered,
      target: 50,
      unit: 'mục',
    }),
    makeBadge({
      id: 'mastered-100',
      category: 'progress',
      title: 'Bách khoa ngữ pháp',
      description: 'Chạm mốc 100 mục ngữ pháp đã nắm vững',
      icon: 'trophy',
      rawValue: stats.totalMastered,
      target: 100,
      unit: 'mục',
    }),
    makeBadge({
      id: 'genki-1-complete',
      category: 'progress',
      title: 'Chinh phục GENKI I',
      description: 'Nắm trọn toàn bộ mục Phần A của GENKI I (Bài 1–12)',
      icon: 'graduation',
      rawValue: genkiIMastered,
      target: genkiIItems.length,
      unit: 'mục A',
    }),
    makeBadge({
      id: 'genki-2-complete',
      category: 'progress',
      title: 'Chinh phục GENKI II',
      description: 'Nắm trọn toàn bộ mục Phần A của GENKI II (Bài 13–23)',
      icon: 'crown',
      rawValue: genkiIIMastered,
      target: genkiIIItems.length,
      unit: 'mục A',
    }),

    // Mastery & Depth (6)
    makeBadge({
      id: 'first-lesson',
      category: 'mastery',
      title: 'Hoàn tất bài đầu tiên',
      description: 'Nắm trọn toàn bộ mục A của ít nhất 1 bài học',
      icon: 'book',
      rawValue: path.completedLessonsCount,
      target: 1,
      unit: 'bài',
    }),
    makeBadge({
      id: 'lessons-5',
      category: 'mastery',
      title: 'Vượt 5 bài học',
      description: 'Hoàn tất trọn vẹn mục A của 5 bài học bất kỳ',
      icon: 'layers',
      rawValue: path.completedLessonsCount,
      target: 5,
      unit: 'bài',
    }),
    makeBadge({
      id: 'grammar-b-10',
      category: 'mastery',
      title: 'Sắc thái giao tiếp',
      description: 'Nắm vững 10 mục sắc thái & khẩu ngữ (Phần B)',
      icon: 'message',
      rawValue: masteredB,
      target: 10,
      unit: 'mục B',
    }),
    makeBadge({
      id: 'contrast-10',
      category: 'mastery',
      title: 'Tinh thông đối chiếu',
      description: 'Nắm vững 10 nhóm đối chiếu dễ nhầm (Phần C)',
      icon: 'scale',
      rawValue: masteredC,
      target: 10,
      unit: 'nhóm C',
    }),
    makeBadge({
      id: 'contrast-all',
      category: 'mastery',
      title: 'Bậc thầy đối chiếu',
      description: 'Nắm trọn toàn bộ 30 nhóm đối chiếu (Phần C)',
      icon: 'shield',
      rawValue: masteredC,
      target: 30,
      unit: 'nhóm C',
    }),
    makeBadge({
      id: 'hard-10',
      category: 'mastery',
      title: 'Vượt mục khó ★★★',
      description: 'Nắm vững 10 mục ngữ pháp độ khó ★★★ trong Phần A',
      icon: 'star',
      rawValue: hardMasteredCount,
      target: 10,
      unit: 'mục',
    }),

    // Consistency & Focus (6)
    makeBadge({
      id: 'streak-3',
      category: 'consistency',
      title: 'Nhịp học 3 ngày',
      description: 'Duy trì hoàn thành ngữ pháp 3 ngày liên tiếp',
      icon: 'flame',
      rawValue: bestStreak,
      target: 3,
      unit: 'ngày',
    }),
    makeBadge({
      id: 'streak-10',
      category: 'consistency',
      title: 'Chuỗi 10 ngày liên tiếp',
      description: 'Duy trì hoàn thành ngữ pháp 10 ngày liền',
      icon: 'flame',
      rawValue: bestStreak,
      target: 10,
      unit: 'ngày',
    }),
    makeBadge({
      id: 'streak-30',
      category: 'consistency',
      title: 'Kỷ luật 30 ngày',
      description: 'Giữ vững chuỗi hoàn thành suốt 30 ngày liên tiếp',
      icon: 'flame',
      rawValue: bestStreak,
      target: 30,
      unit: 'ngày',
    }),
    makeBadge({
      id: 'focus-1',
      category: 'consistency',
      title: 'Phiên tập trung đầu tiên',
      description: 'Hoàn thành 1 phiên ôn tập Pomodoro 25 phút',
      icon: 'timer',
      rawValue: focus.totalSessions,
      target: 1,
      unit: 'phiên',
    }),
    makeBadge({
      id: 'focus-5',
      category: 'consistency',
      title: '5 phiên tập trung',
      description: 'Hoàn thành 5 phiên ôn tập Pomodoro 25 phút',
      icon: 'timer',
      rawValue: focus.totalSessions,
      target: 5,
      unit: 'phiên',
    }),
    makeBadge({
      id: 'focus-15',
      category: 'consistency',
      title: '15 phiên tập trung',
      description: 'Hoàn thành 15 phiên Pomodoro (~6 giờ tập trung)',
      icon: 'timer',
      rawValue: focus.totalSessions,
      target: 15,
      unit: 'phiên',
    }),

    // Study Habits & Retention (3)
    makeBadge({
      id: 'daily-goal-hit',
      category: 'habits',
      title: 'Đạt mục tiêu ngày',
      description: 'Hoàn thành trọn vẹn mục tiêu ôn tập trong ngày ít nhất 1 lần',
      icon: 'target',
      rawValue: dailyGoalMetDays,
      target: 1,
      unit: 'ngày',
    }),
    makeBadge({
      id: 'srs-reviews-5',
      category: 'habits',
      title: 'Nhớ bền cùng SRS',
      description: 'Xác nhận ôn lại thành công 5 mục đến hạn SRS (mức ≥ 2)',
      icon: 'repeat',
      rawValue: srsReviewedCount,
      target: 5,
      unit: 'mục SRS',
    }),
    makeBadge({
      id: 'notes-5',
      category: 'habits',
      title: 'Sổ tay chủ động',
      description: 'Tự viết ghi chú cá nhân cho 5 mục ngữ pháp',
      icon: 'pen',
      rawValue: stats.totalWithNotes,
      target: 5,
      unit: 'ghi chú',
    }),
  ];

  const categories: AchievementCategoryMeta[] = CATEGORY_ORDER.map((categoryId) => {
    const groupItems = items.filter((item) => item.category === categoryId);
    return {
      id: categoryId,
      label: CATEGORY_LABELS[categoryId],
      unlocked: groupItems.filter((item) => item.unlocked).length,
      total: groupItems.length,
    };
  });

  const unlockedCount = items.filter((item) => item.unlocked).length;
  const totalCount = items.length;
  const percent = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  return {
    unlockedCount,
    totalCount,
    percent,
    items,
    categories,
  };
}

/**
 * Selects a balanced preview of achievements for the collapsed "Tất cả" grid:
 * 1) Unlocked milestones first,
 * 2) In-progress milestones sorted by highest completion %,
 * 3) Round-robin starter milestones across all 4 categories so fresh states stay varied.
 */
export function selectPreviewAchievements(
  items: AchievementBadge[],
  limit = 9
): AchievementBadge[] {
  if (items.length <= limit) return items;

  const picked: AchievementBadge[] = [];
  const pickedIds = new Set<string>();

  const pushIfSpace = (badge: AchievementBadge) => {
    if (picked.length >= limit || pickedIds.has(badge.id)) return;
    pickedIds.add(badge.id);
    picked.push(badge);
  };

  // 1. Unlocked milestones
  for (const badge of items) {
    if (badge.unlocked) pushIfSpace(badge);
  }

  // 2. Closest in-progress milestones (percent > 0)
  const inProgress = items
    .filter((b) => !b.unlocked && b.percent > 0 && !pickedIds.has(b.id))
    .sort((a, b) => b.percent - a.percent);
  for (const badge of inProgress) {
    pushIfSpace(badge);
  }

  // 3. Balanced round-robin across all 4 categories for remaining slots
  if (picked.length < limit) {
    const queues = CATEGORY_ORDER.map((cat) =>
      items.filter((b) => b.category === cat && !pickedIds.has(b.id))
    );
    let progressed = true;
    while (picked.length < limit && progressed) {
      progressed = false;
      for (const q of queues) {
        const next = q.shift();
        if (next) {
          pushIfSpace(next);
          progressed = true;
        }
      }
    }
  }

  return picked;
}

