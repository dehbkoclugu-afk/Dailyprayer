import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, { FadeInUp, FadeOut, useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PillButton } from '@/components/PillButton';
import { ArtSlot } from '@/components/ArtSlot';
import { useTheme } from '@/hooks/useTheme';
import { type as ty } from '@/theme/typography';
import { art, interaction, spacing } from '@/theme/tokens';
import { prayerArt } from '@/assets/registry';
import { usePrayers, type GuidedPrayer } from '@/data/prayers';
import { useRequirePlus } from '@/hooks/useRequirePlus';
import { goBack } from '@/lib/navigation';
import { useStreakStore } from '@/state/useStreakStore';
import { toast } from '@/state/useToastStore';
import { translate, useT } from '@/i18n';
import { useScreenReaderEnabled } from '@/hooks/useScreenReaderEnabled';
import { shouldAutoAdvancePrayer } from '@/lib/accessibility';
import { prayerSection } from '@/lib/dailyExperience';
import { isShortLayout } from '@/lib/adaptiveLayout';
import { prayerDuration, prayerLineMs, formatPrayerTime } from '@/lib/prayerTiming';
import { usePrayerNarration } from '@/hooks/usePrayerNarration';
import { nightReading, recordedDuration } from '@/assets/prayerAudio';
import { sleepMinutes } from '@/lib/sleepTimer';
import { narrationCopy, timerCopy } from '@/i18n/narration';

export default function Player() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [longId, setLongId] = useState<string | null>(null);
  const prayers = usePrayers();
  const { locale } = useT();
  const prayer = prayers.find((p) => p.id === id) ?? prayers[0];
  // Deep links can open a Plus prayer directly; send those to the paywall.
  const allowed = useRequirePlus(Boolean(prayer?.plus), prayer?.category === 'sleep' ? 'sleep' : 'prayer', prayer?.id);
  if (!prayer || !prayer.script.length || !allowed) {
    return <View style={{ flex: 1, backgroundColor: art.night }} />;
  }
  const night = nightReading(locale, prayer.id);
  const extended = !!night && longId === prayer.id;
  const recordingId = extended ? night.key : prayer.id;
  return (
    <PrayerPlayer
      key={locale + recordingId}
      prayer={extended ? { ...prayer, script: night.script } : prayer}
      recordingId={recordingId}
      night={night}
      chooseLength={(long) => setLongId(long ? prayer.id : null)}
    />
  );
}

