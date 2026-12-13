import { APPLICATION_LOCALE_TAGS } from '@/i18n/applicationLocales';
import { GLOBAL_LOCALE_TAGS } from '@/i18n/globalLanguageCatalog';
import { readBookmark } from './bookmarkMigration';

type Row = Record<string, unknown>;
const record = (v: unknown): v is Row => v !== null && typeof v === 'object' && !Array.isArray(v);
const integer = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) >= 0;
const string = (v: unknown): v is string => typeof v === 'string';
const bool = (v: unknown) => typeof v === 'boolean';
const oneOf = (v: unknown, options: readonly string[]) => string(v) && options.includes(v);
const date = (v: unknown) => string(v) && /^\d{4}-\d\d-\d\d$/.test(v)
  && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const list = (v: unknown, accept: (item: unknown) => boolean) =>
  Array.isArray(v) ? v.filter(accept) : [];
const nullable = (v: unknown) => string(v) ? v : null;

function quiz(v: unknown) {
  const q = record(v) ? v : {};
  return {
    name: nullable(q.name) ?? '',
    tradition: nullable(q.tradition),
    goals: list(q.goals, string),
    struggles: list(q.struggles, string),
    prayerTime: string(q.prayerTime) && /^(none|([01]\d|2[0-3]):[0-5]\d)$/.test(q.prayerTime)
      ? q.prayerTime : null,
    experience: nullable(q.experience),
  };
}

const highlight = /^[A-Z0-9]{3}\|\d+\|(?:#\d+|\d+[a-z]?(?:[-–,]\d+[a-z]?)*)$/;
function clean(name: string, s: Row, version: number): Row {
  switch (name) {
    case 'lumen-user':
      return {
        onboarded: s.onboarded === true,
        themePreference: oneOf(s.themePreference, ['dawn', 'vigil']) ? s.themePreference : 'system',
        language: oneOf(s.language, APPLICATION_LOCALE_TAGS) ? s.language : 'system',
        scriptureLocale: oneOf(s.scriptureLocale, GLOBAL_LOCALE_TAGS) ? s.scriptureLocale : 'system',
        adMeasurementEnabled: s.adMeasurementEnabled == null ? null : s.adMeasurementEnabled === true,
        quiz: quiz(s.quiz),
      };
    case 'lumen-streak':
      return {
        count: integer(s.count) ? s.count : 0,
        bestCount: integer(s.bestCount) ? s.bestCount : 0,
        totalDays: integer(s.totalDays) ? s.totalDays : 0,
        lastTickDay: date(s.lastTickDay) ? s.lastTickDay : null,
        doneDay: date(s.doneDay) ? s.doneDay : null,
        activeDays: list(s.activeDays, date),
        doneSteps: list(s.doneSteps, (v) => oneOf(v, ['verse', 'devotional', 'prayer', 'gratitude'])),
        completedPrayerId: string(s.completedPrayerId) ? s.completedPrayerId : undefined,
      };
    case 'lumen-prayers':
      return { recentPrayerId: nullable(s.recentPrayerId), favoritePrayerIds: list(s.favoritePrayerIds, string) };
    case 'lumen-plans':
      return { progress: Object.fromEntries(Object.entries(record(s.progress) ? s.progress : {})
        .filter(([id, days]) => !(id in Object.prototype) && Array.isArray(days))
        .map(([id, days]) => [id, list(days, integer)])) };
    case 'lumen-reader':
      return {
        ...(version === 0 ? { book: integer(s.book) ? s.book : 0 }
          : { bookCode: string(s.bookCode) && /^[A-Z0-9]{3}$/.test(s.bookCode) ? s.bookCode : 'GEN' }),
        chapter: integer(s.chapter) ? s.chapter : 0,
        verse: integer(s.verse) ? s.verse : 0,
      };
    case 'lumen-reader-prefs':
      return {
        fontScale: typeof s.fontScale === 'number' && s.fontScale >= 0.9 && s.fontScale <= 1.5 ? s.fontScale : 1,
        paper: s.paper === true,
        showGestureHint: s.showGestureHint !== false,
      };
    case 'lumen-bookmarks':
      return { bookmarks: Array.isArray(s.bookmarks) ? s.bookmarks.map(readBookmark).filter(Boolean) : [] };
    case 'lumen-highlights':
      if (version === 0 && Array.isArray(s.keys)) return { keys: list(s.keys, (v) => string(v) && highlight.test(v)) };
      return { marks: Object.fromEntries(Object.entries(record(s.marks) ? s.marks : {})
        .filter(([key, color]) => highlight.test(key) && oneOf(color, ['gold', 'rose', 'green', 'blue']))) };
    case 'lumen-entitlement': {
      const verifiedAt = integer(s.verifiedAt) && s.verifiedAt > 0 && s.verifiedAt <= Date.now() ? s.verifiedAt : null;
      const expiresAt = string(s.expiresAt) && Number.isFinite(Date.parse(s.expiresAt)) ? s.expiresAt : null;
      const active = version > 0 && s.isPlus === true && (expiresAt
        ? Date.parse(expiresAt) > Date.now() : s.expiresAt === null && verifiedAt !== null);
      return { isPlus: active, expiresAt: active ? expiresAt : null, verifiedAt };
    }
    default:
      return s;
  }
}

// An intact journal is all-or-nothing. Never silently drop an entry or copy
// plaintext into recovery storage.
export function validateJournal(value: unknown) {
  if (!record(value) || !integer(value.version) || value.version > 1
    || !record(value.state) || !Array.isArray(value.state.entries)
    || !value.state.entries.every((entry) => record(entry) && string(entry.text)
      && string(entry.id) && entry.id.length > 0 && date(entry.day)
        && oneOf(entry.kind, ['gratitude', 'prayer-request', 'verse']) && integer(entry.createdAt) && entry.createdAt <= 8640000000000000
        && (entry.ref === undefined || string(entry.ref))
        && (entry.answered === undefined || bool(entry.answered)))) {
    throw new Error('Invalid journal data');
  }
}

// Compare only stored fields. Default values added to older schemas are harmless.
function preserved(saved: unknown, restored: unknown): boolean {
  if (saved === restored) return true;
  if (Array.isArray(saved)) return Array.isArray(restored) && saved.length === restored.length
    && saved.every((item, i) => preserved(item, restored[i]));
  return record(saved) && record(restored)
    && Object.keys(saved).every((key) => preserved(saved[key], restored[key]));
}

export function decodePersisted(name: string, raw: string) {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { parsed = null; }
  if (name === 'lumen-journal') {
    validateJournal(parsed);
    return { value: raw, backup: false };
  }
  const max = ['lumen-bookmarks', 'lumen-highlights', 'lumen-entitlement'].includes(name) ? 2 : 1;
  const version = record(parsed) && parsed.version !== undefined ? parsed.version : 0;
  if (integer(version) && version > max) throw new Error('Unsupported storage version');
  if (!record(parsed) || !integer(version) || !record(parsed.state)) {
    return { value: null, backup: true };
  }
  const state = clean(name, parsed.state, version);
  return { value: JSON.stringify({ state, version }), backup: !preserved(parsed.state, state) };
}
