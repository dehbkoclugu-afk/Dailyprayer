import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { getPrayers } from '../data/prayers.ts';
import { APPLICATION_LOCALE_TAGS } from '../i18n/applicationLocales.ts';
import { narrationCopy, timerCopy } from '../i18n/narration.ts';
import manifest from './audio/pt/manifest.json';
import { nightReading, recordedDuration, prayerRecording } from './prayerAudio.ts';

const root = new URL('./audio/pt/', import.meta.url);
const hash = (input: string | Buffer) => createHash('sha256').update(input).digest('hex');

test('every bundled Brazilian prayer has its own matching recording, cues and Metro asset', () => {
  const base = getPrayers('pt');
  const prayers = base.map(({ id, script }) => ({ id, script }));
  for (const prayer of base) {
    const reading = nightReading('pt', prayer.id);
    if (prayer.category !== 'sleep') {
      assert.equal(reading, undefined);
      continue;
    }
    assert.ok(reading);
    assert.equal(reading.duration, '3:00');
    assert.ok(reading.script.length > prayer.script.length);
    assert.equal(reading.script.at(-1), prayer.script.at(-1));
    prayers.push({ id: reading.key, script: reading.script });
  }
  const registry = readFileSync(new URL('./prayerAudio.ts', import.meta.url), 'utf8');
  const ids = prayers.map(p => p.id).sort();
  assert.deepEqual(Object.keys(manifest).sort(), ids);
  assert.deepEqual(readdirSync(root).filter(file => file.endsWith('.mp3')).sort(), ids.map(id => id + '.mp3').sort());
  for (const { id, script } of prayers) {
    const { duration, offsets, scriptHash, audioHash } = manifest[id as keyof typeof manifest];
    assert.equal(scriptHash, hash(script.join('\n')), id + ' text changed, regenerate audio');
    assert.equal(audioHash, hash(readFileSync(new URL(id + '.mp3', root))), id);
    assert.ok(registry.includes(`'${id}': () => require('./audio/pt/${id}.mp3')`));
    assert.equal(offsets.length, script.length);
    assert.equal(offsets[0], 0);
    assert.ok(offsets.every((ms, i) => ms >= 0 && ms < (offsets[i + 1] ?? duration)));
    assert.match(recordedDuration('pt', id)!, /^\d+:\d{2}$/);
  }
});

test('audio controls follow the content language and never play Portuguese for other locales', () => {
  for (const locale of APPLICATION_LOCALE_TAGS) {
    assert.ok([...narrationCopy[locale], ...timerCopy[locale]].every(text => text.trim()));
    if (locale !== 'pt') {
      assert.equal(nightReading(locale, 'into-rest'), undefined);
      assert.equal(prayerRecording(locale, 'morning-light'), undefined);
      assert.equal(recordedDuration(locale, 'morning-light'), undefined);
    }
  }
  assert.equal(prayerRecording('pt', 'unknown'), undefined);
});

test('audio plugin requests playback only', () => {
  const config = JSON.parse(readFileSync(new URL('../../app.json', import.meta.url), 'utf8'));
  const [, options] = config.expo.plugins.find((entry: string[]) => entry[0] === 'expo-audio');
  assert.equal(options.microphonePermission, false);
  assert.equal(options.recordAudioAndroid, false);
  assert.equal(options.enableBackgroundRecording, false);
  assert.equal(options.enableBackgroundPlayback, true);
});
