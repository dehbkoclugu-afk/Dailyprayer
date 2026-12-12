import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import * as reminderTime from '../src/lib/reminderTime.ts';
import * as dates from '../src/lib/dates.ts';

const code = ts.transpileModule(readFileSync(new URL('../src/services/notifications.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function androidReminders() {
  const queue = new Map();
  const calls = [];
  const native = {
    AndroidImportance: { DEFAULT: 3 },
    SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
    setNotificationHandler() {},
    async setNotificationChannelAsync() { calls.push('channel'); },
    async requestPermissionsAsync() { calls.push('request'); return { granted: true }; },
    async getPermissionsAsync() { return { granted: true }; },
    async getAllScheduledNotificationsAsync() { return [...queue.values()]; },
    async cancelScheduledNotificationAsync(id) { queue.delete(id); },
    async scheduleNotificationAsync(entry) { queue.set(entry.identifier, entry); },
  };
  const imports = {
    'expo-notifications': native,
    'react-native': { Platform: { OS: 'android' } },
    '@/i18n': { translate: (key) => key },
    '@/lib/reminderTime': reminderTime,
    '@/lib/dates': dates,
  };
  const service = {};
  new Function('exports', 'require', code)(service, (name) => imports[name]);
  return { service, calls, queue };
}

test('Android prepares its channel before an explicit permission request', async () => {
  const { service, calls } = androidReminders();
  await service.syncReminders({ prayerTime: null, doneToday: false });
  assert.deepEqual(calls, []);
  assert.equal(await service.requestPermission(), true);
  assert.deepEqual(calls, ['channel', 'request']);
});

test('a late reminder removes earlier nudges and switching off wins over rescheduling', async () => {
  const { service, queue } = androidReminders();
  await service.syncReminders({ prayerTime: '07:30', doneToday: true });
  assert.equal(queue.size, 7);
  assert.equal(queue.has('streak-save-0'), false);
  await service.syncReminders({ prayerTime: '23:15', doneToday: false });
  assert.equal(queue.size, 1);
  assert.equal(queue.get('daily-prayer-reminder').trigger.hour, 23);
  assert.equal(queue.get('daily-prayer-reminder').trigger.minute, 15);
  await Promise.all([
    service.syncReminders({ prayerTime: '12:30', doneToday: false }),
    service.disableReminders(),
  ]);
  assert.equal(queue.size, 0);
});
