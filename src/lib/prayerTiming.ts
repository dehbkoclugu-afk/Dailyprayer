export type Pace = 'slow' | 'normal' | 'quick';

const msPerCharacter: Record<Pace, number> = { slow: 115, normal: 90, quick: 65 };

export function prayerLineMs(text: string, pace: Pace): number {
  return Math.max(4000, text.length * msPerCharacter[pace]);
}

/** Reading estimate includes the final line, which the user finishes manually. */
export function prayerDuration(script: readonly string[], pace: Pace = 'normal', start = 0): string {
  const total = script.slice(start).reduce((sum, text) => sum + prayerLineMs(text, pace), 0);
  return formatPrayerTime(Math.ceil(total / 1000));
}

export function formatPrayerTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
