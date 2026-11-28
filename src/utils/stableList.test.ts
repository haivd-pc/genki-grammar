import assert from 'node:assert/strict';
import test from 'node:test';
import {
  confirmSrsReview,
  createInitialStudyState,
  setStudyStatus,
  toggleBookmark,
} from './bookmarks';
import {
  buildStableBookmarksEntries,
  compareCanonicalGrammarIds,
} from './stableList';

test('compareCanonicalGrammarIds orders A -> B -> C strictly in Genki curriculum order', () => {
  const ids = ['C02', 'B-L01-E01', 'A-L02-01', 'A-L01-01', 'C01', 'A-L01-03'];
  const sorted = [...ids].sort(compareCanonicalGrammarIds);
  assert.deepEqual(sorted, [
    'A-L01-01',
    'A-L01-03',
    'A-L02-01',
    'B-L01-E01',
    'C01',
    'C02',
  ]);
});

test('toggling bookmark or status on an item keeps its exact position instead of pushing it to the top', () => {
  const t0 = new Date('2026-11-28T10:00:00Z').getTime();
  let state = createInitialStudyState();
  state = setStudyStatus(state, 'A-L01-01', 'A', 'mastered', t0);
  state = setStudyStatus(state, 'A-L01-02', 'A', 'review', t0 + 1000);
  state = setStudyStatus(state, 'A-L01-03', 'A', 'review', t0 + 2000);
  state = setStudyStatus(state, 'C01', 'C', 'review', t0 + 3000);

  const filters = { sectionFilter: 'ALL' as const, kindFilter: 'all' as const, query: '' };
  const beforeIds = buildStableBookmarksEntries(state, filters).map((e) => e.rec.id);
  assert.deepEqual(beforeIds, ['A-L01-01', 'A-L01-02', 'A-L01-03', 'C01']);

  // Bookmark item at index 2 (A-L01-03) with a much newer updatedAt timestamp
  const afterBookmark = toggleBookmark(state, 'A-L01-03', 'A', t0 + 90_000);
  const afterBookmarkIds = buildStableBookmarksEntries(afterBookmark, filters).map((e) => e.rec.id);
  assert.deepEqual(afterBookmarkIds, ['A-L01-01', 'A-L01-02', 'A-L01-03', 'C01']);

  // Change status of C01 to mastered -> still remains at index 3
  const afterStatus = setStudyStatus(afterBookmark, 'C01', 'C', 'mastered', t0 + 120_000);
  const afterStatusIds = buildStableBookmarksEntries(afterStatus, filters).map((e) => e.rec.id);
  assert.deepEqual(afterStatusIds, ['A-L01-01', 'A-L01-02', 'A-L01-03', 'C01']);
});

test('unbookmarking or confirming SRS keeps interacted item pinned in place until filters change', () => {
  const twoDaysAgo = Date.now() - 2 * 24 * 60 * 60 * 1000;
  let state = createInitialStudyState();
  state = toggleBookmark(state, 'A-L01-01', 'A', twoDaysAgo);
  state = toggleBookmark(state, 'A-L01-02', 'A', twoDaysAgo + 100);
  state = setStudyStatus(state, 'A-L01-03', 'A', 'mastered', twoDaysAgo);

  // User is on "Đã lưu" filter and unbookmarks A-L01-01 (which has no status/note, so record is pruned)
  const afterUnbookmark = toggleBookmark(state, 'A-L01-01', 'A', Date.now());
  assert.equal(afterUnbookmark.records['A-L01-01'], undefined);

  const pinned = new Set<string>(['A-L01-01']);
  const bookmarkedFilter = {
    sectionFilter: 'ALL' as const,
    kindFilter: 'bookmarked' as const,
    query: '',
  };

  // Row stays in index 0 with bookmarked=false so user can undo click in place
  const entriesWhilePinned = buildStableBookmarksEntries(afterUnbookmark, bookmarkedFilter, pinned);
  assert.deepEqual(
    entriesWhilePinned.map((e) => e.rec.id),
    ['A-L01-01', 'A-L01-02']
  );
  assert.equal(entriesWhilePinned[0].rec.bookmarked, false);

  // Once user changes filter (empty pinned set), unbookmarked item is filtered out cleanly
  const entriesAfterResetPin = buildStableBookmarksEntries(afterUnbookmark, bookmarkedFilter);
  assert.deepEqual(
    entriesAfterResetPin.map((e) => e.rec.id),
    ['A-L01-02']
  );

  // Confirming SRS on due item A-L01-03 keeps it pinned in place on "due" filter
  const afterSrs = confirmSrsReview(state, 'A-L01-03', 'A', Date.now());
  const dueEntries = buildStableBookmarksEntries(
    afterSrs,
    { sectionFilter: 'ALL', kindFilter: 'due', query: '' },
    new Set(['A-L01-03'])
  );
  assert.deepEqual(
    dueEntries.map((e) => e.rec.id),
    ['A-L01-03']
  );
  assert.equal(dueEntries[0].srs?.isDue, false);
});
