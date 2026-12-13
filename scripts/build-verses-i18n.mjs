/**
 * Builds src/data/verses.ts — the daily-verse pool resolved in all six
 * bundled languages, from the curated reference list (scripts/curated-refs.mjs)
 * against the bundled reader editions and verified PT/FR reader packs.
 *
 * Shape (theme-interleaved, day-of-year order):
 *   [ { theme, text: {tr,en,es,pt,fr,de}, reference: {tr,en,es,pt,fr,de} } ]
 *
 *   node scripts/build-verses-i18n.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CURATED } from './curated-refs.mjs';

const LOCALES = ['tr', 'en', 'es', 'pt', 'fr', 'de'];
const DIR = fileURLToPath(new URL('../src/data/', import.meta.url));

// English book name (as written in the curated list) -> canonical USFX code.
const CODE = {
  genesis:'GEN',exodus:'EXO',leviticus:'LEV',numbers:'NUM',deuteronomy:'DEU',joshua:'JOS',
  judges:'JDG',ruth:'RUT','1 samuel':'1SA','2 samuel':'2SA','1 kings':'1KI','2 kings':'2KI',
  '1 chronicles':'1CH','2 chronicles':'2CH',ezra:'EZR',nehemiah:'NEH',esther:'EST',job:'JOB',
  psalm:'PSA',psalms:'PSA',proverbs:'PRO',ecclesiastes:'ECC','song of solomon':'SNG',isaiah:'ISA',
  jeremiah:'JER',lamentations:'LAM',ezekiel:'EZK',daniel:'DAN',hosea:'HOS',joel:'JOL',amos:'AMO',
  obadiah:'OBA',jonah:'JON',micah:'MIC',nahum:'NAM',habakkuk:'HAB',zephaniah:'ZEP',haggai:'HAG',
  zechariah:'ZEC',malachi:'MAL',matthew:'MAT',mark:'MRK',luke:'LUK',john:'JHN',acts:'ACT',
  romans:'ROM','1 corinthians':'1CO','2 corinthians':'2CO',galatians:'GAL',ephesians:'EPH',
  philippians:'PHP',colossians:'COL','1 thessalonians':'1TH','2 thessalonians':'2TH',
  '1 timothy':'1TI','2 timothy':'2TI',titus:'TIT',philemon:'PHM',hebrews:'HEB',james:'JAS',
  '1 peter':'1PE','2 peter':'2PE','1 john':'1JN','2 john':'2JN','3 john':'3JN',jude:'JUD',
  revelation:'REV',
};

// Reference book names default to the full-Bible heading; Psalms uses the
// conventional singular ("Psalm 23", not "Psalms 23") in each language.
const bookNames = JSON.parse(readFileSync(DIR + 'bible-book-names.json', 'utf8'));
const PSALM_SINGULAR = { tr: 'Mezmur', en: 'Psalm', es: 'Salmo', pt: 'Salmo', fr: 'Psaume', de: 'Psalm' };
const refName = (locale, code) =>
  code === 'PSA' ? PSALM_SINGULAR[locale] : (bookNames[code]?.[locale] ?? bookNames[code]?.en ?? code);

// Pin the same published reader packs used by the app, never the PT/FR archives.
const packHashes = {
  pt: '36b5159595c1cd76cb6a783992fadcffeebcf25fe23cfb85d659af35806a4e51',
  fr: 'b75c63d206d24b54d18dc02455f110dc23d42a0437e849920e9aa20f3e9bf22f',
};

async function readerBooks(locale) {
  if (!packHashes[locale]) {
    return JSON.parse(readFileSync(join(DIR, `bible-full.${locale}.json`), 'utf8')).books;
  }
  const filename = `${locale}.json`;
  let bytes;
  if (process.env.BIBLE_PACK_DIR) {
    bytes = readFileSync(join(process.env.BIBLE_PACK_DIR, filename));
  } else {
    const response = await fetch(`https://github.com/dehbkoclugu-afk/Dailyprayer/releases/download/bible-packs-v1/${filename}`);
    if (!response.ok) throw new Error(`Cannot load ${filename}: ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (createHash('sha256').update(bytes).digest('hex') !== packHashes[locale]) {
    throw new Error(`Unverified reader pack: ${filename}`);
  }
  const pack = JSON.parse(bytes.toString('utf8'));
  if (pack.locale !== locale || pack.schemaVersion !== 2) throw new Error(`Invalid pack: ${filename}`);
  return pack.books;
}

// Load every locale's Bible into byBook[locale][code][chapter] = [[a,b,text]].
const bibles = {};
for (const l of LOCALES) {
  const books = await readerBooks(l);
  const idx = {};
  for (const b of books) {
    const chapters = {};
    b.chapters.forEach((verses, ci) => {
      chapters[ci + 1] = verses.map(([label, text]) => {
        const [a, bb] = String(label).includes('-')
          ? String(label).split('-').map(Number)
          : [Number(label), Number(label)];
        return [a, bb, text];
      });
    });
    idx[b.code] = chapters;
  }
  bibles[l] = idx;
}

function parseRef(ref) {
  const m = ref.match(/^(\d?\s?[A-Za-z ]+?)\s+(\d+):(\d+)(?:-(\d+))?$/);
  if (!m) throw new Error(`bad ref ${ref}`);
  const [, book, ch, a, b] = m;
  return { book: book.trim().toLowerCase(), chapter: +ch, v1: +a, v2: b ? +b : +a };
}

// Luther 1912 and Louis Segond 1910 number Psalm superscriptions as verse 1
// (sometimes 1-2), so their verse numbers run ahead of the English (WEB/KJV)
// numbering used by the curated list. Shift by the per-chapter difference.
const SUPERSCRIPTION_NUMBERED = new Set(['de', 'fr']);
const PSALM_OFFSET_OVERRIDES = { fr: { 30: 1 } };
const lastVerse = (entries) => Math.max(...entries.map((e) => e[1]));
function psalmOffset(locale, code, chapter) {
  if (code !== 'PSA' || !SUPERSCRIPTION_NUMBERED.has(locale)) return 0;
  const override = PSALM_OFFSET_OVERRIDES[locale]?.[chapter];
  if (override !== undefined) return override;
  const src = bibles[locale][code]?.[chapter];
  const en = bibles.en[code]?.[chapter];
  if (!src || !en) return 0;
  return Math.max(0, lastVerse(src) - lastVerse(en));
}
// When the verse count matches, the superscription is merged into verse 1.
const SUPERSCRIPTION = {
  de: /^(?:Ein(?:e)?\s+(?:Psalm|Psalmlied|Lied|Dankpsalm|Gebet|Unterweisung|güldenes Kleinod)[^.]*\.\s+)+/,
  es: /^(?:(?:Al Músico principal:[^.]*\.\s+)|(?:Salmo(?:\s+de\s+David|\s+de\s+alabanza|:\s*Canción[^.]*)\.\s+)|(?:Cántico gradual\.\s+))+/,
  tr: /^(?:(?:Müzik şefi[^\n]*?(?:mezmu\w+|ezgisi|İlahi)(?:\s*-\s*İlahi)?\s+)|(?:David’in mezmuru\s+)|(?:Şükran Mezmuru\s+)|(?:Hagga ilahisi\s+)|(?:Mezmur - Şabat Günü için ilahi\s+))+/,
};

function verseText(locale, code, chapter, rawV1, rawV2) {
  const offset = psalmOffset(locale, code, chapter);
  const v1 = rawV1 + offset;
  const v2 = rawV2 + offset;
  const entries = bibles[locale][code]?.[chapter];
  if (!entries) return null;
  const hits = entries.filter((e) => e[0] <= v2 && e[1] >= v1).sort((x, y) => x[0] - y[0]);
  const seen = new Set();
  const parts = [];
  for (const [a, , text] of hits) {
    if (seen.has(a)) continue;
    seen.add(a);
    if (text) parts.push(text);
  }
  if (packHashes[locale]) {
    if (parts.length !== v2 - v1 + 1) throw new Error(`Incomplete ${locale} ${code} ${chapter}:${v1}-${v2}`);
    return parts.join(' ');
  }
  let text = parts.join(' ').replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
  if (code === 'PSA' && offset === 0 && rawV1 === 1 && SUPERSCRIPTION[locale]) {
    text = text.replace(SUPERSCRIPTION[locale], '');
  }
  return text || null;
}

// Resolve every curated reference, deduped, preserving group order.
const entries = [];
const seen = new Set();

for (const [group, refs] of Object.entries(CURATED)) {
  const theme = group.replace(/\d+$/, '');
  for (const ref of refs) {
    if (seen.has(ref)) continue;
    seen.add(ref);
    const { book, chapter, v1, v2 } = parseRef(ref);
    const code = CODE[book];
    if (!code) throw new Error(`no book map for "${book}" (${ref})`);
    const text = {};
    const reference = {};
    for (const l of LOCALES) {
      const t = verseText(l, code, chapter, v1, v2);
      if (!t) throw new Error(`Missing ${l} text for ${ref}`);
      const offset = psalmOffset(l, code, chapter);
      const span = v2 !== v1 ? `-${v2 + offset}` : '';
      text[l] = t;
      reference[l] = `${refName(l, code)} ${chapter}:${v1 + offset}${span}`;
    }
    entries.push({ theme, text, reference });
  }
}

// Theme-interleave so consecutive days vary (same algorithm as the old generator).
const byTheme = {};
for (const e of entries) (byTheme[e.theme] ??= []).push(e);
const pools = Object.values(byTheme);
const interleaved = [];
let added = true;
while (added) {
  added = false;
  for (const pool of pools) {
    const item = pool.shift();
    if (item) { interleaved.push(item); added = true; }
  }
}

// Emit verses.ts with the pool inlined — no JSON import, so it loads under both
// Metro and the plain Node ESM test runner (which requires import attributes).
const header = `/**
 * Daily verses, localized into every bundled language.
 *
 * The pool resolves the curated reference list (scripts/curated-refs.mjs)
 * against each translation's full text, in a fixed theme-interleaved order for
 * day-of-year rotation. Turkish is the Yorumsuz Türkçe Çeviri (© İsmail
 * Serinken & eBible.org, CC-BY-ND 4.0); the other locales use the public-domain
 * editions used by the reader.
 *
 * GENERATED — rebuild with scripts/build-verses-i18n.mjs; edit the reference
 * list in scripts/curated-refs.mjs, not this file.
 */
