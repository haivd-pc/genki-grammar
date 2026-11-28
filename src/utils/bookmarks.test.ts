import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCompletionStreak,
  computeDailyGoalProgress,
  computeProgressSummary,
  computeSrsInfo,
  computeStudyStats,
  confirmSrsReview,
  createInitialStudyState,
  getDueSrsRecords,
  getLocalDateKey,
  parseStudyState,
  pushRecentVisit,
  serializeStudyState,
  setDailyGoal,
  setFontScale,
  setStudyNote,
  setStudyStatus,
  toggleBookmark,
} from './bookmarks';

test('bookmark, status, and note lifecycle cleans up empty records', () => {
  let state = createInitialStudyState();
  state = toggleBookmark(state, 'A-L21-02', 'A', 1000);
  assert.equal(state.records['A-L21-02']?.bookmarked, true);

  state = setStudyStatus(state, 'A-L21-02', 'A', 'review', 2000);
  state = setStudyNote(state, 'A-L21-02', 'A', 'So sánh với tự động từ ている', 3000);

  const stats = computeStudyStats(state);
  assert.equal(stats.totalBookmarked, 1);
  assert.equal(stats.totalReview, 1);
  assert.equal(stats.totalWithNotes, 1);

  // Removing bookmark, status, and note cleans up the empty entry
  state = toggleBookmark(state, 'A-L21-02', 'A', 4000);
  state = setStudyStatus(state, 'A-L21-02', 'A', 'none', 5000);
  state = setStudyNote(state, 'A-L21-02', 'A', '   ', 6000);
  assert.equal(state.records['A-L21-02'], undefined);
});

test('recent visits deduplicate and stay ordered most-recent first', () => {
  let state = createInitialStudyState();
  state = pushRecentVisit(state, 'A-L01-01', 'A', 100);
  state = pushRecentVisit(state, 'C02', 'C', 200);
  state = pushRecentVisit(state, 'A-L01-01', 'A', 300);

  assert.equal(state.recentIds.length, 2);
  assert.equal(state.recentIds[0].id, 'A-L01-01');
  assert.equal(state.recentIds[1].id, 'C02');
});

test('serialize and parse round-trip preserves valid study data and rejects corrupt input', () => {
  let state = createInitialStudyState();
  state = setDailyGoal(state, 5);
  state = toggleBookmark(state, 'C01', 'C', 500);
  state = setStudyStatus(state, 'A-L06-01', 'A', 'mastered', 600);
  state = setFontScale(state, 'lg');

  const json = serializeStudyState(state);
  const restored = parseStudyState(json);
  assert.ok(restored);
  assert.equal(restored.fontScale, 'lg');
  assert.equal(restored.dailyGoal, 5);
  assert.equal(restored.records['C01']?.bookmarked, true);
  assert.equal(restored.records['A-L06-01']?.status, 'mastered');
  assert.equal(
    restored.dailyCompletions[getLocalDateKey(600)]?.includes('A-L06-01'),
    true
  );

  assert.equal(parseStudyState('not-json{'), null);
});

test('computeProgressSummary calculates percentages, book splits, and next recommended item', () => {
  const catalog = {
    aIds: ['A-L01-01', 'A-L01-02', 'A-L13-01', 'A-L13-02'],
    genkiIIds: ['A-L01-01', 'A-L01-02'],
    genkiIIIds: ['A-L13-01', 'A-L13-02'],
    totalB: 2,
    totalC: 4,
  };

  let state = createInitialStudyState();
  const emptySummary = computeProgressSummary(state, catalog);
  assert.equal(emptySummary.overall.percent, 0);
  assert.equal(emptySummary.overall.total, 10);
  assert.equal(emptySummary.nextSuggestedAId, 'A-L01-01');

  state = setStudyStatus(state, 'A-L01-01', 'A', 'mastered', 100);
  state = setStudyStatus(state, 'A-L13-01', 'A', 'review', 200);
  state = setStudyStatus(state, 'B-L01-E01', 'B', 'mastered', 300);
  state = setStudyStatus(state, 'C01', 'C', 'mastered', 400);

  const partial = computeProgressSummary(state, catalog);
  assert.equal(partial.overall.mastered, 3);
  assert.equal(partial.overall.review, 1);
  assert.equal(partial.overall.percent, 30);
  assert.equal(partial.genkiI.percent, 50);
  assert.equal(partial.genkiII.percent, 0);
  assert.equal(partial.genkiII.review, 1);
  assert.equal(partial.sectionB.percent, 50);
  assert.equal(partial.sectionC.percent, 25);
  // Prioritizes in-review item first so learner finishes active review
  assert.equal(partial.nextSuggestedAId, 'A-L13-01');
});

