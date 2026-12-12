const BASE_URL = 'https://ebible.org/eng-web/audio/';

/** Canonical Protestant order, matching every bundled Selaora Bible. */
export const WEB_AUDIO_BOOK_DIRECTORIES = [
  '01_Genesis', '02_Exodus', '03_Leviticus', '04_Numbers', '05_Deuteronomy',
  '06_Joshua', '07_Judges', '08_Ruth', '09_First_Samuel', '10_Second_Samuel',
  '11_First_Kings', '12_Second_Kings', '13_First_Chronicles', '14_Second_Chronicles',
  '15_Ezra', '16_Nehemiah', '17_Esther', '18_Job', '19_Psalms', '20_Proverbs',
  '21_Ecclesiastes', '22_Song_of_Solomon', '23_Isaiah', '24_Jeremiah',
  '25_Lamentations', '26_Ezekiel', '27_Daniel', '28_Hosea', '29_Joel', '30_Amos',
  '31_Obadiah', '32_Jonah', '33_Micah', '34_Nahum', '35_Habakkuk', '36_Zephaniah',
  '37_Haggai', '38_Zechariah', '39_Malachi', '40_Matthew', '41_Mark', '42_Luke',
  '43_John', '44_Acts', '45_Romans', '46_First_Corinthians', '47_Second_Corinthians',
  '48_Galatians', '49_Ephesians', '50_Philippians', '51_Colossians',
  '52_First_Thessalonians', '53_Second_Thessalonians', '54_First_Timothy',
  '55_Second_Timothy', '56_Titus', '57_Philemon', '58_Hebrews', '59_James',
  '60_First_Peter', '61_Second_Peter', '62_First_John', '63_Second_John',
  '64_Third_John', '65_Jude', '66_Revelations',
] as const;

const cache = new Map<string, string[]>();

export function extractWebAudioUrls(html: string, directory: string): string[] {
  const directoryUrl = new URL(`${directory}/`, BASE_URL);
  const urls: string[] = [];
  const seen = new Set<string>();
  const links = html.matchAll(/href\s*=\s*["']([^"']+\.mp3(?:\?[^"']*)?)["']/gi);

  for (const match of links) {
    const url = new URL(match[1], directoryUrl);
    if (
      url.protocol !== 'https:'
      || url.hostname !== 'ebible.org'
      || !url.pathname.startsWith(directoryUrl.pathname)
      || seen.has(url.href)
    ) continue;
    seen.add(url.href);
    urls.push(url.href);
  }
  return urls;
}

// Directory order is not chapter order. There are duplicate rips of Psalm 71
// and Luke 17, and Isaiah 16 and 17 have the same numeric file prefix.
const units = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

function chapterNumber(url: string): number {
  const name = decodeURIComponent(new URL(url).pathname.split('/').pop()!);
  if (name === '01 1030 Acts-Chapter Thirteen 1.mp3') return 13;
  const match = /(?:Chapter[ _-]|Psalms-)([a-z0-9 _-]+)\.mp3$/i.exec(name);
  if (!match) return 0;
  if (/^\d+$/.test(match[1])) return Number(match[1]);
  let number = 0;
  for (const token of match[1].toLowerCase().split(/[ _-]+/)) {
    if (token === 'hundred' && number === 1) number = 100;
    else if (units.includes(token)) number += units.indexOf(token);
    else if (tens.includes(token)) number += (tens.indexOf(token) + 2) * 10;
    else return 0;
  }
  return number;
}

export async function resolveWebAudioChapterUrl(
  bookIndex: number,
  chapterIndex: number,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  const directory = WEB_AUDIO_BOOK_DIRECTORIES[bookIndex];
  if (!directory || !Number.isInteger(chapterIndex) || chapterIndex < 0) {
    throw new Error('Invalid audio chapter');
  }

  let urls = cache.get(directory);
  if (!urls) {
    const response = await fetcher(`${BASE_URL}${directory}/`);
    if (!response.ok) throw new Error('Audio catalog unavailable');
    urls = [];
    for (const item of extractWebAudioUrls(await response.text(), directory)) {
      const n = chapterNumber(item);
      if (n > 0 && n <= 150) urls[n - 1] = item;
    }
    if (urls.length === 0) throw new Error('Audio catalog empty');
    cache.set(directory, urls);
  }

  const url = urls[chapterIndex];
  if (!url) throw new Error('Audio chapter unavailable');
  return url;
}

export function clearWebAudioCache() {
  cache.clear();
}
