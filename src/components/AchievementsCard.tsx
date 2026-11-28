import {
  Award,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  Flame,
  GraduationCap,
  Layers,
  Lock,
  MessageSquareText,
  PenLine,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Timer,
  Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataset } from '../data/grammarData';
import type { StudyStoreState } from '../types/grammar';
import {
  computeAchievements,
  selectPreviewAchievements,
  type AchievementFilter,
  type AchievementIconKey,
} from '../utils/achievements';

interface AchievementsCardProps {
  studyState: StudyStoreState;
  compact?: boolean;
  expanded?: boolean;
  onToggleExpanded?: () => void;
}

const COMPACT_PREVIEW_LIMIT = 3;
const FULL_PREVIEW_LIMIT = 9;

function BadgeIcon({ icon }: { icon: AchievementIconKey }) {
  switch (icon) {
    case 'sparkles':
      return <Sparkles className="w-4 h-4" aria-hidden="true" />;
    case 'compass':
      return <Compass className="w-4 h-4" aria-hidden="true" />;
    case 'award':
      return <Award className="w-4 h-4" aria-hidden="true" />;
    case 'trophy':
      return <Trophy className="w-4 h-4" aria-hidden="true" />;
    case 'graduation':
      return <GraduationCap className="w-4 h-4" aria-hidden="true" />;
    case 'crown':
      return <Crown className="w-4 h-4" aria-hidden="true" />;
    case 'book':
      return <BookOpenCheck className="w-4 h-4" aria-hidden="true" />;
    case 'layers':
      return <Layers className="w-4 h-4" aria-hidden="true" />;
    case 'message':
      return <MessageSquareText className="w-4 h-4" aria-hidden="true" />;
    case 'scale':
      return <Scale className="w-4 h-4" aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck className="w-4 h-4" aria-hidden="true" />;
    case 'star':
      return <Star className="w-4 h-4" aria-hidden="true" />;
    case 'flame':
      return <Flame className="w-4 h-4" aria-hidden="true" />;
    case 'timer':
      return <Timer className="w-4 h-4" aria-hidden="true" />;
    case 'target':
      return <Target className="w-4 h-4" aria-hidden="true" />;
    case 'repeat':
      return <RefreshCw className="w-4 h-4" aria-hidden="true" />;
    case 'pen':
      return <PenLine className="w-4 h-4" aria-hidden="true" />;
  }
}

