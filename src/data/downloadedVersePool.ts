import type { GlobalLocaleTag } from '@/i18n/globalLanguageCatalog';
import type { BiblePack } from './biblePack';
import type { DailyVerse, VerseTheme } from './verses';
import references from './dailyVerseRefs.json';

type Ref = [code: string, chapter: number, first: number, last: number, theme: VerseTheme, englishPsalmEnd: number];
const installed = new Map<GlobalLocaleTag, DailyVerse[]>();

export function getDownloadedVerses(locale: GlobalLocaleTag) {
  return installed.get(locale);
}

// The Latin Vulgate combines Psalms 9/10 and 114/115, then splits 116 and 147.
// Detect that numbering from the long acrostic psalm, not just a locale tag.
function vulgate(chapter: number, first: number): [number, number] {
  if (chapter === 9) return [9, 1];
  if (chapter === 10) return [9, 21];
  if (chapter === 115) return [113, 8];
  if (chapter === 116) return first < 10 ? [114, 0] : [115, -9];
  if (chapter === 147) return first < 12 ? [146, 0] : [147, -11];
  return [chapter > 10 && chapter < 147 ? chapter - 1 : chapter, 0];
}

// Use only the source text and actual labels from the selected, verified edition.
export function registerDownloadedVersePack(pack: BiblePack) {
  const books = new Map(pack.books.map((book) => [book.code, book]));
  const result: DailyVerse[] = [];
  const latinNumbering = pack.locale === 'la' && (books.get('PSA')?.chapters[117]?.length ?? 0) >= 176;
  for (const [code, originalChapter, first, last, theme, englishPsalmEnd] of references as Ref[]) {
    const book = books.get(code);
    const [chapter, offset] = code === 'PSA' && latinNumbering
      ? vulgate(originalChapter, first) : [originalChapter, 0];
    const lines = book?.chapters[chapter - 1];
    if (!book || !lines?.length) continue;
    const numbered = lines.map(([label, text]) => {
      const numbers = label.match(/\d+/g)?.map(Number) ?? [];
      return { label, start: numbers[0] ?? -1, end: numbers.at(-1) ?? -1, text };
    });
    // Some editions count a one- or two-line psalm superscription as verses.
    const extra = Math.max(...numbered.map((line) => line.end)) - englishPsalmEnd;
    const shift = englishPsalmEnd && (extra === 1 || extra === 2) ? extra : 0;
    const from = first + offset + shift;
    const to = last + offset + shift;
    const matches = numbered.filter((line) => line.start <= to && line.end >= from && line.text.trim());
    const head = matches[0];
    const tail = matches.at(-1);
    if (!head || !tail || head.start > from || tail.end < to) continue;
    const label = head === tail ? head.label : head.start + '-' + tail.end;
    result.push({
      theme, reference: book.name + ' ' + chapter + ':' + label,
      text: matches.map((line) => line.text).join(' '),
    });
  }
  if (result.length) installed.set(pack.locale, result);
  else installed.delete(pack.locale);
}
