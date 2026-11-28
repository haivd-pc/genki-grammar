import { Bookmark, LogOut, Menu, Search, Timer, X } from 'lucide-react';
import { useState } from 'react';
import type { SectionTab } from '../types/grammar';
import type { FocusTimerMode, FocusTimerStatus } from '../utils/focusTimer';
import { AccountMenu, GoogleMark, type AccountController } from './AccountMenu';

interface HeaderProps {
  activeTab: SectionTab;
  bookmarkCount: number;
  activeFocusIndicator?: {
    formattedTime: string;
    mode: FocusTimerMode;
    status: FocusTimerStatus;
  } | null;
  account: AccountController;
  onSelectTab: (tab: SectionTab) => void;
  onOpenSearch: () => void;
}

const NAV_ITEMS: Array<{ id: SectionTab; label: string }> = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'grammarA', label: 'Ngữ pháp A' },
  { id: 'grammarB', label: 'Bổ sung B' },
  { id: 'contrastC', label: 'Đối chiếu C' },
  { id: 'bookmarks', label: 'Dấu trang' },
];

export function Header({
  activeTab,
  bookmarkCount,
  activeFocusIndicator,
  account,
  onSelectTab,
  onOpenSearch,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (tab: SectionTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-surface/92 backdrop-blur-md border-b border-hairline">
      <div className="max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2 md:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('overview')}
          className="inline-flex items-center gap-1.5 sm:gap-2 font-serif text-[15.5px] sm:text-[18px] font-semibold tracking-[-0.01em] text-ink hover:text-indigo-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M3.5 6.5C7.5 7.6 16.5 7.6 20.5 6.5"
              stroke="#B3283F"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M5.5 10.5H18.5"
              stroke="#B3283F"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <path
              d="M7.5 7.3V19.5M16.5 7.3V19.5"
              stroke="#2B2128"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M12 7.4V10.5"
              stroke="#B3283F"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span>Genki Grammar Map</span>
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex items-center gap-6 lg:gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const hasBookmarks = item.id === 'bookmarks' && bookmarkCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={
                  hasBookmarks ? `${item.label} (${bookmarkCount} mục)` : item.label
                }
                className={`relative h-14 inline-flex items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-indigo-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <span className="relative">
                  {item.label}
                  {hasBookmarks && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-2 w-1.5 h-1.5 rounded-full bg-indigo-ink"
                    />
                  )}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-indigo-ink rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Optional Active Focus Timer Readout + Primary Search Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {activeFocusIndicator && activeTab !== 'overview' && (
            <button
              type="button"
              onClick={() => handleNav('overview')}
              aria-label={`Quay lại Phiên tập trung (${activeFocusIndicator.formattedTime})`}
              title="Phiên tập trung đang mở — bấm để quay lại Tổng quan"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                activeFocusIndicator.mode === 'break'
                  ? 'bg-sage-tint text-sage-ink border-sage-border hover:border-sage-ink/60'
                  : 'bg-indigo-tint text-indigo-ink border-indigo-border hover:border-indigo-ink/60'
              }`}
            >
              <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{activeFocusIndicator.formattedTime}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Mở tra cứu nhanh"
            className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium text-ink bg-surface border border-hairline-strong rounded-lg hover:border-indigo-ink/50 hover:text-indigo-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-4 h-4 text-ink-muted" aria-hidden="true" />
            <span>
              Tra cứu<span className="hidden sm:inline"> nhanh</span>
            </span>
            <kbd className="hidden lg:inline-block ml-1 text-[11px] font-mono text-ink-subtle">
              /
            </kbd>
          </button>

          <AccountMenu account={account} />

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-ink-secondary hover:bg-surface-muted transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Điều hướng di động"
          className="md:hidden border-t border-hairline bg-surface px-4 py-3 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-tint text-indigo-ink'
                    : 'text-ink-secondary hover:bg-surface-muted'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {item.id === 'bookmarks' && (
                    <Bookmark className="w-4 h-4" aria-hidden="true" />
                  )}
                  {item.label}
                </span>
                {item.id === 'bookmarks' && bookmarkCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-ink-muted">
                    {bookmarkCount}
                  </span>
                )}
              </button>
            );
          })}
          <div className="pt-2 mt-2 border-t border-hairline">
            {account.user ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-paper border border-hairline">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink truncate">
                    {account.user.displayName || 'Người học Genki'}
                  </p>
                  <p className="text-[11px] text-ink-muted truncate">{account.user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    account.onSignOut();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-indigo-ink hover:bg-indigo-tint rounded-lg transition-colors shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  account.onSignIn();
                }}
                disabled={!account.authReady || account.signingIn}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-ink bg-paper border border-hairline-strong hover:border-indigo-ink/50 hover:text-indigo-ink disabled:opacity-60 transition-colors cursor-pointer"
              >
                <GoogleMark className="w-4 h-4 shrink-0" />
                <span>Đăng nhập bằng tài khoản Google</span>
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
