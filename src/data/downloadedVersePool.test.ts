import assert from 'node:assert/strict';
import test from 'node:test';
import { getVerses } from './verses.ts';
import { registerDownloadedBiblePack, subscribeToEditions } from './bibleFull.ts';
import type { BiblePack, BiblePackBook } from './biblePack.ts';
import { APPLICATION_LOCALE_TAGS } from '../i18n/applicationLocales.ts';
import { testamentLabels } from '../lib/scriptureNavigation.ts';

const fixture = (books: BiblePackBook[], locale: BiblePack['locale'] = 'it'): BiblePack => ({
  locale, books, edition: 'Fixture', canon: 'protestant-66', schemaVersion: 2, credit: 'Fixture',
  sourceSha256: 'a'.repeat(64), sourceUrl: 'https://example.com', generatedAt: '2026-01-01',
});

test('all interface languages have both testament headings independent of the edition', () => {
  assert.equal(APPLICATION_LOCALE_TAGS.length, 38);
  for (const tag of APPLICATION_LOCALE_TAGS) {
    const pair = testamentLabels(tag);
    assert.ok(pair[0].trim() && pair[1].trim() && pair[0] !== pair[1]);
    if (tag !== 'en') assert.notDeepEqual(pair, testamentLabels('en'), tag);
  }
  assert.deepEqual(testamentLabels('ja'), ['旧約聖書', '新約聖書']);
});

test('registration refreshes the daily pool before notification, including merged labels and updates', () => {
  const chapters: BiblePackBook['chapters'] = [[], [], [['5-6', 'Prima  frase.']]];
  const book = { code: 'PRO', name: 'Proverbi', chapters };
  let visible = getVerses('it');
  const stop = subscribeToEditions(() => { visible = getVerses('it'); });
  registerDownloadedBiblePack(fixture([book]));
  assert.equal(visible, getVerses('it'));
  assert.ok(visible.some((item) => item.reference === 'Proverbi 3:5-6' && item.text === 'Prima  frase.'));
  const old = visible;
  chapters[2] = [['5', 'Uno'], ['6', 'Due']];
  registerDownloadedBiblePack(fixture([book]));
  assert.notEqual(old, visible);
  assert.ok(visible.some((item) => item.text === 'Uno Due'));
  stop();
});

test('Psalm headings and Vulgate numbering use the local chapter and label', () => {
  const chapters: BiblePackBook['chapters'] = [];
  chapters[21] = [['1', 'Dominus'], ['6', 'end']];
  chapters[117] = Array.from({ length: 176 }, (_, i) => [String(i + 1), 'line']);
  registerDownloadedBiblePack(fixture([{ code: 'PSA', name: 'Psalmi', chapters }], 'la'));
  assert.ok(getVerses('la').some((v) => v.reference === 'Psalmi 22:1' && v.text === 'Dominus'));
  chapters[45] = [['10', 'before'], ['11', 'local'], ['12', 'end']];
  registerDownloadedBiblePack(fixture([{ code: 'PSA', name: 'Psaumes', chapters }], 'fr'));
  assert.ok(getVerses('fr').some((v) => v.reference === 'Psaumes 46:11' && v.text === 'local'));
});
