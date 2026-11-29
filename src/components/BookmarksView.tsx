import {
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Cloud,
  CloudAlert,
  Download,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  StickyNote,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getItemSummary } from '../data/grammarData';
import type { NavTarget, StudyStatus, StudyStoreState } from '../types/grammar';
import {
  computeStudyStats,
  getDueSrsRecords,
  parseStudyState,
  serializeStudyState,
} from '../utils/bookmarks';
import {
  buildStableBookmarksEntries,
  type BookmarkKindFilter,
  type BookmarkSectionFilter,
} from '../utils/stableList';
import { GoogleMark, type AccountController } from './AccountMenu';

interface BookmarksViewProps {
  studyState: StudyStoreState;
  account: AccountController;
  onNavigate: (target: NavTarget) => void;
  onToggleBookmark: (id: string, section: 'A' | 'B' | 'C') => void;
  onChangeStatus: (id: string, section: 'A' | 'B' | 'C', status: StudyStatus) => void;
  onConfirmSrsReview: (id: string, section: 'A' | 'B' | 'C') => void;
  onImportState: (next: StudyStoreState) => void;
  onResetAll: () => void;
}

const STATUS_LABELS: Record<StudyStatus, string> = {
  none: 'Chưa đánh dấu',
  review: 'Đang ôn',
  mastered: 'Đã nắm',
};

