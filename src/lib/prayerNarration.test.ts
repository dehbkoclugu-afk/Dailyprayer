import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import type { AudioPlayer, AudioStatus } from 'expo-audio';
import type { SpeechOptions, VoiceQuality } from 'expo-speech';
import {
  prayerVoice, recordedNarrator, speechNarrator, type NarrationEvents,
} from './prayerNarration.ts';

function voice(language: string, identifier = 'local') {
  return { language, identifier, quality: 'Default' as VoiceQuality };
}

test('speech matches the prayer language and script or leaves text available', () => {
  const voices = [voice('en-US'), voice('tr_TR', 'network'), voice('tr-TR'), voice('zh-TW'), voice('nb-NO'), voice('fil-PH')];
  assert.equal(prayerVoice('tr', voices), voices[2]);
  assert.equal(prayerVoice('de', voices), undefined);
  assert.equal(prayerVoice('zh-Hans', voices), undefined);
  assert.equal(prayerVoice('zh-Hant', voices), voices[3]);
  assert.equal(prayerVoice('no', voices), voices[4]);
  assert.equal(prayerVoice('tl', voices), voices[5]);
  assert.equal(prayerVoice('tr', []), undefined);
});

function observer() {
  const lines: number[] = [];
  const times: number[] = [];
  const counts = { ready: 0, finished: 0, failed: 0 };
  const events: NarrationEvents = {
    ready: () => counts.ready++,
    finished: () => counts.finished++,
    failed: () => counts.failed++,
    remaining: n => times.push(n),
    line: i => lines.push(i),
  };
  return { lines, times, counts, events };
}

test('cancelled speech cannot advance, fail or complete a newer paragraph', async () => {
  const { events, lines, counts } = observer();
  const spoken: { text: string; options: SpeechOptions }[] = [];
  const narrator = speechNarrator({
    speak: (text, options = {}) => { spoken.push({ text, options }); },
    stop: async () => {},
  }, voice('tr-TR'), ['Günaydın', 'Âmin'], 0, 'normal', events);
  narrator.play();
  await setImmediate();
  spoken[0].options.onStart?.();
  assert.equal(counts.ready, 1);
  narrator.pause();
  spoken[0].options.onDone?.();
  narrator.play();
  await setImmediate();
  assert.equal(spoken[1].text, 'Günaydın');
  narrator.seek(1);
  await setImmediate();
  spoken[1].options.onStopped?.();
  assert.equal(spoken[2].text, 'Âmin');
  narrator.setPace('slow');
  await setImmediate();
  assert.ok(spoken[3].options.rate! < spoken[2].options.rate!);
  spoken[2].options.onDone?.();
  assert.equal(counts.finished, 0);
  spoken[3].options.onDone?.();
  assert.equal(counts.finished, 1);
  assert.equal(counts.failed, 0);
  assert.deepEqual(lines, []);
  narrator.dispose();
});

function recording() {
  const seen = observer();
  const seeks: number[] = [];
  const rates: number[] = [];
  const calls = { play: 0, pause: 0, remove: 0 };
  const locks: boolean[] = [];
  const changed: boolean[] = [];
  seen.events.playbackChanged = playing => changed.push(playing);
  let notify: (status: AudioStatus) => void = () => {};
  let resolveSeek: () => void = () => {};
  const player = {
    currentStatus: { isLoaded: false },
    setActiveForLockScreen: (active: boolean) => locks.push(active),
    play: () => calls.play++,
    pause: () => calls.pause++,
    remove: () => calls.remove++,
    addListener: (_: string, callback: typeof notify) => {
      notify = callback;
      return { remove() {} };
    },
    setPlaybackRate: (rate: number) => rates.push(rate),
    seekTo: (seconds: number) => {
      seeks.push(seconds);
      return new Promise<void>(resolve => { resolveSeek = resolve; });
    },
  } as unknown as AudioPlayer;
  const narrator = recordedNarrator(player, { asset: 1, duration: 15000, offsets: [0, 4500, 9000] }, 1, 'normal', seen.events, 'Uma noite de paz');
  const status = (currentTime: number, extra = {}) => notify({ isLoaded: true, playing: true, currentTime, ...extra } as AudioStatus);
  const remote = (time: number, playing: boolean) => {
    Object.assign(player.currentStatus, { playing });
    status(time, { playing });
  };
  return { ...seen, seeks, rates, calls, narrator, status, remote, locks, changed, settle: async () => { resolveSeek(); await setImmediate(); } };
}

