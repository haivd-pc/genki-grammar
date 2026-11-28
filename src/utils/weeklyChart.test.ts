import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialStudyState, setDailyGoal, setStudyStatus } from './bookmarks';
import { buildWeeklyCompletionChartData } from './weeklyChart';

test('buildWeeklyCompletionChartData produces 7 empty rolling days for a fresh study state', () => {
  const today = new Date(2026, 10, 28, 13, 0, 0).getTime(); // Saturday 28/11/2026
  const state = createInitialStudyState();

  const summary = buildWeeklyCompletionChartData(state, today);
  assert.equal(summary.points.length, 7);
  assert.equal(summary.points[0].dateKey, '2026-11-22');
  assert.equal(summary.points[6].dateKey, '2026-11-28');
  assert.equal(summary.points[6].isToday, true);
  assert.equal(summary.points[6].axisLabel, 'Hôm nay');
  assert.equal(summary.totalCompleted7Days, 0);
  assert.equal(summary.activeDays, 0);
  assert.equal(summary.dailyAverage, 0);
  assert.equal(summary.bestDayCount, 0);
  assert.equal(summary.bestDayLabel, null);
  assert.equal(summary.yAxisMax, 4);
});

test('buildWeeklyCompletionChartData aggregates daily completed grammar items and goal attainment across 7 days', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const today = new Date(2026, 10, 28, 13, 0, 0).getTime();

  let state = setDailyGoal(createInitialStudyState(), 3);
  // 8 days ago (should be excluded from rolling 7-day chart)
  state = setStudyStatus(state, 'A-L01-01', 'A', 'mastered', today - 8 * dayMs);

  // 5 days ago: 1 item
  state = setStudyStatus(state, 'A-L01-02', 'A', 'mastered', today - 5 * dayMs);

  // 2 days ago: 4 items (peak & meets goal of 3)
  state = setStudyStatus(state, 'A-L02-01', 'A', 'mastered', today - 2 * dayMs);
  state = setStudyStatus(state, 'A-L02-02', 'A', 'mastered', today - 2 * dayMs);
  state = setStudyStatus(state, 'A-L02-03', 'A', 'mastered', today - 2 * dayMs);
  state = setStudyStatus(state, 'C01', 'C', 'mastered', today - 2 * dayMs);

  // Today: 2 items (below goal of 3)
  state = setStudyStatus(state, 'A-L03-01', 'A', 'mastered', today);
  state = setStudyStatus(state, 'B-L01-E01', 'B', 'mastered', today);

  // Review status should NOT count as completed
  state = setStudyStatus(state, 'A-L03-02', 'A', 'review', today);

  const summary = buildWeeklyCompletionChartData(state, today);
  assert.equal(summary.points.length, 7);
  assert.deepEqual(
    summary.points.map((p) => p.completed),
    [0, 1, 0, 0, 4, 0, 2]
  );
  assert.equal(summary.points[4].meetsGoal, true);
  assert.equal(summary.points[6].meetsGoal, false);
  assert.equal(summary.totalCompleted7Days, 7);
  assert.equal(summary.activeDays, 3);
  assert.equal(summary.dailyAverage, 1);
  assert.equal(summary.bestDayCount, 4);
  assert.equal(summary.yAxisMax, 5);
});
