import type { GuidedPrayer } from '@/data/prayers';
import type { DailyVerse } from '@/data/verses';

function suggestedId(topic: string, hour: number): string {
  switch (topic) {
    case 'anxiety': return 'calm-the-storm';
    case 'strength':
    case 'comfort': return 'when-i-am-weak';
    case 'gratitude':
    case 'joy': return hour < 12 ? 'gratitude-morning' : 'grateful-heart';
    case 'sleep':
    case 'rest':
    case 'peace': return 'peace-of-christ';
    default: return hour < 12 ? 'morning-light' : 'peace-of-christ';
  }
}

/** Keep the first prayer free even if a future catalog changes its access tier. */
export function dailyPrayer(
  prayers: readonly GuidedPrayer[],
  theme: DailyVerse['theme'],
  hour: number,
  goals: readonly string[] = [],
): GuidedPrayer | undefined {
  const goal = goals.find((value) => ['peace', 'sleep', 'gratitude'].includes(value));
  const id = suggestedId(goal ?? theme, hour);
  const available = prayers.filter((prayer) => !prayer.plus && prayer.script.length > 0);
  return available.find((prayer) => prayer.id === id) ?? available[0];
}

/** Index by local calendar day so the nightly selection survives DST and New Year. */
export function nightlyPrayer(prayers: readonly GuidedPrayer[], date: Date) {
  const available = prayers.filter((p) => p.category === 'sleep' && p.script.length);
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
  return available.length ? available[day % available.length] : undefined;
}
