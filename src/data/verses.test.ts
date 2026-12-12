import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getVerses, verseCount } from './verses.ts';

const LOCALES = ['tr', 'en', 'es', 'pt', 'fr', 'de'] as const;

// Data-integrity guard for scripture. See docs/scripture-integrity.md.
// This caught a real incident where a generator wrote an empty verses file.

test('verse pool covers a full year of daily rotation', () => {
  assert.ok(verseCount >= 365, `only ${verseCount} verses; expected >= 365`);
});

test('every locale resolves the whole pool', () => {
  for (const l of LOCALES) {
    assert.equal(getVerses(l).length, verseCount, `${l} pool size mismatch`);
  }
});

test('every verse has real, non-empty text in every language', () => {
  for (const l of LOCALES) {
    for (const v of getVerses(l)) {
      assert.ok(v.text && v.text.trim().length >= 8, `too-short ${l} text at ${v.reference}`);
    }
  }
});

test('every reference is well-formed "Book chapter:verse" in every language', () => {
  // Book names are localized: Unicode letters, digits ("1. Korintliler"),
  // periods and apostrophes (’/') are all valid in the book portion.
  const re = /^[\p{L}\p{N}][\p{L}\p{N}.’' ]*\s\d+:\d+(-\d+)?$/u;
  for (const l of LOCALES) {
    for (const v of getVerses(l)) {
      assert.match(v.reference, re, `malformed ${l} reference: ${v.reference}`);
    }
  }
});

test('no parsing artifacts leaked into verse text', () => {
  for (const l of LOCALES) {
    for (const v of getVerses(l)) {
      assert.doesNotMatch(v.text, /[{}[\]]|verseNumber|undefined|\\n/, `artifact in ${l} ${v.reference}`);
    }
  }
});

test('references are unique within each language (no repeated days)', () => {
  for (const l of LOCALES) {
    const refs = getVerses(l).map((v) => v.reference);
    assert.equal(new Set(refs).size, refs.length, `duplicate ${l} references present`);
  }
});

test('daily cards use the local reader numbering and current PT/FR editions', () => {
  const at = (locale: 'de' | 'fr' | 'en' | 'tr' | 'es', index: number) => getVerses(locale)[index];
  const en = getVerses('en');
  const index = (reference: string) => en.findIndex((v) => v.reference === reference);
  assert.match(at('de', index('Psalm 46:10')).text, /^Seid stille/);
  assert.equal(at('de', index('Psalm 46:10')).reference, 'Psalm 46:11');
  assert.equal(at('fr', index('Psalm 46:10')).reference, 'Psaume 46:11');
  assert.match(at('fr', index('Psalm 46:10')).text, /^Arrêtez/);
  assert.match(getVerses('pt')[index('Psalm 46:10')].text, /^“Aquietem-se/);
  assert.match(at('de', index('Psalm 23:1')).text, /^Der HERR ist mein Hirte/);
  assert.equal(at('fr', index('Psalm 42:11')).reference, 'Psaume 42:12');
  assert.equal(at('fr', index('Psalm 30:5')).reference, 'Psaume 30:6');
  assert.equal(at('fr', index('Psalm 30:11')).reference, 'Psaume 30:12');
  assert.match(at('tr', index('Psalm 23:1')).text, /^Yahve benim çobanımdır/);
  assert.match(at('tr', index('Psalm 46:1')).text, /^Tanrı sığınağımız/);
  assert.match(at('es', index('Psalm 23:1')).text, /^JEHOVÁ es mi pastor/);
  assert.match(at('es', index('Psalm 46:1')).text, /^DIOS es nuestro amparo/);
  // Some Segond headings are part of the numbered verse itself.
  for (const verse of getVerses('de')) {
    assert.doesNotMatch(verse.text, /^(Ein (Psalm|Lied)|Psalmlied|Ein güldenes Kleinod)/);
  }
});