export function BookmarksView({
  studyState,
  account,
  onNavigate,
  onToggleBookmark,
  onChangeStatus,
  onConfirmSrsReview,
  onImportState,
  onResetAll,
}: BookmarksViewProps) {
  const [sectionFilter, setSectionFilter] = useState<BookmarkSectionFilter>('ALL');
  const [kindFilter, setKindFilter] = useState<BookmarkKindFilter>('all');
  const [query, setQuery] = useState('');
  const [pinnedIds, setPinnedIds] = useState<Set<string>>(() => new Set());
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset in-place pins whenever user intentionally switches filter or search query
  useEffect(() => {
    setPinnedIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, [sectionFilter, kindFilter, query]);

  const pinItemInPlace = (id: string) => {
    setPinnedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const stats = useMemo(() => computeStudyStats(studyState), [studyState]);
  const dueSrsCount = useMemo(() => getDueSrsRecords(studyState).length, [studyState]);

  const savedEntries = useMemo(
    () =>
      buildStableBookmarksEntries(
        studyState,
        { sectionFilter, kindFilter, query },
        pinnedIds
      ),
    [studyState, sectionFilter, kindFilter, query, pinnedIds]
  );

  const recentEntries = useMemo(
    () =>
      studyState.recentIds
        .slice(0, 8)
        .map((r) => getItemSummary(r.id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [studyState.recentIds]
  );

  const openEntry = (id: string, section: 'A' | 'B' | 'C') => {
    onNavigate({
      tab: section === 'A' ? 'grammarA' : section === 'B' ? 'grammarB' : 'contrastC',
      itemId: id,
    });
  };

  const handleExport = () => {
    const json = serializeStudyState(studyState);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `genki-grammar-bookmarks-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setFeedback({ type: 'ok', text: 'Đã xuất tệp sao lưu dấu trang và ghi chú (.json).' });
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseStudyState(content);
      if (!parsed) {
        setFeedback({
          type: 'err',
          text: 'Tệp không đúng định dạng sao lưu Genki Grammar Map.',
        });
        return;
      }
      onImportState(parsed);
      setFeedback({ type: 'ok', text: 'Đã khôi phục dấu trang và ghi chú thành công.' });
    };
    reader.readAsText(file);
  };

  const progressPercentA = Math.round((stats.masteredA / 137) * 100);

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      {/* Header + Export/Import Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div className="space-y-1.5">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.01em]">
            Dấu trang &amp; Tiến độ học tập
          </h1>
          <p className="text-sm text-ink-secondary">
            {account.user
              ? `Tiến độ, dấu trang, lịch SRS và ghi chú cá nhân đang tự động đồng bộ với tài khoản ${account.user.email}.`
              : 'Dữ liệu học tập đang lưu cục bộ trên trình duyệt — đăng nhập Google để đồng bộ tiến độ giữa các thiết bị.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink bg-surface border border-hairline-strong rounded-lg hover:border-indigo-ink/50 hover:text-indigo-ink transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Xuất sao lưu</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink bg-surface border border-hairline-strong rounded-lg hover:border-indigo-ink/50 hover:text-indigo-ink transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nhập sao lưu</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Chọn tệp sao lưu JSON"
            onChange={(e) => {
              handleImportFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          {Object.keys(studyState.records).length > 0 && !confirmReset && (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-brick-ink bg-surface border border-hairline rounded-lg hover:border-brick-border transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Xóa dữ liệu</span>
            </button>
          )}
        </div>
      </div>

      {/* Google Account Cloud Sync Card */}
      <section
        aria-label="Đồng bộ tiến độ theo tài khoản Google"
        className={`rounded-2xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          account.user
            ? account.syncState === 'error'
              ? 'bg-ochre-tint/60 border-ochre-border'
              : 'bg-sage-tint/45 border-sage-border'
            : 'bg-surface paper-sheet border-hairline'
        }`}
      >
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              account.user
                ? account.syncState === 'error'
                  ? 'bg-surface border-ochre-border text-ochre-ink'
                  : 'bg-surface border-sage-border text-sage-ink'
                : 'bg-paper border-hairline text-indigo-ink'
            }`}
          >
            {account.user ? (
              account.syncState === 'syncing' || account.syncState === 'loading' ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : account.syncState === 'error' ? (
                <CloudAlert className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Cloud className="w-5 h-5" aria-hidden="true" />
              )
            ) : (
              <GoogleMark className="w-5 h-5" />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            {account.user ? (
              <>
                <h2 className="font-serif text-base font-semibold text-ink">
                  Đã kết nối tài khoản Google ({account.user.displayName || account.user.email})
                </h2>
                <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
                  {account.syncState === 'error'
                    ? account.syncError ||
                      'Không thể đồng bộ đám mây lúc này. Dữ liệu vẫn được giữ an toàn trên máy.'
                    : 'Toàn bộ tiến độ nắm vững, chuỗi ngày học, mục tiêu, phiên Pomodoro, ghi chú và thành tựu đều tự động lưu vào tài khoản Google của bạn.'}
                </p>
              </>
            ) : (
              <>
                <h2 className="font-serif text-base font-semibold text-ink">
                  Lưu &amp; đồng bộ tiến độ theo tài khoản Google
                </h2>
                <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
                  Đăng nhập bằng Google để sao lưu tự động trên Firestore và tiếp tục học mượt mà trên mọi thiết bị. Tiến độ hiện tại trên trình duyệt sẽ được gộp tự động khi bạn đăng nhập.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {account.user ? (
            <>
              <button
                type="button"
                onClick={account.onManualSync}
                disabled={account.syncState === 'syncing' || account.syncState === 'loading'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink bg-surface border border-hairline-strong rounded-lg hover:border-sage-ink/60 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đồng bộ ngay</span>
              </button>
              <button
                type="button"
                onClick={account.onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-ink bg-surface border border-hairline-strong rounded-lg hover:border-indigo-ink/50 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={account.onSignIn}
              disabled={!account.authReady || account.signingIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-surface bg-indigo-ink hover:bg-indigo-ink-hover disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {account.signingIn ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <GoogleMark className="w-4 h-4 bg-white rounded-full p-0.5" />
              )}
              <span>Đăng nhập bằng Google</span>
            </button>
          )}
        </div>
      </section>

      {/* Inline Reset Confirmation or Import/Export Feedback */}
      {confirmReset && (
        <div className="p-4 bg-brick-tint border border-brick-border rounded-xl flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink">
            Bạn có chắc muốn xóa toàn bộ dấu trang, trạng thái học và ghi chú cá nhân?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 text-xs font-medium bg-surface text-ink border border-hairline-strong rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                setPinnedIds(new Set());
                onResetAll();
                setConfirmReset(false);
                setFeedback({ type: 'ok', text: 'Đã xóa toàn bộ dữ liệu học tập cục bộ.' });
              }}
              className="px-3 py-1.5 text-xs font-medium bg-brick-ink text-surface rounded-lg cursor-pointer"
            >
              Xác nhận xóa
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 text-sm rounded-lg border flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-sage-tint border-sage-border text-sage-ink'
              : 'bg-brick-tint border-brick-border text-brick-ink'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Calm Real Study Progress Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-surface border border-hairline rounded-xl space-y-1">
          <p className="text-xs text-ink-muted">Đã lưu dấu trang</p>
          <p className="text-2xl font-semibold text-ink tabular-nums">
            {stats.totalBookmarked}
          </p>
          <p className="text-xs text-ink-subtle tabular-nums">
            A: {stats.bookmarkedA} · B: {stats.bookmarkedB} · C: {stats.bookmarkedC}
          </p>
        </div>

        <div className="p-5 bg-surface border border-hairline rounded-xl space-y-1">
          <p className="text-xs text-ink-muted">Đang ôn tập</p>
          <p className="text-2xl font-semibold text-indigo-ink tabular-nums">
            {stats.totalReview}
          </p>
          <p className="text-xs text-ink-subtle">Mục cần xem lại</p>
        </div>

        <div className="p-5 bg-surface border border-hairline rounded-xl space-y-1.5">
          <p className="text-xs text-ink-muted">Đã nắm (Ngữ pháp A)</p>
          <p className="text-2xl font-semibold text-sage-ink tabular-nums">
            {stats.masteredA} / 137
          </p>
          <div className="w-full h-1.5 bg-surface-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-sage-ink transition-all"
              style={{ width: `${progressPercentA}%` }}
            />
          </div>
        </div>

        <div className="p-5 bg-surface border border-hairline rounded-xl space-y-1">
          <p className="text-xs text-ink-muted">Ghi chú cá nhân</p>
          <p className="text-2xl font-semibold text-ink tabular-nums">
            {stats.totalWithNotes}
          </p>
          <p className="text-xs text-ink-subtle">Mục có ghi chú riêng</p>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Lọc theo trạng thái lưu"
              className="inline-flex items-center p-0.5 bg-surface-muted border border-hairline rounded-lg"
            >
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  {
                    id: 'due',
                    label: 'Đến hạn SRS',
                  },
                  { id: 'bookmarked', label: 'Đã lưu' },
                  { id: 'review', label: 'Đang ôn' },
                  { id: 'mastered', label: 'Đã nắm' },
                  { id: 'notes', label: 'Có ghi chú' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setKindFilter(tab.id)}
                  className={`relative px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    kindFilter === tab.id
                      ? 'bg-surface text-indigo-ink border-hairline-strong'
                      : 'border-transparent text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                  {tab.id === 'due' && dueSrsCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="inline-block ml-1 w-1.5 h-1.5 rounded-full bg-ochre-ink align-middle"
                    />
                  )}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Lọc theo phần A, B, C"
              className="inline-flex items-center p-0.5 bg-surface-muted border border-hairline rounded-lg"
            >
              {(['ALL', 'A', 'B', 'C'] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSectionFilter(sec)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    sectionFilter === sec
                      ? 'bg-surface text-indigo-ink border-hairline-strong'
                      : 'border-transparent text-ink-muted hover:text-ink'
                  }`}
                >
                  {sec === 'ALL' ? 'A/B/C' : `Phần ${sec}`}
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm trong dấu trang và ghi chú..."
            aria-label="Tìm trong dấu trang và ghi chú"
            className="w-full md:w-64 px-3 py-1.5 text-xs bg-surface border border-hairline-strong rounded-lg text-ink placeholder:text-ink-subtle focus:border-indigo-ink focus:outline-none"
          />
        </div>

        {/* Saved Items List */}
        {savedEntries.length === 0 ? (
          <div className="p-10 bg-surface border border-hairline rounded-xl text-center space-y-3">
            <Bookmark className="w-7 h-7 text-ink-subtle mx-auto" aria-hidden="true" />
            <p className="text-base font-medium text-ink">
              {Object.keys(studyState.records).length === 0
                ? 'Bạn chưa lưu dấu trang hoặc ghi chú nào'
                : 'Không có mục nào khớp với bộ lọc hiện tại'}
            </p>
            <p className="text-sm text-ink-muted max-w-md mx-auto leading-relaxed">
              Khi đọc bất kỳ mục nào ở Ngữ pháp A, Bổ sung B hoặc Đối chiếu C, bấm “Lưu dấu trang” hoặc đánh dấu “Đang ôn / Đã nắm” để theo dõi tại đây.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate({ tab: 'grammarA', itemId: 'A-L01-01' })}
                className="px-4 py-2 text-xs font-medium text-surface bg-indigo-ink hover:bg-indigo-ink-hover rounded-lg transition-colors cursor-pointer"
              >
                Bắt đầu đọc Ngữ pháp A
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ tab: 'contrastC', itemId: 'C01' })}
                className="px-4 py-2 text-xs font-medium text-ink bg-paper border border-hairline-strong rounded-lg hover:border-indigo-ink/50 transition-colors cursor-pointer"
              >
                Mở 30 nhóm đối chiếu C
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-hairline bg-surface border border-hairline rounded-xl overflow-hidden">
            {savedEntries.map(({ rec, summary, srs }) => {
              const isMastered = rec.status === 'mastered';
              return (
                <div
                  key={rec.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-paper/50 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {/* Leading Bookmark Ribbon Toggle */}
                    <button
                      type="button"
                      onClick={() => {
                        pinItemInPlace(rec.id);
                        onToggleBookmark(rec.id, rec.section);
                      }}
                      aria-pressed={rec.bookmarked}
                      aria-label={
                        rec.bookmarked
                          ? `Bỏ lưu dấu trang ${summary.id}`
                          : `Lưu dấu trang ${summary.id}`
                      }
                      title={
                        rec.bookmarked
                          ? 'Đã lưu dấu trang — bấm để bỏ lưu'
                          : 'Lưu dấu trang'
                      }
                      className={`mt-0.5 p-2 rounded-lg border shrink-0 transition-colors cursor-pointer ${
                        rec.bookmarked
                          ? 'bg-ochre-tint text-ochre-ink border-ochre-border'
                          : 'bg-paper text-ink-muted border-hairline hover:border-ochre-border hover:text-ochre-ink'
                      }`}
                    >
                      <Bookmark
                        className="w-4 h-4"
                        fill={rec.bookmarked ? 'currentColor' : 'none'}
                      />
                    </button>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted tabular-nums">
                        <span className="font-mono font-medium text-indigo-ink">
                          {summary.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{summary.meta}</span>
                        {rec.status !== 'none' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                isMastered
                                  ? 'text-sage-ink font-medium'
                                  : 'text-indigo-ink font-medium'
                              }
                            >
                              {STATUS_LABELS[rec.status]}
                            </span>
                          </>
                        )}
                        {srs && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`inline-flex items-center gap-1 ${
                                srs.isDue
                                  ? 'text-ochre-ink font-medium'
                                  : 'text-ink-muted'
                              }`}
                            >
                              {srs.isDue ? (
                                <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                              ) : (
                                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                              )}
                              <span>
                                SRS: {srs.shortLabel} (Mức {srs.level}/{srs.maxLevel})
                              </span>
                            </span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => openEntry(rec.id, rec.section)}
                        className="text-base font-semibold text-ink hover:text-indigo-ink transition-colors text-left cursor-pointer"
                      >
                        {summary.title}
                      </button>

                      {rec.note.trim() && (
                        <p className="text-sm text-ink-secondary bg-paper border border-hairline rounded-lg px-3 py-2 flex items-start gap-2 leading-relaxed">
                          <StickyNote
                            className="w-4 h-4 text-ink-muted mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{rec.note}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Trailing Actions: SRS Confirm + Original Checkmark + Read */}
                  <div className="flex items-center gap-2 shrink-0 pl-12 sm:pl-0">
                    {srs?.isDue && (
                      <button
                        type="button"
                        onClick={() => {
                          pinItemInPlace(rec.id);
                          onConfirmSrsReview(rec.id, rec.section);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-ochre-ink bg-ochre-tint border border-ochre-border rounded-lg hover:bg-ochre-ink hover:text-surface transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Đã ôn (+{srs.nextIntervalDays} ngày)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        pinItemInPlace(rec.id);
                        onChangeStatus(
                          rec.id,
                          rec.section,
                          isMastered ? 'review' : 'mastered'
                        );
                      }}
                      aria-pressed={isMastered}
                      aria-label={
                        isMastered
                          ? `Bỏ đánh dấu Đã nắm cho ${summary.id}`
                          : `Đánh dấu Đã nắm cho ${summary.id}`
                      }
                      title={
                        isMastered
                          ? 'Đã nắm — bấm để chuyển về Đang ôn'
                          : 'Đánh dấu Đã nắm'
                      }
                      className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                        isMastered
                          ? 'bg-sage-tint text-sage-ink border-sage-border'
                          : 'bg-paper text-ink-muted border-hairline hover:border-sage-border hover:text-sage-ink'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openEntry(rec.id, rec.section)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-indigo-ink bg-paper border border-hairline rounded-lg hover:border-indigo-ink/50 transition-colors cursor-pointer"
                    >
                      <span>Đọc</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Viewed Trail */}
      {recentEntries.length > 0 && (
        <section className="space-y-3 pt-6 border-t border-hairline">
          <h2 className="text-sm font-semibold text-ink-muted flex items-center gap-1.5">
            <Clock className="w-4 h-4" aria-hidden="true" />
            Mục đã xem gần đây
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recentEntries.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => openEntry(item.id, item.section)}
                className="p-3.5 bg-surface border border-hairline rounded-lg hover:border-indigo-ink/50 transition-colors text-left cursor-pointer space-y-1"
              >
                <span className="font-mono text-xs text-indigo-ink block">
                  {item.id}
                </span>
                <p className="text-sm font-medium text-ink truncate">{item.title}</p>
                <p className="text-xs text-ink-muted truncate">{item.meta}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
