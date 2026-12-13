import React, { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/Screen';
import { VerseCard } from '@/components/VerseCard';
import { RitualCard } from '@/components/RitualCard';
import { StreakFlame } from '@/components/StreakFlame';
import { ProgressRing } from '@/components/ProgressRing';
import { SectionHeader } from '@/components/SectionHeader';
import { ArtSlot } from '@/components/ArtSlot';
import { dailyPrayer, nightlyPrayer } from '@/lib/dailyPrayer';
import { prayerDuration } from '@/lib/prayerTiming';
import { useTheme } from '@/hooks/useTheme';
import { useArtwork } from '@/hooks/useArtwork';
import { type as ty } from '@/theme/typography';
import { art, interaction, radius, spacing } from '@/theme/tokens';
import { useDailyContent } from '@/hooks/useDailyContent';
import { getVerses } from '@/data/verses';
import { useScriptureLocale } from '@/i18n/scripture';
import { useStreakStore } from '@/state/useStreakStore';
import { useUserStore } from '@/state/useUserStore';
import { useEntitlementStore } from '@/state/useEntitlementStore';
import { greetingFor, dayKey } from '@/lib/dates';
import { usePrayers } from '@/data/prayers';
import { prayerArt } from '@/assets/registry';
import { toast } from '@/state/useToastStore';
import { useT, translate } from '@/i18n';
import { ReminderControls } from '@/components/ReminderControls';
import { currentShuffle, type ShuffledVerse } from '@/lib/dailyReading';
import { localeUpperCase } from '@/i18n/localeText';
import { getDirectionalIconName } from '@/i18n/direction';
import { foldablePaneGap, isExpandedLayout } from '@/lib/adaptiveLayout';
import { nextDailyStep, shouldExpandTonight } from '@/lib/dailyExperience';
import type { RitualStep } from '@/state/useStreakStore';

/** Locale-aware date line using the locale's native order, month, and weekday. */
function formatDateLine(now: Date, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat('en', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }).format(now);
  }
}

