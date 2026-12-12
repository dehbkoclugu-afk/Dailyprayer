import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractTrustedMp3Urls,
  resolveEbibleChapterUrl,
  resolveSermonOnlineChapterUrl,
  resolveSpanishChapterUrl,
} from './publicDomainAudioProviders.ts';

test('keeps only ordered HTTPS audio from the configured host', () => {
  const html = '<a href="01001-one.mp3">a</a><a href="https://evil.example/x.mp3">x</a><a href="01002-two.mp3">b</a>';
  assert.deepEqual(extractTrustedMp3Urls(html, 'https://info2.sermon-online.com/audio/'), [
    'https://info2.sermon-online.com/audio/01001-one.mp3',
    'https://info2.sermon-online.com/audio/01002-two.mp3',
  ]);
});

test('builds exact eBible chapter URLs', () => {
  assert.equal(resolveEbibleChapterUrl('turytc', 0, 0), 'https://ebible.org/turytc/mp3/GEN01.mp3');
  assert.equal(resolveEbibleChapterUrl('turytc', 18, 0), 'https://ebible.org/turytc/mp3/PSA001.mp3');
  assert.equal(resolveEbibleChapterUrl('turytc', 65, 21), 'https://ebible.org/turytc/mp3/REV22.mp3');
});

test('selects the exact Sermon Online book and chapter', async () => {
  const fetcher = async () => new Response('<a href="40001-Mat-001.mp3">a</a><a href="40002-Mat-002.mp3">b</a>');
  assert.equal(await resolveSermonOnlineChapterUrl('https://info2.sermon-online.com/audio/', 39, 1, fetcher), 'https://info2.sermon-online.com/audio/40002-Mat-002.mp3');
});

test('resolves exact RVA 1909 chapters without depending on site playlists', async () => {
  const base = 'https://publicdomainaudiobibles.com/content/mp3/RVA1909/';
  for (const [book, chapter, file] of [
    [0, 0, '01_Gen001.mp3'], [18, 149, '19_Sal150.mp3'], [42, 0, '43_Juan001.mp3'],
    [49, 0, '50_Fil001.mp3'], [56, 0, '57_Fil001.mp3'], [65, 21, '66_Apo022.mp3'],
  ] as const) assert.equal(await resolveSpanishChapterUrl(book, chapter), base + file);
  for (const [book, chapter] of [[66, 0], [-1, 0], [1, -1], [0, 50], [65, 22], [1, 1.5]]) {
    await assert.rejects(resolveSpanishChapterUrl(book, chapter), /Invalid audio chapter/);
  }
});