test('daily study goal tracks unique items per day, clamps bounds, and computes streak', () => {
  const day1 = new Date(2026, 10, 27, 10, 0, 0).getTime();
  const day2 = new Date(2026, 10, 28, 14, 0, 0).getTime();

  let state = createInitialStudyState();
  state = setDailyGoal(state, 0);
  assert.equal(state.dailyGoal, 1);
  state = setDailyGoal(state, 99);
  assert.equal(state.dailyGoal, 30);
  state = setDailyGoal(state, 2);

  // Day 1: review 2 unique items -> goal met
  state = setStudyStatus(state, 'A-L01-01', 'A', 'mastered', day1);
  state = pushRecentVisit(state, 'A-L01-01', 'A', day1 + 1000); // duplicate same day
  assert.equal(computeDailyGoalProgress(state, day1).reviewedToday, 1);
  assert.equal(computeDailyGoalProgress(state, day1).goalMet, false);

  state = setStudyStatus(state, 'C01', 'C', 'review', day1 + 2000);
  const pDay1 = computeDailyGoalProgress(state, day1);
  assert.equal(pDay1.dateKey, getLocalDateKey(day1));
  assert.equal(pDay1.reviewedToday, 2);
  assert.equal(pDay1.remaining, 0);
  assert.equal(pDay1.percent, 100);
  assert.equal(pDay1.goalMet, true);
  assert.equal(pDay1.streakDays, 1);

  // Day 2: before reaching today's goal, streak preserves Day 1; after reaching it, streak becomes 2
  assert.equal(computeDailyGoalProgress(state, day2).streakDays, 1);
  state = pushRecentVisit(state, 'A-L02-01', 'A', day2);
  state = pushRecentVisit(state, 'A-L02-02', 'A', day2 + 1000);
  const pDay2 = computeDailyGoalProgress(state, day2);
  assert.equal(pDay2.goalMet, true);
  assert.equal(pDay2.streakDays, 2);
});

test('completion streak increments only on mastered topics, handles unmarking, multi-day runs, and gaps', () => {
  const day1 = new Date(2026, 10, 25, 10, 0, 0).getTime();
  const day2 = new Date(2026, 10, 26, 10, 0, 0).getTime();
  const day4 = new Date(2026, 10, 28, 10, 0, 0).getTime();

  let state = createInitialStudyState();

  // Review / bookmark / visit alone do NOT start completion streak
  state = pushRecentVisit(state, 'A-L01-01', 'A', day1);
  state = setStudyStatus(state, 'A-L01-01', 'A', 'review', day1);
  let streak = computeCompletionStreak(state, day1);
  assert.equal(streak.currentStreak, 0);
  assert.equal(streak.completedToday, false);
  assert.equal(streak.lastSevenDays.length, 7);

  // Marking mastered starts day 1 streak
  state = setStudyStatus(state, 'A-L01-01', 'A', 'mastered', day1);
  streak = computeCompletionStreak(state, day1);
  assert.equal(streak.currentStreak, 1);
  assert.equal(streak.longestStreak, 1);
  assert.equal(streak.completedToday, true);
  assert.equal(streak.completedTodayCount, 1);

  // Unmarking the only completed topic today reverts today's completion cleanly
  state = setStudyStatus(state, 'A-L01-01', 'A', 'none', day1 + 1000);
  assert.equal(computeCompletionStreak(state, day1).currentStreak, 0);

  // Re-mark mastered on Day 1 and Day 2 -> 2-day streak
  state = setStudyStatus(state, 'A-L01-01', 'A', 'mastered', day1 + 2000);
  assert.equal(computeCompletionStreak(state, day2).currentStreak, 1);
  assert.equal(computeCompletionStreak(state, day2).completedToday, false);

  state = setStudyStatus(state, 'A-L01-02', 'A', 'mastered', day2);
  streak = computeCompletionStreak(state, day2);
  assert.equal(streak.currentStreak, 2);
  assert.equal(streak.longestStreak, 2);
  assert.equal(streak.completedToday, true);

  // Missing Day 3 resets current streak on Day 4 while preserving longestStreak = 2
  streak = computeCompletionStreak(state, day4);
  assert.equal(streak.currentStreak, 0);
  assert.equal(streak.longestStreak, 2);

  // Completing a topic on Day 4 starts a fresh 1-day streak with longestStreak still 2
  state = setStudyStatus(state, 'C01', 'C', 'mastered', day4);
  streak = computeCompletionStreak(state, day4);
  assert.equal(streak.currentStreak, 1);
  assert.equal(streak.longestStreak, 2);
  assert.equal(streak.lastSevenDays[6].isToday, true);
  assert.equal(streak.lastSevenDays[6].completed, true);
});

