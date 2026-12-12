import assert from 'node:assert/strict';
import test from 'node:test';
import { BUNDLED_SCRIPTURE_SOURCES } from '../data/scriptureSource.ts';
import { getScriptureAudioSource, resolveScriptureAudioChapterUrl } from './scriptureAudio.ts';

test('matches only exact enabled Scripture editions', () => {
  const editions = [
    'World English Bible',
    'Yorumsuz Türkçe Çeviri (YTC)',
    'Reina-Valera 1909',
    'Louis Segond 1910',
    'Luther Bible 1912',
  ];
  for (const [locale, { edition }] of Object.entries(BUNDLED_SCRIPTURE_SOURCES)) {
    assert.equal(getScriptureAudioSource(edition)?.locale, locale);
  }
  assert.ok(editions.every((edition) => getScriptureAudioSource(edition)));
  assert.equal(new Set(editions.map((edition) => getScriptureAudioSource(edition)?.id)).size, editions.length);
  assert.equal(getScriptureAudioSource('Japanese Freedom Bible 2026'), null);
  assert.equal(getScriptureAudioSource('Luther 1912'), null);
  assert.equal(getScriptureAudioSource('Diodati 1649'), null);
});

test('never substitutes another translation when audio is unavailable', async () => {
  await assert.rejects(resolveScriptureAudioChapterUrl('World Portuguese Bible', 0, 0), /unavailable/);
});

test('Spanish recordings uniquely cover the 1,189 chapters of the reader', async () => {
  const { readFileSync } = await import('node:fs');
  const books = JSON.parse(readFileSync(new URL('../data/bible-books.json', import.meta.url), 'utf8'));
  const urls = new Set<string>();
  for (const [i, book] of books.entries()) {
    for (let j = 0; j < book.chapters; j++) {
      urls.add(await resolveScriptureAudioChapterUrl('Reina-Valera 1909', i, j));
    }
  }
  assert.equal(urls.size, 1189);
});
