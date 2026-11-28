import assert from 'node:assert/strict';
import test from 'node:test';
import { dataset } from '../data/grammarData';
import { createInitialStudyState, setStudyStatus } from './bookmarks';
import { buildGuidedStudyPath } from './studyPath';

test('buildGuidedStudyPath starts beginners on Lesson 1 with the first 3 grammar items', () => {
  const state = createInitialStudyState();
  const path = buildGuidedStudyPath(state, dataset.grammarA);

  assert.equal(path.unlockedLesson, 1);
  assert.equal(path.unlockedBook, 'GENKI I');
  assert.equal(path.currentLessonTotal, 3);
  assert.equal(path.currentLessonMastered, 0);
  assert.equal(path.nextLockedLesson, 2);
  assert.equal(path.allMastered, false);
  assert.deepEqual(
    path.steps.map((s) => s.item.id),
    ['A-L01-01', 'A-L01-02', 'A-L01-03']
  );
  assert.equal(path.steps[0].reason, 'next_new');
  assert.equal(path.steps[0].isPreview, false);
});

test('buildGuidedStudyPath prioritizes in-review items and previews Lesson 2 when <3 remain in Lesson 1', () => {
  let state = createInitialStudyState();
  state = setStudyStatus(state, 'A-L01-01', 'A', 'mastered');
  state = setStudyStatus(state, 'A-L01-03', 'A', 'review');

  const path = buildGuidedStudyPath(state, dataset.grammarA);

  assert.equal(path.unlockedLesson, 1);
  assert.equal(path.currentLessonMastered, 1);
  assert.equal(path.currentLessonRemaining, 2);
  assert.deepEqual(
    path.steps.map((s) => s.item.id),
    ['A-L01-03', 'A-L01-02', 'A-L02-01']
  );
  assert.equal(path.steps[0].reason, 'in_review');
  assert.equal(path.steps[1].reason, 'next_new');
  assert.equal(path.steps[2].reason, 'next_lesson_preview');
  assert.equal(path.steps[2].isPreview, true);
});

test('buildGuidedStudyPath automatically unlocks Lesson 2 once all Lesson 1 items are mastered', () => {
  let state = createInitialStudyState();
  state = setStudyStatus(state, 'A-L01-01', 'A', 'mastered');
  state = setStudyStatus(state, 'A-L01-02', 'A', 'mastered');
  state = setStudyStatus(state, 'A-L01-03', 'A', 'mastered');

  const path = buildGuidedStudyPath(state, dataset.grammarA);

  assert.equal(path.unlockedLesson, 2);
  assert.equal(path.completedLessonsCount, 1);
  assert.equal(path.nextLockedLesson, 3);
  assert.deepEqual(
    path.steps.map((s) => s.item.id),
    ['A-L02-01', 'A-L02-02', 'A-L02-03']
  );
  assert.equal(path.steps.every((s) => !s.isPreview), true);
});

test('buildGuidedStudyPath advances frontier when a learner jumps ahead and surfaces SRS-due items', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const now = new Date(2026, 10, 28, 12, 0, 0).getTime();

  let state = createInitialStudyState();
  // Mastered an earlier item 3 days ago (so it is now SRS-overdue)
  state = setStudyStatus(state, 'A-L01-01', 'A', 'mastered', now - 3 * dayMs);
  // Jumped to Lesson 5 and mastered all but 1 item
  const lesson5Items = dataset.grammarA.filter((item) => item.lesson === 5);
  for (const item of lesson5Items.slice(0, lesson5Items.length - 1)) {
    state = setStudyStatus(state, item.id, 'A', 'mastered', now);
  }

  const path = buildGuidedStudyPath(state, dataset.grammarA, now);
  assert.equal(path.unlockedLesson, 5);
  assert.equal(path.steps[0].item.id, lesson5Items[lesson5Items.length - 1].id);
  assert.equal(path.steps[0].reason, 'next_new');
  assert.equal(path.steps[1].item.id, 'A-L01-01');
  assert.equal(path.steps[1].reason, 'srs_due');
});

test('buildGuidedStudyPath handles full syllabus completion cleanly', () => {
  const now = new Date(2026, 10, 28, 12, 0, 0).getTime();
  let state = createInitialStudyState();
  for (const item of dataset.grammarA) {
    state = setStudyStatus(state, item.id, 'A', 'mastered', now);
  }

  const path = buildGuidedStudyPath(state, dataset.grammarA, now);
  assert.equal(path.allMastered, true);
  assert.equal(path.unlockedLesson, 23);
  assert.equal(path.nextLockedLesson, null);
  assert.equal(path.steps.length, 0);
});
