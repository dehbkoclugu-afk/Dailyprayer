import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import ts from 'typescript';
import { useUserStore } from '../src/state/useUserStore.ts';
import { useStreakStore } from '../src/state/useStreakStore.ts';
import { getPrayers } from '../src/data/prayers.ts';
import { getVerses } from '../src/data/verses.ts';
import { translations } from '../src/i18n/translations.ts';
import { welcomeCopy } from '../src/i18n/welcomeCopy.ts';
import { dailyPrayer } from '../src/lib/dailyPrayer.ts';
import { prayerDuration } from '../src/lib/prayerTiming.ts';
import { dayKey } from '../src/lib/dates.ts';

// Exercise the route handlers against the real stores, without loading native views.
function render(route, locale = 'en') {
  const calls = [];
  const buttons = new Map();
  const verse = getVerses(locale)[0];
  const bind = (store) => Object.assign((select) => select(store.getState()), { getState: store.getState });
  const imports = {
    'react/jsx-runtime': jsxRuntime,
    react: { ...React, useEffect: (effect) => effect() },
    'react-native': { View: 'View', Text: 'Text', useWindowDimensions: () => ({ width: 320, height: 640, fontScale: 1 }) },
    'expo-router': {
      Redirect: 'Redirect',
      router: {
        navigate: (to) => calls.push(['navigate', to]),
        replace: (to) => calls.push(['replace', to]),
      },
    },
    '@/hooks/useNow': { useNow: () => new Date() },
    '@/hooks/useTheme': { useTheme: () => ({}) },
    '@/hooks/useDailyContent': { useDailyContent: () => ({ verse, devotional: { title: 'Test' } }) },
    '@/data/prayers': { usePrayers: () => getPrayers(locale) },
    '@/components/PillButton': { PillButton: 'PillButton' },
    '@/components/VerseCard': { VerseCard: 'VerseCard' },
    '@/theme/typography': { type: {} },
    '@/theme/tokens': { spacing: {}, radius: {} },
    '@/state/useUserStore': { useUserStore: bind(useUserStore) },
    '@/state/useStreakStore': { useStreakStore: bind(useStreakStore) },
    '@/lib/dailyPrayer': { dailyPrayer },
    '@/lib/prayerTiming': { prayerDuration },
    '@/lib/dates': { dayKey },
    '@/i18n': { useT: () => ({ locale, t: (key) => translations[locale][key] }) },
    '@/i18n/welcomeCopy': { welcomeCopy },
    '@/services/notifications': { requestPermission: async () => { calls.push(['permission']); return false; } },
  };
  const source = readFileSync(new URL('../app/' + route + '.tsx', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  const exports = {};
  new Function('exports', 'require', code)(exports, (name) => imports[name] ?? {});
  const screen = exports.default();
  let shownVerse;
  function visit(element) {
    if (!React.isValidElement(element)) return;
    if (element.type === 'PillButton') buttons.set(element.props.label, element.props.onPress);
    if (element.type === 'VerseCard') shownVerse = element.props.verse;
    React.Children.forEach(element.props.children, visit);
  }
  visit(screen);
  return { buttons, calls, shownVerse, href: screen.props.href };
}

test.beforeEach(async () => {
  await Promise.all([useUserStore.persist.rehydrate(), useStreakStore.persist.rehydrate()]);
  useUserStore.setState(useUserStore.getInitialState());
  useStreakStore.setState(useStreakStore.getInitialState());
});

test('a Brazilian first launch can skip without earning progress or being asked for reminders', async () => {
  assert.equal(render('index').href, '/onboarding');
  const welcome = render('onboarding/index', 'pt');
  assert.deepEqual(welcome.shownVerse, getVerses('pt')[0]);
  assert.deepEqual([...welcome.buttons.keys()], ['Orar agora', 'Ir para Hoje']);
  welcome.buttons.get('Ir para Hoje')();
  assert.deepEqual(welcome.calls, [['replace', '/(tabs)/today']]);
  assert.deepEqual(useStreakStore.getState().doneSteps, []);
  assert.equal(useUserStore.getState().quiz.prayerTime, null);
  await useUserStore.persist.rehydrate();
  assert.equal(render('index').href, '/(tabs)/today');
});

test('closing the player early allows retry, finishing unlocks optional setup', () => {
  for (let i = 0; i < 2; i++) {
    const welcome = render('onboarding/index');
    welcome.buttons.get('Pray now')();
    const [[method, route]] = welcome.calls;
    assert.equal(method, 'navigate');
    assert.equal(route.pathname, '/player');
    assert.equal(getPrayers('en').find((p) => p.id === route.params.id).plus, false);
    assert.deepEqual(useStreakStore.getState().doneSteps, ['verse']);
    if (i === 1) useStreakStore.getState().completeStep('prayer', route.params.id);
  }
  const done = render('onboarding/index');
  assert.deepEqual([...done.buttons.keys()], ['Personalize my day', 'Go to Today']);
  done.buttons.get('Personalize my day')();
  assert.deepEqual(done.calls, [['replace', '/onboarding/quiz']]);
  useUserStore.getState().setQuiz({ goals: ['gratitude'], prayerTime: 'none' });
  const reveal = render('onboarding/reveal');
  reveal.buttons.get('Go to Today')();
  assert.deepEqual(reveal.calls, [['replace', '/(tabs)/today']]);
  assert.equal(render('index').href, '/(tabs)/today');
  assert.deepEqual(useUserStore.getState().quiz.goals, ['gratitude']);
});

test('declining notifications clears only the requested time, even after leaving setup', async () => {
  useUserStore.getState().setQuiz({ prayerTime: '07:30' });
  const reveal = render('onboarding/reveal');
  reveal.buttons.get('Go to Today')();
  await Promise.resolve();
  assert.deepEqual(reveal.calls, [['permission'], ['replace', '/(tabs)/today']]);
  assert.equal(useUserStore.getState().quiz.prayerTime, 'none');
  useUserStore.getState().setQuiz({ prayerTime: '07:30' });
  render('onboarding/reveal');
  useUserStore.getState().setQuiz({ prayerTime: '21:00' });
  await Promise.resolve();
  assert.equal(useUserStore.getState().quiz.prayerTime, '21:00');
});

test('today remembers the finished prayer until undo or a new day', () => {
  const { completeStep, uncompleteStep } = useStreakStore.getState();
  completeStep('prayer', 'calm-the-storm');
  completeStep('verse');
  assert.equal(useStreakStore.getState().completedPrayerId, 'calm-the-storm');
  uncompleteStep('prayer');
  assert.equal(useStreakStore.getState().completedPrayerId, undefined);
  completeStep('prayer', 'morning-light');
  useStreakStore.setState({ doneDay: '2000-01-01' });
  assert.ok(render('onboarding/index').buttons.has('Pray now'));
  completeStep('verse');
  assert.equal(useStreakStore.getState().completedPrayerId, undefined);
});
