import rawDataset from './genkiDataset.json';
import type {
  ContrastCItem,
  FunctionalGroup,
  GenkiDataset,
  GrammarAItem,
  GrammarBItem,
} from '../types/grammar';

export const dataset: GenkiDataset = rawDataset as unknown as GenkiDataset;

export const aById = new Map<string, GrammarAItem>(
  dataset.grammarA.map((item) => [item.id, item])
);

export const bById = new Map<string, GrammarBItem>(
  dataset.grammarB.map((item) => [item.id, item])
);

export const cById = new Map<string, ContrastCItem>(
  dataset.contrastC.map((item) => [item.id, item])
);

export const groupById = new Map<string, FunctionalGroup>(
  dataset.functionalGroups.map((g) => [g.id, g])
);

// Reverse index: A item id -> B profiles that reference it
export const bByAId = new Map<string, GrammarBItem[]>();
for (const bItem of dataset.grammarB) {
  for (const aId of bItem.linkedA) {
    const list = bByAId.get(aId) ?? [];
    list.push(bItem);
    bByAId.set(aId, list);
  }
}

// Reverse index: A item id -> C contrast groups that anchor or link to it
export const cByAId = new Map<string, ContrastCItem[]>();
for (const aItem of dataset.grammarA) {
  const cIds = new Set<string>(aItem.contrastRefs);
  for (const cItem of dataset.contrastC) {
    if (cItem.genkiAnchors.includes(aItem.id)) {
      cIds.add(cItem.id);
    }
  }
  const resolved = Array.from(cIds)
    .map((cid) => cById.get(cid))
    .filter((x): x is ContrastCItem => Boolean(x))
    .sort((x, y) => x.id.localeCompare(y.id));
  cByAId.set(aItem.id, resolved);
}

// Lesson grouping for A items (1..23)
export const aByLesson = new Map<number, GrammarAItem[]>();
for (const aItem of dataset.grammarA) {
  const list = aByLesson.get(aItem.lesson) ?? [];
  list.push(aItem);
  aByLesson.set(aItem.lesson, list);
}

// Group index for A items ("01".."12")
export const aByGroup = new Map<string, GrammarAItem[]>();
for (const aItem of dataset.grammarA) {
  const list = aByGroup.get(aItem.groupId) ?? [];
  list.push(aItem);
  aByGroup.set(aItem.groupId, list);
}

export function getSectionForId(id: string): 'A' | 'B' | 'C' | null {
  if (aById.has(id)) return 'A';
  if (bById.has(id)) return 'B';
  if (cById.has(id)) return 'C';
  return null;
}

export function getItemSummary(id: string): {
  id: string;
  section: 'A' | 'B' | 'C';
  title: string;
  meta: string;
} | null {
  const a = aById.get(id);
  if (a) {
    return {
      id: a.id,
      section: 'A',
      title: a.title,
      meta: `${a.book} · Bài ${a.lesson} §${a.sectionNum} · Nhóm ${a.groupId}`,
    };
  }
  const b = bById.get(id);
  if (b) {
    const catLabel = b.category === 'E' ? 'Expression' : b.category === 'U' ? 'Useful' : 'Culture';
    return {
      id: b.id,
      section: 'B',
      title: b.title,
      meta: `${b.book} · Bài ${b.lesson} · ${catLabel}`,
    };
  }
  const c = cById.get(id);
  if (c) {
    return {
      id: c.id,
      section: 'C',
      title: c.title,
      meta: `Đối chiếu · ${c.genkiAnchors.length} mốc GENKI`,
    };
  }
  return null;
}
