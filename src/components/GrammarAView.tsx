import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Filter,
  Layers,
  List,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bByAId, cByAId, dataset, groupById } from '../data/grammarData';
import { useDialogScrollLock } from '../hooks/useDialogScrollLock';
import type {
  GrammarAItem,
  GrammarBook,
  GrammarKind,
  NavTarget,
  ReadingFontScale,
  StudyStatus,
  StudyStoreState,
} from '../types/grammar';
import { computeSrsInfo } from '../utils/bookmarks';
import { resolveReaderShortcut } from '../utils/keyboardShortcuts';
import { normalizeQuery } from '../utils/search';
import type { FlashcardLaunchConfig } from './FlashcardModal';
import { RecallMask } from './RecallMask';
import { SpeakButton } from './SpeakButton';
import { StudyActionBar } from './StudyActionBar';

interface GrammarAViewProps {
  selectedId: string;
  initialLessonFilter: number | null;
  initialGroupFilter: string | null;
  initialTagFilter: string | null;
  studyState: StudyStoreState;
  fontScale: ReadingFontScale;
  recallMode: boolean;
  shortcutsBlocked: boolean;
  canGoBack: boolean;
  onGoBack: () => void;
  onSelectItem: (id: string) => void;
  onNavigate: (target: NavTarget) => void;
  onClearExternalFilters: () => void;
  onToggleRecallMode: () => void;
  onOpenFlashcards: (config: FlashcardLaunchConfig) => void;
  onToggleBookmark: (id: string, section: 'A' | 'B' | 'C') => void;
  onChangeStatus: (id: string, section: 'A' | 'B' | 'C', status: StudyStatus) => void;
  onConfirmSrsReview: (id: string, section: 'A' | 'B' | 'C') => void;
  onChangeNote: (id: string, section: 'A' | 'B' | 'C', note: string) => void;
  onChangeFontScale: (scale: ReadingFontScale) => void;
}

