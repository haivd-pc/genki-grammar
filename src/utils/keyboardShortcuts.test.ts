import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveReaderShortcut } from './keyboardShortcuts';

test('resolveReaderShortcut maps navigation, bookmark, master, and recall keys', () => {
  assert.equal(resolveReaderShortcut({ key: 'ArrowLeft' }), 'prev');
  assert.equal(resolveReaderShortcut({ key: 'k' }), 'prev');
  assert.equal(resolveReaderShortcut({ key: 'ArrowRight' }), 'next');
  assert.equal(resolveReaderShortcut({ key: 'j' }), 'next');
  assert.equal(resolveReaderShortcut({ key: 'b' }), 'bookmark');
  assert.equal(resolveReaderShortcut({ key: 'm' }), 'master');
  assert.equal(resolveReaderShortcut({ key: 'h' }), 'toggle_recall');
});

test('resolveReaderShortcut ignores shortcuts in editable fields, with modifiers, or while modal is open', () => {
  assert.equal(
    resolveReaderShortcut({ key: 'ArrowRight', targetTagName: 'INPUT' }),
    null
  );
  assert.equal(
    resolveReaderShortcut({ key: 'b', targetTagName: 'TEXTAREA' }),
    null
  );
  assert.equal(
    resolveReaderShortcut({ key: 'm', targetIsContentEditable: true }),
    null
  );
  assert.equal(
    resolveReaderShortcut({ key: 'b', ctrlKey: true }),
    null
  );
  assert.equal(
    resolveReaderShortcut({ key: 'ArrowRight' }, true),
    null
  );
});
