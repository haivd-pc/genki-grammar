import { Award, Check, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataset } from '../data/grammarData';
import { useDialogScrollLock } from '../hooks/useDialogScrollLock';
import type { StudyStoreState } from '../types/grammar';
import {
  computeAchievements,
  type AchievementFilter,
} from '../utils/achievements';
import { AchievementBadgeTile } from './AchievementsCard';

interface AchievementsModalProps {
  open: boolean;
  studyState: StudyStoreState;
  onClose: () => void;
}

export function AchievementsModal({
  open,
  studyState,
  onClose,
}: AchievementsModalProps) {
  const [activeFilter, setActiveFilter] = useState<AchievementFilter>('all');
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);

  useDialogScrollLock(open, dialogRef);

  // Reset scroll to top when switching category filter or opening modal
  useEffect(() => {
    if (!open) return;
    if (bodyScrollRef.current) {
      bodyScrollRef.current.scrollTop = 0;
    }
  }, [open, activeFilter]);

  // Escape key closes modal cleanly
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const summary = useMemo(
    () => computeAchievements(studyState, dataset.grammarA),
    [studyState]
  );

  const filteredItems = useMemo(() => {
    if (activeFilter === 'all') return summary.items;
    if (activeFilter === 'unlocked') {
      return summary.items.filter((item) => item.unlocked);
    }
    return summary.items.filter((item) => item.category === activeFilter);
  }, [activeFilter, summary.items]);

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Danh sách thành tựu học tập"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[86vh] bg-surface paper-sheet border border-hairline-strong rounded-2xl overflow-hidden flex flex-col shadow-lg">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-hairline bg-paper/70 flex items-start sm:items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-0.5">
            <div className="inline-flex items-center gap-2">
              <Award className="w-4 h-4 text-indigo-ink shrink-0" aria-hidden="true" />
              <h2 className="font-serif text-lg font-semibold text-ink">
                Thành tựu học tập
              </h2>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              {summary.totalCount} cột mốc tự động mở khóa theo tiến độ GENKI I &amp; II, chuyên sâu, chuỗi ngày học và thói quen ôn tập.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2.5">
              <span className="text-xs text-ink-muted tabular-nums">
                <strong
                  className={`font-semibold ${
                    summary.unlockedCount > 0 ? 'text-sage-ink' : 'text-ink'
                  }`}
                >
                  {summary.unlockedCount}/{summary.totalCount}
                </strong>{' '}
                đạt
              </span>
              <div
                role="progressbar"
                aria-label="Tỷ lệ mở khóa thành tựu"
                aria-valuenow={summary.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-20 h-1.5 rounded-full bg-surface-muted overflow-hidden"
              >
                <div
                  className="h-full bg-sage-ink transition-all duration-300"
                  style={{ width: `${summary.percent}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng danh sách thành tựu"
              className="p-1.5 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="px-5 sm:px-6 py-3 border-b border-hairline bg-paper/40 shrink-0">
          <div
            role="group"
            aria-label="Lọc nhóm thành tựu"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              aria-pressed={activeFilter === 'all'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                activeFilter === 'all'
                  ? 'bg-indigo-ink text-surface border-indigo-ink'
                  : 'bg-surface text-ink-secondary border-hairline hover:border-hairline-strong hover:text-ink'
              }`}
            >
              <span>Tất cả</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  activeFilter === 'all' ? 'text-surface/85' : 'text-ink-subtle'
                }`}
              >
                {summary.totalCount}
              </span>
            </button>

            {summary.categories.map((cat) => {
              const isActive = activeFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveFilter(cat.id)}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-indigo-ink text-surface border-indigo-ink'
                      : 'bg-surface text-ink-secondary border-hairline hover:border-hairline-strong hover:text-ink'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isActive ? 'text-surface/85' : 'text-ink-subtle'
                    }`}
                  >
                    {cat.unlocked}/{cat.total}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setActiveFilter('unlocked')}
              aria-pressed={activeFilter === 'unlocked'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                activeFilter === 'unlocked'
                  ? 'bg-sage-ink text-surface border-sage-ink'
                  : 'bg-surface text-ink-secondary border-hairline hover:border-sage-border hover:text-sage-ink'
              }`}
            >
              <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Đã đạt</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  activeFilter === 'unlocked' ? 'text-surface/85' : 'text-ink-subtle'
                }`}
              >
                {summary.unlockedCount}
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Achievements Grid */}
        <div
          ref={bodyScrollRef}
          className="flex-1 overflow-y-auto calm-scroll overscroll-contain p-5 sm:p-6"
        >
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-hairline bg-paper px-5 py-10 text-center space-y-2.5">
              <p className="text-sm font-medium text-ink">
                Chưa có thành tựu nào được mở khóa
              </p>
              <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
                Đánh dấu “Đã nắm” mục ngữ pháp đầu tiên, hoàn thành phiên Pomodoro hoặc ghi chú cá nhân để mở khóa cột mốc đầu tiên của bạn.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-indigo-ink bg-surface border border-hairline-strong hover:border-indigo-ink/50 transition-colors cursor-pointer"
                >
                  Xem tất cả {summary.totalCount} thành tựu
                </button>
              </div>
            </div>
          ) : (
            <ul
              aria-label="Toàn bộ danh sách cột mốc thành tựu"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
            >
              {filteredItems.map((badge) => (
                <AchievementBadgeTile
                  key={badge.id}
                  badge={badge}
                  showCategoryLabel={activeFilter === 'all'}
                />
              ))}
            </ul>
          )}
        </div>

        {/* Quiet Modal Footer */}
        <div className="px-5 sm:px-6 py-2.5 border-t border-hairline bg-paper/60 flex items-center justify-between gap-2 text-xs text-ink-muted tabular-nums shrink-0">
          <span>
            Hiển thị {filteredItems.length}/{summary.totalCount} cột mốc
            <span className="sm:hidden"> · {summary.unlockedCount} đạt</span>
          </span>
          <span className="hidden sm:inline font-mono">Esc để đóng</span>
        </div>
      </div>
    </div>
  );
}
