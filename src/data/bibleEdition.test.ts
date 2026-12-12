import test from 'node:test';
import assert from 'node:assert/strict';
import type { BiblePack } from './biblePack.ts';
import { getBible, hasBibleEdition, registerDownloadedBiblePack, subscribeToEditions } from './bibleFull.ts';

test('a clean Portuguese reader waits for its own pack and updates when it becomes available', () => {
  assert.equal(hasBibleEdition('en'), true);
  assert.equal(hasBibleEdition('pt'), false);
  const pack: BiblePack = {
    locale: 'pt', schemaVersion: 2, canon: 'protestant-66', edition: 'World Portuguese Bible',
    books: [{ code: 'GEN', name: 'Gênesis', chapters: [] }], credit: 'Fixture',
    sourceSha256: 'a'.repeat(64), sourceUrl: 'https://example.com', generatedAt: '2026-01-01',
  };
  let ready = false;
  const unsubscribe = subscribeToEditions(() => { ready = hasBibleEdition('pt'); });
  registerDownloadedBiblePack(pack);
  unsubscribe();
  assert.equal(ready, true);
  assert.equal(getBible('pt')[0].name, 'Gênesis');
  assert.equal(hasBibleEdition('fr'), false);
});
