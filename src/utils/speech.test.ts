import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanJapaneseForSpeech } from './speech';

test('cleanJapaneseForSpeech removes numbering, markers, and Vietnamese parenthetical notes', () => {
  assert.equal(
    cleanJapaneseForSpeech('① きのう、図書館で勉強しました。(hôm qua học ở thư viện)'),
    'きのう、図書館で勉強しました。'
  );
  assert.equal(
    cleanJapaneseForSpeech('○ 雨が降っても、出かけます。'),
    '雨が降っても、出かけます。'
  );
  assert.equal(
    cleanJapaneseForSpeech('A: もう食べましたか。'),
    'もう食べましたか。'
  );
});

test('cleanJapaneseForSpeech preserves Japanese parenthetical readings or kanji', () => {
  assert.equal(
    cleanJapaneseForSpeech('にほんご（日本語）を勉強しています。'),
    'にほんご（日本語）を勉強しています。'
  );
});
