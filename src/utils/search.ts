import type { GenkiDataset, SearchHit } from '../types/grammar';

/**
 * Normalizes Vietnamese text (strips diacritics & đ->d) and lowercases
 * while preserving Japanese Hiragana, Katakana, and Kanji intact.
 */
export function normalizeQuery(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export interface SearchOptions {
  category?: 'ALL' | 'A' | 'B' | 'C' | 'GROUP';
  limit?: number;
}

interface IndexedDoc {
  id: string;
  section: 'A' | 'B' | 'C' | 'GROUP';
  title: string;
  subtitle: string;
  snippet: string;
  idNorm: string;
  titleNorm: string;
  patternsNorm: string;
  bodyNorm: string;
}

let cachedDatasetRef: GenkiDataset | null = null;
let cachedIndex: IndexedDoc[] = [];

function buildIndex(ds: GenkiDataset): IndexedDoc[] {
  if (cachedDatasetRef === ds && cachedIndex.length > 0) {
    return cachedIndex;
  }

  const docs: IndexedDoc[] = [];

  for (const a of ds.grammarA) {
    docs.push({
      id: a.id,
      section: 'A',
      title: a.title,
      subtitle: `${a.book} · Bài ${a.lesson} §${a.sectionNum} · Nhóm ${a.groupId} · ${a.kind}`,
      snippet: a.functionAndNuance,
      idNorm: normalizeQuery(`${a.id} L${a.lesson} bai ${a.lesson} ${a.book}`),
      titleNorm: normalizeQuery(a.title),
      patternsNorm: normalizeQuery(`${a.formation} ${a.easilyConfusedWith} ${a.contrastRefs.join(' ')}`),
      bodyNorm: normalizeQuery(
        `${a.functionAndNuance} ${a.conditionsAndLimits} ${a.exampleJp} ${a.exampleVi}`
      ),
    });
  }

  for (const b of ds.grammarB) {
    const catLabel =
      b.category === 'E'
        ? 'Expression Notes'
        : b.category === 'U'
          ? 'Useful Expressions'
          : 'Culture Notes';
    docs.push({
      id: b.id,
      section: 'B',
      title: b.title,
      subtitle: `${b.book} · Bài ${b.lesson} · ${catLabel}`,
      snippet: b.functionDesc,
      idNorm: normalizeQuery(`${b.id} L${b.lesson} bai ${b.lesson} ${catLabel}`),
      titleNorm: normalizeQuery(b.title),
      patternsNorm: normalizeQuery(`${b.formation} ${b.linkedA.join(' ')} ${b.linkedC.join(' ')}`),
      bodyNorm: normalizeQuery(
        `${b.functionDesc} ${b.nuanceAndLimits} ${b.exampleJp} ${b.exampleVi} ${b.location}`
      ),
    });
  }

  for (const c of ds.contrastC) {
    const subText = c.subSection
      ? `${c.subSection.title} ${c.subSection.howToChoose} ${c.subSection.mistakeWrong} ${c.subSection.mistakeFix}`
      : '';
    docs.push({
      id: c.id,
      section: 'C',
      title: c.title,
      subtitle: `Đối chiếu · ${c.patterns}`,
      snippet: c.howToChoose,
      idNorm: normalizeQuery(`${c.id} ${c.genkiAnchors.join(' ')}`),
      titleNorm: normalizeQuery(c.title),
      patternsNorm: normalizeQuery(c.patterns),
      bodyNorm: normalizeQuery(
        `${c.howToChoose} ${c.formation} ${c.conditionsAndLimits} ${c.interchangeable} ${c.mistakeWrong} ${c.mistakeFix} ${c.examples.map((e) => `${e.jp} ${e.vi}`).join(' ')} ${subText}`
      ),
    });
  }

  for (const g of ds.functionalGroups) {
    docs.push({
      id: g.id,
      section: 'GROUP',
      title: `Nhóm ${g.id} — ${g.title}`,
      subtitle: g.guidingQuestion,
      snippet: g.clusters,
      idNorm: normalizeQuery(`nhom ${g.id} ${g.contrastRefs.join(' ')}`),
      titleNorm: normalizeQuery(g.title),
      patternsNorm: normalizeQuery(g.clusters),
      bodyNorm: normalizeQuery(`${g.guidingQuestion} ${g.aCountNote}`),
    });
  }

  cachedDatasetRef = ds;
  cachedIndex = docs;
  return docs;
}

export function searchGrammar(
  ds: GenkiDataset,
  rawQuery: string,
  options: SearchOptions = {}
): SearchHit[] {
  const { category = 'ALL', limit = 40 } = options;
  const qNorm = normalizeQuery(rawQuery);
  if (!qNorm) return [];

  const tokens = qNorm.split(' ').filter(Boolean);
  const docs = buildIndex(ds);
  const hits: SearchHit[] = [];

  for (const doc of docs) {
    if (category !== 'ALL' && doc.section !== category) continue;

    let score = 0;
    const exactId = doc.id.toLowerCase();

    if (exactId === qNorm || exactId.replace(/-/g, '') === qNorm.replace(/-/g, '')) {
      score += 120;
    } else if (doc.idNorm.includes(qNorm)) {
      score += 65;
    }

    if (doc.titleNorm.includes(qNorm)) {
      score += 80;
    }
    if (doc.patternsNorm.includes(qNorm)) {
      score += 55;
    }
    if (doc.bodyNorm.includes(qNorm)) {
      score += 25;
    }

    // Token-level matching for multi-word queries
    if (tokens.length > 1) {
      let matchedTokens = 0;
      for (const tok of tokens) {
        if (doc.idNorm.includes(tok) || doc.titleNorm.includes(tok)) {
          score += 22;
          matchedTokens++;
        } else if (doc.patternsNorm.includes(tok)) {
          score += 14;
          matchedTokens++;
        } else if (doc.bodyNorm.includes(tok)) {
          score += 8;
          matchedTokens++;
        }
      }
      if (matchedTokens === tokens.length) {
        score += 30;
      } else if (matchedTokens === 0) {
        score = 0;
      }
    } else if (score === 0) {
      continue;
    }

    if (score > 0) {
      // Slight preference for C contrast and A grammar when tied
      if (doc.section === 'C') score += 2;
      if (doc.section === 'A') score += 1;

      hits.push({
        id: doc.id,
        section: doc.section,
        title: doc.title,
        subtitle: doc.subtitle,
        snippet: doc.snippet,
        score,
      });
    }
  }

  hits.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.id.localeCompare(b.id);
  });

  return hits.slice(0, limit);
}
