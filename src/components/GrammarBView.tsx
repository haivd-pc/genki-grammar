import { ArrowLeft, ArrowRight, Bookmark, Check, List, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { aById, bById, cById, dataset } from '../data/grammarData';
import { useDialogScrollLock } from '../hooks/useDialogScrollLock';
import type {
  BCategory,
  GrammarBItem,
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

interface GrammarBViewProps {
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

type BSubTab = 'profiles' | 'belongsToA' | 'coverage' | 'sources';

const CATEGORY_LABELS: Record<BCategory, string> = {
  E: 'Expression Notes',
  U: 'Useful Expressions',
  C: 'Culture Notes',
};

export function GrammarBView({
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
}: GrammarBViewProps) {
  const [subTab, setSubTab] = useState<BSubTab>('profiles');
  const [catFilter, setCatFilter] = useState<'ALL' | BCategory>('ALL');
  const [inlineQuery, setInlineQuery] = useState('');
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  useDialogScrollLock(mobileListOpen, mobileDrawerRef);

  const filteredItems = useMemo(() => {
    const q = normalizeQuery(inlineQuery);
    return dataset.grammarB.filter((item) => {
      if (catFilter !== 'ALL' && item.category !== catFilter) return false;
      if (q) {
        const hay = normalizeQuery(
          `${item.id} ${item.title} ${item.formation} ${item.functionDesc} ${item.exampleJp}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catFilter, inlineQuery]);

  const activeItem: GrammarBItem =
    dataset.grammarB.find((x) => x.id === selectedId) ??
    filteredItems[0] ??
    dataset.grammarB[0];

  const listContainerRef = useRef<HTMLUListElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (subTab !== 'profiles') return;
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
  }, [activeItem.id, subTab, mobileListOpen]);

  const activeIdx = filteredItems.findIndex((x) => x.id === activeItem.id);
  const prevItem = activeIdx > 0 ? filteredItems[activeIdx - 1] : null;
  const nextItem =
    activeIdx >= 0 && activeIdx < filteredItems.length - 1
      ? filteredItems[activeIdx + 1]
      : null;

  const activeRecord = studyState.records[activeItem.id];

  useEffect(() => {
    if (subTab !== 'profiles') return;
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
        onToggleBookmark(activeItem.id, 'B');
      } else if (action === 'master') {
        e.preventDefault();
        const srs = computeSrsInfo(activeRecord);
        if (activeRecord?.status === 'mastered' && srs?.isDue) {
          onConfirmSrsReview(activeItem.id, 'B');
        } else {
          onChangeStatus(
            activeItem.id,
            'B',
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
    subTab,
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
      <div className="p-3.5 border-b border-hairline space-y-2.5 bg-paper/60">
        <div
          role="group"
          aria-label="Lọc loại ghi chú B"
          className="grid grid-cols-4 gap-1 p-0.5 bg-surface-muted rounded-lg border border-hairline"
        >
          {(
            [
              { id: 'ALL', label: 'Tất cả' },
              { id: 'E', label: 'E' },
              { id: 'U', label: 'U' },
              { id: 'C', label: 'C' },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`px-2 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                catFilter === c.id
                  ? 'bg-surface text-indigo-ink border-hairline-strong'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={inlineQuery}
          onChange={(e) => setInlineQuery(e.target.value)}
          placeholder="Lọc hồ sơ bổ sung B..."
          aria-label="Lọc danh sách hồ sơ bổ sung B"
          className="w-full px-3 py-1.5 text-xs bg-surface border border-hairline-strong rounded-lg text-ink placeholder:text-ink-subtle focus:border-indigo-ink focus:outline-none"
        />
        <p className="text-xs text-ink-muted tabular-nums">
          Hiển thị {filteredItems.length}/{dataset.grammarB.length} hồ sơ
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
      {/* Sub-navigation bar for B */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-hairline">
        <div>
          <h1 className="font-serif text-xl sm:text-2xl font-semibold text-ink">
            B — Ngữ pháp &amp; Biểu đạt bổ sung
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Expression Notes (E) · Useful Expressions (U) · Culture Notes (C)
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Các mục con của Phần B"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-surface-muted border border-hairline rounded-xl w-fit"
        >
          {(
            [
              { id: 'profiles', label: `Hồ sơ bổ sung (${dataset.grammarB.length})` },
              { id: 'belongsToA', label: 'Chi tiết thuộc A' },
              { id: 'coverage', label: 'Bảng phủ nguồn E/U/C' },
              { id: 'sources', label: 'Tiêu chí & Nguồn' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={subTab === t.id}
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                subTab === t.id
                  ? 'bg-surface text-indigo-ink border-hairline-strong'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'profiles' && (
        <>
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileListOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium bg-surface border border-hairline-strong rounded-lg text-ink cursor-pointer"
            >
              <List className="w-4 h-4 text-ink-muted" aria-hidden="true" />
              <span>Danh sách hồ sơ B ({filteredItems.length})</span>
            </button>
          </div>

          {mobileListOpen && (
            <div
              ref={mobileDrawerRef}
              className="fixed inset-0 z-40 lg:hidden bg-ink/25 flex"
              role="dialog"
              aria-modal="true"
              aria-label="Danh sách hồ sơ bổ sung B"
            >
              <div className="w-[88vw] max-w-sm bg-surface h-full flex flex-col border-r border-hairline-strong">
                <div className="px-4 py-3 border-b border-hairline flex items-center justify-between">
                  <span className="text-sm font-semibold text-ink">Hồ sơ bổ sung B</span>
                  <button
                    type="button"
                    onClick={() => setMobileListOpen(false)}
                    aria-label="Đóng danh sách hồ sơ B"
                    className="p-1.5 text-ink-muted hover:text-ink rounded-lg cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-hidden">{sidebarContent}</div>
              </div>
              <button
                type="button"
                aria-label="Đóng nền danh sách"
                className="flex-1"
                onClick={() => setMobileListOpen(false)}
              />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <aside
              aria-label="Danh sách hồ sơ bổ sung B"
              className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-[76px] h-[calc(100vh-140px)] bg-surface border border-hairline rounded-xl overflow-hidden"
            >
              {sidebarContent}
            </aside>

            <article className="lg:col-span-8 xl:col-span-9 bg-surface paper-sheet border border-hairline rounded-xl p-6 sm:p-8 lg:p-10">
              <div className="max-w-[74ch] space-y-6">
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
                    <span>{activeItem.book} · Bài {activeItem.lesson}</span>
                    <span aria-hidden="true">·</span>
                    <span>{CATEGORY_LABELS[activeItem.category]}</span>
                    {activeItem.extendedFromSecondary && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Bổ sung L08 đã xác minh</span>
                      </>
                    )}
                  </div>

                  <h2 className="font-serif text-2xl sm:text-[30px] font-semibold text-ink tracking-[-0.01em] leading-snug">
                    {activeItem.title}
                  </h2>
                </div>

                <StudyActionBar
                  itemId={activeItem.id}
                  itemLabel={activeItem.title}
                  section="B"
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

                <div className={`space-y-6 ${scaleClass}`}>
                  <section className="space-y-2">
                    <h3 className="text-sm font-semibold text-ink-muted">
                      Cách tạo / nhận diện
                    </h3>
                    <RecallMask
                      active={recallMode}
                      resetKey={`${activeItem.id}-formation`}
                      revealLabel="Bấm để xem Cách tạo / nhận diện"
                    >
                      <div className="p-4 bg-paper border border-hairline rounded-lg text-ink font-medium">
                        {activeItem.formation}
                      </div>
                    </RecallMask>
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-sm font-semibold text-ink-muted">Chức năng</h3>
                    <p className="text-ink-secondary">{activeItem.functionDesc}</p>
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-sm font-semibold text-ink-muted">
                      Sắc thái và giới hạn
                    </h3>
                    <p className="text-ink-secondary">{activeItem.nuanceAndLimits}</p>
                  </section>

                  {activeItem.exampleJp && (
                    <section className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-ink-muted">Ví dụ</h3>
                        <SpeakButton
                          text={activeItem.exampleJp}
                          label={`Nghe phát âm ví dụ ${activeItem.id}`}
                        />
                      </div>
                      <div className="p-5 bg-paper border border-hairline rounded-lg space-y-2">
                        <p className="text-lg font-medium text-ink leading-relaxed">
                          {activeItem.exampleJp}
                        </p>
                        {activeItem.exampleVi && (
                          <RecallMask
                            active={recallMode}
                            resetKey={`${activeItem.id}-example-vi`}
                            revealLabel="Bấm để hiện nghĩa tiếng Việt"
                            inline
                          >
                            <p className="text-sm text-ink-secondary">
                              {activeItem.exampleVi}
                            </p>
                          </RecallMask>
                        )}
                      </div>
                    </section>
                  )}

                  {/* Cross-links to A, B, C */}
                  {(activeItem.linkedA.length > 0 ||
                    activeItem.linkedC.length > 0 ||
                    activeItem.linkedB.length > 0) && (
                    <section className="space-y-3 pt-4 border-t border-hairline">
                      <h3 className="text-sm font-semibold text-ink-muted">
                        Liên kết qua lại (A / B / C)
                      </h3>
                      <div className="space-y-2">
                        {activeItem.linkedA.map((aid) => {
                          const target = aById.get(aid);
                          return (
                            <button
                              key={aid}
                              type="button"
                              onClick={() => onNavigate({ tab: 'grammarA', itemId: aid })}
                              className="w-full p-3 bg-paper border border-hairline rounded-lg hover:border-indigo-ink/50 text-left flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="text-sm text-ink truncate">
                                <span className="font-mono text-xs text-indigo-ink mr-2">
                                  {aid}
                                </span>
                                {target?.title}
                              </span>
                              <ArrowRight className="w-4 h-4 text-ink-subtle shrink-0" />
                            </button>
                          );
                        })}
                        {activeItem.linkedC.map((cid) => {
                          const target = cById.get(cid);
                          return (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => onNavigate({ tab: 'contrastC', itemId: cid })}
                              className="w-full p-3 bg-paper border border-hairline rounded-lg hover:border-indigo-ink/50 text-left flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="text-sm text-ink truncate">
                                <span className="font-mono text-xs text-indigo-ink mr-2">
                                  {cid}
                                </span>
                                {target?.title}
                              </span>
                              <ArrowRight className="w-4 h-4 text-ink-subtle shrink-0" />
                            </button>
                          );
                        })}
                        {activeItem.linkedB.map((bid) => {
                          const target = bById.get(bid);
                          return (
                            <button
                              key={bid}
                              type="button"
                              onClick={() => onSelectItem(bid)}
                              className="w-full p-3 bg-paper border border-hairline rounded-lg hover:border-indigo-ink/50 text-left flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="text-sm text-ink truncate">
                                <span className="font-mono text-xs text-indigo-ink mr-2">
                                  {bid}
                                </span>
                                {target?.title}
                              </span>
                              <ArrowRight className="w-4 h-4 text-ink-subtle shrink-0" />
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Provenance / Verification Metadata */}
                  <section className="pt-4 border-t border-hairline space-y-2 text-xs text-ink-muted leading-relaxed">
                    <p>
                      <strong className="font-medium text-ink-secondary">Vị trí sách: </strong>
                      {activeItem.location}
                    </p>
                    <p>
                      <strong className="font-medium text-ink-secondary">Mức xác nhận: </strong>
                      {activeItem.verificationStatus}
                    </p>
                    <p>
                      <strong className="font-medium text-ink-secondary">Nguồn: </strong>
                      {activeItem.sources}
                    </p>
                  </section>
                </div>

                {/* Prev / Next */}
                <nav className="pt-6 border-t border-hairline grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {prevItem ? (
                    <button
                      type="button"
                      onClick={() => onSelectItem(prevItem.id)}
                      className="p-3.5 rounded-lg border border-hairline hover:border-indigo-ink/50 hover:bg-paper transition-colors text-left cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Hồ sơ trước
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
                        Hồ sơ tiếp theo
                        <ArrowRight className="w-3.5 h-3.5" />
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
              </div>
            </article>
          </div>
        </>
      )}

      {subTab === 'belongsToA' && (
        <section className="max-w-4xl space-y-4">
          <h2 className="text-lg font-semibold text-ink">
            Các chi tiết thuộc A, không tạo thêm mục B
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Những biến thể hoặc chú thích sau nằm trực tiếp trong giải thích của mục ngữ pháp chính A, không được tách thành hồ sơ bổ sung B riêng.
          </p>
          <DataTable
            caption="Các chi tiết thuộc phần A"
            table={{
              headers: ['Điểm cần nhận diện', 'Vị trí đúng', 'Ý nghĩa khi phân loại'],
              rows: dataset.belongsToA.map((r) => [r.point, r.location, r.meaning]),
            }}
          />
        </section>
      )}

      {subTab === 'coverage' && (
        <section className="space-y-4">
          <div className="max-w-3xl space-y-2">
            <h2 className="text-lg font-semibold text-ink">
              Bảng phủ nguồn Expression Notes (E), Useful Expressions (U) và Culture Notes (C) theo bài
            </h2>
            <p className="text-xs text-ink-muted leading-relaxed">
              {dataset.coverageLegend}
            </p>
          </div>

          <DataTable
            caption="Bảng phủ nguồn E/U/C theo từng bài L01 đến L23"
            table={{
              headers: ['Bài', 'Expression Notes (E)', 'Useful Expressions (U)', 'Culture Notes'],
              rows: dataset.coverageRows.map((r) => [
                r.lessonLabel,
                r.expressionNotes,
                r.usefulExpressions,
                r.cultureNotes,
              ]),
            }}
          />

          <p className="text-xs text-ink-muted leading-relaxed max-w-3xl">
            {dataset.coverageFooter}
          </p>
        </section>
      )}

      {subTab === 'sources' && (
        <section className="max-w-3xl space-y-8">
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-ink">Phạm vi và các mức xác nhận</h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              {dataset.grammarBIntro}
            </p>
            <p className="text-sm text-ink-secondary leading-relaxed">
              {dataset.grammarBNote}
            </p>
            <dl className="space-y-3 pt-2">
              {dataset.grammarBVerificationLevels.map((lvl, idx) => (
                <div key={idx} className="p-4 bg-surface border border-hairline rounded-lg">
                  <dt className="text-sm font-semibold text-ink">{lvl.label}</dt>
                  <dd className="text-sm text-ink-secondary mt-1 leading-relaxed">
                    {lvl.description}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="space-y-3 pt-4 border-t border-hairline">
            <h2 className="text-lg font-semibold text-ink">Điều kiện để xác nhận B đầy đủ</h2>
            <div className="space-y-2.5 text-sm text-ink-secondary leading-relaxed">
              {dataset.bVerificationConditions.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-hairline">
            <h2 className="text-lg font-semibold text-ink">
              Nguồn tham chiếu của B ({dataset.bSources.length} nguồn)
            </h2>
            <dl className="space-y-2.5 text-sm">
              {dataset.bSources.map((src) => (
                <div key={src.code} className="pb-2.5 border-b border-hairline last:border-b-0">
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
        </section>
      )}
    </div>
  );
}
