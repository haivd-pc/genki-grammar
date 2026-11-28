import { ArrowRight, BookOpen, ChevronDown, ChevronUp, Layers, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { aByGroup, aByLesson, dataset } from '../data/grammarData';
import type { NavTarget, ReadingFontScale, StudyStoreState } from '../types/grammar';
import { computeStudyStats, getDueSrsRecords } from '../utils/bookmarks';
import { AchievementsCard } from './AchievementsCard';
import { DataTable } from './DataTable';
import type { FlashcardLaunchConfig } from './FlashcardModal';
import { FocusSessionCard, type FocusSessionController } from './FocusSessionCard';
import { GuidedStudyPath } from './GuidedStudyPath';
import { StudyProgressTracker } from './StudyProgressTracker';
import { WeeklyProgressChart } from './WeeklyProgressChart';

interface OverviewViewProps {
  studyState: StudyStoreState;
  fontScale: ReadingFontScale;
  focusTimer: FocusSessionController;
  onNavigate: (target: NavTarget) => void;
  onOpenSearch: () => void;
  onOpenFlashcards: (config: FlashcardLaunchConfig) => void;
  onChangeDailyGoal: (goal: number) => void;
}

export function OverviewView({
  studyState,
  fontScale,
  focusTimer,
  onNavigate,
  onOpenSearch,
  onOpenFlashcards,
  onChangeDailyGoal,
}: OverviewViewProps) {
  const [activeMorphId, setActiveMorphId] = useState(
    dataset.morphologySections[1]?.id ?? 'morph-4-2'
  );
  const [showFiveSentences, setShowFiveSentences] = useState(false);
  const [achievementsExpanded, setAchievementsExpanded] = useState(false);
  const [openRefPanels, setOpenRefPanels] = useState<{
    guide: boolean;
    updates: boolean;
    sources: boolean;
  }>({ guide: false, updates: false, sources: false });

  const stats = computeStudyStats(studyState);
  const dueSrsCount = useMemo(() => getDueSrsRecords(studyState).length, [studyState]);

  const activeMorph =
    dataset.morphologySections.find((m) => m.id === activeMorphId) ??
    dataset.morphologySections[0];

  const scaleClass =
    fontScale === 'sm'
      ? 'reading-scale-sm'
      : fontScale === 'lg'
        ? 'reading-scale-lg'
        : 'reading-scale-md';

  const toggleRefPanel = (key: 'guide' | 'updates' | 'sources') => {
    setOpenRefPanels((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
      {/* Editorial Hero Introduction (Floating Sakura-Washi Sheet) */}
      <section className="relative overflow-hidden bg-surface paper-sheet border border-hairline rounded-2xl px-6 py-8 sm:px-10 sm:py-10 lg:px-12 lg:py-11">
        {/* Subtle Japanese Aesthetic Backdrop: Soft Blush Halo & Minimalist Sakura Motif */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none hidden lg:block absolute inset-y-0 right-0 w-[380px]"
        >
          <svg
            viewBox="0 0 380 340"
            fill="none"
            className="w-full h-full"
            preserveAspectRatio="xMaxYMid slice"
          >
            <circle cx="290" cy="80" r="88" fill="#F8E7EA" opacity="0.72" />
            <circle cx="242" cy="186" r="76" fill="#C42B44" opacity="0.11" />
            <circle cx="242" cy="186" r="52" fill="#B3283F" opacity="0.14" />
            <circle
              cx="326"
              cy="280"
              r="58"
              stroke="#ECC7CE"
              strokeWidth="1.5"
              opacity="0.7"
            />
            <path
              d="M385 68C342 84 304 106 270 132C246 150 226 164 198 176"
              stroke="#4B343D"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.75"
            />
            <path
              d="M306 105C292 86 276 74 258 64"
              stroke="#4B343D"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.65"
            />
            <path
              d="M276 128C268 152 256 170 238 188"
              stroke="#4B343D"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.65"
            />
            <g fill="#F4B8C4" stroke="#B3283F" strokeOpacity="0.35" strokeWidth="0.8">
              <circle cx="322" cy="96" r="7" />
              <circle cx="332" cy="88" r="5" fill="#F9D2DA" />
              <circle cx="286" cy="80" r="6.5" />
              <circle cx="262" cy="66" r="5" fill="#F9D2DA" />
              <circle cx="272" cy="126" r="7.5" />
              <circle cx="252" cy="144" r="6" fill="#F9D2DA" />
              <circle cx="238" cy="186" r="5.5" />
              <circle cx="204" cy="174" r="6.5" />
              <circle cx="218" cy="162" r="4.5" fill="#F9D2DA" />
            </g>
            <ellipse
              cx="188"
              cy="218"
              rx="4.5"
              ry="2.3"
              transform="rotate(-24 188 218)"
              fill="#E89AA9"
              opacity="0.75"
            />
            <ellipse
              cx="222"
              cy="244"
              rx="4"
              ry="2"
              transform="rotate(18 222 244)"
              fill="#F1B7C2"
              opacity="0.8"
            />
            <ellipse
              cx="288"
              cy="212"
              rx="5"
              ry="2.4"
              transform="rotate(-38 288 212)"
              fill="#E89AA9"
              opacity="0.65"
            />
            <ellipse
              cx="315"
              cy="158"
              rx="3.8"
              ry="2"
              transform="rotate(30 315 158)"
              fill="#F1B7C2"
              opacity="0.8"
            />
          </svg>
        </div>

        <div className="relative z-10 max-w-[720px] space-y-5">
          <p className="text-xs font-mono text-indigo-ink/85 tracking-wide">
            GENKI I &amp; II · Third Edition · Bản biên soạn {dataset.meta.compiledDate}
          </p>
          <h1 className="font-serif text-3xl sm:text-[38px] font-semibold tracking-[-0.015em] leading-[1.22] hero-title-gradient">
            Bản đồ Ngữ pháp &amp; Tài&nbsp;liệu Đối&nbsp;chiếu GENKI&nbsp;I&nbsp;&amp;&nbsp;II
          </h1>
          <p className={`text-ink-secondary max-w-[650px] ${scaleClass}`}>
            {dataset.meta.goal}
          </p>

          {/* Primary Focal Actions */}
          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-surface bg-indigo-ink hover:bg-indigo-ink-hover rounded-lg shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tra cứu nhanh ngữ pháp</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenFlashcards({ mode: dueSrsCount > 0 ? 'due_srs' : 'smart' })
              }
              title={
                dueSrsCount > 0
                  ? `Có ${dueSrsCount} mục đến hạn ôn SRS`
                  : 'Mở phiên ôn thẻ Flashcard'
              }
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-ink bg-surface border border-hairline-strong hover:border-indigo-ink/50 hover:text-indigo-ink rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="relative inline-flex shrink-0" aria-hidden="true">
                <Layers className="w-4 h-4 text-indigo-ink/80" />
                {dueSrsCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-ochre-ink" />
                )}
              </span>
              <span>Ôn thẻ Flashcard</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ tab: 'grammarA', itemId: 'A-L01-01' })}
              className="inline-flex items-center gap-1.5 px-2.5 py-2.5 text-sm font-medium text-ink-secondary hover:text-indigo-ink transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Đọc từ Bài 1</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ tab: 'contrastC', itemId: 'C01' })}
              className="inline-flex items-center gap-1.5 px-2 py-2.5 text-sm font-medium text-ink-secondary hover:text-indigo-ink transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>30 nhóm C</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>

          {/* Quiet Inline Inventory & Personal Study Summary */}
          <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted tabular-nums">
            <span>137 mục ngữ pháp chính A (23 bài)</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span>{dataset.grammarB.length} hồ sơ bổ sung B</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span>30 nhóm đối chiếu C</span>
            {(stats.totalBookmarked > 0 || stats.totalMastered > 0) && (
              <>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate({ tab: 'bookmarks' })}
                  className="text-indigo-ink hover:underline cursor-pointer"
                >
                  Đã nắm {stats.masteredA}/137 A · {stats.totalBookmarked} dấu trang
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Study Desk: Compact 2-Column Dashboard Layout */}
      <div className="space-y-5">
        <StudyProgressTracker
          studyState={studyState}
          onNavigate={onNavigate}
          onChangeDailyGoal={onChangeDailyGoal}
        />

        {/* Row 1: Today's Action (Guided Path 7 cols) + Focus Session (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7">
            <GuidedStudyPath
              studyState={studyState}
              compact
              onNavigate={onNavigate}
              onOpenFlashcards={onOpenFlashcards}
            />
          </div>
          <div className="lg:col-span-5">
            <FocusSessionCard
              studyState={studyState}
              timer={focusTimer}
              compact
              onNavigate={onNavigate}
            />
          </div>
        </div>

        {/* Row 2: 7-Day Progress Chart (7 cols) + Compact 3-Milestone Achievements (5 cols, expands full-width) */}
        {achievementsExpanded ? (
          <div className="space-y-5">
            <WeeklyProgressChart
              studyState={studyState}
              onNavigate={onNavigate}
            />
            <AchievementsCard
              studyState={studyState}
              compact
              expanded
              onToggleExpanded={() => setAchievementsExpanded(false)}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-7">
              <WeeklyProgressChart
                studyState={studyState}
                onNavigate={onNavigate}
              />
            </div>
            <div className="lg:col-span-5">
              <AchievementsCard
                studyState={studyState}
                compact
                expanded={false}
                onToggleExpanded={() => setAchievementsExpanded(true)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Section 1: Lesson Index (L01-L23) — Promoted for Fast Study Entry */}
      <section className="space-y-5 pt-6 border-t border-hairline">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="font-serif text-xl font-semibold text-ink">
            1. Sổ tra theo 23 bài (GENKI I &amp; II)
          </h2>
          <p className="text-sm text-ink-secondary">
            Bấm trực tiếp vào bất kỳ bài học nào để mở danh sách mục ngữ pháp của bài đó.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {(['GENKI I', 'GENKI II'] as const).map((book) => {
            const lessons = dataset.lessonIndex.filter((l) => l.book === book);
            const totalItems = lessons.reduce((acc, l) => acc + l.count, 0);
            return (
              <div
                key={book}
                className="bg-surface border border-hairline rounded-xl p-5 space-y-3"
              >
                <div className="flex items-baseline justify-between pb-2 border-b border-hairline">
                  <h3 className="text-base font-semibold text-ink">{book}</h3>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {lessons.length} bài · {totalItems} mục A
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {lessons.map((row) => {
                    const lessonItems = aByLesson.get(row.lesson) ?? [];
                    const masteredCount = lessonItems.filter(
                      (item) => studyState.records[item.id]?.status === 'mastered'
                    ).length;
                    const lessonPct =
                      row.count > 0 ? Math.round((masteredCount / row.count) * 100) : 0;

                    return (
                      <button
                        key={row.lesson}
                        type="button"
                        onClick={() => onNavigate({ tab: 'grammarA', lessonFilter: row.lesson })}
                        className="p-2.5 text-left rounded-lg border border-hairline hover:border-indigo-ink/50 hover:bg-paper transition-colors cursor-pointer"
                      >
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                            Bài {String(row.lesson).padStart(2, '0')}
                          </span>
                          <span
                            className={`text-xs tabular-nums ${
                              masteredCount === row.count && row.count > 0
                                ? 'text-sage-ink font-medium'
                                : 'text-indigo-ink'
                            }`}
                          >
                            {masteredCount > 0 ? `${masteredCount}/${row.count}` : `${row.count} mục`}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-ink-muted mt-1 truncate">
                          {row.codeRange}
                        </p>
                        {masteredCount > 0 && (
                          <div className="mt-2 w-full h-1 rounded-full bg-surface-muted overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                masteredCount === row.count ? 'bg-sage-ink' : 'bg-indigo-ink'
                              }`}
                              style={{ width: `${lessonPct}%` }}
                            />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-ink-muted leading-relaxed max-w-3xl">
          {dataset.difficultyNote}
        </p>
      </section>

      {/* Section 2: 12 Functional Groups Interactive Map */}
      <section className="space-y-5 pt-6 border-t border-hairline">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="font-serif text-xl font-semibold text-ink">
            2. Bản đồ 12 nhóm chức năng
          </h2>
          <p className="text-sm text-ink-secondary">
            Chọn nhóm theo điều muốn diễn đạt để mở danh sách mục A tương ứng hoặc nhảy thẳng tới các nhóm đối chiếu C.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {dataset.functionalGroups.map((group) => {
            const countA = aByGroup.get(group.id)?.length ?? 0;
            return (
              <div
                key={group.id}
                className="bg-surface border border-hairline rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-hairline-strong transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-indigo-ink tabular-nums">
                      Nhóm {group.id}
                    </span>
                    <span className="text-xs text-ink-muted tabular-nums">
                      {countA} mục A
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-ink leading-snug">
                    {group.title}
                  </h3>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {group.guidingQuestion}
                  </p>
                  <p className="text-sm text-ink-secondary leading-relaxed pt-1">
                    {group.clusters}
                  </p>
                </div>

                <div className="pt-3 border-t border-hairline flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate({ tab: 'grammarA', groupFilter: group.id })}
                    className="text-xs font-medium text-indigo-ink hover:underline cursor-pointer"
                  >
                    Xem {countA} mục A →
                  </button>
                  <div className="flex items-center gap-2 flex-wrap justify-end">
                    {group.contrastRefs.map((cid) => (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => onNavigate({ tab: 'contrastC', itemId: cid })}
                        className="font-mono text-xs text-ink-muted hover:text-indigo-ink hover:underline cursor-pointer"
                      >
                        {cid}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Cross-Group Thematic Study Filters */}
        {dataset.crossGroupTags.length > 0 && (
          <div className="pt-3 space-y-3">
            <h3 className="text-sm font-semibold text-ink">
              Nhãn ôn tập chạy xuyên nhóm
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {dataset.crossGroupTags.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => onNavigate({ tab: 'grammarA', tagFilter: tag.id })}
                  className="text-left p-4 bg-surface border border-hairline rounded-lg hover:border-indigo-ink/50 transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-ink">{tag.label}</span>
                    <span className="font-mono text-xs text-indigo-ink tabular-nums">
                      {tag.aRefs.length}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed">{tag.note}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-xs text-ink-muted leading-relaxed max-w-3xl">
          {dataset.functionalGroupsNote}
        </p>
      </section>

      {/* Section 3: Tier 1 Shared Morphology Tables (Interactive Tabs) */}
      <section className="space-y-5 pt-6 border-t border-hairline">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="font-serif text-xl font-semibold text-ink">
            3. Tầng 1 — Những bảng hình thái dùng chung
          </h2>
          <p className="text-sm text-ink-secondary">
            Tra cứu nhanh dạng đầu vào, cách chia thể て/た, bốn quan hệ của cùng một từ và quy tắc giữ/bỏ だ.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Các bảng hình thái Tầng 1"
          className="flex flex-wrap items-center gap-1.5 p-1 bg-surface-muted border border-hairline rounded-xl w-fit"
        >
          {dataset.morphologySections.map((sec) => {
            const active = !showFiveSentences && activeMorph.id === sec.id;
            return (
              <button
                key={sec.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  setShowFiveSentences(false);
                  setActiveMorphId(sec.id);
                }}
                className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-surface text-indigo-ink border-hairline-strong'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                {sec.code} {sec.title}
              </button>
            );
          })}
          {dataset.fiveSentenceTable.rows.length > 0 && (
            <button
              role="tab"
              type="button"
              aria-selected={showFiveSentences}
              onClick={() => setShowFiveSentences(true)}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                showFiveSentences
                  ? 'bg-surface text-indigo-ink border-hairline-strong'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              5 câu so sánh nhanh
            </button>
          )}
        </div>

        <div className="space-y-4">
          {showFiveSentences ? (
            <>
              <p className="text-sm text-ink-secondary">
                Đọc năm câu trước khi nhìn đuôi — cùng một tình huống “bận / rảnh” nhưng năm quan hệ ngữ pháp khác nhau:
              </p>
              <DataTable
                table={dataset.fiveSentenceTable}
                caption="Đọc năm câu trước khi nhìn đuôi"
              />
            </>
          ) : (
            <>
              {activeMorph.intro && (
                <div className="bg-surface border border-hairline rounded-xl p-5 max-w-3xl space-y-3 text-sm text-ink-secondary leading-relaxed">
                  <p>{activeMorph.intro}</p>
                </div>
              )}
              {activeMorph.table && (
                <DataTable
                  table={activeMorph.table}
                  caption={`${activeMorph.code} ${activeMorph.title}`}
                />
              )}
              {activeMorph.note && (
                <p className="text-sm text-ink-muted leading-relaxed max-w-3xl">
                  {activeMorph.note}
                </p>
              )}
            </>
          )}
        </div>
      </section>

      {/* Section 4: Calm Collapsible Editorial Guide, 3rd Edition Notes & Sources */}
      <section className="space-y-3 pt-6 border-t border-hairline">
        <div className="space-y-1">
          <h2 className="font-serif text-lg font-semibold text-ink">
            4. Tài liệu hướng dẫn, chuẩn hóa &amp; nguồn biên soạn
          </h2>
          <p className="text-xs text-ink-muted">
            Mở rộng khi cần xem phạm vi biên soạn, cách tra nhanh 4 bước hoặc danh mục nguồn tham chiếu.
          </p>
        </div>

        <div className="bg-surface border border-hairline rounded-xl divide-y divide-hairline overflow-hidden">
          {/* Panel A: Scope & 4-Step Quick Guide */}
          <div>
            <button
              type="button"
              onClick={() => toggleRefPanel('guide')}
              aria-expanded={openRefPanels.guide}
              className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-paper/70 transition-colors cursor-pointer"
            >
              <span className="text-sm font-medium text-ink">
                Phạm vi biên soạn &amp; Cách tra nhanh 4 bước
              </span>
              {openRefPanels.guide ? (
                <ChevronUp className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
              )}
            </button>
            {openRefPanels.guide && (
              <div className="px-5 pb-5 pt-2 grid grid-cols-1 lg:grid-cols-12 gap-6 border-t border-hairline bg-paper/40">
                <div className="lg:col-span-7 space-y-3">
                  <p className="text-sm text-ink-secondary leading-relaxed">
                    {dataset.meta.scopeIntro}
                  </p>
                  <DataTable
                    caption="Phạm vi và mức hoàn tất các phần A, B, C"
                    table={{
                      headers: ['Phạm vi', 'Nội dung', 'Mức hoàn tất'],
                      rows: dataset.scopeRows.map((r) => [r.scope, r.content, r.status]),
                    }}
                  />
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {dataset.meta.scopeFooter}
                  </p>
                </div>
                <div className="lg:col-span-5 space-y-3">
                  <h3 className="text-sm font-semibold text-ink">Cách tra nhanh</h3>
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    {dataset.quickGuideIntro}
                  </p>
                  <ol className="space-y-2 text-xs sm:text-sm text-ink-secondary leading-relaxed">
                    {dataset.quickGuideSteps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono text-xs font-medium text-indigo-ink mt-0.5 shrink-0 tabular-nums">
                          0{idx + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  <div className="pt-2 border-t border-hairline text-xs text-ink-secondary leading-relaxed">
                    <p>{dataset.quickGuideTip}</p>
                    <div className="mt-2 flex flex-wrap gap-2.5">
                      {(['C01', 'C02', 'C03'] as const).map((cid) => (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => onNavigate({ tab: 'contrastC', itemId: cid })}
                          className="font-mono text-xs text-indigo-ink hover:underline cursor-pointer"
                        >
                          Mở {cid} →
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Panel B: 3rd Edition Standardization Notes */}
          <div>
            <button
              type="button"
              onClick={() => toggleRefPanel('updates')}
              aria-expanded={openRefPanels.updates}
              className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-paper/70 transition-colors cursor-pointer"
            >
              <span className="text-sm font-medium text-ink">
                Điểm chuẩn hóa theo 3rd Edition ({dataset.updatesAndCorrections.length} mục)
              </span>
              {openRefPanels.updates ? (
                <ChevronUp className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
              )}
            </button>
            {openRefPanels.updates && (
              <div className="px-5 pb-5 pt-3 border-t border-hairline bg-paper/40">
                <ul className="space-y-2.5 text-sm text-ink-secondary leading-relaxed">
                  {dataset.updatesAndCorrections.map((item, idx) => (
                    <li key={idx} className="pb-2.5 border-b border-hairline last:border-b-0 last:pb-0">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Panel C: Sources & Conventions */}
          <div>
            <button
              type="button"
              onClick={() => toggleRefPanel('sources')}
              aria-expanded={openRefPanels.sources}
              className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-paper/70 transition-colors cursor-pointer"
            >
              <span className="text-sm font-medium text-ink">
                Nguồn và quy ước sử dụng ({dataset.overviewSources.length} nguồn)
              </span>
              {openRefPanels.sources ? (
                <ChevronUp className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
              )}
            </button>
            {openRefPanels.sources && (
              <div className="px-5 pb-5 pt-3 space-y-3 border-t border-hairline bg-paper/40">
                <p className="text-xs text-ink-muted leading-relaxed">
                  {dataset.overviewSourcesNote}
                </p>
                <dl className="space-y-2.5 text-sm">
                  {dataset.overviewSources.map((src) => (
                    <div key={src.code} className="pb-2 border-b border-hairline last:border-b-0 last:pb-0">
                      <dt className="font-medium text-ink">
                        <span className="font-mono text-xs text-indigo-ink mr-2">
                          {src.code}
                        </span>
                        {src.title}
                      </dt>
                      {src.description && (
                        <dd className="text-xs text-ink-secondary mt-0.5 leading-relaxed">
                          {src.description}
                        </dd>
                      )}
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
