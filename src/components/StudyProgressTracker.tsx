import {
  ArrowRight,
  Check,
  CheckCircle2,
  Flame,
  Minus,
  Plus,
  SlidersHorizontal,
  Target,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { aById, dataset } from '../data/grammarData';
import type { NavTarget, StudyStoreState } from '../types/grammar';
import {
  computeCompletionStreak,
  computeDailyGoalProgress,
  computeProgressSummary,
  computeStudyStats,
  MAX_DAILY_GOAL,
  MIN_DAILY_GOAL,
  type ProgressBucket,
} from '../utils/bookmarks';

interface StudyProgressTrackerProps {
  studyState: StudyStoreState;
  onNavigate: (target: NavTarget) => void;
  onChangeDailyGoal: (goal: number) => void;
}

const RING_RADIUS = 38;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const DAILY_GOAL_PRESETS = [2, 3, 5, 8, 10] as const;

function TrackRow({
  label,
  sublabel,
  bucket,
  onClick,
}: {
  label: string;
  sublabel: string;
  bucket: ProgressBucket;
  onClick: () => void;
}) {
  const masteredWidth = bucket.total > 0 ? (bucket.mastered / bucket.total) * 100 : 0;
  const reviewWidth = bucket.total > 0 ? (bucket.review / bucket.total) * 100 : 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left group space-y-1.5 py-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-ink/40 rounded-md"
    >
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="font-medium text-ink group-hover:text-indigo-ink transition-colors truncate">
            {label}
          </span>
          <span className="text-ink-subtle hidden sm:inline truncate">{sublabel}</span>
        </div>
        <div className="flex items-baseline gap-2 shrink-0 tabular-nums">
          <span className="text-ink-muted">
            {bucket.mastered}/{bucket.total}
            {bucket.review > 0 ? ` (+${bucket.review} ôn)` : ''}
          </span>
          <span className="font-mono font-medium text-indigo-ink w-9 text-right">
            {bucket.percent}%
          </span>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label={`Tiến độ ${label}`}
        aria-valuenow={bucket.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="w-full h-2 rounded-full bg-surface-muted overflow-hidden flex"
      >
        {masteredWidth > 0 && (
          <div
            className="h-full bg-indigo-ink transition-all duration-300"
            style={{ width: `${masteredWidth}%` }}
          />
        )}
        {reviewWidth > 0 && (
          <div
            className="h-full bg-indigo-border transition-all duration-300"
            style={{ width: `${reviewWidth}%` }}
          />
        )}
      </div>
    </button>
  );
}

export function StudyProgressTracker({
  studyState,
  onNavigate,
  onChangeDailyGoal,
}: StudyProgressTrackerProps) {
  const [editingGoal, setEditingGoal] = useState(false);

  const catalog = useMemo(() => {
    const aIds = dataset.grammarA.map((item) => item.id);
    const genkiIIds = dataset.grammarA
      .filter((item) => item.book === 'GENKI I')
      .map((item) => item.id);
    const genkiIIIds = dataset.grammarA
      .filter((item) => item.book === 'GENKI II')
      .map((item) => item.id);
    return {
      aIds,
      genkiIIds,
      genkiIIIds,
      totalB: dataset.grammarB.length,
      totalC: dataset.contrastC.length,
    };
  }, []);

  const progress = useMemo(
    () => computeProgressSummary(studyState, catalog),
    [studyState, catalog]
  );
  const daily = useMemo(() => computeDailyGoalProgress(studyState), [studyState]);
  const streak = useMemo(() => computeCompletionStreak(studyState), [studyState]);
  const stats = useMemo(() => computeStudyStats(studyState), [studyState]);

  const masteredFraction =
    progress.overall.total > 0 ? progress.overall.mastered / progress.overall.total : 0;
  const reviewFraction =
    progress.overall.total > 0 ? progress.overall.review / progress.overall.total : 0;

  const masteredDash = masteredFraction * RING_CIRCUMFERENCE;
  const combinedDash = Math.min(1, masteredFraction + reviewFraction) * RING_CIRCUMFERENCE;

  const suggestedItem = progress.nextSuggestedAId
    ? aById.get(progress.nextSuggestedAId)
    : null;
  const suggestedIsReview =
    progress.nextSuggestedAId !== null &&
    studyState.records[progress.nextSuggestedAId]?.status === 'review';

  return (
    <section
      aria-label="Tiến độ hoàn thành ngữ pháp"
      className="bg-surface paper-sheet border border-hairline rounded-2xl p-6 sm:p-7 space-y-6"
    >
      {/* Goal-Met Progress Notification Banner */}
      {daily.goalMet && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-sage-tint border border-sage-border"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <CheckCircle2
              className="w-5 h-5 text-sage-ink shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <div className="text-sm text-ink leading-snug">
              <strong className="font-semibold text-sage-ink">
                Hoàn thành mục tiêu hôm nay!
              </strong>{' '}
              <span className="text-ink-secondary tabular-nums">
                Bạn đã ôn {daily.reviewedToday}/{daily.goal} mục ngữ pháp trong ngày
                {daily.streakDays > 1 ? ` · Chuỗi ${daily.streakDays} ngày liên tiếp` : ''}.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEditingGoal((v) => !v)}
            className="text-xs font-medium text-sage-ink hover:underline whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
          >
            {editingGoal ? 'Đóng chỉnh mục tiêu' : 'Nâng mục tiêu'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left: Circular Progress Ring + Motivation Summary */}
        <div className="lg:col-span-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div
            className="relative w-[96px] h-[96px] shrink-0"
            role="progressbar"
            aria-label="Tỷ lệ hoàn thành toàn bộ ngữ pháp"
            aria-valuenow={progress.overall.percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90" aria-hidden="true">
              {/* Background Track */}
              <circle
                cx="48"
                cy="48"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--color-surface-muted)"
                strokeWidth="7"
              />
              {/* In-Review Segment (drawn behind mastered segment) */}
              {reviewFraction > 0 && (
                <circle
                  cx="48"
                  cy="48"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="var(--color-indigo-border)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={`${combinedDash} ${RING_CIRCUMFERENCE}`}
                  className="transition-all duration-300"
                />
              )}
              {/* Mastered Segment */}
              {masteredFraction > 0 && (
                <circle
                  cx="48"
                  cy="48"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="var(--color-indigo-ink)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={`${masteredDash} ${RING_CIRCUMFERENCE}`}
                  className="transition-all duration-300"
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-serif text-xl font-semibold text-ink tabular-nums leading-none">
                {progress.overall.percent}%
              </span>
              <span className="text-[11px] text-ink-muted mt-1">đã nắm</span>
            </div>
          </div>

          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Tiến độ học tập
              </h2>
              <span className="text-xs text-ink-muted tabular-nums">
                {progress.overall.mastered}/{progress.overall.total} mục đã nắm
                {progress.overall.review > 0 ? ` · ${progress.overall.review} đang ôn` : ''}
              </span>
            </div>

            <p className="text-sm text-ink-secondary leading-relaxed">
              {progress.motivationMessage}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              {suggestedItem && (
                <button
                  type="button"
                  onClick={() => onNavigate({ tab: 'grammarA', itemId: suggestedItem.id })}
                  className="inline-flex items-center gap-1 font-medium text-indigo-ink hover:underline cursor-pointer"
                >
                  <span>
                    {suggestedIsReview ? 'Ôn tiếp' : 'Học tiếp'}:{' '}
                    <span className="font-mono">{suggestedItem.id}</span> ({suggestedItem.title})
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate({ tab: 'bookmarks' })}
                className="text-ink-muted hover:text-indigo-ink hover:underline cursor-pointer tabular-nums"
              >
                Sổ dấu trang ({stats.totalBookmarked})
              </button>
            </div>
          </div>
        </div>

        {/* Right: Multi-track Breakdown by GENKI I, GENKI II, Part B, Part C */}
        <div className="lg:col-span-6 lg:pl-6 lg:border-l lg:border-hairline space-y-2.5">
          <TrackRow
            label="GENKI I"
            sublabel="Bài 01–12"
            bucket={progress.genkiI}
            onClick={() => onNavigate({ tab: 'grammarA', lessonFilter: 1 })}
          />
          <TrackRow
            label="GENKI II"
            sublabel="Bài 13–23"
            bucket={progress.genkiII}
            onClick={() => onNavigate({ tab: 'grammarA', lessonFilter: 13 })}
          />
          <TrackRow
            label="Bổ sung B"
            sublabel="Ghi chú E/U/C"
            bucket={progress.sectionB}
            onClick={() => onNavigate({ tab: 'grammarB' })}
          />
          <TrackRow
            label="Đối chiếu C"
            sublabel="30 nhóm dễ nhầm"
            bucket={progress.sectionC}
            onClick={() => onNavigate({ tab: 'contrastC', itemId: 'C01' })}
          />

          <div className="pt-1 flex items-center gap-4 text-[11px] text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-1.5 rounded-full bg-indigo-ink inline-block" aria-hidden="true" />
              Đã nắm
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-1.5 rounded-full bg-indigo-border inline-block" aria-hidden="true" />
              Đang ôn
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-1.5 rounded-full bg-surface-muted inline-block" aria-hidden="true" />
              Chưa đánh dấu
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Band: Daily Study Streak Counter (Left) + Daily Study Goal (Right) */}
      <div className="pt-5 border-t border-hairline grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Daily Study Streak Counter (updates on >= 1 topic marked completed) */}
        <div
          aria-label="Chuỗi ngày học liên tiếp"
          className="lg:col-span-6 space-y-3"
        >
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Flame
                className={`w-4 h-4 shrink-0 ${
                  streak.completedToday
                    ? 'text-sage-ink'
                    : streak.currentStreak > 0
                      ? 'text-indigo-ink'
                      : 'text-ink-subtle'
                }`}
                aria-hidden="true"
              />
              <span className="text-sm font-medium text-ink">Chuỗi ngày học</span>
              <span
                className={`font-serif text-lg font-semibold leading-none ${
                  streak.completedToday
                    ? 'text-sage-ink'
                    : streak.currentStreak > 0
                      ? 'text-indigo-ink'
                      : 'text-ink'
                }`}
              >
                <span className="tabular-nums">{streak.currentStreak}</span> ngày
              </span>
            </div>

            <span className="text-xs text-ink-muted tabular-nums shrink-0">
              Kỷ lục: <strong className="font-medium text-ink">{streak.longestStreak} ngày</strong>
            </span>
          </div>

          {/* 7-Day Completion Consistency Strip */}
          <div
            role="list"
            aria-label="Lịch sử hoàn thành ngữ pháp 7 ngày gần nhất"
            className="grid grid-cols-7 gap-1.5"
          >
            {streak.lastSevenDays.map((day) => {
              const labelText = day.isToday ? 'Nay' : day.dayLabel;
              const statusDesc = day.completed
                ? `${day.isToday ? 'Hôm nay' : day.dayLabel}: đã nắm ${day.count} mục`
                : `${day.isToday ? 'Hôm nay' : day.dayLabel}: chưa có mục nào hoàn thành`;
              return (
                <div
                  key={day.dateKey}
                  role="listitem"
                  aria-label={statusDesc}
                  title={statusDesc}
                  className="flex flex-col items-center gap-1"
                >
                  <div
                    className={`w-full h-7 rounded-md flex items-center justify-center transition-colors ${
                      day.completed
                        ? 'bg-sage-tint border border-sage-border text-sage-ink'
                        : day.isToday
                          ? 'bg-indigo-tint/50 border border-dashed border-indigo-ink/45 text-indigo-ink'
                          : 'bg-paper border border-hairline text-ink-subtle'
                    }`}
                  >
                    {day.completed ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          day.isToday ? 'bg-indigo-ink/50' : 'bg-hairline-strong'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span
                    className={`text-[11px] leading-none tabular-nums ${
                      day.isToday
                        ? day.completed
                          ? 'font-semibold text-sage-ink'
                          : 'font-semibold text-indigo-ink'
                        : 'text-ink-muted'
                    }`}
                  >
                    {labelText}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-ink-secondary leading-relaxed">
            {streak.encouragement}
          </p>
        </div>

        {/* Right: Daily Study Goal */}
        <div className="lg:col-span-6 lg:pl-6 lg:border-l lg:border-hairline space-y-3">
          <div className="flex items-center justify-between gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink min-w-0">
              <Target
                className={`w-4 h-4 shrink-0 ${daily.goalMet ? 'text-sage-ink' : 'text-indigo-ink'}`}
                aria-hidden="true"
              />
              <span className="truncate">Mục tiêu mỗi ngày</span>
            </span>

            <button
              type="button"
              onClick={() => setEditingGoal((v) => !v)}
              aria-expanded={editingGoal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-ink-secondary bg-paper border border-hairline-strong rounded-lg hover:border-indigo-ink/50 hover:text-indigo-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{editingGoal ? 'Xong' : `Đặt mục tiêu (${daily.goal}/ngày)`}</span>
            </button>
          </div>

          {/* Daily Progress Bar */}
          <div className="h-7 flex items-center gap-3">
            <div
              role="progressbar"
              aria-label="Tiến độ mục tiêu học tập hôm nay"
              aria-valuenow={daily.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="flex-1 h-2 rounded-full bg-surface-muted overflow-hidden"
            >
              <div
                className={`h-full transition-all duration-300 ${
                  daily.goalMet ? 'bg-sage-ink' : 'bg-indigo-ink'
                }`}
                style={{ width: `${daily.percent}%` }}
              />
            </div>
            <span
              className={`font-mono text-xs font-medium tabular-nums w-9 text-right ${
                daily.goalMet ? 'text-sage-ink' : 'text-indigo-ink'
              }`}
            >
              {daily.percent}%
            </span>
          </div>

          <p className="text-xs text-ink-secondary leading-relaxed tabular-nums">
            Hôm nay:{' '}
            <strong className={daily.goalMet ? 'text-sage-ink' : 'text-ink'}>
              {daily.reviewedToday}/{daily.goal} mục
            </strong>
            {daily.goalMet
              ? ' · Đã đạt mục tiêu trong ngày'
              : ` · Còn ${daily.remaining} mục để đạt mục tiêu hôm nay`}
          </p>

          {/* Inline Goal Picker Panel */}
          {editingGoal && (
            <div
              aria-label="Chỉnh số mục ngữ pháp mục tiêu mỗi ngày"
              className="pt-1.5 flex flex-wrap items-center justify-between gap-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-ink-muted mr-0.5">Chọn nhanh:</span>
                {DAILY_GOAL_PRESETS.map((preset) => {
                  const active = daily.goal === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onChangeDailyGoal(preset)}
                      aria-pressed={active}
                      className={`px-2 py-1 rounded-md font-medium tabular-nums border transition-colors cursor-pointer ${
                        active
                          ? 'bg-indigo-tint text-indigo-ink border-indigo-border'
                          : 'bg-paper text-ink-secondary border-hairline hover:border-hairline-strong hover:text-ink'
                      }`}
                    >
                      {preset} mục
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-1.5">
                <span className="text-ink-muted">Tùy chỉnh:</span>
                <button
                  type="button"
                  aria-label="Giảm mục tiêu mỗi ngày"
                  disabled={daily.goal <= MIN_DAILY_GOAL}
                  onClick={() => onChangeDailyGoal(daily.goal - 1)}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-hairline-strong bg-paper text-ink hover:border-indigo-ink/50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <span className="font-mono font-medium text-ink tabular-nums w-12 text-center">
                  {daily.goal}/ngày
                </span>
                <button
                  type="button"
                  aria-label="Tăng mục tiêu mỗi ngày"
                  disabled={daily.goal >= MAX_DAILY_GOAL}
                  onClick={() => onChangeDailyGoal(daily.goal + 1)}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-hairline-strong bg-paper text-ink hover:border-indigo-ink/50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
