import assert from 'node:assert/strict';
import test from 'node:test';
import { prayerDuration, prayerLineMs } from './prayerTiming.ts';

test('prayer cards and the player include the same minimum pause and final line', () => {
  const script = ['a', 'b'.repeat(600), 'c'];
  assert.equal(prayerLineMs(script[0], 'quick'), 4000);
  assert.equal(prayerDuration(script), '1:02');
  assert.equal(prayerDuration(script, 'normal', 1), '0:58');
  assert.equal(prayerDuration(script, 'normal', 2), '0:04');
  assert.equal(prayerDuration(script, 'quick'), '0:47');
  assert.equal(prayerDuration(script, 'slow'), '1:17');
});
