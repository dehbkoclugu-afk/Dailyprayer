import { subscribeToEditions } from '@/data/bibleFull';
import { useMemo, useSyncExternalStore } from 'react';
import { addDays } from '@/lib/dates';
import { readingForDate } from '@/lib/dailyReading';
import { getVerses } from '@/data/verses';
import { getDevotionals } from '@/data/devotionals';
import { useT } from '@/i18n';
import { useScriptureLocale } from '@/i18n/scripture';
import { useNow } from '@/hooks/useNow';

export function useDailyContent() {
  const { locale } = useT();
  const scriptureLocale = useScriptureLocale();
  const now = useNow();
  const snapshot = () => getVerses(scriptureLocale);
  const verses = useSyncExternalStore(subscribeToEditions, snapshot, snapshot);
  return useMemo(() => {
    const devotionals = getDevotionals(locale);
    const tomorrow = addDays(now, 1);
    return {
      now,
      ...readingForDate(now, verses, devotionals),
      tomorrow: { date: tomorrow, ...readingForDate(tomorrow, verses, devotionals) },
    };
  }, [locale, now, verses]);
}
