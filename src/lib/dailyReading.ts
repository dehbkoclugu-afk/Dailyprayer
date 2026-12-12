import type { DailyVerse } from '@/data/verses';
import type { Devotional } from '@/data/devotionals';
import { dayOfYear } from './dates';

export function readingForDate(date: Date, verses: DailyVerse[], devotionals: Devotional[]) {
  const index = dayOfYear(date);
  return {
    verse: verses[index % verses.length],
    devotional: devotionals[index % devotionals.length],
  };
}

export interface ShuffledVerse {
  day: string;
  locale: string;
  verse: DailyVerse;
}

export function currentShuffle(pick: ShuffledVerse | null, day: string, locale: string) {
  return pick?.locale === locale && pick.day === day ? pick.verse : null;
}
