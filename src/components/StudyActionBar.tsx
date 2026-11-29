import { Bookmark, Check, Clock, Eye, EyeOff, RotateCcw, StickyNote } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ItemStudyRecord, ReadingFontScale, StudyStatus } from '../types/grammar';
import { computeSrsInfo, formatShortDateVi } from '../utils/bookmarks';

interface StudyActionBarProps {
  itemId: string;
  itemLabel: string;
  section: 'A' | 'B' | 'C';
  record?: ItemStudyRecord;
  fontScale: ReadingFontScale;
  recallMode?: boolean;
  onToggleRecallMode?: () => void;
  onToggleBookmark: (id: string, section: 'A' | 'B' | 'C') => void;
  onChangeStatus: (id: string, section: 'A' | 'B' | 'C', status: StudyStatus) => void;
  onConfirmSrsReview: (id: string, section: 'A' | 'B' | 'C') => void;
  onChangeNote: (id: string, section: 'A' | 'B' | 'C', note: string) => void;
  onChangeFontScale: (scale: ReadingFontScale) => void;
}

const STATUS_OPTIONS: Array<{ id: StudyStatus; label: string }> = [
  { id: 'none', label: 'Chưa đánh dấu' },
  { id: 'review', label: 'Đang ôn' },
  { id: 'mastered', label: 'Đã nắm' },
];

