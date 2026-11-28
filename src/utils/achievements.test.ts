import assert from 'node:assert/strict';
import test from 'node:test';
import { dataset } from '../data/grammarData';
import {
  confirmSrsReview,
  createInitialStudyState,
  recordFocusTime,
  setStudyNote,
  setStudyStatus,
} from './bookmarks';
import { computeAchievements, selectPreviewAchievements } from './achievements';

test('computeAchievements reports 0/21 unlocked milestones and balanced 9-item preview for a fresh state', () => {
  const now = new Date(2026, 10, 28, 12, 0, 0).getTime();
  const state = createInitialStudyState();
  const summary = computeAchievements(state, dataset.grammarA, now);

  assert.equal(summary.totalCount, 21);
  assert.equal(summary.unlockedCount, 0);
  assert.equal(summary.percent, 0);
  assert.equal(summary.items.every((b) => !b.unlocked && b.current === 0), true);
  assert.deepEqual(
    summary.categories.map((c) => [c.id, c.unlocked, c.total]),
    [
      ['progress', 0, 6],
      ['mastery', 0, 6],
      ['consistency', 0, 6],
      ['habits', 0, 3],
    ]
  );

  const preview = selectPreviewAchievements(summary.items, 9);
  assert.equal(preview.length, 9);
  const coveredCategories = new Set(preview.map((b) => b.category));
  assert.equal(coveredCategories.size, 4);
});

test('computeAchievements unlocks multi-category milestones accurately for mid-journey progress', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const today = new Date(2026, 10, 28, 12, 0, 0).getTime();
  let state = createInitialStudyState();

  // Master first 40 Grammar A items spread across 10 consecutive days (covers >= 5 complete lessons)
  for (let i = 0; i < 40; i++) {
    const item = dataset.grammarA[i];
    const dayOffset = i % 10;
    state = setStudyStatus(state, item.id, 'A', 'mastered', today - dayOffset * dayMs);
  }

  // Master 10 Grammar B items
  for (let i = 0; i < 10; i++) {
    state = setStudyStatus(state, dataset.grammarB[i].id, 'B', 'mastered', today);
  }

  // Master 10 Contrast C groups (total mastered = 60)
  for (let i = 0; i < 10; i++) {
    state = setStudyStatus(state, dataset.contrastC[i].id, 'C', 'mastered', today);
  }

  // Confirm 5 SRS reviews (raises srsLevel from 1 -> 2)
  for (let i = 0; i < 5; i++) {
    state = confirmSrsReview(state, dataset.grammarA[i].id, 'A', today);
  }

  // Add 5 personal study notes
  for (let i = 0; i < 5; i++) {
    state = setStudyNote(state, dataset.grammarA[i].id, 'A', `Ghi chú mẫu ${i + 1}`, today);
  }

  // Complete 5 Pomodoro focus sessions
  for (let i = 0; i < 5; i++) {
    state = recordFocusTime(state, 1500, true, today);
  }

  const summary = computeAchievements(state, dataset.grammarA, today);
  const byId = new Map(summary.items.map((item) => [item.id, item]));

  assert.equal(byId.get('first-topic')?.unlocked, true);
  assert.equal(byId.get('mastered-10')?.unlocked, true);
  assert.equal(byId.get('mastered-50')?.unlocked, true);
  assert.equal(byId.get('mastered-100')?.unlocked, false);
  assert.equal(byId.get('mastered-100')?.current, 60);

  assert.equal(byId.get('first-lesson')?.unlocked, true);
  assert.equal(byId.get('lessons-5')?.unlocked, true);
  assert.equal(byId.get('grammar-b-10')?.unlocked, true);
  assert.equal(byId.get('contrast-10')?.unlocked, true);
  assert.equal(byId.get('contrast-all')?.unlocked, false);

  assert.equal(byId.get('streak-3')?.unlocked, true);
  assert.equal(byId.get('streak-10')?.unlocked, true);
  assert.equal(byId.get('streak-30')?.unlocked, false);
  assert.equal(byId.get('focus-1')?.unlocked, true);
  assert.equal(byId.get('focus-5')?.unlocked, true);
  assert.equal(byId.get('focus-15')?.unlocked, false);

  assert.equal(byId.get('daily-goal-hit')?.unlocked, true);
  assert.equal(byId.get('srs-reviews-5')?.unlocked, true);
  assert.equal(byId.get('notes-5')?.unlocked, true);

  // Preview should prioritize unlocked items first
  const preview = selectPreviewAchievements(summary.items, 9);
  assert.equal(preview.every((b) => b.unlocked), true);
});

test('computeAchievements unlocks all 21 milestones at full GENKI I & II mastery', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const today = new Date(2026, 10, 28, 12, 0, 0).getTime();
  let state = createInitialStudyState();

  // Master all 137 Grammar A items distributed across 30 consecutive days
  dataset.grammarA.forEach((item, idx) => {
    const dayOffset = idx % 30;
    state = setStudyStatus(state, item.id, 'A', 'mastered', today - dayOffset * dayMs);
  });

  // Master 10 Grammar B items and all 30 Contrast C items
  for (let i = 0; i < 10; i++) {
    state = setStudyStatus(state, dataset.grammarB[i].id, 'B', 'mastered', today);
  }
  for (const c of dataset.contrastC) {
    state = setStudyStatus(state, c.id, 'C', 'mastered', today);
  }

  // 5 SRS reviews, 5 notes, 15 Pomodoro focus sessions
  for (let i = 0; i < 5; i++) {
    state = confirmSrsReview(state, dataset.grammarA[i].id, 'A', today);
    state = setStudyNote(state, dataset.grammarA[i].id, 'A', `Ôn tập ${i + 1}`, today);
  }
  for (let i = 0; i < 15; i++) {
    state = recordFocusTime(state, 1500, true, today);
  }

  const summary = computeAchievements(state, dataset.grammarA, today);
  assert.equal(summary.unlockedCount, 21);
  assert.equal(summary.totalCount, 21);
  assert.equal(summary.percent, 100);
});

