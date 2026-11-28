import test from 'node:test';
import assert from 'node:assert/strict';
import { dataset } from '../data/grammarData';
import { normalizeQuery, searchGrammar } from './search';

test('normalizeQuery strips Vietnamese diacritics while keeping Japanese intact', () => {
  assert.equal(normalizeQuery('Điều kiện & Nhượng bộ'), 'dieu kien & nhuong bo');
  assert.equal(normalizeQuery('  Vてある  '), 'vてある');
});

test('searchGrammar finds exact IDs immediately at rank 1', () => {
  const hitsA = searchGrammar(dataset, 'A-L21-02');
  assert.ok(hitsA.length > 0);
  assert.equal(hitsA[0].id, 'A-L21-02');

  const hitsC = searchGrammar(dataset, 'C06');
  assert.ok(hitsC.length > 0);
  assert.equal(hitsC[0].id, 'C06');
});

test('searchGrammar matches Japanese patterns across A and C', () => {
  const hits = searchGrammar(dataset, 'てある');
  const ids = hits.map((h) => h.id);
  assert.ok(ids.includes('A-L21-02'));
  assert.ok(ids.includes('C06'));
});

test('searchGrammar matches Vietnamese diacritic-insensitive queries', () => {
  const hits = searchGrammar(dataset, 'dieu kien');
  const ids = hits.map((h) => h.id);
  assert.ok(ids.includes('C02'));
  assert.ok(ids.includes('05'));
});

test('searchGrammar respects category filters', () => {
  const onlyC = searchGrammar(dataset, 'たら', { category: 'C' });
  assert.ok(onlyC.length > 0);
  assert.ok(onlyC.every((h) => h.section === 'C'));
});
