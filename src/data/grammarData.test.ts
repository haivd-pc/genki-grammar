import test from 'node:test';
import assert from 'node:assert/strict';
import { aById, bById, cById, dataset, groupById } from './grammarData';

test('dataset maintains exact canonical syllabus counts', () => {
  assert.equal(dataset.grammarA.length, 137);
  assert.equal(dataset.grammarA.filter((x) => x.book === 'GENKI I').length, 77);
  assert.equal(dataset.grammarA.filter((x) => x.book === 'GENKI II').length, 60);
  assert.equal(dataset.contrastC.length, 30);
  assert.equal(dataset.functionalGroups.length, 12);
  assert.equal(dataset.lessonIndex.length, 23);
  assert.equal(dataset.coverageRows.length, 24);
  assert.ok(dataset.grammarB.length >= 31);
});

test('all internal cross-references resolve cleanly', () => {
  for (const a of dataset.grammarA) {
    assert.ok(groupById.has(a.groupId), `Missing functional group ${a.groupId} on ${a.id}`);
    for (const cid of a.contrastRefs) {
      assert.ok(cById.has(cid), `Broken C ref ${cid} on ${a.id}`);
    }
  }

  for (const c of dataset.contrastC) {
    assert.ok(c.examples.length >= 3, `Expected >= 3 examples on ${c.id}`);
    for (const aid of c.genkiAnchors) {
      assert.ok(aById.has(aid), `Broken A anchor ${aid} on ${c.id}`);
    }
  }

  for (const b of dataset.grammarB) {
    for (const aid of b.linkedA) {
      assert.ok(aById.has(aid), `Broken A link ${aid} on ${b.id}`);
    }
    for (const cid of b.linkedC) {
      assert.ok(cById.has(cid), `Broken C link ${cid} on ${b.id}`);
    }
    for (const bid of b.linkedB) {
      assert.ok(bById.has(bid), `Broken B link ${bid} on ${b.id}`);
    }
  }
});

test('C22 preserves embedded question subsection', () => {
  const c22 = cById.get('C22');
  assert.ok(c22);
  assert.ok(c22.subSection);
  assert.match(c22.subSection.title, /Câu hỏi lồng/);
  assert.equal(c22.subSection.examples.length, 3);
});
