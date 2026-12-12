import React from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtSlot } from '@/components/ArtSlot';
import { PlanDayArtwork } from '@/components/PlanDayArtwork';
import { useTheme } from '@/hooks/useTheme';
import { useArtwork } from '@/hooks/useArtwork';
import { type as ty } from '@/theme/typography';
import { artContrast } from '@/theme/artContrast';
import { radius, spacing } from '@/theme/tokens';
import { usePlans } from '@/data/plans';
import { planReading, formatReadingRef } from '@/data/planReadings';
import { usePlanStore } from '@/state/usePlanStore';
import { useT } from '@/i18n';
import { getDirectionalIconName } from '@/i18n/direction';
import { InvalidRouteState } from '@/components/InvalidRouteState';
import { singleParam } from '@/lib/routeValidation';
import { useRequirePlus } from '@/hooks/useRequirePlus';
import { goBack } from '@/lib/navigation';
import { useBible } from '@/hooks/useBible';
import { useScriptureLocale } from '@/i18n/scripture';

import { ScriptureGate } from '@/components/ScriptureGate';

export default function PlanScreen() {
  return <ScriptureGate><PlanScreenContent /></ScriptureGate>;
}

function PlanScreenContent() {
  const t = useTheme();
  const artwork = useArtwork();
  const dawn = artwork.scheme === 'dawn';
  const { t: tr, locale } = useT();
  const bible = useBible(useScriptureLocale());
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string | string[] }>();
  const planId = singleParam(id);
  const plan = usePlans().find((p) => p.id === planId);
  const progress = usePlanStore((s) => s.progress);
  // Deep links can open a Plus plan directly; send those to the paywall.
  const allowed = useRequirePlus(Boolean(plan?.plus), 'plan', plan?.id);

  if (!plan) return <InvalidRouteState />;
  if (!allowed) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  if (!bible) return <View style={{ flex: 1, backgroundColor: t.bg }} />;

  const done = progress[plan.id] ?? [];
  const days = Array.from({ length: plan.days }, (_, i) => i);

  const header = (
    <View>
      <Pressable
        onPress={() => goBack()}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={tr('a11y.back')}
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: t.surface,
          borderWidth: 1,
          borderColor: t.border,
          marginBottom: spacing.lg,
        }}
      >
        <Ionicons name={getDirectionalIconName('chevron-back', locale)} size={24} color={t.inkSoft} />
      </Pressable>

      <View style={{ borderRadius: radius.card, overflow: 'hidden' }}>
        <ArtSlot id={plan.art} height={170} radius={radius.card} scrim="strong">
          {!dawn ? (
            <LinearGradient
              colors={[`${plan.gradient[0]}CC`, `${plan.gradient[1]}F2`]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ position: 'absolute', width: '100%', height: '100%' }}
            />
          ) : null}
          <View style={{ flex: 1, padding: spacing.xl, justifyContent: 'flex-end' }}>
            <Text style={[ty.titleSmall, { color: artContrast.primary, textShadowColor: 'rgba(0,0,0,0.78)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 7 }]}>{plan.title}</Text>
            <Text style={[ty.labelRegular, { color: artContrast.secondary, marginTop: spacing.xs, textShadowColor: 'rgba(0,0,0,0.78)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 }]}>
              {plan.tagline}
            </Text>
          </View>
        </ArtSlot>
      </View>

      <View style={{ marginTop: spacing.lg, marginBottom: spacing.md }}>
        <View style={{ height: 6, backgroundColor: t.surfaceAlt, borderRadius: 3, overflow: 'hidden' }}>
          <View
            style={{
              width: `${(done.length / plan.days) * 100}%`,
              height: '100%',
              backgroundColor: t.gold,
              borderRadius: 3,
            }}
          />
        </View>
        <Text
          style={{
            ...ty.caption,
            color: t.inkSoft,
            marginTop: spacing.sm,
            fontVariant: ['tabular-nums'],
          }}
        >
          {done.length} / {plan.days} {tr('bible.days')}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <FlatList
        data={days}
        keyExtractor={(d) => String(d)}
        ListHeaderComponent={header}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + spacing.xl,
          paddingHorizontal: spacing.xl,
          paddingBottom: insets.bottom + spacing.xxl,
          maxWidth: 480,
          width: '100%',
          alignSelf: 'center',
        }}
        renderItem={({ item: dayIdx }) => {
          const readingRef = formatReadingRef(planReading(plan.id, dayIdx, bible), locale, bible);
          const isDone = done.includes(dayIdx);
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/plan/[id]/[day]', params: { id: plan.id, day: dayIdx } })}
              accessibilityRole="button"
              style={({ pressed }) => ({
                backgroundColor: t.surface,
                borderRadius: radius.card,
                borderWidth: 1,
                borderColor: isDone ? t.gold : t.border,
                overflow: 'hidden',
                marginBottom: spacing.md,
                opacity: pressed ? 0.9 : 1,
              })}
            >
              <PlanDayArtwork planId={plan.id} dayIndex={dayIdx} radius={radius.card} style={{ width: '100%' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: spacing.lg, paddingVertical: spacing.lg, paddingRight: spacing.lg, minHeight: 80 }}>
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 17,
                      backgroundColor: isDone ? t.gold : artwork.foreground.badge,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isDone ? (
                      <Ionicons name="checkmark" size={18} color={t.onGold} />
                    ) : (
                      <Text style={[ty.captionStrong, { color: artContrast.primary, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.72)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 5 }]}>
                        {dayIdx + 1}
                      </Text>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[ty.secondaryStrong, { color: artContrast.primary, textShadowColor: 'rgba(0,0,0,0.78)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 }]}>
                      {tr('plan.dayLabel')} {dayIdx + 1}
                    </Text>
                    <Text style={[ty.caption, { color: artContrast.secondary, marginTop: 2, textShadowColor: 'rgba(0,0,0,0.72)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 5 }]}>
                      {readingRef}
                    </Text>
                  </View>
                  <Ionicons name={getDirectionalIconName('chevron-forward', locale)} size={18} color={artwork.foreground.tertiary} />
                </View>
              </PlanDayArtwork>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
