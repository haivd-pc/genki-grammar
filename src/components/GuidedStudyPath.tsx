import {
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { useMemo } from 'react';
import { dataset } from '../data/grammarData';
import type { NavTarget, StudyStoreState } from '../types/grammar';
import { buildGuidedStudyPath } from '../utils/studyPath';

interface GuidedStudyPathProps {
  studyState: StudyStoreState;
  onNavigate: (target: NavTarget) => void;
}

export function GuidedStudyPath({
  studyState,
  onNavigate,
}: GuidedStudyPathProps) {
  const path = useMemo(
    () => buildGuidedStudyPath(studyState, dataset.grammarA),
    [studyState]
  );

  const paddedLesson = String(path.unlockedLesson).padStart(2, '0');
  const paddedNextLesson = path.nextLockedLesson
    ? String(path.nextLockedLesson).padStart(2, '0')
    : null;

  return (
    <section
      aria-label="Lộ trình học đề xuất"
      className="bg-surface paper-sheet border border-hairline rounded-2xl p-6 sm:p-7 space-y-5"
    >
      {/* Header Row: Unlocked Lesson & Current Progress */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2">
            <Compass className="w-4 h-4 text-indigo-ink shrink-0" aria-hidden="true" />
            <h2 className="font-serif text-lg font-semibold text-ink">
              Lộ trình học đề xuất
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-secondary">
            {path.allMastered ? (
              <>
                Bạn đã hoàn thành toàn bộ 23 bài Ngữ pháp A. Tiếp tục củng cố qua các nhóm đối chiếu C hoặc ôn lịch SRS.
              </>
            ) : (
              <>
                Đang mở tới{' '}
                <strong className="font-semibold text-ink">
                  Bài {paddedLesson} ({path.unlockedBook})
                </strong>
                {' · '}
                {paddedNextLesson
                  ? `Còn ${path.currentLessonRemaining}/${path.currentLessonTotal} mục để mở khóa Bài ${paddedNextLesson}.`
                  : `Còn ${path.currentLessonRemaining}/${path.currentLessonTotal} mục để hoàn tất GENKI II.`}
              </>
            )}
          </p>
        </div>

        {/* Right: Current Unlocked Lesson Meter */}
        <div className="flex items-center gap-3.5 shrink-0">
          <div className="space-y-1 min-w-[140px]">
            <div className="flex items-baseline justify-between text-xs tabular-nums">
              <span className="font-medium text-ink">Bài {paddedLesson}</span>
              <span className="text-ink-muted">
                {path.currentLessonMastered}/{path.currentLessonTotal} đã nắm
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={`Tiến độ Bài ${paddedLesson}`}
              aria-valuenow={path.currentLessonPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden"
            >
              <div
                className={`h-full transition-all duration-300 ${
                  path.currentLessonPercent === 100 ? 'bg-sage-ink' : 'bg-indigo-ink'
                }`}
                style={{ width: `${path.currentLessonPercent}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onNavigate({ tab: 'grammarA', lessonFilter: path.unlockedLesson })
            }
            className="text-xs font-medium text-indigo-ink hover:underline whitespace-nowrap cursor-pointer"
          >
            Xem Bài {paddedLesson} →
          </button>
        </div>
      </div>

      {/* 3 Suggested Next Grammar Items */}
      {path.steps.length > 0 ? (
        <ol
          aria-label="3 mục ngữ pháp tiếp theo nên học"
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          {path.steps.map((step) => {
            const isPrimary = step.stepNumber === 1;
            const isSrs = step.reason === 'srs_due';
            const isReview = step.reason === 'in_review';
            const stepLessonPad = String(step.item.lesson).padStart(2, '0');

            return (
              <li
                key={step.item.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                  isPrimary
                    ? 'bg-indigo-tint/35 border-indigo-border hover:border-indigo-ink/60'
                    : 'bg-paper border-hairline hover:border-hairline-strong'
                }`}
              >
                <div className="space-y-2">
                  {/* Step Number + Structured Flow Reason */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        isPrimary ? 'text-indigo-ink' : 'text-ink-muted'
                      }`}
                    >
                      Bước 0{step.stepNumber}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                        isSrs
                          ? 'text-ochre-ink'
                          : isReview
                            ? 'text-indigo-ink'
                            : step.isPreview
                              ? 'text-ink-subtle'
                              : 'text-ink-muted'
                      }`}
                    >
                      {isSrs && <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />}
                      {step.isPreview && <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />}
                      <span>{step.reasonLabel}</span>
                    </span>
                  </div>

                  {/* Grammar Item Identity */}
                  <div className="space-y-1">
                    <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                      {step.item.id} · Bài {stepLessonPad} §{step.item.sectionNum} · Mức{' '}
                      {step.item.difficulty}/3
                    </p>
                    <h3 className="font-jp text-base font-semibold text-ink leading-snug">
                      {step.item.title}
                    </h3>
                  </div>

                  {/* Concise Meaning Preview */}
                  <p className="text-xs text-ink-secondary leading-relaxed line-clamp-2">
                    {step.item.functionAndNuance}
                  </p>
                </div>

                {/* Card Footer CTA */}
                <div className="pt-2.5 border-t border-hairline flex items-center justify-between gap-2">
                  <span className="text-[11px] text-ink-subtle truncate">
                    {step.item.kind}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ tab: 'grammarA', itemId: step.item.id })
                    }
                    className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      isPrimary
                        ? 'text-indigo-ink hover:text-indigo-ink-hover hover:underline'
                        : 'text-ink hover:text-indigo-ink hover:underline'
                    }`}
                  >
                    <span>
                      {isPrimary
                        ? isSrs
                          ? 'Ôn lại ngay'
                          : isReview
                            ? 'Ôn tiếp ngay'
                            : 'Học ngay'
                        : 'Mở mục này'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="rounded-xl bg-sage-tint border border-sage-border px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-sage-ink shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <p className="text-sm text-ink leading-snug">
              <strong className="font-semibold text-sage-ink">
                Đã hoàn tất toàn bộ 137 mục Ngữ pháp A!
              </strong>{' '}
              <span className="text-ink-secondary">
                Chuyển sang 30 nhóm đối chiếu C để rà soát các mẫu dễ nhầm.
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ tab: 'contrastC', itemId: 'C01' })}
            className="text-xs font-medium text-sage-ink hover:underline whitespace-nowrap cursor-pointer self-start sm:self-center"
          >
            Mở Đối chiếu C →
          </button>
        </div>
      )}

      {/* Structured Lesson Unlock Progression Ribbon */}
      <div className="pt-2 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="list"
          aria-label="Trạng thái mở khóa các bài học quanh mốc hiện tại"
          className="flex flex-wrap items-center gap-2 text-xs"
        >
          {path.neighborLessons.map((les) => {
            const label = `Bài ${String(les.lesson).padStart(2, '0')}`;
            return (
              <button
                key={les.lesson}
                type="button"
                role="listitem"
                onClick={() =>
                  onNavigate({ tab: 'grammarA', lessonFilter: les.lesson })
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors tabular-nums cursor-pointer ${
                  les.isCurrent
                    ? 'bg-indigo-tint text-indigo-ink border-indigo-border font-medium'
                    : les.isComplete
                      ? 'bg-sage-tint text-sage-ink border-sage-border'
                      : les.isUnlocked
                        ? 'bg-paper text-ink-secondary border-hairline hover:border-hairline-strong'
                        : 'bg-paper/60 text-ink-subtle border-hairline hover:text-ink-muted'
                }`}
              >
                {les.isComplete ? (
                  <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                ) : !les.isUnlocked ? (
                  <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                ) : null}
                <span>{label}</span>
                <span className="text-[11px] opacity-80">
                  {les.mastered}/{les.total}
                </span>
              </button>
            );
          })}
        </div>

        <span className="text-xs text-ink-muted tabular-nums">
          Hoàn tất{' '}
          <strong className="font-medium text-ink">
            {path.completedLessonsCount}/{path.totalLessonsCount} bài
          </strong>{' '}
          GENKI I &amp; II
        </span>
      </div>
    </section>
  );
}
