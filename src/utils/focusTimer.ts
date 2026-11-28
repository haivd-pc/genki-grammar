import type { DailyFocusEntry } from '../types/grammar';
import { getLocalDateKey } from './bookmarks';

export type FocusTimerMode = 'focus' | 'break';
export type FocusTimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export const FOCUS_DURATION_SECONDS = 25 * 60; // 25-minute Pomodoro study block
export const SHORT_BREAK_SECONDS = 5 * 60; // 5-minute short break

export function getModeDurationSeconds(mode: FocusTimerMode): number {
  return mode === 'focus' ? FOCUS_DURATION_SECONDS : SHORT_BREAK_SECONDS;
}

export function getModeDurationMs(mode: FocusTimerMode): number {
  return getModeDurationSeconds(mode) * 1000;
}

/**
 * Formats remaining milliseconds into MM:SS.
 * Uses Math.ceil so the timer does not show 00:00 until it actually reaches 0.
 */
export function formatCountdown(remainingMs: number): string {
  const clampedMs = Math.max(0, remainingMs);
  const totalSeconds = Math.ceil(clampedMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Formats accumulated study time into concise, natural Vietnamese duration text.
 */
export function formatFocusDurationVi(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe === 0) return '0 phút';
  if (safe < 60) return `${safe} giây`;

  const totalMinutes = Math.floor(safe / 60);
  if (totalMinutes < 60) return `${totalMinutes} phút`;

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (minutes === 0) return `${hours} giờ`;
  return `${hours}g ${minutes}p`;
}

export interface FocusTimeStats {
  todaySeconds: number;
  todaySessions: number;
  weekSeconds: number;
  weekSessions: number;
  totalSeconds: number;
  totalSessions: number;
}

export function computeFocusStats(
  focusHistory: Record<string, DailyFocusEntry> | undefined,
  now = Date.now()
): FocusTimeStats {
  const history = focusHistory ?? {};
  const todayKey = getLocalDateKey(now);
  const todayEntry = history[todayKey];

  // Collect keys for the rolling 7-day window ending today
  const weekKeySet = new Set<string>();
  for (let offset = 0; offset < 7; offset++) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    weekKeySet.add(getLocalDateKey(d.getTime()));
  }

  let weekSeconds = 0;
  let weekSessions = 0;
  let totalSeconds = 0;
  let totalSessions = 0;

  for (const [key, entry] of Object.entries(history)) {
    if (!entry) continue;
    const sec = Math.max(0, Math.floor(entry.seconds || 0));
    const ses = Math.max(0, Math.floor(entry.sessions || 0));
    totalSeconds += sec;
    totalSessions += ses;
    if (weekKeySet.has(key)) {
      weekSeconds += sec;
      weekSessions += ses;
    }
  }

  return {
    todaySeconds: Math.max(0, Math.floor(todayEntry?.seconds || 0)),
    todaySessions: Math.max(0, Math.floor(todayEntry?.sessions || 0)),
    weekSeconds,
    weekSessions,
    totalSeconds,
    totalSessions,
  };
}
