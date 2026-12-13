import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { registerDownloadedBiblePack } from '@/data/bibleFull';
import { useT } from '@/i18n';
import type { GlobalLocaleTag } from '@/i18n/globalLanguageCatalog';
import { reportError } from '@/lib/reportError';
import { fetchBiblePackManifest, releaseMap } from '@/services/biblePackRegistry';
import { installBiblePack, loadInstalledBiblePack } from '@/services/biblePacks';
import { resolveBiblePack } from '@/services/resolveBiblePack';

export function useBibleDownload() {
  const { t: tr } = useT();
  const [downloading, setDownloading] = useState<GlobalLocaleTag | null>(null);
  const [progress, setProgress] = useState(0);
  const pending = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      pending.current?.abort();
    };
  }, []);

  const download = async (tag: GlobalLocaleTag, onReady?: () => void) => {
    if (pending.current || !mounted.current) return;
    const request = new AbortController();
    pending.current = request;
    const { signal } = request;
    setDownloading(tag);
    setProgress(0);
    try {
      const pack = await resolveBiblePack(tag, signal, {
        load: loadInstalledBiblePack,
        latest: async (locale) => releaseMap(await fetchBiblePackManifest()).get(locale),
        install: (release) => installBiblePack(release, (value) => {
          if (!signal.aborted && pending.current === request) setProgress(value);
        }, signal),
      });
      if (!pack || signal.aborted) return;
      registerDownloadedBiblePack(pack);
      onReady?.();
    } catch (error) {
      if (signal.aborted) return;
      reportError(error, 'bible-pack-install');
      Alert.alert(tr('profile.scriptureLanguage'), tr('scripture.downloadUnavailable'), [
        { text: tr('profile.cancel'), style: 'cancel' },
        { text: tr('paywall.retry'), onPress: () => void download(tag, onReady) },
      ]);
    } finally {
      pending.current = null;
      if (mounted.current) setDownloading(null);
    }
  };

  return { download, downloading, progress, cancel: () => pending.current?.abort() };
}
