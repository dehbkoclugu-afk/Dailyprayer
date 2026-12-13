import type { BiblePack, BiblePackRelease } from '@/data/biblePack';
import type { GlobalLocaleTag } from '@/i18n/globalLanguageCatalog';

type Sources = {
  load: (tag: GlobalLocaleTag) => Promise<BiblePack | null>;
  latest: (tag: GlobalLocaleTag) => Promise<BiblePackRelease | undefined>;
  install: (release: BiblePackRelease) => Promise<BiblePack>;
};

// The picker preloads sizes for display only. Every online attempt (including
// retries) needs a fresh validated manifest. Never delete a copy on read error.
export async function resolveBiblePack(tag: GlobalLocaleTag, signal: AbortSignal, sources: Sources) {
  if (signal.aborted) return null;
  const saved = await sources.load(tag).catch(() => null);
  if (signal.aborted) return null;
  if (saved) return saved;
  const release = await sources.latest(tag);
  if (signal.aborted) return null;
  if (!release || release.locale !== tag) throw new Error('Edition unavailable');
  const pack = await sources.install(release);
  return signal.aborted ? null : pack;
}
