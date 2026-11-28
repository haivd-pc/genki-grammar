import assert from 'node:assert/strict';
import test from 'node:test';
import { dataset } from '../data/grammarData';
import type { StudyStoreState } from '../types/grammar';
import { createInitialStudyState } from './bookmarks';
import { buildFlashcardDeck, summarizeFlashcardDeckCounts } from './flashcards';

const DAY_MS = 24 * 60 * 60 * 1000;

test('smart flashcard deck prioritizes due SRS -> in-review -> unlocked lesson', () => {
  const now = new Date('2026-05-10T10:00:00Z').getTime();
  const state: StudyStoreState = createInitialStudyState();

  // Due SRS item from Lesson 3 (3 days ago -> 2 days overdue for level 1 interval of 1 day)
  state.records['A-L03-01'] = {
    id: 'A-L03-01',
    section: 'A',
    bookmarked: false,
    status: 'mastered',
    note: '',
    updatedAt: now - 3 * DAY_MS,
    completedAt: now - 3 * DAY_MS,
    srsLevel: 1,
  };

  // In-review item from Lesson 2
  state.records['A-L02-01'] = {
    id: 'A-L02-01',
    section: 'A',
    bookmarked: false,
    status: 'review',
    note: '',
    updatedAt: now - DAY_MS,
  };

  const deck = buildFlashcardDeck(state, dataset.grammarA, {
    mode: 'smart',
    limit: 5,
    now,
  });

  assert.equal(deck.items.length, 5);
  assert.equal(deck.items[0].id, 'A-L03-01');
  assert.equal(deck.items[1].id, 'A-L02-01');
  // Since the learner already studied Lesson 3, Lesson 3 is the unlocked frontier
  assert.equal(deck.items[2].id, 'A-L03-02');

  const counts = summarizeFlashcardDeckCounts(state, dataset.grammarA, now);
  assert.equal(counts.dueSrsCount, 1);
  assert.equal(counts.inReviewCount, 1);
  assert.equal(counts.unlockedLesson, 3);
});

test('lesson deck returns all items for the requested lesson', () => {
  const state = createInitialStudyState();
  const deck = buildFlashcardDeck(state, dataset.grammarA, {
    mode: 'lesson',
    lesson: 4,
    limit: 20,
  });

  const expectedLesson4 = dataset.grammarA.filter((item) => item.lesson === 4);
  assert.equal(deck.items.length, expectedLesson4.length);
  assert.ok(deck.items.every((item) => item.lesson === 4));
  assert.match(deck.title, /Bài 04/);
});

test('custom deck preserves order and deduplicates IDs', () => {
  const state = createInitialStudyState();
  const deck = buildFlashcardDeck(state, dataset.grammarA, {
    mode: 'custom',
    customIds: ['A-L05-01', 'A-L01-02', 'A-L05-01', 'NON-EXISTENT'],
  });

  assert.deepEqual(
    deck.items.map((item) => item.id),
    ['A-L05-01', 'A-L01-02']
  );
  assert.equal(deck.totalAvailable, 2);
});

test('smart deck still produces cards when all 137 grammar A items are mastered', () => {
  const now = new Date('2026-05-10T10:00:00Z').getTime();
  const state = createInitialStudyState();
  for (const item of dataset.grammarA) {
    state.records[item.id] = {
      id: item.id,
      section: 'A',
      bookmarked: false,
      status: 'mastered',
      note: '',
      updatedAt: now,
      completedAt: now,
      srsLevel: 3,
    };
  }

  const deck = buildFlashcardDeck(state, dataset.grammarA, { mode: 'smart', now });
  assert.ok(deck.items.length > 0);
});
