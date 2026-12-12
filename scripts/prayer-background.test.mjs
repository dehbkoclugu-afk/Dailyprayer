import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import ts from 'typescript';
import * as narration from '../src/lib/prayerNarration.ts';
import { sleepTimer } from '../src/lib/sleepTimer.ts';

// Exercise the actual hook, controller and timer against a fake native session.
// No real waiting or device speech is needed to cross a five-minute deadline.
function openPlayer() {
  let now = 0;
  let onState;
  let onAudio;
  let leave;
  const actions = [];
  let playerCreated = false;
  const lines = [];
  const player = {
    currentStatus: { isLoaded: true, currentTime: 0, playing: false },
    play() { actions.push('play'); },
    pause() { actions.push('pause'); },
    setPlaybackRate() {},
    setActiveForLockScreen(active) { actions.push(active ? 'lock' : 'unlock'); },
    async seekTo(position) { actions.push(['seek', position]); },
    remove() { actions.push('remove'); },
    addListener(_, listener) {
      onAudio = listener;
      return { remove() {} };
    },
  };
  const modules = {
    react: {
      useRef: current => ({ current }),
      useCallback: fn => fn,
      useState: initial => [initial, () => {}],
    },
    'react-native': {
      AppState: { addEventListener(_, fn) { onState = fn; return { remove() {} }; } },
    },
    'expo-router': { useFocusEffect(fn) { leave = fn(); } },
    '@/lib/prayerNarration': narration,
    '@/lib/reportError': { reportError: assert.fail },
    '@/lib/sleepTimer': {
      sleepTimer: (minutes, show, end) => sleepTimer(minutes, show, end, () => now),
    },
    '@/assets/prayerAudio': {
      prayerRecording: () => ({ asset: 1, duration: 180000, offsets: [0, 90000] }),
    },
    'expo-audio': {
      async setAudioModeAsync(mode) { actions.push(['background', mode.shouldPlayInBackground]); },
      createAudioPlayer() { playerCreated = true; return player; },
    },
  };
  const source = readFileSync(new URL('../src/hooks/usePrayerNarration.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  new Function('exports', 'require', code)(exports, name => modules[name]);
  const audio = exports.usePrayerNarration({ id: 'into-rest', title: 'Uma noite de paz' }, 'pt', 0, line => lines.push(line));
  return {
    audio, actions, lines, leave,
    wasCreated: () => playerCreated,
    lock: () => onState('background'),
    tickAt(ms) {
      now = ms;
      onAudio({ isLoaded: true, currentTime: 120, playing: true, didJustFinish: false });
    },
    finishAt(ms) {
      now = ms;
      onAudio({ isLoaded: true, currentTime: 180, didJustFinish: true, playing: false });
    },
  };
}

test('a locked recording repeats on time but never restarts after the sleep deadline', async () => {
  const { audio, actions, lines, lock, leave, finishAt } = openPlayer();
  try {
    audio.toggleAudio();
    await setImmediate();
    assert.deepEqual(actions[0], ['background', true]);
    audio.setTimer(5);
    lock();
    assert.equal(actions.at(-1), 'play');
    finishAt(180000);
    await setImmediate();
    assert.equal(lines.at(-1), 0);
    assert.equal(actions.filter(a => a === 'play').length, 2);
    assert.equal(actions.filter(a => a === 'lock').length, 1);
    finishAt(360000);
    await setImmediate();
    assert.deepEqual(actions.slice(-3), ['unlock', 'pause', 'remove']);
    assert.equal(actions.filter(a => a === 'play').length, 2);
  } finally {
    leave();
  }
});

test('turning off a timer keeps the current reading and disables automatic replay', async () => {
  const { audio, actions, lines, leave, finishAt } = openPlayer();
  try {
    audio.toggleAudio();
    await setImmediate();
    audio.setTimer(10);
    audio.setTimer(null);
    finishAt(180000);
    await setImmediate();
    assert.equal(lines.at(-1), 1);
    assert.equal(actions.filter(a => a === 'play').length, 1);
    assert.equal(actions.at(-1), 'unlock');
  } finally {
    leave();
  }
});

test('leaving during audio initialization cannot create a player or start a background prayer', async () => {
  const { audio, actions, leave, wasCreated } = openPlayer();
  audio.toggleAudio();
  leave();
  await setImmediate();
  assert.equal(wasCreated(), false);
  assert.equal(actions.includes('play'), false);
});

test('the deadline cuts off a playing track mid-paragraph, even while locked', async () => {
  const { audio, actions, lock, leave, tickAt } = openPlayer();
  try {
    audio.toggleAudio();
    await setImmediate();
    audio.setTimer(5);
    lock();
    tickAt(299999);
    assert.equal(actions.at(-1), 'play');
    tickAt(300000);
    assert.deepEqual(actions.slice(-3), ['unlock', 'pause', 'remove']);
  } finally {
    leave();
  }
});
