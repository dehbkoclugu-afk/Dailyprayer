import React from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/Screen';
import { PillButton } from '@/components/PillButton';
import { ArtSlot } from '@/components/ArtSlot';
import { Wordmark } from '@/components/Wordmark';
import { VerseCard } from '@/components/VerseCard';
import { OnboardingBackdrop } from '@/components/OnboardingBackdrop';
import { useDailyContent } from '@/hooks/useDailyContent';
import { useNow } from '@/hooks/useNow';
import { useTheme } from '@/hooks/useTheme';
import { usePrayers } from '@/data/prayers';
import { useStreakStore } from '@/state/useStreakStore';
import { useUserStore } from '@/state/useUserStore';
import { dailyPrayer } from '@/lib/dailyPrayer';
import { prayerDuration } from '@/lib/prayerTiming';
import { dayKey } from '@/lib/dates';
import { type as ty } from '@/theme/typography';
import { spacing } from '@/theme/tokens';
import { useT } from '@/i18n';
import { welcomeCopy } from '@/i18n/welcomeCopy';

export default function Welcome() {
  const t = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const compact = height < 735 || width < 355 || fontScale > 1.15;
  const { t: tr, locale } = useT();
  const copy = welcomeCopy[locale];
  const { verse } = useDailyContent();
  const now = useNow();
  const prayer = dailyPrayer(usePrayers(), verse.theme, now.getHours());
  const today = dayKey(now);
  const finished = useStreakStore((s) => s.doneDay === today && s.doneSteps.includes('prayer'));
  const completeStep = useStreakStore((s) => s.completeStep);
  const setOnboarded = useUserStore((s) => s.setOnboarded);

  const goToToday = () => {
    setOnboarded(true);
    router.replace('/(tabs)/today');
  };

  const pray = () => {
    if (!prayer) return;
    completeStep('verse');
    router.navigate({ pathname: '/player', params: { id: prayer.id } });
  };

  return (
    <Screen key={finished ? 'complete' : 'verse'} style={{
      flexGrow: 1,
      maxWidth: 520,
      justifyContent: 'space-between',
      gap: compact ? spacing.md : spacing.xl,
      paddingHorizontal: compact ? spacing.lg : spacing.xl,
      paddingTop: compact ? spacing.md : spacing.xl,
    }}>
      <OnboardingBackdrop />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md }}>
        <ArtSlot id="A1-logomark" height={40} fit="contain" radius={12} style={{ width: 40 }} />
        <Wordmark size={24} />
      </View>

      {finished ? (
        <View style={{ alignItems: 'center', gap: spacing.lg }}>
          <ArtSlot id="A7-plan-crest" height={120} fit="contain" style={{ width: 120 }} />
          <Text accessibilityRole="header" style={[ty.display, { textAlign: 'center', color: t.ink }]}>
            {tr('toast.prayer')}
          </Text>
          <Text style={[ty.body, { textAlign: 'center', color: t.inkSoft }]}>
            {tr('today.rhythm')} · {tr('profile.reminder')}
          </Text>
        </View>
      ) : (
        <VerseCard verse={verse} compact={compact} />
      )}

      <View style={{ gap: spacing.sm }}>
        {finished ? (
          <PillButton label={copy.personalize} onPress={() => router.replace('/onboarding/quiz')} />
        ) : prayer ? (
          <>
            <View style={{ alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm }}>
              <Text accessibilityRole="header" style={[compact ? ty.titleSmall : ty.title, { color: t.ink, textAlign: 'center' }]}>
                {prayer.title}
              </Text>
              <Text style={[ty.secondaryMedium, { textAlign: 'center', color: t.inkSoft, fontVariant: ['tabular-nums'] }]}>
                {tr('player.guidedText')} · {prayerDuration(prayer.script)} · {copy.free}
              </Text>
            </View>
            <PillButton label={copy.pray} onPress={pray} />
          </>
        ) : null}
        <PillButton label={copy.today} variant={finished || prayer ? 'ghost' : 'primary'} onPress={goToToday} />
      </View>
    </Screen>
  );
}
