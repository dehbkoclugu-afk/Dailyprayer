import assert from 'node:assert/strict';
import test from 'node:test';
import { getPrayers } from '../data/prayers.ts';
import { getVerses } from '../data/verses.ts';
import { BUNDLED_APPLICATION_CONTENT_LOCALES } from '../i18n/applicationLanguageActivation.ts';
import { welcomeCopy } from '../i18n/welcomeCopy.ts';
import { translations } from '../i18n/translations.ts';
import { dailyPrayer, nightlyPrayer } from './dailyPrayer.ts';
import { prayerDuration } from './prayerTiming.ts';

test('every daily theme offers a free, timed prayer across bundled languages', () => {
  const themes = new Set(getVerses('en').map((v) => v.theme));
  for (const locale of BUNDLED_APPLICATION_CONTENT_LOCALES) {
    const prayers = getPrayers(locale);
    for (const theme of themes) {
      for (const hour of [0, 8, 12, 21]) {
        const prayer = dailyPrayer(prayers, theme, hour);
        assert.ok(prayer && !prayer.plus && prayer.title && prayer.script.length);
        assert.match(prayerDuration(prayer.script), /^0:[0-5]\d$/);
      }
    }
  }
});

test('all app languages have labels for praying, setup and leaving onboarding', () => {
  assert.deepEqual(Object.keys(welcomeCopy).sort(), Object.keys(translations).sort());
  for (const copy of Object.values(welcomeCopy)) {
    for (const text of Object.values(copy)) assert.ok(text.trim());
  }
  assert.equal(welcomeCopy.pt.pray, 'Orar agora');
});

test('goals override the verse when a related free prayer is available', () => {
  const prayers = getPrayers('pt');
  assert.equal(dailyPrayer(prayers, 'trust', 9)?.id, 'morning-light');
  assert.equal(dailyPrayer(prayers, 'trust', 21)?.id, 'peace-of-christ');
  assert.equal(dailyPrayer(prayers, 'hope', 9, ['habit', 'gratitude'])?.id, 'gratitude-morning');
  assert.equal(dailyPrayer(prayers, 'joy', 21, ['sleep'])?.id, 'peace-of-christ');
  assert.equal(dailyPrayer(prayers, 'strength', 15, ['peace'])?.id, 'peace-of-christ');
});

test('a changed catalog cannot promote a paid or unreadable first prayer', () => {
  const [morning, calm, gratitude] = getPrayers('en');
  const broken = [{ ...morning, plus: true }, { ...calm, script: [] }];
  assert.equal(dailyPrayer(broken, 'hope', 9), undefined);
  assert.equal(dailyPrayer([...broken, gratitude], 'hope', 9), gratitude);
});

test('nightly selection rotates across New Year and only offers playable sleep content', () => {
  const prayers = getPrayers('pt');
  const nights = new Set([30, 31, 32].map((day) =>
    nightlyPrayer(prayers, new Date(2028, 11, day, 22))?.id,
  ));
  assert.deepEqual(nights, new Set(prayers.filter((p) => p.category === 'sleep').map((p) => p.id)));
  assert.equal(nightlyPrayer(prayers.filter((p) => !p.plus), new Date()), undefined);
});
