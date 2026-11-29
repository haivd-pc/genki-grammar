import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  List,
  RotateCcw,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { aById, dataset } from '../data/grammarData';
import { useDialogScrollLock } from '../hooks/useDialogScrollLock';
import type {
  ContrastCItem,
  ContrastExample,
  NavTarget,
  ReadingFontScale,
  StudyStatus,
  StudyStoreState,
} from '../types/grammar';
import { computeSrsInfo } from '../utils/bookmarks';
import { resolveReaderShortcut } from '../utils/keyboardShortcuts';
import { normalizeQuery } from '../utils/search';
import { DataTable } from './DataTable';
import { RecallMask } from './RecallMask';
import { SpeakButton } from './SpeakButton';
import { StudyActionBar } from './StudyActionBar';

interface ContrastCViewProps {
  selectedId: string;
  studyState: StudyStoreState;
  fontScale: ReadingFontScale;
  recallMode: boolean;
  shortcutsBlocked: boolean;
  canGoBack: boolean;
  onGoBack: () => void;
  onSelectItem: (id: string) => void;
  onNavigate: (target: NavTarget) => void;
  onToggleRecallMode: () => void;
  onToggleBookmark: (id: string, section: 'A' | 'B' | 'C') => void;
  onChangeStatus: (id: string, section: 'A' | 'B' | 'C', status: StudyStatus) => void;
  onConfirmSrsReview: (id: string, section: 'A' | 'B' | 'C') => void;
  onChangeNote: (id: string, section: 'A' | 'B' | 'C', note: string) => void;
  onChangeFontScale: (scale: ReadingFontScale) => void;
}

function MistakeFixCard({
  wrong,
  fix,
  why,
}: {
  wrong: string;
  fix: string;
  why: string;
}) {
  return (
    <div className="border border-hairline rounded-xl overflow-hidden bg-paper">
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-hairline">
        <div className="p-4 bg-brick-tint/65 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-brick-ink">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Cần sửa</span>
          </div>
          <p className="text-[15px] font-medium text-ink leading-relaxed">{wrong}</p>
        </div>
        <div className="p-4 bg-sage-tint/70 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-ink">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Cách sửa</span>
          </div>
          <p className="text-[15px] font-medium text-ink leading-relaxed">{fix}</p>
        </div>
      </div>
      {why && (
        <div className="px-4 py-3 border-t border-hairline bg-surface text-sm text-ink-secondary leading-relaxed">
          <strong className="font-semibold text-ink">Vì sao: </strong>
          {why}
        </div>
      )}
    </div>
  );
}

function ExampleList({
  examples,
  recallMode,
  itemKey,
}: {
  examples: ContrastExample[];
  recallMode: boolean;
  itemKey: string;
}) {
  return (
    <div className="divide-y divide-hairline border border-hairline rounded-xl bg-paper overflow-hidden">
      {examples.map((ex, idx) => (
        <div key={idx} className="p-4 sm:p-5 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[17px] font-medium text-ink leading-relaxed">{ex.jp}</p>
            <SpeakButton
              text={ex.jp}
              label={`Nghe ví dụ tiếng Nhật số ${idx + 1}`}
              compact
            />
          </div>
          <RecallMask
            active={recallMode}
            resetKey={`${itemKey}-ex-${idx}`}
            revealLabel="Bấm để hiện nghĩa tiếng Việt & giải thích"
            inline
          >
            <div className="space-y-1">
              <p className="text-sm text-ink-secondary leading-relaxed">{ex.vi}</p>
              <p className="text-xs text-ink-muted leading-relaxed pt-0.5">{ex.note}</p>
            </div>
          </RecallMask>
        </div>
      ))}
    </div>
  );
}

