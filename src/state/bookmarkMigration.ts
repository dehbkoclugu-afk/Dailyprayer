import { bookMeta } from '@/data/bibleMeta';
import bookNames from '@/data/bible-book-names.json';
import { legacyVerseRef } from '@/data/bibleNav';
import type { Bookmark } from './useBookmarkStore';

// v0 did not store a locale. The verified hr pack is the only 73-book
// ordering. Match both its index and title to disambiguate e.g. Estera.
const CROATIAN_ORDER: readonly [string, string][] = [
  ['GEN', 'Postanka'], ['EXO', 'Izlaska'], ['LEV', 'Levitski'],
  ['NUM', 'Brojeva'], ['DEU', 'Ponovljeni zakon'], ['JOS', 'Jošua'],
  ['JDG', 'Sucima'], ['RUT', 'Ruti'], ['1SA', '1 Samuelu'],
  ['2SA', '2 Samuelu'], ['1KI', '1 Kraljevima'], ['2KI', '2 Kraljevima'],
  ['1CH', '1 Ljetopisa'], ['2CH', '2 Ljetopisa'], ['EZR', 'Ezra'],
  ['NEH', 'Nehemija'], ['JOB', 'Jobu'], ['PSA', 'Psalmi'],
  ['PRO', 'Mudre izreke'], ['ECC', 'Propovjednik'], ['SNG', 'Pjesma'],
  ['ISA', 'Izaija'], ['JER', 'Jeremija'], ['LAM', 'Tužaljke'],
  ['EZK', 'Ezekiel'], ['DAN', 'Daniel'], ['HOS', 'Hošea'],
  ['JOL', 'Joel'], ['AMO', 'Amos'], ['OBA', 'Obadija'],
  ['JON', 'Jona'], ['MIC', 'Mihej'], ['NAM', 'Nahum'],
  ['HAB', 'Habakuk'], ['ZEP', 'Sefanija'], ['HAG', 'Hagaj'],
  ['ZEC', 'Zaharija'], ['MAL', 'Malahija'], ['TOB', 'Tobija'],
  ['JDT', 'Judita'], ['ESG', 'Estera'], ['WIS', 'Mudrosti'],
  ['SIR', 'Sirahova'], ['BAR', 'Baruh'], ['1MA', '1 Makabejcima'],
  ['2MA', '2 Makabejcima'], ['MAT', 'Mateju'], ['MRK', 'Marku'],
  ['LUK', 'Luki'], ['JHN', 'Ivanu'], ['ACT', 'Djela'],
  ['ROM', 'Rimljanima'], ['1CO', '1 Korinćanima'], ['2CO', '2 Korinćanima'],
  ['GAL', 'Galaćanima'], ['EPH', 'Efežanima'], ['PHP', 'Filipljanima'],
  ['COL', 'Kološanima'], ['1TH', '1 Solunjanima'], ['2TH', '2 Solunjanima'],
  ['1TI', '1 Timoteju'], ['2TI', '2 Timoteju'], ['TIT', 'Titu'],
  ['PHM', 'Filemonu'], ['HEB', 'Hebrejima'], ['JAS', 'Jakovljeva'],
  ['1PE', '1 Petrova'], ['2PE', '2 Petrova'], ['1JN', '1 Ivanova'],
  ['2JN', '2 Ivanova'], ['3JN', '3 Ivanova'], ['JUD', 'Jude'],
  ['REV', 'Otkrivenje'],
];

const CATHOLIC_BOOK_ALIASES: Record<string, string[]> = {
  TOB: ['Tobija', 'Tobit'],
  JDT: ['Judita', 'Judith'],
  ESG: ['Grčka Estera', 'Ester (grčki)', 'Esther Greek'],
  WIS: ['Mudrost', 'Knjiga Mudrosti', 'Wisdom'],
  SIR: ['Sirah', 'Knjiga Sirahova', 'Sirach'],
  BAR: ['Baruh', 'Baruch'],
  '1MA': ['1. Makabejcima', '1 Makabejcima', '1 Maccabees'],
  '2MA': ['2. Makabejcima', '2 Makabejcima', '2 Maccabees'],
};

const index = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;

function inferBookCode(book: unknown, ref: string) {
  const name = ref.trim().replace(/\s+\d+[:.].*$/, '').toLowerCase();
  if (name) {
    const croatian = index(book) ? CROATIAN_ORDER[book] : undefined;
    if (croatian && croatian[1].toLowerCase() === name) return croatian[0];
    for (const [code, names] of Object.entries({ ...bookNames, ...CATHOLIC_BOOK_ALIASES })) {
      if (Object.values(names).some((label) => label.toLowerCase() === name)) return code;
    }
  }
  return index(book) ? bookMeta[book]?.code : undefined;
}

// Two v1 writers existed. Only numbers were array offsets, strings are labels.
export function readBookmark(value: unknown): Bookmark | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const ref = typeof row.ref === 'string' ? row.ref : '';
  const code = typeof row.code === 'string' && /^[A-Z0-9]{3}$/.test(row.code)
    ? row.code : inferBookCode(row.book, ref);
  const verse = index(row.verse) ? legacyVerseRef(row.verse) : row.verse;
  if (!code || !index(row.chapter) || typeof verse !== 'string' || !/^(?:#\d+|\d+[a-z]?(?:[-–,]\d+[a-z]?)*)$/i.test(verse)) return null;
  return {
    code, chapter: row.chapter, verse, ref,
    preview: typeof row.preview === 'string' ? row.preview : '',
    createdAt: index(row.createdAt) ? row.createdAt : 0,
  };
}
