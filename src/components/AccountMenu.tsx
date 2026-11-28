import {
  Check,
  Cloud,
  CloudAlert,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export type CloudSyncState = 'idle' | 'loading' | 'syncing' | 'synced' | 'error';

export interface AuthAccountUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}

export interface AccountController {
  user: AuthAccountUser | null;
  authReady: boolean;
  signingIn: boolean;
  syncState: CloudSyncState;
  syncError: string | null;
  lastSyncedAt: number | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onManualSync: () => void;
}

export function GoogleMark({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim() || 'U';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AccountMenu({ account }: { account: AccountController }) {
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [account.user?.photoURL]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!account.authReady) {
    return (
      <div
        aria-label="Đang kiểm tra trạng thái đăng nhập"
        className="inline-flex items-center justify-center h-9 w-9 sm:w-auto sm:px-3 rounded-lg border border-hairline bg-paper text-ink-subtle"
      >
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
      </div>
    );
  }

  if (!account.user) {
    return (
      <button
        type="button"
        onClick={account.onSignIn}
        disabled={account.signingIn}
        aria-label="Đăng nhập bằng tài khoản Google"
        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium text-ink bg-surface border border-hairline-strong rounded-lg hover:border-indigo-ink/50 hover:text-indigo-ink disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {account.signingIn ? (
          <Loader2 className="w-4 h-4 animate-spin text-indigo-ink shrink-0" aria-hidden="true" />
        ) : (
          <GoogleMark className="w-4 h-4 shrink-0" />
        )}
        <span className="hidden sm:inline">Đăng nhập</span>
      </button>
    );
  }

  const { user, syncState, syncError } = account;
  const firstName = user.displayName.split(/\s+/)[0] || user.email.split('@')[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Tài khoản Google: ${user.displayName || user.email}`}
        className="inline-flex items-center gap-2 pl-1.5 pr-2 sm:pr-2.5 py-1 rounded-lg border border-hairline-strong bg-surface hover:border-indigo-ink/50 transition-colors cursor-pointer"
      >
        {user.photoURL && !avatarFailed ? (
          <img
            src={user.photoURL}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="w-6 h-6 rounded-md object-cover border border-hairline shrink-0"
          />
        ) : (
          <span className="w-6 h-6 rounded-md bg-indigo-tint border border-indigo-border text-indigo-ink text-[11px] font-semibold flex items-center justify-center shrink-0">
            {getInitials(user.displayName, user.email)}
          </span>
        )}
        <span className="hidden lg:inline text-xs font-medium text-ink max-w-[110px] truncate">
          {firstName}
        </span>
        {syncState === 'syncing' || syncState === 'loading' ? (
          <Loader2 className="w-3.5 h-3.5 text-indigo-ink animate-spin shrink-0" aria-hidden="true" />
        ) : syncState === 'error' ? (
          <CloudAlert className="w-3.5 h-3.5 text-ochre-ink shrink-0" aria-hidden="true" />
        ) : (
          <Cloud className="w-3.5 h-3.5 text-sage-ink shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Tùy chọn tài khoản Google"
          className="absolute right-0 mt-2 w-72 rounded-xl bg-surface paper-sheet border border-hairline-strong p-4 space-y-3.5 z-50"
        >
          <div className="flex items-center gap-3">
            {user.photoURL && !avatarFailed ? (
              <img
                src={user.photoURL}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-10 h-10 rounded-lg object-cover border border-hairline shrink-0"
              />
            ) : (
              <span className="w-10 h-10 rounded-lg bg-indigo-tint border border-indigo-border text-indigo-ink text-sm font-semibold flex items-center justify-center shrink-0">
                {getInitials(user.displayName, user.email)}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink truncate">
                {user.displayName || 'Người học Genki'}
              </p>
              <p className="text-xs text-ink-muted truncate">{user.email}</p>
            </div>
          </div>

          <div
            className={`rounded-lg border px-3 py-2 text-xs flex items-start gap-2 ${
              syncState === 'error'
                ? 'bg-ochre-tint border-ochre-border text-ochre-ink'
                : 'bg-sage-tint/60 border-sage-border text-sage-ink'
            }`}
          >
            {syncState === 'syncing' || syncState === 'loading' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 mt-0.5" aria-hidden="true" />
                <span>Đang đồng bộ tiến độ lên tài khoản Google...</span>
              </>
            ) : syncState === 'error' ? (
              <>
                <CloudAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-snug">
                  {syncError || 'Chưa thể đồng bộ đám mây. Dữ liệu vẫn được giữ trên máy.'}
                </span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Tiến độ học đang tự động đồng bộ theo tài khoản Google.</span>
              </>
            )}
          </div>

          <div className="pt-1 border-t border-hairline flex items-center justify-between gap-2">
            <button
              type="button"
              role="menuitem"
              onClick={() => account.onManualSync()}
              disabled={syncState === 'syncing' || syncState === 'loading'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-muted rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đồng bộ ngay</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                account.onSignOut();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-indigo-ink hover:bg-indigo-tint rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
