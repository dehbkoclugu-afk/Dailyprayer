import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('store and website distinguish streaming Bible recordings from offline reading', () => {
  for (const path of ['store-listing.md', 'index.html', 'llms.txt']) {
    const copy = readFileSync(new URL(`../docs/${path}`, import.meta.url), 'utf8');
    assert.doesNotMatch(copy, /offline bible audio|offline audio chapters|çevrimdışı sesli bölümler/i, path);
    assert.match(copy, /plus.{0,65}(?:internet|online|stream)/i, path);
  }
});
