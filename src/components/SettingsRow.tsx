import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '@/hooks/useTheme';
import { type as ty } from '@/theme/typography';
import { spacing } from '@/theme/tokens';
import { useT } from '@/i18n';
import { getDirectionalIconName } from '@/i18n/direction';

type IoniconName = keyof typeof Ionicons.glyphMap;

export function SettingsRow({ icon, label, onPress }: { icon: IoniconName; label: string; onPress?: () => void }) {
  const t = useTheme();
  const { locale } = useT();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      style={({ pressed }) => ({ paddingHorizontal: spacing.lg, opacity: pressed ? 0.7 : 1 })}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingVertical: spacing.lg,
          borderBottomWidth: 1,
          borderBottomColor: t.border,
          minHeight: 52,
        }}
      >
        <Ionicons name={icon} size={20} color={t.inkSoft} />
        <Text style={{ ...ty.secondary, color: t.ink, flex: 1 }}>{label}</Text>
        <Ionicons name={getDirectionalIconName('chevron-forward', locale)} size={18} color={t.inkFaint} />
      </View>
    </Pressable>
  );
}
