import React, { useState } from 'react';
import { Alert, Linking, Platform, Pressable, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { SettingsRow as Row } from '@/components/SettingsRow';
import { useTheme, useThemeName } from '@/hooks/useTheme';
import { type as ty } from '@/theme/typography';
import { radius, spacing } from '@/theme/tokens';
import { useUserStore } from '@/state/useUserStore';
import { useStreakStore } from '@/state/useStreakStore';
import { toast } from '@/state/useToastStore';
import { useT, translate } from '@/i18n';
import * as NotificationService from '@/services/notifications';
import { dayKey } from '@/lib/dates';
import { displayReminderTime, parseReminderTime, toStoredReminderTime } from '@/lib/reminderTime';

// Both tabs can stay mounted. The last explicit choice wins across tabs.
let reminderRequest = 0;

export function ReminderControls() {
  const t = useTheme();
  const themeName = useThemeName();
  const { t: tr, locale } = useT();
  const quiz = useUserStore((s) => s.quiz);
  const setQuiz = useUserStore((s) => s.setQuiz);
  const [showIosReminderPicker, setShowIosReminderPicker] = useState(false);
  const [reminderDraft, setReminderDraft] = useState(() => parseReminderTime('07:30'));

  const setReminder = async (time: string | null): Promise<boolean> => {
    const request = ++reminderRequest;
    if (!time) {
      setQuiz({ prayerTime: 'none' });
      await NotificationService.disableReminders().catch(() => {});
      if (request !== reminderRequest) return false;
      toast(translate('toast.reminderOff'));
      setShowIosReminderPicker(false);
      return true;
    }

    try {
      const granted = await NotificationService.requestPermission();
      if (request !== reminderRequest) return false;
      if (!granted) {
        setQuiz({ prayerTime: 'none' });
        // Offer Settings as a choice instead of jumping there under the alert.
        Alert.alert(tr('profile.reminderTitle'), tr('profile.reminderMsg'), [
          { text: tr('profile.cancel'), style: 'cancel' },
          { text: tr('profile.openSettings'), onPress: () => void Linking.openSettings().catch(() => {}) },
        ]);
        return false;
      }
      const streak = useStreakStore.getState();
      await NotificationService.syncReminders({
        prayerTime: time,
        doneToday: streak.doneDay === dayKey() && streak.doneSteps.length > 0,
      });
      if (request !== reminderRequest) return false;
      setQuiz({ prayerTime: time });
      toast(translate('toast.reminderSet'));
      setShowIosReminderPicker(false);
      return true;
    } catch {
      if (request !== reminderRequest) return false;
      setQuiz({ prayerTime: 'none' });
      Alert.alert(tr('profile.reminderTitle'), tr('profile.reminderMsg'));
      return false;
    }
  };

  const openReminderPicker = () => {
    const fallback = new Date();
    fallback.setHours(7, 30, 0, 0);
    const value = parseReminderTime(
      quiz.prayerTime && quiz.prayerTime !== 'none' ? quiz.prayerTime : null,
      fallback,
    );

    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value,
        mode: 'time',
        onChange: (event, date) => {
          if (event.type === 'set' && date) void setReminder(toStoredReminderTime(date));
        },
      });
      return;
    }

    if (Platform.OS === 'web') {
      Alert.alert(tr('profile.reminderTitle'), tr('profile.reminderMsg'), [
        { text: tr('profile.reminderMorning'), onPress: () => void setReminder('07:30') },
        { text: tr('profile.reminderMidday'), onPress: () => void setReminder('12:30') },
        { text: tr('profile.reminderEvening'), onPress: () => void setReminder('21:00') },
        { text: tr('profile.cancel'), style: 'cancel' },
      ]);
      return;
    }

    setReminderDraft(value);
    setShowIosReminderPicker(true);
  };

  return (
    <>
      <Row
        icon="notifications-outline"
        label={`${tr('profile.reminder')} · ${
          quiz.prayerTime && quiz.prayerTime !== 'none'
            ? displayReminderTime(quiz.prayerTime, locale)
            : tr('profile.off')
        }`}
        onPress={openReminderPicker}
      />
      {quiz.prayerTime && quiz.prayerTime !== 'none' ? (
        <Row
          icon="notifications-off-outline"
          label={tr('profile.reminderOff')}
          onPress={() => void setReminder(null)}
        />
      ) : null}
      {showIosReminderPicker ? (
        <View style={{ padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: t.border }}>
          <DateTimePicker
            value={reminderDraft}
            mode="time"
            display="spinner"
            onChange={(_, date) => {
              if (date) setReminderDraft(date);
            }}
            themeVariant={themeName === 'vigil' ? 'dark' : 'light'}
          />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowIosReminderPicker(false)}
              style={({ pressed }) => ({ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
            >
              <Text style={{ ...ty.label, color: t.inkSoft }}>{tr('profile.cancel')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => void setReminder(toStoredReminderTime(reminderDraft))}
              style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: radius.pill, backgroundColor: t.gold, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}
            >
              <Text style={{ ...ty.label, color: t.bg }}>{tr('paywall.continue')}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </>
  );
}
