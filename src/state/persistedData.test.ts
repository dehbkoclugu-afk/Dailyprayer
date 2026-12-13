import assert from 'node:assert/strict';
import test from 'node:test';
import AsyncStorage from '../../test/mocks/asyncStorage.ts';
import { findVerseIndex } from '../data/bibleNav.ts';
import { selectLocalUserDataKeys } from '../lib/localDataKeys.ts';
import { decodePersisted } from './persistedData.ts';
import { isUnreadableStorage, safePersistStorage } from './safePersistStorage.ts';
import { journalStorage, clearJournalStorageForReset } from './journalStorage.ts';

const save = (state: unknown, version = 1) => JSON.stringify({ state, version });
const decode = (name: string, state: unknown, version = 1) =>
  JSON.parse(decodePersisted('lumen-' + name, save(state, version)).value!).state;

test('mixed v1 numeric offsets and labels survive upgrade and second hydration', async () => {
  const key = 'lumen-bookmarks';
  const bm = { book: 42, code: 'JHN', ref: 'John 3:16', chapter: 2, preview: 'test', createdAt: 4 };
  const raw = save({ toggle: 42, bookmarks: [
    { ...bm, verse: 15 }, null, { ...bm, verse: 0 }, { ...bm, verse: '15' },
    { ...bm, verse: '2-3' }, { ...bm, verse: '#8' }, { ...bm, verse: -1 },
  ] });
  AsyncStorage.__reset({ [key]: raw });
  const { useBookmarkStore } = await import('./useBookmarkStore.ts');
  await useBookmarkStore.persist.rehydrate();
  const state = useBookmarkStore.getState();
  assert.equal(typeof state.toggle, 'function');
  assert.deepEqual(state.bookmarks.map((m) => m.verse), ['#15', '#0', '15', '2-3', '#8']);
  const chapter = Array.from({ length: 16 }, (_, i): [string, string] => [String(i + 1), 'line']);
  assert.deepEqual(state.bookmarks.map((m) => findVerseIndex(chapter, m.verse)).slice(0, 3), [15, 0, 14]);
  assert.equal(JSON.parse(AsyncStorage.__dump()[key]).version, 2);
  await useBookmarkStore.persist.rehydrate();
  assert.deepEqual(useBookmarkStore.getState().bookmarks, state.bookmarks);
  assert.equal(AsyncStorage.__dump()['lumen-recovery:' + key], raw);
  assert.ok(selectLocalUserDataKeys(Object.keys(AsyncStorage.__dump())).includes('lumen-recovery:' + key));
});

test('v0 localized Catholic book names take precedence over Protestant offsets', () => {
  const bookmarks = ['Tobija', '1. Makabejcima', 'Grčka Estera'].map((title) =>
    ({ book: 12, verse: 0, chapter: 0, ref: title + ' 1:1' }));
  assert.deepEqual(decode('bookmarks', { bookmarks }, 0).bookmarks.map((m: { code: string }) => m.code),
    ['TOB', '1MA', 'ESG']);
  const legacy = [
    { book: 49, ref: 'Ivanu 3:16', chapter: 2, verse: 15 },
    { book: 40, ref: 'Estera 1:1', chapter: 0, verse: 0 },
    { book: 72, ref: 'Otkrivenje 1:1', chapter: 0, verse: 0 },
    { book: 49, ref: 'Philippians 1:1', chapter: 0, verse: 0 },
  ];
  assert.deepEqual(decode('bookmarks', { bookmarks: legacy }, 0).bookmarks.map((m: { code: string }) => m.code),
    ['JHN', 'ESG', 'REV', 'PHP']);
});

test('malformed fields retain valid siblings and cannot replace store methods', () => {
  const user = decode('user', { language: 'es', scriptureLocale: [], quiz: { goals: [2, 'rest'] },
    setLanguage: false, adMeasurementEnabled: false });
  assert.equal(user.language, 'es');
  assert.equal(user.scriptureLocale, 'system');
  assert.equal(user.adMeasurementEnabled, false);
  assert.equal(user.setLanguage, undefined);
  assert.deepEqual(user.quiz.goals, ['rest']);
  const streak = decode('streak', { tickToday: 'bad', activeDays: ['2026-02-30', '2026-01-01'], doneSteps: {} });
  assert.deepEqual(streak.activeDays, ['2026-01-01']);
  assert.equal(streak.tickToday, undefined);
  assert.deepEqual(streak.doneSteps, []);
  assert.deepEqual(decode('plans', { progress: { a: [-1, 0, '2'], b: {} } }).progress, { a: [0] });
  assert.deepEqual(decode('prayers', { favoritePrayerIds: [null, 'p'] }).favoritePrayerIds, ['p']);
  assert.deepEqual(decode('highlights', { marks: { 'JHN|2|16': 'blue', 'ROM|0|3': 'bad' } }, 2).marks,
    { 'JHN|2|16': 'blue' });
  assert.equal(decode('reader-prefs', { fontScale: 9 }).fontScale, 1);
  assert.equal(decode('reader', { chapter: -1 }).chapter, 0);
});

test('malformed cached Plus never becomes an unlimited grant', () => {
  for (const expiresAt of [undefined, {}, 'bad', '2000-01-01']) {
    assert.equal(decode('entitlement', { isPlus: true, expiresAt, verifiedAt: 123 }, 2).isPlus, false);
  }
  assert.equal(decode('entitlement', { isPlus: true, expiresAt: null, verifiedAt: 123 }, 2).isPlus, true);
});

test('broken JSON is retained locally and future schemas cannot be overwritten', async () => {
  const name = 'lumen-streak';
  AsyncStorage.__reset({ [name]: '{' });
  assert.equal(await safePersistStorage.getItem(name), null);
  assert.equal(AsyncStorage.__dump()['lumen-recovery:' + name], '{');
  AsyncStorage.__reset({ [name]: save({}, 99) });
  assert.equal(await safePersistStorage.getItem(name), null);
  assert.equal(isUnreadableStorage(name), true);
  await assert.rejects(Promise.resolve(safePersistStorage.setItem(name, '{}')));
  assert.equal(AsyncStorage.__dump()[name], save({}, 99));
});

test('malformed encrypted entries lock the journal without any plaintext backup', async () => {
  const name = 'lumen-journal';
  AsyncStorage.__reset();
  await journalStorage.setItem(name, save({ entries: [{ text: 'private' }, null] }));
  const encrypted = AsyncStorage.__dump()[name];
  assert.equal(await journalStorage.getItem(name), null);
  assert.equal(isUnreadableStorage(name), true);
  await assert.rejects(Promise.resolve(journalStorage.setItem(name, save({ entries: [] }))));
  assert.deepEqual(AsyncStorage.__dump(), { [name]: encrypted });
  await clearJournalStorageForReset();
});
