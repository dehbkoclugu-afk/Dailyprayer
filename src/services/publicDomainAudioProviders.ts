const BOOK_CODES = [
  'GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST', 'JOB', 'PSA', 'PRO', 'ECC', 'SNG', 'ISA', 'JER', 'LAM', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL', 'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV',
] as const;

const cache = new Map<string, string[]>();

export function extractTrustedMp3Urls(html: string, baseUrl: string): string[] {
  const base = new URL(baseUrl);
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const match of html.matchAll(/(?:href|data-path)\s*=\s*["']([^"']+\.mp3(?:\?[^"']*)?)["']/gi)) {
    const url = new URL(match[1], base);
    if (url.protocol !== 'https:' || url.hostname !== base.hostname || !url.pathname.startsWith(base.pathname) || seen.has(url.href)) continue;
    seen.add(url.href);
    urls.push(url.href);
  }
  return urls;
}

export function resolveEbibleChapterUrl(id: 'turytc', bookIndex: number, chapterIndex: number): string {
  const code = BOOK_CODES[bookIndex];
  if (!code || !Number.isInteger(chapterIndex) || chapterIndex < 0) throw new Error('Invalid audio chapter');
  return `https://ebible.org/${id}/mp3/${code}${String(chapterIndex + 1).padStart(code === 'PSA' ? 3 : 2, '0')}.mp3`;
}

async function catalog(url: string, fetcher: typeof fetch): Promise<string[]> {
  const hit = cache.get(url);
  if (hit) return hit;
  const response = await fetcher(url);
  if (!response.ok) throw new Error('Audio catalog unavailable');
  const urls = extractTrustedMp3Urls(await response.text(), url);
  if (!urls.length) throw new Error('Audio catalog empty');
  cache.set(url, urls);
  return urls;
}

export async function resolveSermonOnlineChapterUrl(baseUrl: string, bookIndex: number, chapterIndex: number, fetcher: typeof fetch = fetch): Promise<string> {
  if (!Number.isInteger(bookIndex) || bookIndex < 0 || bookIndex > 65 || !Number.isInteger(chapterIndex) || chapterIndex < 0) throw new Error('Invalid audio chapter');
  const prefix = `${String(bookIndex + 1).padStart(2, '0')}${String(chapterIndex + 1).padStart(3, '0')}`;
  const url = (await catalog(baseUrl, fetcher)).find((item) => decodeURIComponent(new URL(item).pathname.split('/').pop() ?? '').startsWith(prefix));
  if (!url) throw new Error('Audio chapter unavailable');
  return url;
}

// Pinned to the provider's 2026-10-23 RVA1909 chapters.json. The old XML
// playlists disappeared. Book numbers disambiguate e.g. Filipenses and Filemón.
const RV1909 = [
  'Gen', 'Exo', 'Lev', 'Num', 'Deu', 'Jos', 'Jue', 'Rut', '1Sam', '2Sam',
  '1Rey', '2Rey', '1Cron', '2Cron', 'Esd', 'Neh', 'Est', 'Job', 'Sal', 'Pro',
  'Ecl', 'Can', 'Isa', 'Jer', 'Lam', 'Eze', 'Dan', 'Ose', 'Joel', 'Amos',
  'Abd', 'Jon', 'Miq', 'Nah', 'Hab', 'Sof', 'Hag', 'Zac', 'Mal', 'Mat',
  'Mar', 'Luc', 'Juan', 'Hec', 'Rom', '1Cor', '2Cor', 'Gal', 'Efe', 'Fil',
  'Col', '1Tes', '2Tes', '1Tim', '2Tim', 'Tito', 'Fil', 'Heb', 'San', '1Ped',
  '2Ped', '1Juan', '2Juan', '3Juan', 'Jud', 'Apo',
] as const;
const RV_CHAPTERS = [50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22];

export async function resolveSpanishChapterUrl(bookIndex: number, chapterIndex: number): Promise<string> {
  const name = RV1909[bookIndex];
  if (!name || !Number.isInteger(chapterIndex) || chapterIndex < 0 || chapterIndex >= RV_CHAPTERS[bookIndex]) {
    throw new Error('Invalid audio chapter');
  }
  const book = String(bookIndex + 1).padStart(2, '0');
  const chapter = String(chapterIndex + 1).padStart(3, '0');
  return `https://publicdomainaudiobibles.com/content/mp3/RVA1909/${book}_${name}${chapter}.mp3`;
}

export async function resolveFrenchChapterUrl(bookIndex: number, chapterIndex: number, fetcher: typeof fetch = fetch): Promise<string> {
  const metadataUrl = 'https://archive.org/metadata/french_audiobible';
  let urls = cache.get(metadataUrl);
  if (!urls) {
    const response = await fetcher(metadataUrl);
    if (!response.ok) throw new Error('Audio catalog unavailable');
    const metadata = await response.json() as { files?: { name?: string; format?: string }[] };
    urls = (metadata.files ?? [])
      .filter((file) => file.format === 'VBR MP3' && file.name?.toLowerCase().endsWith('.mp3'))
      .map((file) => `https://archive.org/download/french_audiobible/${encodeURIComponent(file.name!)}`);
    cache.set(metadataUrl, urls);
  }
  const prefix = `${String(bookIndex + 1).padStart(2, '0')}_`;
  const suffix = `_${String(chapterIndex + 1).padStart(3, '0')}.mp3`;
  const url = urls.find((item) => decodeURIComponent(item).split('/').pop()?.startsWith(prefix) && decodeURIComponent(item).endsWith(suffix));
  if (!url) throw new Error('Audio chapter unavailable');
  return url;
}

export function clearPublicDomainAudioCache() {
  cache.clear();
}