export function StudyActionBar({
  itemId,
  itemLabel,
  section,
  record,
  fontScale,
  recallMode = false,
  onToggleRecallMode,
  onToggleBookmark,
  onChangeStatus,
  onConfirmSrsReview,
  onChangeNote,
  onChangeFontScale,
}: StudyActionBarProps) {
  const bookmarked = Boolean(record?.bookmarked);
  const status: StudyStatus = record?.status ?? 'none';
  const savedNote = record?.note ?? '';
  const srs = computeSrsInfo(record);

  const [noteOpen, setNoteOpen] = useState(savedNote.trim().length > 0);
  const [draftNote, setDraftNote] = useState(savedNote);
  const [justSaved, setJustSaved] = useState(false);

  // Only reset panel open state when switching to a different grammar item
  useEffect(() => {
    setDraftNote(savedNote);
    setNoteOpen(savedNote.trim().length > 0);
    setJustSaved(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  // Sync draft text if external sync updates savedNote without ever closing an open editor
  useEffect(() => {
    setDraftNote((prev) => (prev === savedNote ? prev : savedNote));
  }, [savedNote]);

  const handleNoteChange = (val: string) => {
    setDraftNote(val);
    onChangeNote(itemId, section, val);
    setJustSaved(true);
  };

  return (
    <div className="space-y-3 py-3 border-y border-hairline">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Leading group: Progress Status (Check) + Study Tools */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Study Status Segmented Control */}
          <div
            role="group"
            aria-label="Trạng thái học tập"
            className="inline-flex items-center p-0.5 bg-surface-muted rounded-lg border border-hairline"
          >
            {STATUS_OPTIONS.map((opt) => {
              const active = status === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeStatus(itemId, section, opt.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? opt.id === 'mastered'
                        ? 'bg-sage-tint text-sage-ink border-sage-border'
                        : opt.id === 'review'
                          ? 'bg-indigo-tint text-indigo-ink border-indigo-border'
                          : 'bg-surface text-ink border-hairline-strong shadow-2xs'
                      : 'border-transparent text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.id === 'mastered' && (
                    <Check
                      className={`w-3 h-3 shrink-0 ${
                        active ? 'text-sage-ink stroke-[2.5]' : 'text-ink-subtle'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Recall Mode Toggle */}
          {onToggleRecallMode && (
            <button
              type="button"
              onClick={onToggleRecallMode}
              aria-pressed={recallMode}
              title="Ẩn công thức và nghĩa tiếng Việt để tự kiểm tra (Phím H)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                recallMode
                  ? 'bg-indigo-ink text-surface border-indigo-ink'
                  : 'bg-surface text-ink-secondary border-hairline-strong hover:border-indigo-ink/40 hover:text-ink'
              }`}
            >
              {recallMode ? (
                <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>Tự kiểm tra</span>
            </button>
          )}

          {/* Note Toggle */}
          <button
            type="button"
            onClick={() => setNoteOpen((v) => !v)}
            aria-expanded={noteOpen}
            title={savedNote.trim().length > 0 ? 'Đã có ghi chú cá nhân' : 'Thêm ghi chú cá nhân'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              noteOpen || savedNote.trim().length > 0
                ? 'bg-indigo-tint/70 text-indigo-ink border-indigo-border'
                : 'bg-surface text-ink-secondary border-hairline-strong hover:text-ink'
            }`}
          >
            <span className="relative inline-flex shrink-0" aria-hidden="true">
              <StickyNote className="w-3.5 h-3.5" />
              {savedNote.trim().length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-indigo-ink" />
              )}
            </span>
            <span>Ghi chú</span>
          </button>
        </div>

        {/* Trailing group: Bookmark Ribbon + Font Size */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Bookmark Toggle */}
          <button
            type="button"
            onClick={() => onToggleBookmark(itemId, section)}
            aria-pressed={bookmarked}
            aria-label={bookmarked ? `Bỏ lưu dấu trang ${itemLabel}` : `Lưu dấu trang ${itemLabel}`}
            title={bookmarked ? 'Đã lưu dấu trang — bấm để bỏ lưu (Phím B)' : 'Lưu dấu trang (Phím B)'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              bookmarked
                ? 'bg-ochre-tint text-ochre-ink border-ochre-border'
                : 'bg-surface text-ink-secondary border-hairline-strong hover:border-ochre-border hover:text-ochre-ink'
            }`}
          >
            <Bookmark
              className="w-3.5 h-3.5 shrink-0"
              fill={bookmarked ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            <span>Dấu trang</span>
          </button>

          {/* Reading Font Size Switcher */}
          <div
            role="group"
            aria-label="Cỡ chữ đọc"
            className="inline-flex items-center gap-0.5 p-0.5 bg-surface-muted rounded-lg border border-hairline"
          >
            {(
              [
                { id: 'sm', label: 'A−', title: 'Cỡ chữ nhỏ' },
                { id: 'md', label: 'A', title: 'Cỡ chữ chuẩn' },
                { id: 'lg', label: 'A+', title: 'Cỡ chữ lớn' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.title}
                aria-label={opt.title}
                aria-pressed={fontScale === opt.id}
                onClick={() => onChangeFontScale(opt.id)}
                className={`w-7 py-1 text-xs font-medium rounded-md border transition-colors text-center cursor-pointer ${
                  fontScale === opt.id
                    ? 'bg-surface text-indigo-ink border-hairline-strong'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Spaced Repetition (SRS) Review Schedule Indicator */}
      {srs && (
        <div
          role={srs.isDue ? 'status' : undefined}
          aria-label="Chỉ báo ôn tập ngắt quãng SRS"
          className={`flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg border text-xs ${
            srs.isDue
              ? 'bg-ochre-tint border-ochre-border text-ink'
              : 'bg-paper border-hairline text-ink-secondary'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 tabular-nums">
            {srs.isDue ? (
              <RotateCcw className="w-3.5 h-3.5 text-ochre-ink shrink-0" aria-hidden="true" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-sage-ink shrink-0" aria-hidden="true" />
            )}
            <span className={`font-semibold ${srs.isDue ? 'text-ochre-ink' : 'text-sage-ink'}`}>
              {srs.isDue ? 'Đến hạn ôn SRS' : 'Lịch ôn SRS'}
            </span>
            <span aria-hidden="true" className="text-ink-subtle">·</span>
            <span className={srs.isDue ? 'font-medium text-ink' : 'text-ink-secondary'}>
              {srs.shortLabel}
              {!srs.isDue && ` (${srs.nextReviewDateLabel})`}
            </span>
            <span aria-hidden="true" className="text-ink-subtle">·</span>
            <span className="font-mono text-[11px] text-ink-muted">
              Mức {srs.level}/{srs.maxLevel}
            </span>
          </div>

          {srs.isDue ? (
            <button
              type="button"
              onClick={() => onConfirmSrsReview(itemId, section)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-surface text-ochre-ink border border-ochre-border hover:bg-ochre-ink hover:text-surface transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Xác nhận đã ôn (+{srs.nextIntervalDays} ngày)</span>
            </button>
          ) : (
            <span className="text-[11px] text-ink-muted tabular-nums shrink-0">
              Đã nắm gần nhất: {formatShortDateVi(srs.lastCompletedAt)}
            </span>
          )}
        </div>
      )}

      {/* Collapsible Personal Note Area */}
      {noteOpen && (
        <div className="pt-1">
          <div className="flex items-center justify-between min-h-5 mb-1.5">
            <label htmlFor={`note-${itemId}`} className="text-xs font-medium text-ink-muted">
              Ghi chú học tập cho {itemId}
            </label>
            <span
              aria-live="polite"
              className={`inline-flex items-center gap-1 text-xs text-sage-ink transition-opacity duration-200 ${
                justSaved ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Đã lưu
            </span>
          </div>
          <textarea
            id={`note-${itemId}`}
            rows={2}
            value={draftNote}
            onChange={(e) => handleNoteChange(e.target.value)}
            placeholder="Ghi lại câu ví dụ riêng, điểm hay nhầm hoặc mẹo ghi nhớ của bạn..."
            className="w-full px-3 py-2 text-sm text-ink bg-paper border border-hairline-strong rounded-lg placeholder:text-ink-subtle focus:border-indigo-ink focus:bg-surface focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-indigo-ink/25 transition-colors resize-y"
          />
        </div>
      )}
    </div>
  );
}
