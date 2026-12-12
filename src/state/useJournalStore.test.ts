import assert from 'node:assert/strict';
import test from 'node:test';
import AsyncStorage from '../../test/mocks/asyncStorage.ts';
import { __reset as resetSecrets } from '../../test/mocks/expoSecureStore.ts';
import { JOURNAL_KEY, clearJournalStorageForReset } from './journalStorage.ts';
import { hasUnreadableStorage } from './safePersistStorage.ts';
import { useJournalStore } from './useJournalStore.ts';

await useJournalStore.persist.rehydrate();

test('a rejected journal write stays invisible and the next edit uses only durable entries', async () => {
  const original = AsyncStorage.setItem;
  const { add, update, remove, restore } = useJournalStore.getState();
  AsyncStorage.setItem = async () => { throw new Error('disk full'); };
  try {
    await assert.rejects(add('gratitude', 'draft'), /disk full/);
    assert.deepEqual(useJournalStore.getState().entries, []);
  } finally {
    AsyncStorage.setItem = original;
  }
  await Promise.all([add('gratitude', 'draft'), add('verse', 'second')]);
  const [second, first] = useJournalStore.getState().entries;
  await update(first.id, 'edited');
  await remove(second.id);
  await restore(second);
  await useJournalStore.persist.rehydrate();
  assert.deepEqual(useJournalStore.getState().entries.map((entry) => entry.text), ['second', 'edited']);
});

test('missing journal key protects ciphertext without blocking unrelated screens', async () => {
  const before = AsyncStorage.__dump()[JOURNAL_KEY];
  resetSecrets();
  await useJournalStore.persist.rehydrate();
  assert.equal(useJournalStore.getState().locked, true);
  assert.equal(hasUnreadableStorage(JOURNAL_KEY), false);
  await assert.rejects(useJournalStore.getState().add('gratitude', 'new'));
  assert.equal(AsyncStorage.__dump()[JOURNAL_KEY], before);
  await clearJournalStorageForReset();
  await useJournalStore.persist.rehydrate();
  assert.equal(useJournalStore.getState().locked, false);
});
