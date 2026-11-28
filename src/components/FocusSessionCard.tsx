import {
  ArrowRight,
  CheckCircle2,
  Coffee,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';
import { useMemo } from 'react';
import { aById, dataset } from '../data/grammarData';
import type { NavTarget, StudyStoreState } from '../types/grammar';
import { getDueSrsRecords } from '../utils/bookmarks';
import {
  computeFocusStats,
  formatCountdown,
  formatFocusDurationVi,
  getModeDurationMs,
  type FocusTimerMode,
  type FocusTimerStatus,
} from '../utils/focusTimer';

export interface FocusSessionController {
  mode: FocusTimerMode;
  status: FocusTimerStatus;
  remainingMs: number;
  unflushedFocusSeconds: number;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSelectMode: (mode: FocusTimerMode) => void;
}

interface FocusSessionCardProps {
  studyState: StudyStoreState;
  timer: FocusSessionController;
  onNavigate: (target: NavTarget) => void;
}

const RING_RADIUS = 38;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function FocusSessionCard({
  studyState,
  timer,
  onNavigate,
}: FocusSessionCardProps) {
  const { mode, status, remainingMs, unflushedFocusSeconds } = timer;

  const stats = useMemo(
    () => computeFocusStats(studyState.focusHistory),
    [studyState.focusHistory]
  );

  const dueSrs = useMemo(() => getDueSrsRecords(studyState), [studyState]);

  const nextStudyTarget = useMemo(() => {
    if (dueSrs.length > 0) {
      const first = dueSrs[0].record;
      const tab =
        first.section === 'A'
          ? 'grammarA'
          : first.section === 'B'
            ? 'grammarB'
            : 'contrastC';
      return {
        label: `Ôn mục đến hạn SRS (${dueSrs.length})`,
        target: { tab, itemId: first.id } as NavTarget,
      };
    }
    const firstReview = dataset.grammarA.find(
      (item) => studyState.records[item.id]?.status === 'review'
    );
    const firstUnmastered = dataset.grammarA.find(
      (item) => studyState.records[item.id]?.status !== 'mastered'
    );
    const picked = firstReview ?? firstUnmastered ?? aById.get('A-L01-01');
    return {
      label: picked ? `Mở ${picked.id} để ôn` : 'Mở Ngữ pháp A để ôn',
      target: { tab: 'grammarA', itemId: picked?.id ?? 'A-L01-01' } as NavTarget,
    };
  }, [dueSrs, studyState.records]);

  const totalDurationMs = getModeDurationMs(mode);
  const elapsedFraction = Math.min(
    1,
    Math.max(0, (totalDurationMs - remainingMs) / totalDurationMs)
  );
  const progressDash = elapsedFraction * RING_CIRCUMFERENCE;
  const formattedTime = formatCountdown(remainingMs);

  // Include live unflushed focus seconds so tracked time updates seamlessly while studying
  const liveBonusSeconds = mode === 'focus' ? Math.max(0, unflushedFocusSeconds) : 0;
  const displayTodaySeconds = stats.todaySeconds + liveBonusSeconds;
  const displayWeekSeconds = stats.weekSeconds + liveBonusSeconds;
  const displayTotalSeconds = stats.totalSeconds + liveBonusSeconds;

  const ringSubtitle =
    status === 'running'
      ? mode === 'focus'
        ? 'đang học'
        : 'đang nghỉ'
      : status === 'paused'
        ? 'tạm dừng'
        : status === 'completed'
          ? 'hoàn tất'
          : mode === 'focus'
            ? 'pomodoro'
            : 'nghỉ ngắn';

  const statusDescription =
    status === 'running'
      ? mode === 'focus'
        ? 'Đang ghi nhận thời gian ôn ngữ pháp — đồng hồ vẫn tiếp tục chạy khi bạn mở các mục bài học.'
        : 'Thư giãn mắt trong 5 phút trước khi bước vào khối ôn tập ngữ pháp tiếp theo.'
      : status === 'paused'
        ? 'Phiên học đang tạm dừng — phần thời gian tập trung vừa qua đã được lưu.'
        : status === 'completed'
          ? mode === 'focus'
            ? 'Bạn vừa hoàn tất trọn vẹn một phiên tập trung 25 phút.'
            : 'Đã hết giờ nghỉ ngắn — sẵn sàng quay lại ôn ngữ pháp.'
          : mode === 'focus'
            ? 'Khối học 25 phút theo phương pháp Pomodoro giúp duy trì tập trung và theo dõi thời gian ôn ngữ pháp.'
            : 'Nghỉ ngắn 5 phút giữa các phiên tập trung để tránh mỏi mắt khi đọc dài.';

  return (
    <section
      aria-label="Phiên tập trung Pomodoro"
      className="bg-surface paper-sheet border border-hairline rounded-2xl p-6 sm:p-7 space-y-5"
    >
      {/* Completion Banner */}
      {status === 'completed' && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-sage-tint border border-sage-border"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <CheckCircle2
              className="w-5 h-5 text-sage-ink shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <p className="text-sm text-ink leading-snug">
              {mode === 'focus' ? (
                <>
                  <strong className="font-semibold text-sage-ink">
                    Hoàn thành phiên tập trung 25 phút!
                  </strong>{' '}
                  <span className="text-ink-secondary">
                    Thời gian ôn tập đã được cộng vào thống kê hôm nay.
                  </span>
                </>
              ) : (
                <>
                  <strong className="font-semibold text-sage-ink">
                    Hết giờ nghỉ ngắn 5 phút!
                  </strong>{' '}
                  <span className="text-ink-secondary">
                    Bắt đầu phiên tập trung 25 phút tiếp theo bất cứ lúc nào.
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => timer.onSelectMode(mode === 'focus' ? 'break' : 'focus')}
            className="text-xs font-medium text-sage-ink hover:underline whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
          >
            {mode === 'focus' ? 'Chuyển sang nghỉ 5 phút →' : 'Quay lại phiên 25 phút →'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left: Countdown Ring, Mode Switcher & Timer Controls */}
        <div className="lg:col-span-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div
            className="relative w-[96px] h-[96px] shrink-0"
            role="timer"
            aria-label={`Đồng hồ phiên tập trung: ${formattedTime}`}
          >
            <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="48"
                cy="48"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--color-surface-muted)"
                strokeWidth="6.5"
              />
              {elapsedFraction > 0 && (
                <circle
                  cx="48"
                  cy="48"
                  r={RING_RADIUS}
                  fill="none"
                  stroke={
                    mode === 'break' || status === 'completed'
                      ? 'var(--color-sage-ink)'
                      : 'var(--color-indigo-ink)'
                  }
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={`${progressDash} ${RING_CIRCUMFERENCE}`}
                  className="transition-[stroke-dasharray] duration-300"
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-[19px] font-semibold text-ink tabular-nums leading-none tracking-tight">
                {formattedTime}
              </span>
              <span className="text-[11px] text-ink-muted mt-1">{ringSubtitle}</span>
            </div>
          </div>

          <div className="space-y-2.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2">
                <Timer
                  className={`w-4 h-4 shrink-0 ${
                    mode === 'break' ? 'text-sage-ink' : 'text-indigo-ink'
                  }`}
                  aria-hidden="true"
                />
                <h2 className="font-serif text-lg font-semibold text-ink">
                  Phiên tập trung
                </h2>
              </div>

              <div
                role="group"
                aria-label="Chế độ đồng hồ Pomodoro"
                className="inline-flex items-center p-0.5 bg-surface-muted border border-hairline rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => timer.onSelectMode('focus')}
                  aria-pressed={mode === 'focus'}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'focus'
                      ? 'bg-surface text-indigo-ink border border-hairline-strong'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Tập trung 25p
                </button>
                <button
                  type="button"
                  onClick={() => timer.onSelectMode('break')}
                  aria-pressed={mode === 'break'}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'break'
                      ? 'bg-surface text-sage-ink border border-hairline-strong'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Coffee className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Nghỉ 5p</span>
                </button>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
              {statusDescription}
            </p>

            <div className="pt-0.5 flex flex-wrap items-center gap-2">
              {status === 'running' ? (
                <button
                  type="button"
                  onClick={timer.onPause}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-surface bg-indigo-ink hover:bg-indigo-ink-hover rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Tạm dừng</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={timer.onStart}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-surface rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'break'
                      ? 'bg-sage-ink hover:bg-sage-ink/90'
                      : 'bg-indigo-ink hover:bg-indigo-ink-hover'
                  }`}
                >
                  <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {status === 'paused'
                      ? 'Tiếp tục'
                      : mode === 'focus'
                        ? 'Bắt đầu phiên 25 phút'
                        : 'Bắt đầu nghỉ 5 phút'}
                  </span>
                </button>
              )}

              {status !== 'idle' && (
                <button
                  type="button"
                  onClick={timer.onReset}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-ink-secondary bg-paper border border-hairline-strong rounded-lg hover:border-indigo-ink/50 hover:text-ink transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Đặt lại</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Tracked Grammar Review Time Stats */}
        <div className="lg:col-span-6 lg:pl-6 lg:border-l lg:border-hairline space-y-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-ink">
              Thời gian ôn ngữ pháp đã ghi nhận
            </span>
            {status === 'running' && mode === 'focus' && (
              <span className="text-xs font-medium text-indigo-ink tabular-nums">
                Đang tính giờ
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="bg-paper border border-hairline rounded-xl px-3 py-2.5 space-y-0.5">
              <p className="text-[11px] text-ink-muted">Hôm nay</p>
              <p className="font-serif text-base sm:text-lg font-semibold text-indigo-ink tabular-nums leading-snug">
                {formatFocusDurationVi(displayTodaySeconds)}
              </p>
              <p className="text-[11px] text-ink-subtle tabular-nums">
                {stats.todaySessions} phiên xong
              </p>
            </div>

            <div className="bg-paper border border-hairline rounded-xl px-3 py-2.5 space-y-0.5">
              <p className="text-[11px] text-ink-muted">7 ngày qua</p>
              <p className="font-serif text-base sm:text-lg font-semibold text-ink tabular-nums leading-snug">
                {formatFocusDurationVi(displayWeekSeconds)}
              </p>
              <p className="text-[11px] text-ink-subtle tabular-nums">
                {stats.weekSessions} phiên xong
              </p>
            </div>

            <div className="bg-paper border border-hairline rounded-xl px-3 py-2.5 space-y-0.5">
              <p className="text-[11px] text-ink-muted">Tổng cộng</p>
              <p className="font-serif text-base sm:text-lg font-semibold text-ink tabular-nums leading-snug">
                {formatFocusDurationVi(displayTotalSeconds)}
              </p>
              <p className="text-[11px] text-ink-subtle tabular-nums">
                {stats.totalSessions} phiên xong
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
            <button
              type="button"
              onClick={() => onNavigate(nextStudyTarget.target)}
              className="inline-flex items-center gap-1 font-medium text-indigo-ink hover:underline cursor-pointer"
            >
              <span>{nextStudyTarget.label}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
            <span className="text-ink-subtle">
              Lưu tự động khi tạm dừng hoặc xong phiên
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