export function AchievementsCard({
  studyState,
  compact = false,
  expanded,
  onToggleExpanded,
}: AchievementsCardProps) {
  const [activeFilter, setActiveFilter] = useState<AchievementFilter>('all');
  const [internalExpanded, setInternalExpanded] = useState(false);

  const isExpanded = expanded ?? internalExpanded;
  const toggleExpanded = () => {
    if (onToggleExpanded) {
      onToggleExpanded();
    } else {
      setInternalExpanded((prev) => !prev);
    }
  };

  const isCompactView = compact && !isExpanded;
  const previewLimit = isCompactView ? COMPACT_PREVIEW_LIMIT : FULL_PREVIEW_LIMIT;

  const summary = useMemo(
    () => computeAchievements(studyState, dataset.grammarA),
    [studyState]
  );

  const filteredItems = useMemo(() => {
    if (isCompactView) {
      return selectPreviewAchievements(summary.items, COMPACT_PREVIEW_LIMIT);
    }
    if (activeFilter === 'all') {
      return isExpanded
        ? summary.items
        : selectPreviewAchievements(summary.items, previewLimit);
    }
    if (activeFilter === 'unlocked') {
      return summary.items.filter((item) => item.unlocked);
    }
    return summary.items.filter((item) => item.category === activeFilter);
  }, [activeFilter, isCompactView, isExpanded, previewLimit, summary.items]);

  const hiddenCount =
    (isCompactView || (activeFilter === 'all' && !isExpanded))
      ? Math.max(0, summary.totalCount - filteredItems.length)
      : 0;

  return (
    <section
      aria-label="Thành tựu học tập"
      className="bg-surface paper-sheet border border-hairline rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-4 h-full"
    >
      <div className="space-y-4">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2">
              <Award className="w-4 h-4 text-indigo-ink shrink-0" aria-hidden="true" />
              <h2 className="font-serif text-lg font-semibold text-ink">
                Thành tựu học tập
              </h2>
            </div>
            <p className="text-xs text-ink-secondary">
              {isCompactView
                ? `3 cột mốc nổi bật gần nhất trong ${summary.totalCount} thành tựu.`
                : `${summary.totalCount} cột mốc tự động mở khóa theo tiến độ GENKI I & II, chuyên sâu, chuỗi ngày học và thói quen ôn tập.`}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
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
              className="w-16 h-1.5 rounded-full bg-surface-muted overflow-hidden"
            >
              <div
                className="h-full bg-sage-ink transition-all duration-300"
                style={{ width: `${summary.percent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Category Filter Bar (shown in expanded / full view) */}
        {!isCompactView && (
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
                  : 'bg-paper text-ink-secondary border-hairline hover:border-hairline-strong hover:text-ink'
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
                      : 'bg-paper text-ink-secondary border-hairline hover:border-hairline-strong hover:text-ink'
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
                  : 'bg-paper text-ink-secondary border-hairline hover:border-sage-border hover:text-sage-ink'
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
        )}

        {/* Milestone Badges Grid or Empty State */}
        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-hairline bg-paper px-5 py-7 text-center space-y-2.5">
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-ink bg-surface border border-hairline-strong hover:border-indigo-ink/50 transition-colors cursor-pointer"
              >
                Xem tất cả {summary.totalCount} thành tựu
              </button>
            </div>
          </div>
        ) : (
          <ul
            aria-label="Danh sách cột mốc thành tựu"
            className={
              isCompactView
                ? 'space-y-2.5'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5'
            }
          >
            {filteredItems.map((badge) => (
              <li
                key={badge.id}
                className={`rounded-xl border transition-colors ${
                  isCompactView ? 'p-3.5 space-y-2' : 'p-4 flex flex-col justify-between gap-3'
                } ${
                  badge.unlocked
                    ? 'bg-sage-tint/55 border-sage-border'
                    : 'bg-paper border-hairline'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                      badge.unlocked
                        ? 'bg-surface border-sage-border text-sage-ink'
                        : 'bg-surface-muted border-hairline text-ink-muted'
                    }`}
                  >
                    <BadgeIcon icon={badge.icon} />
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3
                        className={`text-sm font-semibold leading-snug truncate ${
                          badge.unlocked ? 'text-ink' : 'text-ink-secondary'
                        }`}
                      >
                        {badge.title}
                      </h3>
                      {badge.unlocked ? (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-sage-ink shrink-0">
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Đã đạt</span>
                        </span>
                      ) : (
                        <Lock
                          className="w-3 h-3 text-ink-subtle shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="text-xs text-ink-muted leading-relaxed line-clamp-1">
                      {badge.description}
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                    <span
                      className={
                        badge.unlocked ? 'text-sage-ink font-medium' : 'text-ink-muted'
                      }
                    >
                      {badge.current}/{badge.target} {badge.unit}
                    </span>
                    <span className="font-mono text-ink-subtle">
                      {activeFilter === 'all' && !isCompactView
                        ? `${badge.categoryLabel} · `
                        : ''}
                      {badge.percent}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        badge.unlocked ? 'bg-sage-ink' : 'bg-indigo-ink/75'
                      }`}
                      style={{ width: `${badge.percent}%` }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Expand / Collapse Footer */}
      {(isCompactView || (activeFilter === 'all' && summary.totalCount > previewLimit) || (compact && isExpanded)) && (
        <div className="pt-1 flex justify-center">
          <button
            type="button"
            onClick={toggleExpanded}
            aria-expanded={isExpanded}
            className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto px-4 py-2 rounded-xl border border-hairline-strong bg-paper hover:bg-surface-muted text-xs font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Thu gọn thành tựu</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Xem tất cả {summary.totalCount} thành tựu (còn {hiddenCount} cột mốc)
                </span>
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}

