import assert from 'node:assert/strict';
import test from 'node:test';
import { restoreScriptureSelection } from './scripture.ts';
import { useUserStore } from '@/state/useUserStore';
import { resolveApplicationLocale } from './applicationLocales.ts';
import { resolveGlobalLocale } from './globalLanguageCatalog.ts';
import { translations } from './translations.ts';
import { welcomeCopy } from './welcomeCopy.ts';
import { getQuizSteps } from '@/data/quiz';
import { getPrayers } from '@/data/prayers';
import { getVerses } from '@/data/verses';
import { prayerDuration } from '@/lib/prayerTiming';

test('Brazilian devices get Portuguese UI, local verses and gesture labels', () => {
  const locale = resolveApplicationLocale('pt-BR', 'pt');
  assert.equal(locale, 'pt');
  assert.equal(resolveApplicationLocale('pt_BR'), locale);
  const scripture = resolveGlobalLocale('pt-BR', 'pt');
  assert.equal(scripture, 'pt');
  assert.notEqual(getVerses(scripture)[0].text, getVerses('en')[0].text);
  assert.equal(welcomeCopy[locale].free, 'Grátis');
  assert.equal(translations.pt['today.sleepPrayer'], 'Oração para dormir');
  assert.equal(translations.pt['paywall.once'], 'pagamento único');
  assert.match(translations.pt['paywall.lifetimeSub'], /sem renovação/);
});

test('the pt-BR reminder labels agree with stored notification times', () => {
  const step = getQuizSteps('pt').find((item) => item.key === 'prayerTime');
  assert.deepEqual(step?.options.map(({ value, label }) => [value, label]), [
    ['07:30', translations.pt['profile.reminderMorning']],
    ['12:30', translations.pt['profile.reminderMidday']],
    ['21:00', translations.pt['profile.reminderEvening']],
    ['none', 'Sem lembretes'],
  ]);
});

test('all guided prayers have Portuguese titles, text and a reading time', () => {
  const english = getPrayers('en');
  const prayers = getPrayers('pt');
  assert.equal(prayers.length, english.length);
  for (const prayer of prayers) {
    const original = english.find((p) => p.id === prayer.id)!;
    assert.notEqual(prayer.title, original.title);
    assert.equal(prayer.script.length, original.script.length);
    assert.ok(prayer.script.every((line, i) => line.trim() && line !== original.script[i]));
    assert.match(prayer.script.at(-1)!, /Amém\.$/);
    assert.notEqual(prayerDuration(prayer.script), '0:00');
  }
});

test('a missing or unreadable full Bible never resets the Portuguese verse selection', async () => {
  await useUserStore.persist.rehydrate();
  const user = useUserStore.getState();
  user.setScriptureLocale('pt');
  await restoreScriptureSelection(async (locale) => {
    assert.equal(locale, 'pt');
    return null;
  }, () => assert.fail('nothing to register'));
  assert.equal(useUserStore.getState().scriptureLocale, 'pt');
  await assert.rejects(restoreScriptureSelection(async () => {
    throw new Error('offline');
  }, () => assert.fail('nothing to register')), /offline/);
  assert.equal(useUserStore.getState().scriptureLocale, 'pt');
  user.setScriptureLocale('mi');
  await restoreScriptureSelection(async () => assert.fail('unavailable edition'), () => assert.fail());
  assert.equal(useUserStore.getState().scriptureLocale, 'system');
});
