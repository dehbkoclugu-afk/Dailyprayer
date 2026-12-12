import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearWebAudioCache,
  extractWebAudioUrls,
  resolveWebAudioChapterUrl,
  WEB_AUDIO_BOOK_DIRECTORIES,
} from './webAudioBible.ts';

test('maps all 66 books in canonical order', () => {
  assert.equal(WEB_AUDIO_BOOK_DIRECTORIES.length, 66);
  assert.equal(WEB_AUDIO_BOOK_DIRECTORIES[0], '01_Genesis');
  assert.equal(WEB_AUDIO_BOOK_DIRECTORIES[65], '66_Revelations');
});

test('keeps ordered mp3 links on the trusted eBible directory only', () => {
  const html = `<a href="01.mp3">one</a><a href="https://evil.example/fake.mp3">fake</a><a href="../outside.mp3">outside</a><a href="02.mp3">two</a>`;
  assert.deepEqual(extractWebAudioUrls(html, '01_Genesis'), [
    'https://ebible.org/eng-web/audio/01_Genesis/01.mp3',
    'https://ebible.org/eng-web/audio/01_Genesis/02.mp3',
  ]);
});

test('resolves a chapter without bundling audio', async () => {
  clearWebAudioCache();
  const fetcher = async () => new Response('<a href="01_02_Chapter_Two.mp3">2</a><a href="01_01_Chapter_One.mp3">1</a>');
  assert.equal(await resolveWebAudioChapterUrl(39, 1, fetcher), 'https://ebible.org/eng-web/audio/40_Matthew/01_02_Chapter_Two.mp3');
});

test('honours spoken chapter labels even when the directory is shuffled or has duplicates', async () => {
  clearWebAudioCache();
  const fetcher = async () => new Response([
    '0549 Psalms-Seventy One (1).mp3', '0549 Psalms-Seventy One.mp3',
    '0550 Psalms-Seventy Two.mp3', '0628 Psalms-One Hundred Fifty.mp3',
  ].map(file => `<a href="${file}">mp3</a>`).join(''));
  assert.match(await resolveWebAudioChapterUrl(18, 71, fetcher), /Seventy%20Two/);
  assert.match(await resolveWebAudioChapterUrl(18, 149, fetcher), /Hundred%20Fifty/);
  await assert.rejects(resolveWebAudioChapterUrl(18, 72, fetcher), /unavailable/);
});
