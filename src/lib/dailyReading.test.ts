import test from 'node:test';
import assert from 'node:assert/strict';
import { getVerses } from '@/data/verses';
import { getDevotionals } from '@/data/devotionals';
import { currentShuffle, readingForDate } from './dailyReading.ts';
import { addDays } from './dates.ts';

test('tomorrow uses the next local date, including New Year, leap day and clock changes', () => {
  const verses = getVerses('pt');
  const devotionals = getDevotionals('pt');
  for (const [date, expected] of [
    [new Date(2026, 11, 31, 23, 58), 0],
    [new Date(2028, 1, 28, 22), 59],
    [new Date(2026, 2, 7, 23, 59), 66],
    [new Date(2026, 9, 31, 23, 59), 304],
  ] as const) {
    const reading = readingForDate(addDays(date, 1), verses, devotionals);
    assert.equal(reading.verse, verses[expected]);
    assert.equal(reading.devotional, devotionals[expected % devotionals.length]);
  }
});

test('a shuffled verse is scoped to its date and scripture language', () => {
  const pick = { day: '2026-12-12', locale: 'pt', verse: getVerses('pt')[0] };
  assert.equal(currentShuffle(pick, pick.day, 'pt'), pick.verse);
  assert.equal(currentShuffle(pick, '2026-12-13', 'pt'), null);
  assert.equal(currentShuffle(pick, pick.day, 'tr'), null);
  assert.equal(currentShuffle(null, pick.day, 'pt'), null);
});
