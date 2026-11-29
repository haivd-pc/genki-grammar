import {
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Layers,
  RotateCcw,
  Shuffle,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dataset } from '../data/grammarData';
import { useDialogScrollLock } from '../hooks/useDialogScrollLock';
import type { GrammarAItem, NavTarget, StudyStatus, StudyStoreState } from '../types/grammar';
import { computeSrsInfo } from '../utils/bookmarks';
import {
  buildFlashcardDeck,
  summarizeFlashcardDeckCounts,
  type FlashcardDeckMode,
} from '../utils/flashcards';
import { stopJapaneseSpeech } from '../utils/speech';
import { SpeakButton } from './SpeakButton';

export interface FlashcardLaunchConfig {
  mode: FlashcardDeckMode;
  lesson?: number;
  customIds?: string[];
}

interface FlashcardModalProps {
  open: boolean;
  launchConfig: FlashcardLaunchConfig;
  studyState: StudyStoreState;
  onClose: () => void;
  onNavigate: (target: NavTarget) => void;
  onChangeStatus: (id: string, section: 'A' | 'B' | 'C', status: StudyStatus) => void;
  onConfirmSrsReview: (id: string, section: 'A' | 'B' | 'C') => void;
}

export function FlashcardModal({
  open,
  launchConfig,
  studyState,
  onClose,
  onNavigate,
  onChangeStatus,
  onConfirmSrsReview,
}: FlashcardModalProps) {
  const [deckMode, setDeckMode] = useState<FlashcardDeckMode>(launchConfig.mode);
  const [selectedLesson, setSelectedLesson] = useState<number>(launchConfig.lesson ?? 1);
  const [cards, setCards] = useState<GrammarAItem[]>([]);
  const [deckTitle, setDeckTitle] = useState('');
  const [deckSubtitle, setDeckSubtitle] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [rememberedIds, setRememberedIds] = useState<string[]>([]);
  const [missedItems, setMissedItems] = useState<GrammarAItem[]>([]);
  const [sessionDone, setSessionDone] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialogScrollLock(open, dialogRef);

  const counts = useMemo(
    () => summarizeFlashcardDeckCounts(studyState, dataset.grammarA),
    [studyState]
  );

  const loadDeck = useCallback(
    (mode: FlashcardDeckMode, lessonNum?: number, customIds?: string[]) => {
      stopJapaneseSpeech();
      const result = buildFlashcardDeck(studyState, dataset.grammarA, {
        mode,
        lesson: lessonNum,
        customIds,
        limit: mode === 'lesson' || mode === 'due_srs' ? 20 : 12,
      });
      setDeckMode(mode);
      if (lessonNum !== undefined) setSelectedLesson(lessonNum);
      setCards(result.items);
      setDeckTitle(result.title);
      setDeckSubtitle(result.subtitle);
      setCurrentIndex(0);
      setFlipped(false);
      setRememberedIds([]);
      setMissedItems([]);
      setSessionDone(false);
    },
    [studyState]
  );

  // Initialize deck whenever modal opens with a new launchConfig
  useEffect(() => {
    if (!open) {
      stopJapaneseSpeech();
      return;
    }
    const defaultLesson = launchConfig.lesson ?? counts.unlockedLesson;
    loadDeck(launchConfig.mode, defaultLesson, launchConfig.customIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, launchConfig]);

  const currentCard = !sessionDone ? cards[currentIndex] ?? null : null;
  const currentRecord = currentCard ? studyState.records[currentCard.id] : undefined;
  const currentSrs = currentRecord ? computeSrsInfo(currentRecord) : null;

  const advanceCard = useCallback(() => {
    stopJapaneseSpeech();
    if (currentIndex + 1 >= cards.length) {
      setSessionDone(true);
      setFlipped(false);
    } else {
      setCurrentIndex((idx) => idx + 1);
      setFlipped(false);
    }
  }, [currentIndex, cards.length]);

  const handleMarkAgain = useCallback(() => {
    if (!currentCard) return;
    onChangeStatus(currentCard.id, 'A', 'review');
    setMissedItems((prev) =>
      prev.some((x) => x.id === currentCard.id) ? prev : [...prev, currentCard]
    );
    advanceCard();
  }, [currentCard, onChangeStatus, advanceCard]);

  const handleMarkRemembered = useCallback(() => {
    if (!currentCard) return;
    const rec = studyState.records[currentCard.id];
    const srs = computeSrsInfo(rec);
    if (rec?.status === 'mastered' && srs?.isDue) {
      onConfirmSrsReview(currentCard.id, 'A');
    } else {
      onChangeStatus(currentCard.id, 'A', 'mastered');
    }
    setRememberedIds((prev) =>
      prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]
    );
    advanceCard();
  }, [currentCard, studyState.records, onConfirmSrsReview, onChangeStatus, advanceCard]);

  const handleShuffleDeck = useCallback(() => {
    if (cards.length <= 1) return;
    stopJapaneseSpeech();
    const shuffled = [...cards];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    setCards(shuffled);
    setCurrentIndex(0);
    setFlipped(false);
    setRememberedIds([]);
    setMissedItems([]);
    setSessionDone(false);
  }, [cards]);

  const handleRetryMissed = useCallback(() => {
    if (missedItems.length === 0) return;
    stopJapaneseSpeech();
    setCards(missedItems);
    setDeckTitle('Ôn lại các thẻ cần xem thêm');
    setDeckSubtitle(`${missedItems.length} thẻ vừa đánh dấu cần xem lại`);
    setCurrentIndex(0);
    setFlipped(false);
    setRememberedIds([]);
    setMissedItems([]);
    setSessionDone(false);
  }, [missedItems]);

  // Keyboard support inside Flashcard modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') onClose();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (sessionDone || !currentCard) return;

      if (e.key === ' ' || e.key === 'Enter') {
        if (!flipped) {
          e.preventDefault();
          setFlipped(true);
        }
      } else if (flipped && e.key === '1') {
        e.preventDefault();
        handleMarkAgain();
      } else if (flipped && e.key === '2') {
        e.preventDefault();
        handleMarkRemembered();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, sessionDone, currentCard, flipped, onClose, handleMarkAgain, handleMarkRemembered]);

  if (!open) return null;

  const progressPct =
    cards.length > 0
      ? Math.round(((sessionDone ? cards.length : currentIndex) / cards.length) * 100)
      : 0;

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Phiên ôn thẻ Flashcard ngữ pháp"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-surface paper-sheet border border-hairline-strong rounded-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-hairline flex items-center justify-between gap-3 bg-paper/70">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-ink shrink-0" aria-hidden="true" />
              <h2 className="font-serif text-lg font-semibold text-ink truncate">
                Ôn thẻ nhanh (Flashcard)
              </h2>
            </div>
            <p className="text-xs text-ink-muted truncate mt-0.5">{deckSubtitle || deckTitle}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {cards.length > 1 && !sessionDone && (
              <button
                type="button"
                onClick={handleShuffleDeck}
                title="Xáo trộn thứ tự thẻ"
                aria-label="Xáo trộn thứ tự thẻ"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-ink-secondary bg-surface border border-hairline-strong rounded-lg hover:border-indigo-ink/50 hover:text-indigo-ink transition-colors cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Xáo thẻ</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng phiên ôn Flashcard"
              className="p-1.5 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Deck Mode Switcher */}
        <div className="px-5 py-3 border-b border-hairline bg-paper/40 flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Chọn bộ thẻ ôn tập"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => loadDeck('smart', counts.unlockedLesson)}
              aria-pressed={deckMode === 'smart'}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                deckMode === 'smart'
                  ? 'bg-indigo-ink text-surface border-indigo-ink'
                  : 'bg-surface text-ink-secondary border-hairline hover:border-hairline-strong'
              }`}
            >
              Đề xuất ({counts.smartCount})
            </button>
            <button
              type="button"
              onClick={() => loadDeck('due_srs')}
              aria-pressed={deckMode === 'due_srs'}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer tabular-nums ${
                deckMode === 'due_srs'
                  ? 'bg-ochre-ink text-surface border-ochre-ink'
                  : 'bg-surface text-ink-secondary border-hairline hover:border-hairline-strong'
              }`}
            >
              Đến hạn SRS ({counts.dueSrsCount})
            </button>
            <button
              type="button"
              onClick={() => loadDeck('in_review')}
              aria-pressed={deckMode === 'in_review'}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer tabular-nums ${
                deckMode === 'in_review'
                  ? 'bg-indigo-ink text-surface border-indigo-ink'
                  : 'bg-surface text-ink-secondary border-hairline hover:border-hairline-strong'
              }`}
            >
              Đang ôn ({counts.inReviewCount})
            </button>
          </div>

          <select
            aria-label="Chọn ôn Flashcard theo bài"
            value={deckMode === 'lesson' ? String(selectedLesson) : ''}
            onChange={(e) => {
              if (!e.target.value) return;
              loadDeck('lesson', Number(e.target.value));
            }}
            className="px-2.5 py-1 text-xs bg-surface border border-hairline-strong rounded-lg text-ink-secondary focus:border-indigo-ink focus:outline-none cursor-pointer"
          >
            <option value="">Ôn theo bài...</option>
            {dataset.lessonIndex.map((l) => (
              <option key={l.lesson} value={l.lesson}>
                Bài {String(l.lesson).padStart(2, '0')} ({l.count} mục)
              </option>
            ))}
          </select>
        </div>

        {/* Progress Strip */}
        {cards.length > 0 && (
          <div className="px-5 pt-3.5 pb-1 flex items-center justify-between gap-3 text-xs text-ink-muted tabular-nums">
            <span>
              {sessionDone
                ? `Hoàn thành ${cards.length}/${cards.length} thẻ`
                : `Thẻ ${currentIndex + 1}/${cards.length}`}
            </span>
            <div className="flex-1 max-w-[220px] h-1.5 rounded-full bg-surface-muted overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  sessionDone ? 'bg-sage-ink' : 'bg-indigo-ink'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span>
              Nhớ rõ: <strong className="text-sage-ink font-medium">{rememberedIds.length}</strong>
            </span>
          </div>
        )}

        {/* Main Card Body */}
        <div className="p-5 sm:p-6">
          {cards.length === 0 ? (
            <div className="rounded-xl border border-hairline bg-paper p-6 text-center space-y-3">
              <p className="text-sm font-medium text-ink">{deckSubtitle}</p>
              <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
                Bạn có thể chuyển sang bộ <strong>Đề xuất</strong> hoặc chọn một bài học bất kỳ ở phía trên để bắt đầu tự kiểm tra ngay.
              </p>
              <button
                type="button"
                onClick={() => loadDeck('smart', counts.unlockedLesson)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-surface bg-indigo-ink hover:bg-indigo-ink-hover rounded-lg transition-colors cursor-pointer"
              >
                <span>Mở bộ thẻ đề xuất ({counts.smartCount} thẻ)</span>
              </button>
            </div>
          ) : sessionDone ? (
            <div className="rounded-xl border border-sage-border bg-sage-tint/45 p-6 text-center space-y-4">
              <div className="w-11 h-11 rounded-full bg-surface border border-sage-border text-sage-ink flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif text-xl font-semibold text-ink">
                  Hoàn tất phiên ôn tập!
                </h3>
                <p className="text-sm text-ink-secondary tabular-nums">
                  Bạn đã ôn <strong>{cards.length}</strong> thẻ ·{' '}
                  <span className="text-sage-ink font-medium">{rememberedIds.length} nhớ rõ</span>
                  {missedItems.length > 0 && (
                    <>
                      {' · '}
                      <span className="text-ochre-ink font-medium">
                        {missedItems.length} cần xem lại
                      </span>
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {missedItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRetryMissed}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-surface bg-indigo-ink hover:bg-indigo-ink-hover rounded-lg transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ôn lại {missedItems.length} thẻ chưa nhớ</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    loadDeck(
                      deckMode,
                      selectedLesson,
                      deckMode === 'custom' ? launchConfig.customIds : undefined
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-ink bg-surface border border-hairline-strong hover:border-indigo-ink/50 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Ôn lại từ đầu</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs sm:text-sm font-medium text-ink-secondary hover:text-ink cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          ) : currentCard ? (
            <div className="space-y-4">
              {/* Front Face */}
              <div className="rounded-xl border border-hairline bg-paper p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted tabular-nums">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono font-medium text-indigo-ink">
                      {currentCard.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {currentCard.book} Bài {String(currentCard.lesson).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Mức {currentCard.difficulty}/3</span>
                    {currentSrs?.isDue && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-ochre-ink font-medium">Đến hạn SRS</span>
                      </>
                    )}
                  </div>
                  <SpeakButton
                    text={currentCard.exampleJp}
                    label={`Nghe ví dụ ${currentCard.id}`}
                    compact
                  />
                </div>

                <div className="space-y-3 py-1">
                  <h3 className="font-serif text-2xl sm:text-[26px] font-semibold text-ink leading-snug">
                    {currentCard.title}
                  </h3>
                  <p className="text-base sm:text-lg text-ink-secondary leading-relaxed">
                    {currentCard.exampleJp}
                  </p>
                </div>

                {/* Back Face (Revealed on Flip) */}
                {flipped ? (
                  <div className="pt-4 border-t border-hairline space-y-3.5 text-sm">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-ink-muted">Cách tạo</p>
                      <p className="p-3 rounded-lg bg-surface border border-hairline text-ink font-medium leading-relaxed">
                        {currentCard.formation}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-ink-muted">
                        Chức năng &amp; sắc thái
                      </p>
                      <p className="text-ink-secondary leading-relaxed">
                        {currentCard.functionAndNuance}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-ink-muted">Nghĩa ví dụ</p>
                      <p className="text-ink-secondary leading-relaxed">
                        {currentCard.exampleVi}
                      </p>
                    </div>
                    {currentRecord?.note?.trim() && (
                      <div className="p-3 rounded-lg bg-indigo-tint/35 border border-indigo-border/60 text-xs text-ink-secondary leading-relaxed">
                        <strong className="font-semibold text-indigo-ink">Ghi chú của bạn: </strong>
                        {currentRecord.note}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setFlipped(true)}
                      className="w-full py-3 px-4 rounded-xl bg-indigo-ink hover:bg-indigo-ink-hover text-surface text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Lật xem đáp án</span>
                      <kbd className="hidden sm:inline-block ml-1 text-[11px] font-mono text-surface/75">
                        Space
                      </kbd>
                    </button>
                  </div>
                )}
              </div>

              {/* Action Controls when Flipped */}
              {flipped && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleMarkAgain}
                    className="py-2.5 px-4 rounded-xl bg-ochre-tint border border-ochre-border text-ochre-ink hover:bg-ochre-ink hover:text-surface text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Cần xem lại</span>
                    <kbd className="hidden sm:inline-block text-[11px] font-mono opacity-75">
                      1
                    </kbd>
                  </button>
                  <button
                    type="button"
                    onClick={handleMarkRemembered}
                    className="py-2.5 px-4 rounded-xl bg-sage-ink hover:bg-sage-ink/90 text-surface text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {currentSrs?.isDue
                        ? `Nhớ rõ (+${currentSrs.nextIntervalDays} ngày)`
                        : 'Nhớ rõ (Đã nắm)'}
                    </span>
                    <kbd className="hidden sm:inline-block text-[11px] font-mono opacity-80">
                      2
                    </kbd>
                  </button>
                </div>
              )}

              {/* Footer Jump to Detail */}
              <div className="flex items-center justify-between gap-2 text-xs text-ink-muted pt-1">
                <span className="hidden sm:inline">
                  Phím tắt: Space lật thẻ · 1 cần xem lại · 2 nhớ rõ · Esc đóng
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate({ tab: 'grammarA', itemId: currentCard.id });
                  }}
                  className="inline-flex items-center gap-1 text-indigo-ink hover:underline font-medium cursor-pointer ml-auto"
                >
                  <span>Mở chi tiết {currentCard.id}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