export default function Today() {
  const t = useTheme();
  const artwork = useArtwork();
  const dawn = artwork.scheme === 'dawn';
  const { t: tr, locale } = useT();
  const { width } = useWindowDimensions();
  const expanded = isExpandedLayout(width);
  const scriptureLocale = useScriptureLocale();
  const { verse, devotional, now, tomorrow } = useDailyContent();
  const today = dayKey(now);
  const [shuffled, setShuffled] = useState<ShuffledVerse | null>(null);
  const alternate = currentShuffle(shuffled, today, scriptureLocale);
  const shownVerse = alternate && getVerses(scriptureLocale).includes(alternate) ? alternate : verse;
  const shuffleVerse = () => {
    const choices = getVerses(scriptureLocale).filter((v) => v.reference !== shownVerse.reference);
    if (!choices.length) return;
    const next = choices[Math.floor(Math.random() * choices.length)];
    setShuffled(next.reference === verse.reference ? null : { day: today, locale: scriptureLocale, verse: next });
  };
  const prayers = usePrayers();
  const { name, goals } = useUserStore((s) => s.quiz);
  const completedPrayerId = useStreakStore((s) => s.completedPrayerId);
  const isPlus = useEntitlementStore((s) => s.isPlus);
  const count = useStreakStore((s) => s.count);
  const lastTickDay = useStreakStore((s) => s.lastTickDay);
  const doneDay = useStreakStore((s) => s.doneDay);
  const doneSteps = useStreakStore((s) => s.doneSteps);
  const litToday = lastTickDay === today;
  const doneCount = doneDay === today ? doneSteps.length : 0;
  const todaySteps = doneDay === today ? doneSteps : [];
  const nextStep = nextDailyStep(todaySteps);
  const tonightExpanded = shouldExpandTonight(now.getHours());
  const dateLine = formatDateLine(now, locale);
  const greeting = greetingFor(now.getHours());
  const greetText =
    greeting === 'morning' ? tr('today.morning') : greeting === 'afternoon' ? tr('today.afternoon') : tr('today.evening');

  const isDone = (s: RitualStep) => doneDay === today && doneSteps.includes(s);

  // Never crash the home screen if a content pack lacks a category.
  const completed = isDone('prayer') ? prayers.find((p) => p.id === completedPrayerId) : undefined;
  const suggestedPrayer = completed ?? dailyPrayer(prayers, verse.theme, now.getHours(), goals) ?? prayers[0];
  const sleepPrayer = nightlyPrayer(prayers, now);
  const lockedTonight = sleepPrayer?.plus && !isPlus;
  const completeStep = useStreakStore((s) => s.completeStep);
  const uncompleteStep = useStreakStore((s) => s.uncompleteStep);
  // Un-completing is reversible: the toast's Undo restores the step, so an
  // accidental tap on a finished card never silently loses progress.
  const undoStep = (step: RitualStep, title: string) => {
    uncompleteStep(step);
    toast(title, tr('today.undo'), () => completeStep(step, step === 'prayer' ? completedPrayerId : undefined));
  };
  const stepTitle = (step: RitualStep) => ({
    verse: tr('today.verseOfDay'),
    devotional: tr('today.devotional'),
    prayer: tr('today.guidedPrayer'),
    gratitude: tr('today.gratitude'),
  })[step];
  const openStep = (step: RitualStep) => {
    if (step === 'verse') {
      if (alternate) {
        setShuffled(null);
        return;
      }
      completeStep('verse');
      toast(translate('toast.verse', { done: doneCount + 1, total: 4 }));
    } else if (step === 'devotional') {
      router.push('/devotional');
    } else if (step === 'prayer') {
      router.push({ pathname: '/player', params: { id: suggestedPrayer.id } });
    } else {
      router.push('/(tabs)/journal');
    }
  };

  return (
    <Screen tabbed>
      {/* candle-glow wash behind the header — a soft top-down fade, not a hard
          disc. The old 340px circle read as an unintentional dark dome; a
          vertical gradient bleeds warmth in without a visible shape edge. */}
      {!dawn ? (
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(217,164,65,0.10)', 'rgba(217,164,65,0.0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={{ position: 'absolute', top: -60, left: -40, right: -40, height: 300 }}
        />
      ) : null}

      {/* A calm editorial masthead: the date and greeting lead; streak stays a
          compact ritual marker instead of looking like a settings tile. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, paddingRight: spacing.lg }}>
          <Text
            style={{
              ...ty.overline,
              color: t.gold,
            }}
          >
            {localeUpperCase(dateLine, locale)}
          </Text>
          <Text style={[ty.displaySmall, { color: t.ink, marginTop: spacing.xs }]}>
            {name ? tr('format.nameLast', { text: greetText, name }) : greetText}
          </Text>
        </View>
        <View
          style={{
            minWidth: 68,
            minHeight: 56,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            borderRadius: 34,
            backgroundColor: litToday ? t.goldSoft : t.surface,
            borderColor: litToday ? t.gold : t.border,
            borderWidth: 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <StreakFlame count={count} litToday={litToday} />
        </View>
      </View>

      <View style={{ flexDirection: expanded ? 'row' : 'column', alignItems: 'flex-start', gap: expanded ? foldablePaneGap(width) : spacing.xl }}>
      <View style={{ flex: expanded ? 1 : undefined, width: expanded ? undefined : '100%' }}>
      {nextStep ? (
        <Pressable
          onPress={() => openStep(nextStep)}
          accessibilityRole="button"
          accessibilityLabel={`${tr('read.next')}: ${stepTitle(nextStep)}`}
          style={({ pressed }) => ({
            marginTop: spacing.xl,
            minHeight: 64,
            borderRadius: radius.inner,
            borderWidth: 1,
            borderColor: t.gold,
            backgroundColor: t.goldSoft,
            paddingHorizontal: spacing.lg,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            opacity: pressed ? interaction.pressedOpacity : 1,
          })}
        >
          <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: t.gold, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={getDirectionalIconName('arrow-forward', locale)} size={19} color={t.onGold} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ ...ty.labelSmall, color: t.gold }}>{localeUpperCase(tr('read.next'), locale)}</Text>
            <Text style={{ ...ty.bodyStrong, color: t.ink, marginTop: 2 }}>{stepTitle(nextStep)}</Text>
          </View>
        </Pressable>
      ) : null}
      <View style={{ marginTop: spacing.xl }}>
        <VerseCard
          verse={shownVerse}
          onShuffle={shuffleVerse}
          // Only the verse of the day counts toward today's rhythm, not a shuffled pick.
          onRead={alternate ? undefined : () => {
            if (!isDone('verse')) {
              completeStep('verse');
              toast(translate('toast.verse', { done: doneCount + 1, total: 4 }));
            }
          }}
        />
      </View>

      {isDone('prayer') ? (
        <View style={{ backgroundColor: t.surface, borderRadius: radius.card, borderColor: t.border, borderWidth: 1, marginTop: spacing.xl, overflow: 'hidden' }}>
          <View style={{ padding: spacing.lg, gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: t.border }}>
            <Text style={[ty.overline, { color: t.gold }]}>
              {localeUpperCase(formatDateLine(tomorrow.date, locale), locale)}
            </Text>
            <Text accessibilityRole="header" style={[ty.titleCompact, { color: t.ink }]}>
              {tomorrow.devotional.title}
            </Text>
            <Text style={[ty.secondary, { color: t.inkSoft }]}>
              {tr('today.verseOfDay')} · {tomorrow.verse.reference}
            </Text>
          </View>
          <ReminderControls />
        </View>
      ) : null}

      <SectionHeader
        title={tr('today.rhythm')}
        right={<ProgressRing done={doneCount} total={4} size={46} />}
      />
      <View style={{ gap: spacing.md }}>
        <RitualCard
          icon="book-outline"
          art="A18-ritual-reading"
          title={tr('today.devotional')}
          subtitle={`${devotional.title} · ${tr('today.twoMinuteRead')}`}
          done={isDone('devotional')}
          featured={nextStep === 'devotional'}
          onPress={() => isDone('devotional') ? undoStep('devotional', tr('today.devotional')) : router.push('/devotional')}
        />
        <RitualCard
          icon="flame-outline"
          art={prayerArt(suggestedPrayer.id)}
          title={tr('today.guidedPrayer')}
          subtitle={`${suggestedPrayer.title} · ${prayerDuration(suggestedPrayer.script)}`}
          done={isDone('prayer')}
          featured={nextStep === 'prayer'}
          onPress={() => isDone('prayer') ? undoStep('prayer', tr('today.guidedPrayer')) : router.push({ pathname: '/player', params: { id: suggestedPrayer.id } })}
        />
        <RitualCard
          icon="heart-outline"
          art="A20-ritual-gratitude"
          title={tr('today.gratitude')}
          subtitle={tr('today.gratitudeSub')}
          done={isDone('gratitude')}
          featured={nextStep === 'gratitude'}
          onPress={() => isDone('gratitude') ? undoStep('gratitude', tr('today.gratitude')) : router.push('/(tabs)/journal')}
        />
      </View>
      </View>

      <View style={{ flex: expanded ? 1 : undefined, width: expanded ? undefined : '100%' }}>
        {sleepPrayer ? (
          <>
            <SectionHeader title={tr('today.tonight')} />
            <Pressable
              onPress={() => lockedTonight
                ? router.push({ pathname: '/paywall', params: { from: 'sleep', item: sleepPrayer.id } })
                : router.push({ pathname: '/player', params: { id: sleepPrayer.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${lockedTonight ? tr('a11y.unlockSleep') : tr('a11y.play')} · ${sleepPrayer.title} · ${prayerDuration(sleepPrayer.script)}`}
              style={({ pressed }) => ({ opacity: pressed ? interaction.pressedOpacity : 1 })}
            >
              <ArtSlot id={prayerArt(sleepPrayer.id)} radius={radius.card} scrim="strong">
                <View style={{ padding: tonightExpanded ? spacing.xl : spacing.lg, gap: spacing.md }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={[ty.overline, { color: t.onArtwork }]}>
                      {localeUpperCase(tr('today.sleepPrayer'), locale)}
                    </Text>
                    {lockedTonight ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.pill, backgroundColor: 'rgba(14,18,32,0.82)', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
                        <Ionicons name="lock-closed" size={12} color={art.highlight} />
                        <Text style={[ty.labelSmall, { color: art.highlight }]}>PLUS</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[ty.titleCompact, { color: t.onArtwork }]}>
                    {sleepPrayer.title} · {prayerDuration(sleepPrayer.script)}
                  </Text>
                  {tonightExpanded ? (
                    <View style={{ alignSelf: 'flex-start', backgroundColor: t.gold, borderRadius: radius.pill, paddingHorizontal: spacing.lg, minHeight: 48, justifyContent: 'center' }}>
                      <Text style={[ty.label, { color: t.onGold }]}>
                        {lockedTonight ? tr('today.unlock') : tr('today.play')}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </ArtSlot>
            </Pressable>
          </>
        ) : null}
      </View>
      </View>
    </Screen>
  );
}