export function GrammarAView({
  selectedId,
  initialLessonFilter,
  initialGroupFilter,
  initialTagFilter,
  studyState,
  fontScale,
  recallMode,
  shortcutsBlocked,
  canGoBack,
  onGoBack,
  onSelectItem,
  onNavigate,
  onClearExternalFilters,
  onToggleRecallMode,
  onOpenFlashcards,
  onToggleBookmark,
  onChangeStatus,
  onConfirmSrsReview,
  onChangeNote,
  onChangeFontScale,
}: GrammarAViewProps) {
  const [bookFilter, setBookFilter] = useState<'ALL' | GrammarBook>('ALL');
  const [lessonFilter, setLessonFilter] = useState<number | null>(initialLessonFilter);
  const [groupFilter, setGroupFilter] = useState<string | null>(initialGroupFilter);
  const [tagFilter, setTagFilter] = useState<string | null>(initialTagFilter);
  const [kindFilter, setKindFilter] = useState<'ALL' | GrammarKind>('ALL');
  const [diffFilter, setDiffFilter] = useState<0 | 1 | 2 | 3>(0);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'bookmarked' | 'review' | 'mastered' | 'due'>('ALL');
  const [inlineQuery, setInlineQuery] = useState('');
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(
    initialGroupFilter !== null
  );
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  useDialogScrollLock(mobileListOpen, mobileDrawerRef);
  const [pinnedFilterIds, setPinnedFilterIds] = useState<Set<string>>(() => new Set());

  // Clear sidebar pins whenever the user intentionally changes any filter
  useEffect(() => {
    setPinnedFilterIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, [
    bookFilter,
    lessonFilter,
    groupFilter,
    tagFilter,
    kindFilter,
    diffFilter,
    statusFilter,
    inlineQuery,
  ]);

  const pinInSidebarIfFiltered = (id: string) => {
    if (statusFilter === 'ALL') return;
    setPinnedFilterIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  // Sync external navigation filters when props change
  const [lastExternalKey, setLastExternalKey] = useState(
    `${initialLessonFilter}-${initialGroupFilter}-${initialTagFilter}`
  );
  const currentExternalKey = `${initialLessonFilter}-${initialGroupFilter}-${initialTagFilter}`;
  if (currentExternalKey !== lastExternalKey) {
    setLastExternalKey(currentExternalKey);
    setLessonFilter(initialLessonFilter);
    setGroupFilter(initialGroupFilter);
    setTagFilter(initialTagFilter);
    if (initialLessonFilter !== null) {
      setBookFilter(initialLessonFilter <= 12 ? 'GENKI I' : 'GENKI II');
    } else {
      setBookFilter('ALL');
    }
  }

  const activeTagObj = useMemo(
    () => dataset.crossGroupTags.find((t) => t.id === tagFilter) ?? null,
    [tagFilter]
  );

  const filteredItems = useMemo(() => {
    const q = normalizeQuery(inlineQuery);
    return dataset.grammarA.filter((item) => {
      if (bookFilter !== 'ALL' && item.book !== bookFilter) return false;
      if (lessonFilter !== null && item.lesson !== lessonFilter) return false;
      if (groupFilter !== null && item.groupId !== groupFilter) return false;
      if (activeTagObj && !activeTagObj.aRefs.includes(item.id)) return false;
      if (kindFilter !== 'ALL' && item.kind !== kindFilter) return false;
      if (diffFilter !== 0 && item.difficulty !== diffFilter) return false;
      if (statusFilter !== 'ALL' && !pinnedFilterIds.has(item.id)) {
        const rec = studyState.records[item.id];
        if (statusFilter === 'bookmarked' && !rec?.bookmarked) return false;
        if (statusFilter === 'review' && rec?.status !== 'review') return false;
        if (statusFilter === 'mastered' && rec?.status !== 'mastered') return false;
        if (statusFilter === 'due' && !computeSrsInfo(rec)?.isDue) return false;
      }
      if (q) {
        const hay = normalizeQuery(
          `${item.id} ${item.title} ${item.formation} ${item.functionAndNuance} ${item.exampleJp}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    bookFilter,
    lessonFilter,
    groupFilter,
    activeTagObj,
    kindFilter,
    diffFilter,
    statusFilter,
    inlineQuery,
    studyState.records,
    pinnedFilterIds,
  ]);

  const activeItem: GrammarAItem =
    dataset.grammarA.find((x) => x.id === selectedId) ??
    filteredItems[0] ??
    dataset.grammarA[0];

  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const container = listContainerRef.current;
    const activeEl = activeItemRef.current;
    if (!container || !activeEl) return;
    const containerRect = container.getBoundingClientRect();
    if (containerRect.height === 0) return;
    const activeRect = activeEl.getBoundingClientRect();
    const isAbove = activeRect.top < containerRect.top + 36;
    const isBelow = activeRect.bottom > containerRect.bottom - 12;
    if (isAbove || isBelow) {
      const offsetTop = activeRect.top - containerRect.top + container.scrollTop;
      container.scrollTop = Math.max(0, offsetTop - containerRect.height / 3);
    }
  }, [activeItem.id, mobileListOpen]);

  const activeIdx = filteredItems.findIndex((x) => x.id === activeItem.id);
  const prevItem = activeIdx > 0 ? filteredItems[activeIdx - 1] : null;
  const nextItem =
    activeIdx >= 0 && activeIdx < filteredItems.length - 1
      ? filteredItems[activeIdx + 1]
      : null;

  const secondaryFilterCount =
    (groupFilter !== null ? 1 : 0) +
    (kindFilter !== 'ALL' ? 1 : 0) +
    (diffFilter !== 0 ? 1 : 0);

  const hasActiveFilters =
    bookFilter !== 'ALL' ||
    lessonFilter !== null ||
    groupFilter !== null ||
    tagFilter !== null ||
    kindFilter !== 'ALL' ||
    diffFilter !== 0 ||
    statusFilter !== 'ALL' ||
    inlineQuery.trim() !== '';

  const resetAllFilters = () => {
    setBookFilter('ALL');
    setLessonFilter(null);
    setGroupFilter(null);
    setTagFilter(null);
    setKindFilter('ALL');
    setDiffFilter(0);
    setStatusFilter('ALL');
    setInlineQuery('');
    onClearExternalFilters();
  };

  const linkedContrasts = cByAId.get(activeItem.id) ?? [];
  const linkedBItems = bByAId.get(activeItem.id) ?? [];
  const groupInfo = groupById.get(activeItem.groupId);
  const record = studyState.records[activeItem.id];

  // Desktop keyboard shortcuts for calm fast study
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const action = resolveReaderShortcut(
        {
          key: e.key,
          metaKey: e.metaKey,
          ctrlKey: e.ctrlKey,
          altKey: e.altKey,
          shiftKey: e.shiftKey,
          targetTagName: target?.tagName,
          targetIsContentEditable: target?.isContentEditable,
        },
        shortcutsBlocked || mobileListOpen
      );
      if (!action) return;

      if (action === 'prev' && prevItem) {
        e.preventDefault();
        onSelectItem(prevItem.id);
      } else if (action === 'next' && nextItem) {
        e.preventDefault();
        onSelectItem(nextItem.id);
      } else if (action === 'bookmark') {
        e.preventDefault();
        pinInSidebarIfFiltered(activeItem.id);
        onToggleBookmark(activeItem.id, 'A');
      } else if (action === 'master') {
        e.preventDefault();
        pinInSidebarIfFiltered(activeItem.id);
        const srs = computeSrsInfo(record);
        if (record?.status === 'mastered' && srs?.isDue) {
          onConfirmSrsReview(activeItem.id, 'A');
        } else {
          onChangeStatus(
            activeItem.id,
            'A',
            record?.status === 'mastered' ? 'none' : 'mastered'
          );
        }
      } else if (action === 'toggle_recall') {
        e.preventDefault();
        onToggleRecallMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    shortcutsBlocked,
    mobileListOpen,
    prevItem,
    nextItem,
    activeItem.id,
    record,
    onSelectItem,
    onToggleBookmark,
    onConfirmSrsReview,
    onChangeStatus,
    onToggleRecallMode,
  ]);

  const scaleClass =
    fontScale === 'sm'
      ? 'reading-scale-sm'
      : fontScale === 'lg'
        ? 'reading-scale-lg'
        : 'reading-scale-md';

  // Group filtered list by lesson for clean visual scanning in sidebar
  const groupedByLesson = useMemo(() => {
    const map = new Map<number, GrammarAItem[]>();
    for (const item of filteredItems) {
      const arr = map.get(item.lesson) ?? [];
      arr.push(item);
      map.set(item.lesson, arr);
    }
    return Array.from(map.entries());
  }, [filteredItems]);

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Filter Controls */}
      <div className="p-3.5 border-b border-hairline space-y-2.5 bg-paper/60">
        {/* Book segmented control */}
        <div
          role="group"
          aria-label="Lọc theo giáo trình"
          className="grid grid-cols-3 gap-1 p-0.5 bg-surface-muted rounded-lg border border-hairline"
        >
          {(
            [
              { id: 'ALL', label: 'Tất cả (137)' },
              { id: 'GENKI I', label: 'GENKI I' },
              { id: 'GENKI II', label: 'GENKI II' },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setBookFilter(b.id);
                if (
                  b.id === 'GENKI I' &&
                  lessonFilter !== null &&
                  lessonFilter > 12
                ) {
                  setLessonFilter(null);
                }
                if (
                  b.id === 'GENKI II' &&
                  lessonFilter !== null &&
                  lessonFilter <= 12
                ) {
                  setLessonFilter(null);
                }
              }}
              className={`px-2 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                bookFilter === b.id
                  ? 'bg-surface text-indigo-ink border-hairline-strong'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        {/* Inline filter search */}
        <input
          type="text"
          value={inlineQuery}
          onChange={(e) => setInlineQuery(e.target.value)}
          placeholder="Lọc nhanh trong phần A..."
          aria-label="Lọc nhanh danh sách ngữ pháp A"
          className="w-full px-3 py-1.5 text-xs bg-surface border border-hairline-strong rounded-lg text-ink placeholder:text-ink-subtle focus:border-indigo-ink focus:outline-none"
        />

        {/* Primary selectors: Lesson & Study Status / SRS */}
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Lọc theo bài học"
            value={lessonFilter ?? ''}
            onChange={(e) =>
              setLessonFilter(e.target.value ? Number(e.target.value) : null)
            }
            className="w-full px-2 py-1.5 text-xs bg-surface border border-hairline rounded-lg text-ink-secondary focus:border-indigo-ink focus:outline-none cursor-pointer"
          >
            <option value="">Tất cả 23 bài</option>
            {dataset.lessonIndex
              .filter((l) => bookFilter === 'ALL' || l.book === bookFilter)
              .map((l) => (
                <option key={l.lesson} value={l.lesson}>
                  Bài {String(l.lesson).padStart(2, '0')} ({l.count})
                </option>
              ))}
          </select>

          <select
            aria-label="Lọc theo tiến độ học"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as 'ALL' | 'bookmarked' | 'review' | 'mastered' | 'due'
              )
            }
            className="w-full px-2 py-1.5 text-xs bg-surface border border-hairline rounded-lg text-ink-secondary focus:border-indigo-ink focus:outline-none cursor-pointer"
          >
            <option value="ALL">Mọi tiến độ</option>
            <option value="due">Đến hạn SRS</option>
            <option value="bookmarked">Đã lưu</option>
            <option value="review">Đang ôn</option>
            <option value="mastered">Đã nắm</option>
          </select>
        </div>

        {/* Collapsible Advanced Filters Toggle + Quick Flashcard Trigger */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setAdvancedFiltersOpen((v) => !v)}
            aria-expanded={advancedFiltersOpen}
            className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
              advancedFiltersOpen || secondaryFilterCount > 0
                ? 'bg-indigo-tint/70 text-indigo-ink border-indigo-border'
                : 'bg-surface text-ink-muted border-hairline hover:text-ink'
            }`}
          >
            <span className="relative inline-flex shrink-0" aria-hidden="true">
              <SlidersHorizontal className="w-3 h-3" />
              {secondaryFilterCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-indigo-ink" />
              )}
            </span>
            <span>Lọc thêm</span>
            {advancedFiltersOpen ? (
              <ChevronUp className="w-3 h-3 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3 h-3 shrink-0" aria-hidden="true" />
            )}
          </button>

          {filteredItems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMobileListOpen(false);
                if (lessonFilter !== null && !inlineQuery.trim() && statusFilter === 'ALL' && secondaryFilterCount === 0) {
                  onOpenFlashcards({ mode: 'lesson', lesson: lessonFilter });
                } else {
                  onOpenFlashcards({
                    mode: 'custom',
                    customIds: filteredItems.map((i) => i.id),
                  });
                }
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-ink hover:underline cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Ôn thẻ ({Math.min(filteredItems.length, 12)})</span>
            </button>
          )}
        </div>

        {/* Collapsible Secondary Selectors: Group, Kind, Difficulty */}
        {advancedFiltersOpen && (
          <div className="space-y-1.5 pt-1 border-t border-hairline">
            <select
              aria-label="Lọc theo 12 nhóm chức năng"
              value={groupFilter ?? ''}
              onChange={(e) => setGroupFilter(e.target.value || null)}
              className="w-full px-2 py-1.5 text-xs bg-surface border border-hairline rounded-lg text-ink-secondary focus:border-indigo-ink focus:outline-none cursor-pointer"
            >
              <option value="">Tất cả 12 nhóm chức năng</option>
              {dataset.functionalGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  Nhóm {g.id} — {g.title}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Lọc theo phân loại"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value as 'ALL' | GrammarKind)}
                className="w-full px-2 py-1 text-[11px] bg-surface border border-hairline rounded-md text-ink-secondary cursor-pointer"
              >
                <option value="ALL">Mọi loại</option>
                <option value="Nền tảng">Nền tảng</option>
                <option value="Mẫu chính">Mẫu chính</option>
                <option value="Ứng dụng">Ứng dụng</option>
              </select>

              <select
                aria-label="Lọc theo mức khó"
                value={diffFilter}
                onChange={(e) => setDiffFilter(Number(e.target.value) as 0 | 1 | 2 | 3)}
                className="w-full px-2 py-1 text-[11px] bg-surface border border-hairline rounded-md text-ink-secondary cursor-pointer"
              >
                <option value={0}>Mọi mức khó</option>
                <option value={1}>Mức 1/3</option>
                <option value={2}>Mức 2/3</option>
                <option value={3}>Mức 3/3</option>
              </select>
            </div>
          </div>
        )}

        {/* Active filter summary & clear */}
        <div className="flex items-center justify-between text-xs text-ink-muted pt-0.5">
          <span className="tabular-nums truncate">
            Hiển thị {filteredItems.length}/137 mục
            {activeTagObj ? ` · ${activeTagObj.label}` : ''}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-indigo-ink hover:underline cursor-pointer shrink-0 ml-2"
            >
              Đặt lại lọc
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Index List */}
      <div
        ref={listContainerRef}
        className="flex-1 overflow-y-auto calm-scroll overscroll-contain divide-y divide-hairline"
      >
        {filteredItems.length === 0 ? (
          <div className="p-6 text-center space-y-2">
            <p className="text-sm text-ink">Không có mục A nào phù hợp bộ lọc.</p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs font-medium text-indigo-ink hover:underline cursor-pointer"
            >
              Xóa bộ lọc để xem toàn bộ 137 mục
            </button>
          </div>
        ) : (
          groupedByLesson.map(([lessonNum, lessonItems]) => (
            <div key={lessonNum}>
              <div className="sticky top-0 z-10 px-3.5 py-1.5 bg-surface-muted/95 backdrop-blur-xs border-b border-hairline flex items-center justify-between text-[11px] font-medium text-ink-muted tabular-nums">
                <span>
                  {lessonNum <= 12 ? 'GENKI I' : 'GENKI II'} · Bài{' '}
                  {String(lessonNum).padStart(2, '0')}
                </span>
                <span>{lessonItems.length} mục</span>
              </div>
              <ul className="divide-y divide-hairline/70">
                {lessonItems.map((item) => {
                  const isActive = item.id === activeItem.id;
                  const itemRec = studyState.records[item.id];
                  const itemSrs = computeSrsInfo(itemRec);
                  return (
                    <li key={item.id}>
                      <button
                        ref={isActive ? activeItemRef : undefined}
                        type="button"
                        onClick={() => {
                          onSelectItem(item.id);
                          setMobileListOpen(false);
                        }}
                        aria-current={isActive ? 'true' : undefined}
                        className={`w-full px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-indigo-tint text-indigo-ink'
                            : 'bg-surface hover:bg-paper text-ink'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                isActive ? 'text-indigo-ink font-medium' : 'text-ink-muted'
                              }`}
                            >
                              {item.id}
                            </span>
                            {itemRec?.bookmarked && (
                              <Bookmark
                                className="w-3 h-3 text-ochre-ink shrink-0"
                                fill="currentColor"
                                aria-label="Đã lưu dấu trang"
                              />
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {itemSrs?.isDue ? (
                              <span
                                title={`Đến hạn ôn SRS (${itemSrs.shortLabel})`}
                                aria-label={`Đến hạn ôn SRS (${itemSrs.shortLabel})`}
                                className="inline-flex items-center gap-0.5 font-mono text-[10px] font-medium text-ochre-ink"
                              >
                                <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>SRS</span>
                              </span>
                            ) : itemRec?.status === 'mastered' ? (
                              <Check
                                className="w-3.5 h-3.5 text-sage-ink shrink-0"
                                aria-label="Đã nắm"
                              />
                            ) : itemRec?.status === 'review' ? (
                              <span
                                title="Đang ôn"
                                className="text-[10px] font-medium text-indigo-ink/80"
                              >
                                Đang ôn
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <p className="text-[13px] font-medium mt-0.5 leading-snug">
                          {item.title}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Mobile Index Drawer Trigger */}
      <div className="lg:hidden mb-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMobileListOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium bg-surface border border-hairline-strong rounded-lg text-ink cursor-pointer"
        >
          <List className="w-4 h-4 text-ink-muted" aria-hidden="true" />
          <span>Danh mục A ({filteredItems.length}/137)</span>
        </button>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1 text-xs text-indigo-ink hover:underline cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" aria-hidden="true" />
            Đặt lại lọc
          </button>
        )}
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileListOpen && (
        <div
          ref={mobileDrawerRef}
          className="fixed inset-0 z-40 lg:hidden bg-ink/25 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Danh mục ngữ pháp A"
        >
          <div className="w-[88vw] max-w-sm bg-surface h-full flex flex-col border-r border-hairline-strong">
            <div className="px-4 py-3 border-b border-hairline flex items-center justify-between">
              <span className="text-sm font-semibold text-ink">
                Danh mục Ngữ pháp chính A
              </span>
              <button
                type="button"
                onClick={() => setMobileListOpen(false)}
                aria-label="Đóng danh mục"
                className="p-1.5 text-ink-muted hover:text-ink rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">{sidebarContent}</div>
          </div>
          <button
            type="button"
            aria-label="Đóng nền danh mục"
            className="flex-1"
            onClick={() => setMobileListOpen(false)}
          />
        </div>
      )}

      {/* Desktop Two-Pane Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside
          aria-label="Danh sách ngữ pháp chính A"
          className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-[76px] h-[calc(100vh-100px)] bg-surface border border-hairline rounded-xl overflow-hidden"
        >
          {sidebarContent}
        </aside>

        {/* Main Calm Reading Pane */}
        <article className="lg:col-span-8 xl:col-span-9 bg-surface paper-sheet border border-hairline rounded-xl p-6 sm:p-8 lg:p-10">
          <div className="max-w-[74ch] space-y-6">
            {/* Back Trail + Quiet Unboxed Metadata */}
            <div className="space-y-3">
              {canGoBack && (
                <button
                  type="button"
                  onClick={onGoBack}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-ink hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Quay lại mục vừa xem</span>
                </button>
              )}

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted tabular-nums">
                <span className="font-mono font-medium text-indigo-ink">
                  {activeItem.id}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeItem.citation}</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setGroupFilter(activeItem.groupId)}
                  className="hover:text-indigo-ink hover:underline cursor-pointer"
                >
                  Nhóm {activeItem.groupId}
                  {groupInfo ? ` (${groupInfo.title})` : ''}
                </button>
                <span aria-hidden="true">·</span>
                <span>{activeItem.kind}</span>
                <span aria-hidden="true">·</span>
                <span>Mức khó {activeItem.difficulty}/3</span>
              </div>

              <h1 className="font-serif text-2xl sm:text-[30px] font-semibold text-ink tracking-[-0.01em] leading-snug">
                {activeItem.title}
              </h1>
            </div>

            {/* Study Action Bar (Bookmark, Status, Recall, Note, Font Size) */}
            <StudyActionBar
              itemId={activeItem.id}
              itemLabel={activeItem.title}
              section="A"
              record={record}
              fontScale={fontScale}
              recallMode={recallMode}
              onToggleRecallMode={onToggleRecallMode}
              onToggleBookmark={(id, sec) => {
                pinInSidebarIfFiltered(id);
                onToggleBookmark(id, sec);
              }}
              onChangeStatus={(id, sec, status) => {
                pinInSidebarIfFiltered(id);
                onChangeStatus(id, sec, status);
              }}
              onConfirmSrsReview={(id, sec) => {
                pinInSidebarIfFiltered(id);
                onConfirmSrsReview(id, sec);
              }}
              onChangeNote={onChangeNote}
              onChangeFontScale={onChangeFontScale}
            />

            {/* Grammar Profile Sections */}
            <div className={`space-y-7 ${scaleClass}`}>
              {/* Formation */}
              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-ink-muted">Cách tạo</h2>
                <RecallMask
                  active={recallMode}
                  resetKey={`${activeItem.id}-formation`}
                  revealLabel="Bấm để xem Cách tạo"
                >
                  <div className="p-4 bg-paper border border-hairline rounded-lg text-ink font-medium leading-relaxed">
                    {activeItem.formation}
                  </div>
                </RecallMask>
              </section>

              {/* Function & Nuance */}
              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-ink-muted">
                  Chức năng và sắc thái
                </h2>
                <p className="text-ink-secondary">{activeItem.functionAndNuance}</p>
              </section>

              {/* Conditions & Limits */}
              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-ink-muted">
                  Điều kiện và giới hạn
                </h2>
                <p className="text-ink-secondary">{activeItem.conditionsAndLimits}</p>
              </section>

              {/* Example */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-ink-muted">Ví dụ minh họa</h2>
                  <SpeakButton
                    text={activeItem.exampleJp}
                    label={`Nghe phát âm ví dụ ${activeItem.id}`}
                  />
                </div>
                <div className="p-5 bg-paper border border-hairline rounded-lg space-y-2.5">
                  <p className="text-lg sm:text-[19px] font-medium text-ink leading-relaxed">
                    {activeItem.exampleJp}
                  </p>
                  <RecallMask
                    active={recallMode}
                    resetKey={`${activeItem.id}-example-vi`}
                    revealLabel="Bấm để hiện nghĩa tiếng Việt"
                    inline
                  >
                    <p className="text-sm text-ink-secondary leading-relaxed">
                      {activeItem.exampleVi}
                    </p>
                  </RecallMask>
                </div>
              </section>

              {/* Easily Confused With */}
              {activeItem.easilyConfusedWith && (
                <section className="space-y-1.5 pt-2 border-t border-hairline">
                  <h2 className="text-sm font-semibold text-ink-muted">Dễ nhầm với</h2>
                  <p className="text-ink-secondary">{activeItem.easilyConfusedWith}</p>
                </section>
              )}

              {/* Linked Contrast Groups (C) */}
              {linkedContrasts.length > 0 && (
                <section className="space-y-3 pt-4 border-t border-hairline">
                  <h2 className="text-sm font-semibold text-ink-muted">
                    Nhóm đối chiếu liên quan (Phần C)
                  </h2>
                  <div className="space-y-2">
                    {linkedContrasts.map((cItem) => (
                      <button
                        key={cItem.id}
                        type="button"
                        onClick={() => onNavigate({ tab: 'contrastC', itemId: cItem.id })}
                        className="w-full p-3.5 bg-paper border border-hairline rounded-lg hover:border-indigo-ink/50 transition-colors text-left flex items-center justify-between gap-3 cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-medium text-indigo-ink mr-2">
                            {cItem.id}
                          </span>
                          <span className="text-sm font-medium text-ink group-hover:text-indigo-ink transition-colors">
                            {cItem.title}
                          </span>
                          <p className="text-xs text-ink-muted mt-0.5 truncate">
                            {cItem.patterns}
                          </p>
                        </div>
                        <ArrowRight
                          className="w-4 h-4 text-ink-subtle group-hover:text-indigo-ink shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Reverse-linked Supplementary B Profiles */}
              {linkedBItems.length > 0 && (
                <section className="space-y-3 pt-4 border-t border-hairline">
                  <h2 className="text-sm font-semibold text-ink-muted">
                    Hồ sơ bổ sung liên quan (Phần B)
                  </h2>
                  <div className="space-y-2">
                    {linkedBItems.map((bItem) => (
                      <button
                        key={bItem.id}
                        type="button"
                        onClick={() => onNavigate({ tab: 'grammarB', itemId: bItem.id })}
                        className="w-full p-3.5 bg-paper border border-hairline rounded-lg hover:border-indigo-ink/50 transition-colors text-left flex items-center justify-between gap-3 cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-medium text-indigo-ink mr-2">
                            {bItem.id}
                          </span>
                          <span className="text-sm font-medium text-ink group-hover:text-indigo-ink transition-colors">
                            {bItem.title}
                          </span>
                          <p className="text-xs text-ink-muted mt-0.5 truncate">
                            {bItem.functionDesc}
                          </p>
                        </div>
                        <ArrowRight
                          className="w-4 h-4 text-ink-subtle group-hover:text-indigo-ink shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Previous / Next Article Navigation */}
            <nav
              aria-label="Chuyển mục ngữ pháp kế tiếp"
              className="pt-8 mt-8 border-t border-hairline grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              {prevItem ? (
                <button
                  type="button"
                  onClick={() => onSelectItem(prevItem.id)}
                  className="p-3.5 rounded-lg border border-hairline hover:border-indigo-ink/50 hover:bg-paper transition-colors text-left cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    Mục trước
                  </span>
                  <p className="text-sm font-medium text-ink mt-1 truncate">
                    <span className="font-mono text-xs text-indigo-ink mr-1.5">
                      {prevItem.id}
                    </span>
                    {prevItem.title}
                  </p>
                </button>
              ) : (
                <div />
              )}

              {nextItem && (
                <button
                  type="button"
                  onClick={() => onSelectItem(nextItem.id)}
                  className="p-3.5 rounded-lg border border-hairline hover:border-indigo-ink/50 hover:bg-paper transition-colors text-left sm:text-right cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1 text-xs text-ink-muted sm:justify-end">
                    Mục tiếp theo
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <p className="text-sm font-medium text-ink mt-1 truncate">
                    <span className="font-mono text-xs text-indigo-ink mr-1.5">
                      {nextItem.id}
                    </span>
                    {nextItem.title}
                  </p>
                </button>
              )}
            </nav>

            <p className="hidden lg:block text-[11px] text-ink-subtle pt-1">
              Phím tắt: ← / → (hoặc J / K) chuyển mục · B lưu dấu trang · M đánh dấu Đã nắm · H bật Tự kiểm tra
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}
