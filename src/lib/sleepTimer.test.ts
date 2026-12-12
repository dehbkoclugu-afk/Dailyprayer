import assert from 'node:assert/strict';
import test from 'node:test';
import { sleepMinutes, sleepTimer } from './sleepTimer.ts';

test('each sleep interval stops once at its deadline, including after missed ticks', () => {
  for (const minutes of sleepMinutes) {
    let time = 0;
    const shown: number[] = [];
    let expired = 0;
    const timer = sleepTimer(minutes, value => shown.push(value), () => expired++, () => time);
    try {
      time = minutes * 60000 - 5;
      assert.equal(timer.check(), true);
      assert.deepEqual(shown, [minutes * 60, 1]);
      time += 5;
      assert.equal(timer.check(), false);
      time += 60000;
      assert.equal(timer.check(), false);
      assert.equal(expired, 1);
    } finally {
      timer.cancel();
    }
  }
});

test('cancelling a timer prevents an old deadline cutting off a new session', () => {
  let time = 0;
  const timer = sleepTimer(5, () => {}, () => assert.fail('cancelled timer fired'), () => time);
  timer.cancel();
  time = 6 * 60000;
  assert.equal(timer.check(), false);
});
