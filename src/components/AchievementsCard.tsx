import {
  ArrowUpRight,
  Award,
  BookOpenCheck,
  Check,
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
import { useMemo } from 'react';
import { dataset } from '../data/grammarData';
import type { StudyStoreState } from '../types/grammar';
import {
  computeAchievements,
  selectPreviewAchievements,
  type AchievementBadge,
  type AchievementIconKey,
} from '../utils/achievements';

export function AchievementBadgeIcon({ icon }: { icon: AchievementIconKey }) {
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

export function AchievementBadgeTile({
  badge,
  compact = false,
  showCategoryLabel = false,
}: {
  badge: AchievementBadge;
  compact?: boolean;
  showCategoryLabel?: boolean;
}) {
  return (
    <li
      className={`rounded-xl border transition-colors ${
        compact ? 'p-3.5 space-y-2' : 'p-4 flex flex-col justify-between gap-3'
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
          <AchievementBadgeIcon icon={badge.icon} />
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
          <p
            className={`text-xs text-ink-muted leading-relaxed ${
              compact ? 'line-clamp-1' : ''
            }`}
          >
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
            {showCategoryLabel ? `${badge.categoryLabel} · ` : ''}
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
  );
}

interface AchievementsCardProps {
  studyState: StudyStoreState;
  onOpenAll: () => void;
}

const COMPACT_PREVIEW_LIMIT = 3;

export function AchievementsCard({
  studyState,
  onOpenAll,
}: AchievementsCardProps) {
  const summary = useMemo(
    () => computeAchievements(studyState, dataset.grammarA),
    [studyState]
  );

  const previewItems = useMemo(
    () => selectPreviewAchievements(summary.items, COMPACT_PREVIEW_LIMIT),
    [summary.items]
  );

  const hiddenCount = Math.max(0, summary.totalCount - previewItems.length);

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
              3 cột mốc nổi bật gần nhất trong {summary.totalCount} thành tựu.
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

        {/* Compact 3-Milestone Preview List */}
        <ul aria-label="Danh sách cột mốc thành tựu" className="space-y-2.5">
          {previewItems.map((badge) => (
            <AchievementBadgeTile key={badge.id} badge={badge} compact />
          ))}
        </ul>
      </div>

      {/* Open Full Achievements Dialog Trigger */}
      <div className="pt-1 flex justify-center">
        <button
          type="button"
          onClick={onOpenAll}
          aria-haspopup="dialog"
          className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto px-4 py-2 rounded-xl border border-hairline-strong bg-paper hover:bg-surface-muted text-xs font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer"
        >
          <span>
            Xem tất cả {summary.totalCount} thành tựu (còn {hiddenCount} cột mốc)
          </span>
          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
