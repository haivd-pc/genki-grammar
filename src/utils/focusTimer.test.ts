import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialStudyState,
  parseStudyState,
  recordFocusTime,
  serializeStudyState,
} from './bookmarks';
import {
  computeFocusStats,
  FOCUS_DURATION_SECONDS,
  formatCountdown,
  formatFocusDurationVi,
  getModeDurationMs,
  SHORT_BREAK_SECONDS,
} from './focusTimer';

test('formatCountdown formats Pomodoro durations cleanly without premature zero', () => {
  assert.equal(formatCountdown(getModeDurationMs('focus')), '25:00');
  assert.equal(formatCountdown(getModeDurationMs('break')), '05:00');
  assert.equal(formatCountdown(61_000), '01:01');
  assert.equal(formatCountdown(5_200), '00:06');
  assert.equal(formatCountdown(1), '00:01');
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(-500), '00:00');
});

test('formatFocusDurationVi renders natural Vietnamese study durations', () => {
  assert.equal(formatFocusDurationVi(0), '0 phút');
  assert.equal(formatFocusDurationVi(45), '45 giây');
  assert.equal(formatFocusDurationVi(60), '1 phút');
  assert.equal(formatFocusDurationVi(FOCUS_DURATION_SECONDS), '25 phút');
  assert.equal(formatFocusDurationVi(3600), '1 giờ');
  assert.equal(formatFocusDurationVi(5400), '1g 30p');
  assert.equal(SHORT_BREAK_SECONDS, 300);
});

test('recordFocusTime and computeFocusStats track today, rolling 7 days, and all-time totals', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const today = new Date(2026, 10, 28, 12, 0, 0).getTime();
  const threeDaysAgo = today - 3 * dayMs;
  const tenDaysAgo = today - 10 * dayMs;

  let state = createInitialStudyState();
  // No-op on zero or negative time without completed session
  assert.equal(recordFocusTime(state, 0, false, today), state);
  assert.equal(recordFocusTime(state, -10, false, today), state);

  // Log 10 days ago (counts in total, outside rolling 7-day window)
  state = recordFocusTime(state, 1500, true, tenDaysAgo);
  // Log 3 days ago (counts in week + total)
  state = recordFocusTime(state, 1500, true, threeDaysAgo);
  // Log partial + full focus session today
  state = recordFocusTime(state, 600, false, today);
  state = recordFocusTime(state, 1500, true, today);

  const stats = computeFocusStats(state.focusHistory, today);
  assert.equal(stats.todaySeconds, 2100);
  assert.equal(stats.todaySessions, 1);
  assert.equal(stats.weekSeconds, 3600);
  assert.equal(stats.weekSessions, 2);
  assert.equal(stats.totalSeconds, 5100);
  assert.equal(stats.totalSessions, 3);

  // Verify JSON backup serialization & parsing preserves focusHistory
  const restored = parseStudyState(serializeStudyState(state));
  assert.ok(restored);
  const restoredStats = computeFocusStats(restored.focusHistory, today);
  assert.deepEqual(restoredStats, stats);
});