function PrayerPlayer({ prayer, recordingId, night, chooseLength }: {
  prayer: GuidedPrayer;
  recordingId: string;
  night: ReturnType<typeof nightReading>;
  chooseLength: (long: boolean) => void;
}) {
  const t = useTheme();
  const { t: tr, locale } = useT();
  const [listen, mute, unavailable] = narrationCopy[locale];
  const [timerTitle, timerHint, timerOff] = timerCopy[locale];
  const [showTimer, setShowTimer] = useState(false);
  const insets = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const short = isShortLayout(height, fontScale);
  const reduceMotion = useReducedMotion();
  const screenReaderEnabled = useScreenReaderEnabled();
  const [line, setLine] = useState(0);
  const audio = usePrayerNarration(prayer, locale, line, setLine, recordingId);
  const { pace, paused, enabled, pause } = audio;
  const completeStep = useStreakStore((s) => s.completeStep);
  const lastLine = line >= prayer.script.length - 1;
  const progress = (line + 1) / prayer.script.length;
  const activeSection = prayerSection(line, prayer.script.length);
  const remaining = audio.remaining === null
    ? `${line + 1}/${prayer.script.length}`
    : formatPrayerTime(audio.remaining);

  // Resume where the user left off. Nothing is written (and the auto-advance
  // timer doesn't start) until the saved line has been read, so a slow read
  // can never overwrite the saved position with 0.
  const restored = useRef(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(`lumen-player-${recordingId}`)
      .then((saved) => {
        const parsed = Number(saved);
        if (active && saved !== null && Number.isInteger(parsed) && parsed >= 0 && parsed < prayer.script.length) {
          setLine(parsed);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!active) return;
        restored.current = true;
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [recordingId, prayer.script.length]);

  useEffect(() => {
    if (!restored.current) return;
    AsyncStorage.setItem(`lumen-player-${recordingId}`, String(line)).catch(() => {});
    if (screenReaderEnabled && !enabled) AccessibilityInfo.announceForAccessibility(prayer.script[line]);
  }, [line, recordingId, prayer.script, screenReaderEnabled, ready, enabled]);

  // Pause when a screen reader turns on; the user can still resume afterwards.
  useEffect(() => {
    if (screenReaderEnabled) pause();
  }, [pause, screenReaderEnabled]);

  useEffect(() => {
    if (!ready || enabled || !shouldAutoAdvancePrayer(paused, lastLine, screenReaderEnabled)) return;
    const ms = prayerLineMs(prayer.script[line], pace);
    const timer = setTimeout(() => setLine((l) => l + 1), ms);
    return () => clearTimeout(timer);
  }, [line, pace, paused, lastLine, prayer.script, screenReaderEnabled, ready, enabled]);

  const finish = () => {
    restored.current = false;
    audio.stop();
    completeStep('prayer', prayer.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    AsyncStorage.removeItem(`lumen-player-${recordingId}`).catch(() => {});
    toast(translate('toast.prayer'));
    goBack();
  };

  const foreground = t.onArtwork;
  const muted = t.onArtworkMuted;
  const quiet = t.onArtworkMuted;
  const textShadow = {
    textShadowColor: 'rgba(0,0,0,0.82)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 9,
  } as const;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style="light" />
      <ArtSlot
        id={prayerArt(prayer.id)}
        fit="cover"
        scrim="strong"
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + spacing.lg,
          paddingBottom: insets.bottom + spacing.xl,
          paddingHorizontal: spacing.xl,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={[ty.bodyCompactMedium, { color: foreground, ...textShadow }]}>
              {prayer.title}
            </Text>
            <Text
              accessible
              style={[ty.caption, { color: muted, marginTop: 2, ...textShadow }]}
            >
              {enabled ? remaining : `${tr('player.guidedText')} · ${prayerDuration(prayer.script, pace, line)}`}
            </Text>
          </View>
          <Pressable
            onPress={() => { audio.stop(); goBack(); }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={tr('player.close')}
            style={({ pressed }) => ({
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: 'rgba(14,18,32,0.34)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.18)',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? interaction.pressedOpacity : 1,
            })}
          >
            <Ionicons name="close" size={24} color={foreground} />
          </Pressable>
        </View>

        {night && !enabled && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}>
            {[false, true].map(long => {
              const selected = long === (recordingId === night.key);
              const label = long ? `Longa · ${night.duration}` : `Curta · ${recordedDuration(locale, prayer.id)}`;
              return (
                <Pressable
                  key={label}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => chooseLength(long)}
                  style={({ pressed }) => ({
                    borderBottomWidth: 2, borderColor: selected ? t.gold : 'transparent',
                    paddingHorizontal: spacing.sm, minHeight: 44, justifyContent: 'center',
                    opacity: pressed ? interaction.pressedOpacity : 1,
                  })}
                >
                  <Text style={{ ...ty.labelMedium, color: selected ? foreground : muted, ...textShadow }}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={enabled ? mute : listen}
            accessibilityState={{ busy: audio.loading, disabled: !ready }}
            disabled={!ready}
            onPress={() => { setShowTimer(false); audio.toggleAudio(); }}
            style={({ pressed }) => ({
              alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
              minHeight: 48, paddingHorizontal: spacing.md, borderRadius: 24, maxWidth: '100%',
              backgroundColor: enabled ? t.gold : 'rgba(14,18,32,0.52)',
              borderWidth: 1, borderColor: enabled ? t.gold : 'rgba(255,255,255,0.32)',
              opacity: pressed ? interaction.pressedOpacity : 1,
            })}
          >
            {audio.loading ? <ActivityIndicator color={t.onGold} /> : (
              <Ionicons name={enabled ? 'volume-mute' : 'volume-high'} size={20} color={enabled ? t.onGold : foreground} />
            )}
            <Text style={{ ...ty.labelMedium, flexShrink: 1, color: enabled ? t.onGold : foreground }}>
              {enabled ? mute : listen}
            </Text>
          </Pressable>
          {enabled && !audio.loading && !audio.ended && (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showTimer }}
              accessibilityLabel={timerTitle}
              accessibilityValue={{ text: audio.countdown === null ? timerOff : formatPrayerTime(audio.countdown) }}
              onPress={() => setShowTimer(value => !value)}
              style={({ pressed }) => ({
                minHeight: 48, maxWidth: '100%', flexDirection: 'row', alignItems: 'center',
                gap: spacing.sm, borderRadius: 24, paddingHorizontal: spacing.md,
                backgroundColor: 'rgba(14,18,32,0.52)', borderWidth: 1,
                borderColor: audio.minutes ? t.gold : 'rgba(255,255,255,0.32)',
                opacity: pressed ? interaction.pressedOpacity : 1,
              })}
            >
              <Ionicons name="moon-outline" size={18} color={foreground} />
              <Text style={{ ...ty.labelMedium, color: foreground, flexShrink: 1, fontVariant: ['tabular-nums'] }}>
                {audio.countdown === null ? timerTitle : formatPrayerTime(audio.countdown)}
              </Text>
            </Pressable>
          )}
        </View>
        {enabled && showTimer && !audio.ended && (
          <View style={{ backgroundColor: 'rgba(14,18,32,0.64)', padding: spacing.md, borderRadius: 18, marginTop: spacing.sm }}>
            <Text style={{ ...ty.bodyCompactMedium, color: foreground, marginBottom: spacing.sm }}>{timerHint}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {[null, ...sleepMinutes].map(minutes => {
                const selected = audio.minutes === minutes;
                const label = minutes === null ? timerOff : formatPrayerTime(minutes * 60);
                return (
                  <Pressable
                    key={label}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => { audio.setTimer(minutes); setShowTimer(false); }}
                    style={({ pressed }) => ({
                      minHeight: 46, paddingHorizontal: spacing.md, justifyContent: 'center',
                      borderRadius: 23, backgroundColor: selected ? t.gold : 'rgba(255,255,255,0.12)',
                      opacity: pressed ? interaction.pressedOpacity : 1,
                    })}
                  >
                    <Text style={{ ...ty.labelMedium, color: selected ? t.onGold : foreground }}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        {audio.error && (
          <Text accessibilityRole="alert" style={{ ...ty.caption, color: foreground, marginTop: spacing.sm, ...textShadow }}>
            {unavailable}
          </Text>
        )}

        <View style={{ flexGrow: 1, minHeight: short ? 150 : 260, justifyContent: 'center', paddingHorizontal: spacing.sm, paddingVertical: short ? spacing.lg : spacing.xl }}>
          {line > 0 && !short ? (
            <Text
              accessible={false}
              numberOfLines={2}
              style={{
                ...ty.editorialSecondary,
                color: 'rgba(255,255,255,0.48)',
                textAlign: 'center',
                marginBottom: spacing.xl,
                ...textShadow,
              }}
            >
              {prayer.script[line - 1]}
            </Text>
          ) : null}
          {/* each line rises gently into place — the "breath" feel */}
          <Animated.Text
            key={line}
            entering={reduceMotion ? undefined : FadeInUp.duration(600)}
            exiting={reduceMotion ? undefined : FadeOut.duration(250)}
            style={{
              ...ty.playerVerse,
              color: foreground,
              textAlign: 'center',
              ...textShadow,
            }}
          >
            {prayer.script[line]}
          </Animated.Text>
        </View>

        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 1, max: prayer.script.length, now: line + 1 }}
          style={{
            height: 4,
            borderRadius: 2,
            backgroundColor: 'rgba(255,255,255,0.26)',
            marginBottom: spacing.md,
            overflow: 'hidden',
          }}
        >
          <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: art.highlight }} />
        </View>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={enabled ? prayer.title : tr('player.guidedText')}
          accessibilityValue={{ min: 1, max: 3, now: activeSection + 1 }}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, marginBottom: spacing.md }}
        >
          {[0, 1, 2].map((section) => (
            <View key={section} style={{ alignItems: 'center', gap: 4 }}>
              <View style={{ width: section === activeSection ? 28 : 18, height: 4, borderRadius: 2, backgroundColor: section <= activeSection ? art.highlight : 'rgba(255,255,255,0.28)' }} />
              <Text style={{ ...ty.labelSmallRegular, color: section === activeSection ? foreground : quiet, ...textShadow }}>
                {section + 1}/3
              </Text>
            </View>
          ))}
        </View>
        <View style={{ marginBottom: spacing.md }}>
          <Text style={{ ...ty.labelSmall, color: muted, textAlign: 'center', marginBottom: spacing.sm, ...textShadow }}>
            {tr('player.pace')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignSelf: 'center', padding: 3, borderRadius: 999, backgroundColor: 'rgba(14,18,32,0.46)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}>
            {(['slow', 'normal', 'quick'] as const).map((option) => {
              const selected = option === pace;
              return (
                <Pressable
                  key={option}
                  onPress={() => audio.changePace(option)}
                  disabled={audio.loading}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: audio.loading }}
                  accessibilityLabel={`${tr('player.pace')}: ${tr(`player.pace.${option}` as const)}`}
                  style={({ pressed }) => ({
                    minHeight: 48,
                    minWidth: 82,
                    paddingHorizontal: spacing.md,
                    borderRadius: 999,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: selected ? t.gold : 'transparent',
                    opacity: pressed ? interaction.pressedOpacity : 1,
                  })}
                >
                  <Text style={{ ...ty.labelMedium, color: selected ? t.onGold : muted, ...(selected ? {} : textShadow) }}>
                    {tr(`player.pace.${option}` as const)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {lastLine && <PillButton label={translate('devotional.amen')} onPress={finish} />}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.xl }}>
            <Pressable
              onPress={() => audio.move(line - 1)}
              disabled={line === 0 || !ready || audio.loading}
              accessibilityRole="button"
              accessibilityState={{ disabled: line === 0 || !ready || audio.loading }}
              accessibilityLabel={tr('player.previous')}
              style={({ pressed }) => ({
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: 'rgba(14,18,32,0.28)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.16)',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: line === 0 || !ready || audio.loading ? interaction.disabledOpacity : pressed ? interaction.pressedOpacity : 1,
              })}
            >
              <Ionicons name="play-skip-back" size={24} color={quiet} />
            </Pressable>
            <Pressable
              onPress={() => { setShowTimer(false); audio.togglePause(); }}
              disabled={!ready || audio.loading}
              accessibilityState={{ disabled: !ready || audio.loading }}
              accessibilityRole="button"
              accessibilityLabel={audio.ended ? listen : paused ? tr('player.resume') : tr('player.pause')}
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: t.gold,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={audio.ended ? 'refresh' : paused ? 'play' : 'pause'} size={28} color={t.onGold} />
            </Pressable>
            <Pressable
              onPress={() => audio.move(line + 1)}
              disabled={lastLine || !ready || audio.loading}
              accessibilityState={{ disabled: lastLine || !ready || audio.loading }}
              accessibilityRole="button"
              accessibilityLabel={tr('player.next')}
              style={({ pressed }) => ({
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: 'rgba(14,18,32,0.28)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.16)',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: lastLine || !ready || audio.loading ? interaction.disabledOpacity : pressed ? interaction.pressedOpacity : 1,
              })}
            >
              <Ionicons name="play-skip-forward" size={24} color={quiet} />
            </Pressable>
          </View>
      </ScrollView>
    </View>
  );
}