test('SRS indicator computes upcoming, due_today, overdue states and advances intervals on review', () => {
  const day0 = new Date(2026, 10, 20, 10, 0, 0).getTime();
  const day1 = new Date(2026, 10, 21, 9, 0, 0).getTime();
  const day3 = new Date(2026, 10, 23, 15, 0, 0).getTime();
  const day6 = new Date(2026, 10, 26, 10, 0, 0).getTime();

  let state = createInitialStudyState();
  state = setStudyStatus(state, 'A-L01-01', 'A', 'review', day0);
  // Non-completed items do not have an SRS schedule
  assert.equal(computeSrsInfo(state.records['A-L01-01'], day0), null);

  // Marking completed starts Level 1 (1-day interval)
  state = setStudyStatus(state, 'A-L01-01', 'A', 'mastered', day0);
  const srsDay0 = computeSrsInfo(state.records['A-L01-01'], day0);
  assert.ok(srsDay0);
  assert.equal(srsDay0.level, 1);
  assert.equal(srsDay0.intervalDays, 1);
  assert.equal(srsDay0.state, 'upcoming');
  assert.equal(srsDay0.isDue, false);
  assert.equal(srsDay0.daysUntilDue, 1);

  // Next day (day1): due today
  const srsDay1 = computeSrsInfo(state.records['A-L01-01'], day1);
  assert.ok(srsDay1);
  assert.equal(srsDay1.state, 'due_today');
  assert.equal(srsDay1.isDue, true);
  assert.equal(getDueSrsRecords(state, day1).length, 1);

  // Day 3 (2 days past due date): overdue by 2 days
  const srsDay3 = computeSrsInfo(state.records['A-L01-01'], day3);
  assert.ok(srsDay3);
  assert.equal(srsDay3.state, 'overdue');
  assert.equal(srsDay3.overdueDays, 2);
  assert.equal(srsDay3.isDue, true);

  // Confirming SRS review on Day 3 advances to Level 2 (3-day interval -> due Day 6)
  state = confirmSrsReview(state, 'A-L01-01', 'A', day3);
  const srsAfterConfirm = computeSrsInfo(state.records['A-L01-01'], day3);
  assert.ok(srsAfterConfirm);
  assert.equal(srsAfterConfirm.level, 2);
  assert.equal(srsAfterConfirm.intervalDays, 3);
  assert.equal(srsAfterConfirm.isDue, false);
  assert.equal(srsAfterConfirm.daysUntilDue, 3);
  assert.equal(getDueSrsRecords(state, day3).length, 0);

  // On Day 6 it becomes due again
  const srsDay6 = computeSrsInfo(state.records['A-L01-01'], day6);
  assert.ok(srsDay6);
  assert.equal(srsDay6.state, 'due_today');
  assert.equal(srsDay6.isDue, true);

  // Round-trip serialization preserves completedAt and srsLevel
  const restored = parseStudyState(serializeStudyState(state));
  assert.ok(restored);
  assert.equal(restored.records['A-L01-01']?.srsLevel, 2);
  assert.equal(restored.records['A-L01-01']?.completedAt, day3);

  // Changing back to review clears SRS schedule
  state = setStudyStatus(state, 'A-L01-01', 'A', 'review', day6);
  assert.equal(computeSrsInfo(state.records['A-L01-01'], day6), null);
});
