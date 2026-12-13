import { readFileSync, writeFileSync } from 'node:fs';

const verses = readFileSync(new URL('../src/data/verses.ts', import.meta.url), 'utf8');
const pool = JSON.parse(verses.match(/const versePool: PoolEntry\[\] = (\[.*\]);/s)?.[1] ?? '[]');
const names = JSON.parse(readFileSync(new URL('../src/data/bible-book-names.json', import.meta.url), 'utf8'));
const codes = new Map(Object.entries(names).map(([code, translations]) => [translations.en, code]));
codes.set('Psalm', 'PSA');
const englishBible = JSON.parse(readFileSync(new URL('../src/data/bible-full.en.json', import.meta.url), 'utf8'));
const englishPsalms = englishBible.books.find((book) => book.code === 'PSA');
const rows = pool.map((entry) => {
  const match = entry.reference.en.match(/^(.*?) (\d+):(\d+)(?:-(\d+))?$/);
  if (!match) throw new Error(`Unparsed reference: ${entry.reference.en}`);
  const [, name, chapter, start, end] = match;
  const code = codes.get(name);
  if (!code) throw new Error(`Unknown book: ${name}`);
  const englishEnd = code === 'PSA'
    ? Math.max(...englishPsalms.chapters[Number(chapter) - 1].flatMap(([label]) => label.match(/\d+/g)?.map(Number) ?? []))
    : 0;
  return [code, Number(chapter), Number(start), Number(end ?? start), entry.theme, englishEnd];
});
if (rows.length < 365) throw new Error('Expected a complete year of references');

writeFileSync(new URL('../src/data/dailyVerseRefs.json', import.meta.url), JSON.stringify(rows) + '\n');
console.log(`Generated ${rows.length} daily references`);
