import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('store and website describe prayer playback without promising Bible chapter audio', () => {
  const unsupported = /chapter audio|audio chapters|bible audio|sesli bölümleri|capítulos en audio|capítulos em áudio|chapitres audio|kapitel-audio/i;
  for (const path of ['store-listing.md', 'index.html', 'llms.txt']) {
    const copy = readFileSync(new URL(`../docs/${path}`, import.meta.url), 'utf8');
    assert.doesNotMatch(copy, unsupported, path);
  }
});
