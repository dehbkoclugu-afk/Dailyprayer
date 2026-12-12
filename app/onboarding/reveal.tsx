import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Screen } from '@/components/Screen';
import { PillButton } from '@/components/PillButton';
import { ArtSlot } from '@/components/ArtSlot';
import { OnboardingBackdrop } from '@/components/OnboardingBackdrop';
import { useTheme } from '@/hooks/useTheme';
import { type as ty } from '@/theme/typography';
import { radius, spacing } from '@/theme/tokens';
import { useUserStore } from '@/state/useUserStore';
import * as NotificationService from '@/services/notifications';
import { useT } from '@/i18n';
import { welcomeCopy } from '@/i18n/welcomeCopy';
import { useDailyContent } from '@/hooks/useDailyContent';
import { usePrayers } from '@/data/prayers';
import { dailyPrayer } from '@/lib/dailyPrayer';
import { useStreakStore } from '@/state/useStreakStore';
import { dayKey } from '@/lib/dates';

/** Optional setup ends in the daily rhythm. */
export default function Reveal() {
  const t = useTheme();
  const { t: tr, locale } = useT();
  const quiz = useUserStore((s) => s.quiz);
  const setOnboarded = useUserStore((s) => s.setOnboarded);

  useEffect(() => {
    // Ask only after the user has explicitly selected a time.
    const time = quiz.prayerTime;
    if (!time || time === 'none') return;
    (async () => {
      try {
        if (!(await NotificationService.requestPermission())) throw new Error('denied');
        if (useUserStore.getState().quiz.prayerTime !== time) return;
        const streak = useStreakStore.getState();
        await NotificationService.syncReminders({
          prayerTime: time,
          doneToday: streak.doneDay === dayKey() && streak.doneSteps.length > 0,
        });
      } catch {
        // Denied/unsupported: record that no reminder exists, so Profile
        // doesn't claim one is set. Web/denied must never crash the reveal.
        const current = useUserStore.getState();
        if (current.quiz.prayerTime === time) current.setQuiz({ prayerTime: 'none' });
      }
    })();
    // Run once for the answer given in the quiz.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { verse, devotional } = useDailyContent();
  const prayer = dailyPrayer(usePrayers(), verse.theme, new Date().getHours(), quiz.goals);
  const items = [
    { icon: 'sunny-outline', text: verse.reference },
    { icon: 'book-outline', text: devotional.title },
    { icon: 'flame-outline', text: prayer?.title ?? tr('today.guidedPrayer') },
  ] as const;

  const finish = () => {
    setOnboarded(true);
    router.replace('/(tabs)/today');
  };

  return (
    <Screen style={{ flexGrow: 1, justifyContent: 'space-between' }}>
      <OnboardingBackdrop />
      <View>
        <View>
          <ArtSlot
            id="A7-plan-crest"
            height={120}
            fit="contain"
            style={{ width: 120, alignSelf: 'center', marginTop: spacing.xl }}
          />
          <Text accessibilityRole="header" style={[ty.display, { color: t.ink, marginTop: spacing.lg }]}>
            {quiz.name
              ? tr('format.nameFirst', { name: quiz.name, text: tr('reveal.planReadySuffix') })
              : tr('reveal.planReady')}
          </Text>
          <Text style={[ty.body, { color: t.inkSoft, marginTop: spacing.md }]}>
            {tr('reveal.sub')}
          </Text>
        </View>
        <View style={{ gap: spacing.md, marginTop: spacing.xxl }}>
          {items.map((item) => (
            <View
              key={item.icon}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                backgroundColor: t.surface,
                borderRadius: radius.inner,
                borderWidth: 1,
                borderColor: t.border,
                padding: spacing.lg,
              }}
            >
              <Ionicons name={item.icon} size={22} color={t.gold} />
              <Text style={{ ...ty.secondaryMedium, color: t.ink, flex: 1 }}>
                {item.text}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <PillButton label={welcomeCopy[locale].today} onPress={finish} />
    </Screen>
  );
}