import { getDownloadedVerses } from './downloadedVersePool.ts';
import type { GlobalLocaleTag } from '@/i18n/globalLanguageCatalog';

type BundledVerseLocale = 'en' | 'tr' | 'es' | 'pt' | 'fr' | 'de';

export type VerseTheme =
  | 'peace' | 'strength' | 'trust' | 'rest' | 'hope' | 'anxiety' | 'guidance'
  | 'joy' | 'love' | 'gratitude' | 'comfort' | 'faith' | 'forgiveness';

export interface DailyVerse {
  text: string;
  reference: string;
  theme: VerseTheme;
}

interface PoolEntry {
  theme: VerseTheme;
  text: Record<BundledVerseLocale, string>;
  reference: Record<BundledVerseLocale, string>;
}

const versePool: PoolEntry[] = ${JSON.stringify(interleaved)};

/** Size of the rotation pool (locale-independent). */
export const verseCount = versePool.length;

const cache: Partial<Record<BundledVerseLocale, DailyVerse[]>> = {};

const BUNDLED_VERSE_LOCALES = new Set<string>(['en', 'tr', 'es', 'pt', 'fr', 'de']);

/** The daily-verse pool with text + reference in the given locale (cached). */
export function getVerses(locale: GlobalLocaleTag): DailyVerse[] {
  const installed = getDownloadedVerses(locale);
  if (installed) return installed;
  const sourceLocale: BundledVerseLocale = BUNDLED_VERSE_LOCALES.has(locale)
    ? (locale as BundledVerseLocale)
    : 'en';
  return (cache[sourceLocale] ??= versePool.map((e) => ({
    text: e.text[sourceLocale],
    reference: e.reference[sourceLocale],
    theme: e.theme,
  })));
}
`;
if (interleaved.length < 365) throw new Error('Incomplete daily verse pool');
writeFileSync(DIR + 'verses.ts', header);
await import('./generate-downloaded-verse-index.mjs');
console.log(`Wrote ${interleaved.length} verses -> verses.ts`);
