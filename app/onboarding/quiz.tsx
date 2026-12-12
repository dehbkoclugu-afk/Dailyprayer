import React, { useCallback, useMemo, useState } from 'react';
import { BackHandler, Pressable, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Screen } from '@/components/Screen';
import { PillButton } from '@/components/PillButton';
import { ArtSlot } from '@/components/ArtSlot';
import { OnboardingBackdrop } from '@/components/OnboardingBackdrop';
import { useTheme } from '@/hooks/useTheme';
import { fonts, type as ty } from '@/theme/typography';
import { radius, spacing } from '@/theme/tokens';
import { getQuizSteps } from '@/data/quiz';
import { useUserStore, type QuizAnswers } from '@/state/useUserStore';
import { useT } from '@/i18n';
import { getDirectionalIconName } from '@/i18n/direction';

/** Step 0 = name entry, then quizSteps, with affirmation interstitials. */
export default function Quiz() {
  const t = useTheme();
  const { t: tr, locale } = useT();
  // The content package retains its complete schema, but onboarding only asks
  // for answers the current app actually uses.
  const quizSteps = useMemo(() => getQuizSteps(locale).filter(
    (item) => item.key === 'goals' || item.key === 'prayerTime',
  ).map((item) => item.key === 'goals' ? { ...item, affirmation: undefined } : item), [locale]);
  const setQuiz = useUserStore((s) => s.setQuiz);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(() => useUserStore.getState().quiz.name);
  const [selected, setSelected] = useState<string[]>([]);
  // Answers per step, so stepping back shows (and keeps) earlier choices.
  const [answers, setAnswers] = useState<Record<number, string[]>>(() => {
    const { goals, prayerTime } = useUserStore.getState().quiz;
    return { 1: goals, 2: prayerTime ? [prayerTime] : [] };
  });
  const [affirmation, setAffirmation] = useState<string | null>(null);
  const [nameFocused, setNameFocused] = useState(false);

  const total = quizSteps.length + 1;
  const progress = (step + 1) / total;
  const current = step === 0 ? null : quizSteps[step - 1];

  const advance = () => {
    if (step === 0) {
      setQuiz({ name: name.trim() });
    } else if (current) {
      const value = current.multi ? selected : selected[0] ?? null;
      setQuiz({ [current.key]: value } as Partial<QuizAnswers>);
      setAnswers((all) => ({ ...all, [step]: selected }));
      if (current.affirmation) {
        setAffirmation(current.affirmation);
        return; // interstitial handles the next advance
      }
    }
    goNext();
  };

  const goNext = () => {
    setAffirmation(null);
    if (step + 1 >= total) {
      router.replace('/onboarding/reveal');
    } else {
      setSelected(answers[step + 1] ?? []);
      setStep(step + 1);
    }
  };

  /** Step back inside the quiz; leave it only from the first step. */
  const goPrevious = useCallback(() => {
    if (affirmation) {
      setAffirmation(null);
      return true;
    }
    if (step === 0) {
      router.replace('/onboarding');
      return true;
    }
    setSelected(answers[step - 1] ?? []);
    setStep(step - 1);
    return true;
  }, [affirmation, answers, step]);

  // Android hardware back walks the quiz instead of discarding it.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', goPrevious);
      return () => subscription.remove();
    }, [goPrevious]),
  );

  const toggle = (value: string) => {
    if (!current) return;
    Haptics.selectionAsync().catch(() => {});
    if (current.multi) {
      setSelected((s) => (s.includes(value) ? s.filter((v) => v !== value) : [...s, value]));
    } else {
      setSelected([value]);
    }
  };

  if (affirmation) {
    return (
      <Screen keyboardAware style={{ flexGrow: 1, justifyContent: 'center' }}>
        <OnboardingBackdrop />
        <View
          style={{
            backgroundColor: t.surface,
            borderRadius: radius.hero,
            borderWidth: 1,
            borderColor: t.border,
            padding: spacing.lg,
          }}
        >
          <ArtSlot
            id="A6-affirmation-spot"
            height={120}
            fit="contain"
            style={{ width: 120, alignSelf: 'center', marginBottom: spacing.xl }}
          />
          <Text accessibilityRole="header" style={[ty.title, { color: t.ink }]}>{affirmation}</Text>
          <PillButton label={tr('quiz.continue')} onPress={goNext} style={{ marginTop: spacing.xxl }} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen keyboardAware style={{ flexGrow: 1, justifyContent: 'space-between' }}>
      <OnboardingBackdrop />
      <View>
        {/* back + progress bar + step counter */}
        <View style={{ marginBottom: spacing.xxl }}>
          <Pressable
            onPress={goPrevious}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={tr('a11y.back')}
            style={{ width: 44, height: 44, justifyContent: 'center', marginBottom: spacing.sm }}
          >
            <Ionicons name={getDirectionalIconName('chevron-back', locale)} size={24} color={t.inkSoft} />
          </Pressable>
          <View
            style={{
              height: 4,
              backgroundColor: t.surfaceAlt,
              borderRadius: 2,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${progress * 100}%`,
                height: '100%',
                backgroundColor: t.gold,
                borderRadius: 2,
              }}
            />
          </View>
          <Text
            style={{
              ...ty.labelSmallMedium,
              color: t.inkFaint,
              textAlign: 'right',
              marginTop: spacing.sm,
              fontVariant: ['tabular-nums'],
            }}
          >
            {step + 1} {tr('quiz.stepOf')} {total}
          </Text>
        </View>

        <View
          style={{
            backgroundColor: t.surface,
            borderRadius: radius.hero,
            borderWidth: 1,
            borderColor: t.border,
            padding: spacing.lg,
          }}
        >
        {step === 0 ? (
          <View key="name">
            <Text accessibilityRole="header" style={[ty.title, { color: t.ink }]}>{tr('quiz.namePrompt')}</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={tr('quiz.namePlaceholder')}
              placeholderTextColor={t.inkFaint}
              autoFocus
              onFocus={() => setNameFocused(true)}
              onBlur={() => setNameFocused(false)}
              accessibilityLabel={tr('a11y.firstName')}
              style={{
                marginTop: spacing.xl,
                backgroundColor: t.surfaceAlt,
                borderRadius: radius.inner,
                borderWidth: 1.5,
                borderColor: nameFocused ? t.gold : t.border,
                padding: spacing.lg,
                ...ty.bodyLarge,
                color: t.ink,
              }}
            />
            <Text
              style={{
                ...ty.captionRegular,
                color: t.inkFaint,
                marginTop: spacing.sm,
              }}
            >
{tr('quiz.nameNote')}
            </Text>
          </View>
        ) : current ? (
          // Plain View — no reanimated entering/exiting here: on the old
          // architecture the exiting layout copy lingers over the next step and
          // swallows taps on the option buttons, trapping the user in the quiz.
          <View key={current.key}>
            <Text accessibilityRole="header" style={[ty.title, { color: t.ink }]}>{current.question}</Text>
            {current.subtitle ? (
              <Text style={[ty.secondary, { color: t.inkSoft, marginTop: spacing.sm }]}>
                {current.subtitle}
              </Text>
            ) : null}
            <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
              {current.options.map((o) => {
                const active = selected.includes(o.value);
                return (
                  <Pressable
                    key={o.value}
                    onPress={() => toggle(o.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={o.label}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                      backgroundColor: active ? t.goldSoft : t.surfaceAlt,
                      borderColor: active ? t.gold : t.border,
                      borderWidth: 1,
                      borderRadius: radius.inner,
                      paddingHorizontal: spacing.lg,
                      paddingVertical: spacing.md,
                      minHeight: 52,
                      // selected options glow like embers (design-100 #14)
                      ...(active
                        ? {
                            shadowColor: t.gold,
                            shadowOffset: { width: 0, height: 0 },
                            shadowOpacity: 0.3,
                            shadowRadius: 12,
                            elevation: 4,
                          }
                        : null),
                    }}
                  >
                    <Ionicons
                      name={o.icon as keyof typeof Ionicons.glyphMap}
                      size={20}
                      color={active ? t.gold : t.inkSoft}
                    />
                    <Text
                      style={{
                        ...ty.bodyCompact,
                        fontFamily: active ? fonts.sansSemiBold : fonts.sans,
                        color: t.ink,
                        flex: 1,
                      }}
                    >
                      {o.label}
                    </Text>
                    {active ? <Ionicons name="checkmark" size={20} color={t.gold} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
        </View>
      </View>

      <View>
        {step === 0 && !name.trim() ? (
          // The name is only used for greetings — never a gate.
          <Pressable
            onPress={advance}
            accessibilityRole="button"
            accessibilityLabel={tr('quiz.skip')}
            style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'center', marginBottom: spacing.sm }}
          >
            <Text style={{ ...ty.secondaryMedium, color: t.inkSoft }}>{tr('quiz.skip')}</Text>
          </Pressable>
        ) : null}
        <PillButton
          label={step + 1 >= total ? tr('quiz.createPlan') : tr('quiz.continue')}
          onPress={advance}
          disabled={step === 0 ? name.trim().length === 0 : selected.length === 0}
        />
      </View>
    </Screen>
  );
}
