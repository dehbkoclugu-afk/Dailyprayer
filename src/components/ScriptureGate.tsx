import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, Text } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { hasBibleEdition, registerDownloadedBiblePack, subscribeToEditions } from '@/data/bibleFull';
import { useTheme } from '@/hooks/useTheme';
import { useT } from '@/i18n';
import { GLOBAL_LANGUAGE_CATALOG, type GlobalLocaleTag } from '@/i18n/globalLanguageCatalog';
import { useScriptureLocale } from '@/i18n/scripture';
import { fetchBiblePackManifest, releaseMap } from '@/services/biblePackRegistry';
import { installBiblePack } from '@/services/biblePacks';
import { spacing } from '@/theme/tokens';
import { type as ty } from '@/theme/typography';
import { PillButton } from './PillButton';
import { Screen } from './Screen';
import { TopAppBar } from './TopAppBar';

const downloadLabels: Partial<Record<string, string>> = {
  en: 'Download Bible', pt: 'Baixar Bíblia', fr: 'Télécharger la Bible', tr: 'İncil’i indir',
  de: 'Bibel herunterladen', es: 'Descargar la Biblia', it: 'Scarica la Bibbia', nl: 'Bijbel downloaden',
};

export function useEditionReady(locale: GlobalLocaleTag) {
  const ready = () => hasBibleEdition(locale);
  return useSyncExternalStore(subscribeToEditions, ready, ready);
}

// Delay mounting the reader until its edition is available. Route parameters stay intact.
export function ScriptureGate({ children, tabbed = false }: { children: React.ReactNode; tabbed?: boolean }) {
  const locale = useScriptureLocale();
  const ready = useEditionReady(locale);
  if (ready) return <>{children}</>;
  return <DownloadEdition key={locale} locale={locale} tabbed={tabbed} />;
}

function DownloadEdition({ locale, tabbed }: { locale: GlobalLocaleTag; tabbed: boolean }) {
  const theme = useTheme();
  const { t: tr, locale: ui } = useT();
  const edition = GLOBAL_LANGUAGE_CATALOG.find((item) => item.tag === locale);
  const [progress, setProgress] = useState<number | null>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  const download = async () => {
    if (pending.current) return;
    const request = new AbortController();
    pending.current = request;
    setProgress(0);
    try {
      const release = releaseMap(await fetchBiblePackManifest()).get(locale);
      if (request.signal.aborted) return;
      if (!release) throw new Error('Edition unavailable');
      const pack = await installBiblePack(release, setProgress, request.signal);
      if (!request.signal.aborted) registerDownloadedBiblePack(pack);
    } catch {
      if (!request.signal.aborted) {
        Alert.alert(tr('profile.scriptureLanguage'), tr('scripture.downloadUnavailable'));
      }
    } finally {
      pending.current = null;
      setProgress(null);
    }
  };

  const label = downloadLabels[ui] ?? tr('read.openBible');
  return (
    <Screen tabbed={tabbed} style={{ gap: spacing.lg }}>
      {!tabbed && <TopAppBar title={tr('bible.title')} />}
      <Ionicons name="cloud-download-outline" color={theme.gold} size={42} />
      <Text style={[ty.title, { color: theme.ink }]}>{edition?.nativeName}</Text>
      <Text style={[ty.body, { color: theme.inkSoft }]}>{edition?.edition}</Text>
      {progress === null ? (
        <>
          <PillButton label={label} onPress={download} />
          <PillButton variant="ghost" label={tr('profile.scriptureLanguage')} onPress={() => router.push('/scripture-language')} />
        </>
      ) : (
        <>
          <Text accessibilityLiveRegion="polite" style={[ty.body, { color: theme.ink }]}>
            {Math.round(progress * 100)}%
          </Text>
          <PillButton label={tr('profile.cancel')} onPress={() => pending.current?.abort()} />
        </>
      )}
    </Screen>
  );
}