export function ContrastCView({
  selectedId,
  studyState,
  fontScale,
  recallMode,
  shortcutsBlocked,
  canGoBack,
  onGoBack,
  onSelectItem,
  onNavigate,
  onToggleRecallMode,
  onToggleBookmark,
  onChangeStatus,
  onConfirmSrsReview,
  onChangeNote,
  onChangeFontScale,
}: ContrastCViewProps) {
  const [inlineQuery, setInlineQuery] = useState('');
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  useDialogScrollLock(mobileListOpen, mobileDrawerRef);
  const [showAllCSources, setShowAllCSources] = useState(false);

  const filteredItems = useMemo(() => {
    const q = normalizeQuery(inlineQuery);
    if (!q) return dataset.contrastC;
    return dataset.contrastC.filter((item) => {
      const hay = normalizeQuery(
        `${item.id} ${item.title} ${item.patterns} ${item.howToChoose} ${item.genkiAnchors.join(' ')}`
      );
      return hay.includes(q);
    });
  }, [inlineQuery]);

  const activeItem: ContrastCItem =
    dataset.contrastC.find((x) => x.id === selectedId) ??
    filteredItems[0] ??
    dataset.contrastC[0];

  const listContainerRef = useRef<HTMLUListElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const container = listContainerRef.current;
    const activeEl = activeItemRef.current;
    if (!container || !activeEl) return;
    const containerRect = container.getBoundingClientRect();
    if (containerRect.height === 0) return;
    const activeRect = activeEl.getBoundingClientRect();
    const isAbove = activeRect.top < containerRect.top + 12;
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

  const activeRecord = studyState.records[activeItem.id];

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
        onToggleBookmark(activeItem.id, 'C');
      } else if (action === 'master') {
        e.preventDefault();
        const srs = computeSrsInfo(activeRecord);
        if (activeRecord?.status === 'mastered' && srs?.isDue) {
          onConfirmSrsReview(activeItem.id, 'C');
        } else {
          onChangeStatus(
            activeItem.id,
            'C',
            activeRecord?.status === 'mastered' ? 'none' : 'mastered'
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
    activeRecord,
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

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-3.5 border-b border-hairline space-y-2 bg-paper/60">
        <input
          type="text"
          value={inlineQuery}
          onChange={(e) => setInlineQuery(e.target.value)}
          placeholder="Lọc 30 nhóm đối chiếu (ても, たら, C06)..."
          aria-label="Lọc danh sách nhóm đối chiếu C"
          className="w-full px-3 py-1.5 text-xs bg-surface border border-hairline-strong rounded-lg text-ink placeholder:text-ink-subtle focus:border-indigo-ink focus:outline-none"
        />
        <p className="text-xs text-ink-muted tabular-nums">
          Hiển thị {filteredItems.length}/30 nhóm đối chiếu
        </p>
      </div>

      <ul
        ref={listContainerRef}
        className="flex-1 overflow-y-auto calm-scroll overscroll-contain divide-y divide-hairline"
      >
        {filteredItems.map((item) => {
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
  );

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Mobile List Button */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileListOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium bg-surface border border-hairline-strong rounded-lg text-ink cursor-pointer"
        >
          <List className="w-4 h-4 text-ink-muted" aria-hidden="true" />
          <span>30 nhóm đối chiếu ({filteredItems.length}/30)</span>
        </button>
      </div>

      {mobileListOpen && (
        <div
          ref={mobileDrawerRef}
          className="fixed inset-0 z-40 lg:hidden bg-ink/25 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Danh mục 30 nhóm đối chiếu C"
        >
          <div className="w-[88vw] max-w-sm bg-surface h-full flex flex-col border-r border-hairline-strong">
            <div className="px-4 py-3 border-b border-hairline flex items-center justify-between">
              <span className="text-sm font-semibold text-ink">
                30 nhóm đối chiếu C
              </span>
              <button
                type="button"
                onClick={() => setMobileListOpen(false)}
                aria-label="Đóng danh mục nhóm đối chiếu"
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
          aria-label="Danh sách 30 nhóm đối chiếu C"
          className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-[76px] h-[calc(100vh-100px)] bg-surface border border-hairline rounded-xl overflow-hidden"
        >
          {sidebarContent}
        </aside>

        <article className="lg:col-span-8 xl:col-span-9 bg-surface paper-sheet border border-hairline rounded-xl p-6 sm:p-8 lg:p-10">
          <div className="max-w-[74ch] space-y-6">
            {/* Header & Metadata */}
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
                <span>Nhóm đối chiếu &amp; phân biệt</span>
                <span aria-hidden="true">·</span>
                <span>{activeItem.genkiAnchors.length} mốc GENKI</span>
              </div>

              <h1 className="font-serif text-2xl sm:text-[30px] font-semibold text-ink tracking-[-0.01em] leading-snug">
                {activeItem.title}
              </h1>

              <p className="text-sm text-ink-secondary">
                <strong className="font-medium text-ink">Các mẫu đối chiếu: </strong>
                {activeItem.patterns}
              </p>
            </div>

            <StudyActionBar
              itemId={activeItem.id}
              itemLabel={activeItem.title}
              section="C"
              record={activeRecord}
              fontScale={fontScale}
              recallMode={recallMode}
              onToggleRecallMode={onToggleRecallMode}
              onToggleBookmark={onToggleBookmark}
              onChangeStatus={onChangeStatus}
              onConfirmSrsReview={onConfirmSrsReview}
              onChangeNote={onChangeNote}
              onChangeFontScale={onChangeFontScale}
            />

            <div className={`space-y-7 ${scaleClass}`}>
              {/* Decision Rule */}
              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-ink-muted">Cách chọn</h2>
                <RecallMask
                  active={recallMode}
                  resetKey={`${activeItem.id}-how-to-choose`}
                  revealLabel="Bấm để xem quy tắc Cách chọn"
                >
                  <div className="p-4 sm:p-5 bg-indigo-tint/45 border border-indigo-border/70 rounded-xl text-ink leading-relaxed">
                    {activeItem.howToChoose}
                  </div>
                </RecallMask>
              </section>

              {/* Optional Comparison Table */}
              {activeItem.comparisonTable && (
                <section className="space-y-2">
                  <h2 className="text-sm font-semibold text-ink-muted">
                    Bảng phân biệt nhanh
                  </h2>
                  <DataTable
                    table={activeItem.comparisonTable}
                    caption={`Bảng đối chiếu ${activeItem.id}`}
                  />
                </section>
              )}

              {/* Formation */}
              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-ink-muted">Cách kết hợp</h2>
                <p className="text-ink-secondary">{activeItem.formation}</p>
              </section>

              {/* Conditions & Limits */}
              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-ink-muted">
                  Điều kiện và giới hạn
                </h2>
                <p className="text-ink-secondary">{activeItem.conditionsAndLimits}</p>
              </section>

              {/* Contrasting Examples */}
              <section className="space-y-2.5">
                <h2 className="text-sm font-semibold text-ink-muted">
                  Ví dụ đối chiếu
                </h2>
                <ExampleList
                  examples={activeItem.examples}
                  recallMode={recallMode}
                  itemKey={activeItem.id}
                />
              </section>

              {/* Interchangeability */}
              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-ink-muted">
                  Có thay được không?
                </h2>
                <p className="text-ink-secondary">{activeItem.interchangeable}</p>
              </section>

              {/* Mistake & Fix */}
              <section className="space-y-2.5">
                <h2 className="text-sm font-semibold text-ink-muted">
                  Lỗi dễ gặp và cách sửa
                </h2>
                <MistakeFixCard
                  wrong={activeItem.mistakeWrong}
                  fix={activeItem.mistakeFix}
                  why={activeItem.mistakeWhy}
                />
              </section>

              {/* Optional Scope Note */}
              {activeItem.scopeNote && (
                <section className="p-4 bg-paper border border-hairline rounded-lg text-xs text-ink-muted leading-relaxed">
                  <strong className="font-semibold text-ink-secondary">Phạm vi: </strong>
                  {activeItem.scopeNote}
                </section>
              )}

              {/* Embedded Sub-Section (e.g., C22 Embedded Questions) */}
              {activeItem.subSection && (
                <section className="pt-7 mt-7 border-t border-hairline-strong space-y-6">
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-indigo-ink">
                      Mục mở rộng trong {activeItem.id}
                    </p>
                    <h2 className="font-serif text-xl font-semibold text-ink">
                      {activeItem.subSection.title}
                    </h2>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-ink-muted">Cách chọn</h3>
                    <div className="p-4 bg-indigo-tint/45 border border-indigo-border/70 rounded-xl text-ink">
                      {activeItem.subSection.howToChoose}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-ink-muted">Cách kết hợp</h3>
                    <p className="text-ink-secondary">{activeItem.subSection.formation}</p>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-ink-muted">
                      Điều kiện và giới hạn
                    </h3>
                    <p className="text-ink-secondary">
                      {activeItem.subSection.conditionsAndLimits}
                    </p>
                  </div>

                  {activeItem.subSection.examples.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-sm font-semibold text-ink-muted">
                        Ví dụ đối chiếu
                      </h3>
                      <ExampleList
                        examples={activeItem.subSection.examples}
                        recallMode={recallMode}
                        itemKey={`${activeItem.id}-sub`}
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-ink-muted">
                      Có thay được không?
                    </h3>
                    <p className="text-ink-secondary">
                      {activeItem.subSection.interchangeable}
                    </p>
                  </div>

                  {activeItem.subSection.mistakeWrong && (
                    <MistakeFixCard
                      wrong={activeItem.subSection.mistakeWrong}
                      fix={activeItem.subSection.mistakeFix}
                      why={activeItem.subSection.mistakeWhy}
                    />
                  )}
                </section>
              )}

              {/* Clickable GENKI A Anchors */}
              <section className="space-y-3 pt-4 border-t border-hairline">
                <h2 className="text-sm font-semibold text-ink-muted">
                  Mốc ngữ pháp trong GENKI (Phần A)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeItem.genkiAnchors.map((aid) => {
                    const aItem = aById.get(aid);
                    return (
                      <button
                        key={aid}
                        type="button"
                        onClick={() => onNavigate({ tab: 'grammarA', itemId: aid })}
                        className="p-3 bg-paper border border-hairline rounded-lg hover:border-indigo-ink/50 transition-colors text-left flex items-center justify-between gap-2 cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-medium text-indigo-ink block">
                            {aid}
                          </span>
                          <span className="text-sm font-medium text-ink group-hover:text-indigo-ink transition-colors truncate block">
                            {aItem?.title ?? aid}
                          </span>
                        </div>
                        <ArrowRight
                          className="w-4 h-4 text-ink-subtle group-hover:text-indigo-ink shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Item Source Line */}
              {activeItem.sources && (
                <p className="text-xs text-ink-muted pt-3 border-t border-hairline leading-relaxed">
                  <strong className="font-medium text-ink-secondary">
                    Nguồn đối chiếu:{' '}
                  </strong>
                  {activeItem.sources}
                </p>
              )}
            </div>

            {/* Prev / Next Contrast Group */}
            <nav
              aria-label="Chuyển nhóm đối chiếu kế tiếp"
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
                    Nhóm trước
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
                    Nhóm tiếp theo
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

            {/* Collapsible Reference Sources for Part C */}
            <div className="pt-6 border-t border-hairline">
              <button
                type="button"
                onClick={() => setShowAllCSources((v) => !v)}
                aria-expanded={showAllCSources}
                className="w-full flex items-center justify-between text-left py-1 cursor-pointer group"
              >
                <span className="text-sm font-semibold text-ink-secondary group-hover:text-indigo-ink transition-colors">
                  Danh mục nguồn tham khảo phần C ({dataset.cSources.length} tài liệu)
                </span>
                {showAllCSources ? (
                  <ChevronUp className="w-4 h-4 text-ink-muted" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-ink-muted" />
                )}
              </button>
              {showAllCSources && (
                <dl className="mt-4 space-y-2 text-xs text-ink-secondary max-h-80 overflow-y-auto calm-scroll pr-2">
                  {dataset.cSources.map((src) => (
                    <div key={src.code} className="pb-2 border-b border-hairline last:border-b-0">
                      <dt className="font-medium text-ink">
                        <span className="font-mono text-indigo-ink mr-2">{src.code}</span>
                        {src.title}
                      </dt>
                      {src.description && (
                        <dd className="text-ink-muted mt-0.5">{src.description}</dd>
                      )}
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