test('a recording starts at saved cue, uses playback time and waits for manual completion', async () => {
  const { narrator, status, settle, calls, seeks, lines, times, counts, rates } = recording();
  narrator.play();
  assert.equal(calls.play, 0);
  status(0);
  assert.deepEqual(seeks, [4.5]);
  await settle();
  assert.equal(calls.play, 1);
  status(8.5);
  assert.equal(times.at(-1), 7);
  narrator.setPace('quick');
  assert.ok(rates.at(-1)! > 1);
  assert.equal(times.at(-1), 6);
  narrator.pause();
  status(9.2);
  assert.deepEqual(lines, []);
  narrator.play();
  status(9.2);
  assert.deepEqual(lines, [2]);
  assert.equal(counts.finished, 0);
  status(15, { didJustFinish: true, playing: false });
  assert.equal(counts.finished, 1);
  assert.equal(times.at(-1), 0);
  narrator.seek(0);
  narrator.play();
  await settle();
  assert.deepEqual(seeks, [4.5, 0]);
  assert.equal(calls.play, 3);
  narrator.dispose();
});

test('rapid seeks use the final destination, and disposal while seeking cancels playback', async () => {
  const { narrator, status, settle, calls, seeks, lines, counts } = recording();
  narrator.play();
  status(0);
  narrator.seek(2);
  narrator.seek(0);
  status(14);
  await settle();
  assert.deepEqual(seeks, [4.5, 0]);
  assert.deepEqual(lines, []);
  narrator.dispose();
  await settle();
  status(15, { didJustFinish: true });
  assert.equal(calls.remove, 1);
  assert.equal(calls.play, 0);
  assert.equal(counts.finished, 0);
});

test('a failed native load reports an error without playing', () => {
  const { narrator, status, counts, calls } = recording();
  narrator.play();
  status(0, { error: 'cannot decode', isLoaded: false });
  assert.equal(counts.failed, 1);
  assert.equal(calls.play, 0);
  narrator.dispose();
});

test('speech advances exactly once and closing during a pause cancels the next paragraph', async () => {
  const { events, lines } = observer();
  const spoken: SpeechOptions[] = [];
  const narrator = speechNarrator({
    speak: (_, options = {}) => { spoken.push(options); },
    stop: async () => {},
  }, voice('tr-TR'), ['Bir', 'İki', 'Üç'], 0, 'quick', events);
  narrator.play();
  await setImmediate();
  spoken[0].onStart?.();
  spoken[0].onDone?.();
  await new Promise(resolve => setTimeout(resolve, 900));
  assert.deepEqual(lines, [1]);
  spoken[1].onStart?.();
  spoken[1].onDone?.();
  narrator.dispose();
  await new Promise(resolve => setTimeout(resolve, 900));
  assert.equal(spoken.length, 2);
  assert.deepEqual(lines, [1]);
});

test('lock screen pause, reverse seek and resume update the reading and release controls on exit', async () => {
  const { narrator, status, remote, settle, locks, changed, lines } = recording();
  narrator.play();
  status(0);
  await settle();
  assert.deepEqual(locks, [true]);
  remote(10, true);
  remote(10, false);
  remote(2, false);
  remote(3, true);
  assert.deepEqual(changed, [false, true]);
  assert.deepEqual(lines, [2, 0]);
  narrator.dispose();
  assert.deepEqual(locks, [true, false]);
  remote(12, true);
  assert.deepEqual(lines, [2, 0]);
});

test('a sleep deadline reached during a seek prevents playback even when JS ticks were suspended', async () => {
  const { narrator, events, status, settle, calls, locks } = recording();
  let expired = false;
  events.checkTimer = () => !expired;
  narrator.play();
  status(0);
  expired = true;
  await settle();
  assert.equal(calls.play, 0);
  assert.deepEqual(locks, []);
  narrator.dispose();
});

test('timed replay keeps one media session and untimed completion releases it', async () => {
  const { narrator, events, locks, status, settle, seeks, calls } = recording();
  const finish = events.finished;
  events.finished = () => {
    narrator.seek(0);
    narrator.play();
  };
  narrator.play();
  status(0);
  await settle();
  status(15, { didJustFinish: true, playing: false });
  await settle();
  assert.deepEqual(seeks, [4.5, 0]);
  assert.equal(calls.play, 2);
  assert.deepEqual(locks, [true]);
  events.finished = finish;
  status(15, { didJustFinish: true, playing: false });
  assert.deepEqual(locks, [true, false]);
  narrator.dispose();
});
