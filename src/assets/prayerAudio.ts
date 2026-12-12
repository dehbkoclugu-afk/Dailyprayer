import { formatPrayerTime } from '../lib/prayerTiming';
import type { AppLocale } from '../i18n/applicationLocales';
import type { Recording } from '../lib/prayerNarration';
import night from './audio/pt/night.json';
import timings from './audio/pt/manifest.json';

// Metro needs literal paths for offline assets. Resolve only the requested prayer.
const sources = {
  'into-rest-night': () => require('./audio/pt/into-rest-night.mp3'),
  'rest-for-the-weary-night': () => require('./audio/pt/rest-for-the-weary-night.mp3'),
  'sleep-psalm-night': () => require('./audio/pt/sleep-psalm-night.mp3'),
  'morning-light': () => require('./audio/pt/morning-light.mp3'),
  'calm-the-storm': () => require('./audio/pt/calm-the-storm.mp3'),
  'grateful-heart': () => require('./audio/pt/grateful-heart.mp3'),
  'into-rest': () => require('./audio/pt/into-rest.mp3'),
  'bless-my-family': () => require('./audio/pt/bless-my-family.mp3'),
  'courage-for-today': () => require('./audio/pt/courage-for-today.mp3'),
  'gratitude-evening': () => require('./audio/pt/gratitude-evening.mp3'),
  'still-waters': () => require('./audio/pt/still-waters.mp3'),
  'morning-surrender': () => require('./audio/pt/morning-surrender.mp3'),
  'peace-of-christ': () => require('./audio/pt/peace-of-christ.mp3'),
  'gratitude-morning': () => require('./audio/pt/gratitude-morning.mp3'),
  'rest-for-the-weary': () => require('./audio/pt/rest-for-the-weary.mp3'),
  'for-my-children': () => require('./audio/pt/for-my-children.mp3'),
  'strength-to-forgive': () => require('./audio/pt/strength-to-forgive.mp3'),
  'sleep-psalm': () => require('./audio/pt/sleep-psalm.mp3'),
  'when-i-am-weak': () => require('./audio/pt/when-i-am-weak.mp3'),
  'thankful-in-hard-times': () => require('./audio/pt/thankful-in-hard-times.mp3'),
};

export function prayerRecording(locale: AppLocale, id: string): Recording | undefined {
  if (locale !== 'pt' || !Object.prototype.hasOwnProperty.call(sources, id)) return undefined;
  const key = id as keyof typeof sources;
  const { offsets, duration } = timings[key];
  return { asset: sources[key](), offsets, duration };
}

export function recordedDuration(locale: AppLocale, id: string) {
  if (locale !== 'pt' || !Object.prototype.hasOwnProperty.call(timings, id)) return undefined;
  return formatPrayerTime(Math.ceil(timings[id as keyof typeof timings].duration / 1000));
}

// A longer reading is a variant of the same prayer, with the same Plus gate.
export function nightReading(locale: AppLocale, id: string) {
  if (locale !== 'pt' || !Object.prototype.hasOwnProperty.call(night, id)) return undefined;
  const key = `${id}-night`;
  return { key, script: night[id as keyof typeof night], duration: recordedDuration(locale, key) };
}
