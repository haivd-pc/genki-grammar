import { dataset, getItemSummary, getSectionForId } from '../data/grammarData';
import type { ItemStudyRecord, StudyStoreState } from '../types/grammar';
import { computeSrsInfo, type SrsReviewInfo } from './bookmarks';
import { normalizeQuery } from './search';

export type BookmarkKindFilter =
  | 'all'
  | 'due'
  | 'bookmarked'
  | 'review'
  | 'mastered'
  | 'notes';

export type BookmarkSectionFilter = 'ALL' | 'A' | 'B' | 'C';

export interface BookmarkListEntry {
  rec: ItemStudyRecord;
  summary: NonNullable<ReturnType<typeof getItemSummary>>;
  srs: SrsReviewInfo | null;
}

// Precompute canonical curriculum rank so items always appear in predictable Genki order:
// Part A (0..136) -> Part B (1000..1039) -> Part C (2000..2029)
const CANONICAL_ORDER_MAP = new Map<string, number>();
dataset.grammarA.forEach((item, index) => {
  CANONICAL_ORDER_MAP.set(item.id, index);
});
dataset.grammarB.forEach((item, index) => {
  CANONICAL_ORDER_MAP.set(item.id, 1000 + index);
});
dataset.contrastC.forEach((item, index) => {
  CANONICAL_ORDER_MAP.set(item.id, 2000 + index);
});

export function getCanonicalOrderIndex(id: string): number {
  return CANONICAL_ORDER_MAP.get(id) ?? 99999;
}

export function compareCanonicalGrammarIds(aId: string, bId: string): number {
  const diff = getCanonicalOrderIndex(aId) - getCanonicalOrderIndex(bId);
  if (diff !== 0) return diff;
  return aId.localeCompare(bId);
}

function createEmptyRecord(id: string): ItemStudyRecord | null {
  const section = getSectionForId(id);
  if (!section) return null;
  return {
    id,
    section,
    bookmarked: false,
    status: 'none',
    note: '',
    updatedAt: 0,
  };
}

/**
 * Builds the BookmarksView list in stable canonical Genki curriculum order.
 *
 * Key UX guarantees:
 * 1. Toggling bookmark, changing status, editing notes, or confirming SRS NEVER
 *    reorders items or jumps an item to the top of the list.
 * 2. Any item ID in `pinnedIds` (interacted with under the current filter) stays
 *    visible in its exact position—even if unbookmarked or unmarked—so rows never
 *    vanish out from under the user's cursor and accidental clicks can be undone in place.
 */
export function buildStableBookmarksEntries(
  studyState: StudyStoreState,
  filters: {
    sectionFilter: BookmarkSectionFilter;
    kindFilter: BookmarkKindFilter;
    query: string;
  },
  pinnedIds: ReadonlySet<string> = new Set()
): BookmarkListEntry[] {
  const { sectionFilter, kindFilter, query } = filters;
  const q = normalizeQuery(query);

  const candidateIds = new Set<string>(Object.keys(studyState.records));
  for (const id of pinnedIds) {
    candidateIds.add(id);
  }

  const entries: BookmarkListEntry[] = [];

  for (const id of candidateIds) {
    const rec = studyState.records[id] ?? createEmptyRecord(id);
    if (!rec) continue;

    const summary = getItemSummary(id);
    if (!summary) continue;

    const srs = computeSrsInfo(rec);
    const isPinned = pinnedIds.has(id);

    if (sectionFilter !== 'ALL' && rec.section !== sectionFilter) continue;

    if (!isPinned) {
      if (kindFilter === 'due' && !srs?.isDue) continue;
      if (kindFilter === 'bookmarked' && !rec.bookmarked) continue;
      if (kindFilter === 'review' && rec.status !== 'review') continue;
      if (kindFilter === 'mastered' && rec.status !== 'mastered') continue;
      if (kindFilter === 'notes' && rec.note.trim() === '') continue;
    }

    if (q) {
      const hay = normalizeQuery(`${summary.id} ${summary.title} ${summary.meta} ${rec.note}`);
      if (!hay.includes(q)) continue;
    }

    entries.push({ rec, summary, srs });
  }

  entries.sort((a, b) => compareCanonicalGrammarIds(a.rec.id, b.rec.id));
  return entries;
}
