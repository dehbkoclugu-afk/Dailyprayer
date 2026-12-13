import { bookMeta } from '@/data/bibleMeta';
import bookNames from '@/data/bible-book-names.json';
import { legacyVerseRef } from '@/data/bibleNav';
import type { Bookmark } from './useBookmarkStore';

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
