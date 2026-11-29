import { ArrowRight, Clock, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataset, getItemSummary } from '../data/grammarData';
import { useDialogScrollLock } from '../hooks/useDialogScrollLock';
import type { NavTarget, SearchHit, StudyStoreState } from '../types/grammar';
import { searchGrammar } from '../utils/search';

interface QuickSearchModalProps {
  open: boolean;
  studyState: StudyStoreState;
  onClose: () => void;
  onNavigate: (target: NavTarget) => void;
}

const SUGGESTIONS = [
  'ても',
  'たら',
  'てある',
  'はず',
  'kính ngữ',
  'điều kiện',
  'nhượng bộ',
  'A-L17-03',
  'C02',
];

const CATEGORY_TABS: Array<{ id: 'ALL' | 'A' | 'B' | 'C' | 'GROUP'; label: string }> = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'A', label: 'Ngữ pháp A' },
  { id: 'B', label: 'Bổ sung B' },
  { id: 'C', label: 'Đối chiếu C' },
  { id: 'GROUP', label: '12 Nhóm' },
];

const SECTION_LABELS: Record<SearchHit['section'], string> = {
  A: 'Ngữ pháp A',
  B: 'Bổ sung B',
  C: 'Đối chiếu C',
  GROUP: 'Nhóm chức năng',
};

export function QuickSearchModal({
  open,
  studyState,
  onClose,
  onNavigate,
}: QuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'ALL' | 'A' | 'B' | 'C' | 'GROUP'>('ALL');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialogScrollLock(open, dialogRef);

  useEffect(() => {
    if (open) {
      setSelectedIndex(0);
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return searchGrammar(dataset, query, { category, limit: 30 });
  }, [query, category]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, category]);

  const handleSelectHit = (hit: SearchHit) => {
    if (hit.section === 'A') {
      onNavigate({ tab: 'grammarA', itemId: hit.id });
    } else if (hit.section === 'B') {
      onNavigate({ tab: 'grammarB', itemId: hit.id });
    } else if (hit.section === 'C') {
      onNavigate({ tab: 'contrastC', itemId: hit.id });
    } else {
      onNavigate({ tab: 'grammarA', groupFilter: hit.id });
    }
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown' && results.length > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % results.length);
      } else if (e.key === 'ArrowUp' && results.length > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
      } else if (e.key === 'Enter' && results.length > 0) {
        e.preventDefault();
        const chosen = results[selectedIndex];
        if (chosen) handleSelectHit(chosen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, selectedIndex, onClose]);

  if (!open) return null;

  const recentItems = studyState.recentIds
    .slice(0, 6)
    .map((r) => getItemSummary(r.id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/25 backdrop-blur-[2px] px-4 pt-[8vh] sm:pt-[11vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Tra cứu nhanh ngữ pháp GENKI"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-surface border border-hairline-strong rounded-xl shadow-lg overflow-hidden">
        {/* Search Input Row */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-hairline">
          <Search className="w-5 h-5 text-ink-muted shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nhập mẫu tiếng Nhật (ても, てある), tiếng Việt (điều kiện), hoặc mã (A-L17-03, C02)..."
            aria-label="Ô tìm kiếm ngữ pháp"
            className="w-full bg-transparent text-[15px] text-ink placeholder:text-ink-subtle focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="p-1 text-ink-muted hover:text-ink rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp tra cứu nhanh"
            className="px-2 py-1 text-xs font-mono text-ink-muted hover:text-ink border border-hairline rounded-md cursor-pointer"
          >
            Esc
          </button>
        </div>

        {/* Category Segmented Filter */}
        <div className="flex items-center justify-between gap-2 px-4 py-2 bg-paper border-b border-hairline overflow-x-auto">
          <div className="flex items-center gap-1">
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-surface text-indigo-ink border border-hairline-strong'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          {query.trim() && (
            <span className="text-xs text-ink-muted tabular-nums whitespace-nowrap shrink-0">
              {results.length} kết quả
            </span>
          )}
        </div>

        {/* Results or Suggestions */}
        <div className="max-h-[58vh] overflow-y-auto calm-scroll overscroll-contain">
          {!query.trim() ? (
            <div className="p-5 space-y-6">
              <div>
                <p className="text-xs font-medium text-ink-muted mb-2.5">
                  Gợi ý tra cứu nhanh
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setQuery(s)}
                      className="px-3 py-1.5 text-sm text-ink-secondary bg-paper border border-hairline rounded-lg hover:border-indigo-ink/50 hover:text-indigo-ink transition-colors cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {recentItems.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-ink-muted mb-2 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    Xem gần đây
                  </p>
                  <div className="divide-y divide-hairline border-t border-b border-hairline">
                    {recentItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onNavigate({
                            tab:
                              item.section === 'A'
                                ? 'grammarA'
                                : item.section === 'B'
                                  ? 'grammarB'
                                  : 'contrastC',
                            itemId: item.id,
                          });
                          onClose();
                        }}
                        className="w-full py-2.5 px-2 flex items-center justify-between gap-3 text-left hover:bg-paper transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2.5">
                            <span className="font-mono text-xs text-indigo-ink shrink-0">
                              {item.id}
                            </span>
                            <span className="text-sm font-medium text-ink truncate">
                              {item.title}
                            </span>
                          </div>
                          <p className="text-xs text-ink-muted mt-0.5 truncate">
                            {item.meta}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-ink-subtle shrink-0" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : results.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-ink">
                Không tìm thấy mục nào khớp với “{query}”
              </p>
              <p className="text-xs text-ink-muted mt-1.5">
                Thử tìm bằng từ khóa ngắn hơn như ても, たら, てある, kính ngữ, hoặc mã bài như L18.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-hairline" role="listbox" aria-label="Kết quả tìm kiếm">
              {results.map((hit, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <li key={`${hit.section}-${hit.id}`} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => handleSelectHit(hit)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`w-full px-4 py-3 text-left transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                        isSelected ? 'bg-indigo-tint/70' : 'hover:bg-paper'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs text-ink-muted mb-0.5">
                          <span className="font-mono font-medium text-indigo-ink">
                            {hit.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{SECTION_LABELS[hit.section]}</span>
                        </div>
                        <p className="text-sm font-semibold text-ink">
                          {hit.title}
                        </p>
                        <p className="text-xs text-ink-secondary mt-1 line-clamp-2">
                          {hit.snippet}
                        </p>
                      </div>
                      <ArrowRight
                        className={`w-4 h-4 mt-1 shrink-0 transition-opacity ${
                          isSelected ? 'text-indigo-ink opacity-100' : 'text-ink-subtle opacity-40'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Quiet Footer Hint */}
        <div className="px-4 py-2 bg-paper border-t border-hairline flex items-center justify-between text-xs text-ink-muted">
          <span>Hỗ trợ tìm không dấu tiếng Việt, Hiragana/Kanji và mã A/B/C</span>
          <span className="hidden sm:inline font-mono">↑↓ chọn · Enter mở</span>
        </div>
      </div>
    </div>
  );
}
