import { create, type StateCreator } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { isUnreadableStorage } from '@/state/safePersistStorage';
import { JOURNAL_KEY, journalStorage } from '@/state/journalStorage';
import { dayKey } from '@/lib/dates';

export interface JournalEntry {
  id: string;
  day: string;
  kind: 'gratitude' | 'prayer-request' | 'verse';
  text: string;
  /** scripture reference, set when kind === 'verse' */
  ref?: string;
  answered?: boolean;
  createdAt: number;
}

interface JournalState {
  entries: JournalEntry[];
  locked: boolean;
  add: (kind: JournalEntry['kind'], text: string, ref?: string) => Promise<void>;
  update: (id: string, text: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  restore: (entry: JournalEntry) => Promise<void>;
}

type SavedJournal = Pick<JournalState, 'entries'>;
const version = 1;
const storage = createJSONStorage<SavedJournal>(() => journalStorage)!;
let writes = Promise.resolve();

export function waitForJournalWrites() {
  return writes;
}

// Persist handles hydration and reset. Normal edits publish to memory only after
// the encrypted snapshot is durable, using the last successful edit as the base.
const journal: StateCreator<JournalState, [], [['zustand/persist', SavedJournal]]> = (set, get, api) => {
  function commit(change: (entries: JournalEntry[]) => JournalEntry[]) {
    const result = writes.then(async () => {
      const entries = change(get().entries);
      await storage.setItem(JOURNAL_KEY, { state: { entries }, version });
      set({ entries });
    });
    writes = result.catch(() => {});
    return result;
  }

  return persist<JournalState, [], [], SavedJournal>(
    () => ({
      entries: [],
      locked: false,
      add: (kind, text, ref) => commit((entries) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          day: dayKey(),
          kind,
          text: text.trim(),
          ...(ref ? { ref } : {}),
          answered: false,
          createdAt: Date.now(),
        },
        ...entries,
      ]),
      update: (id, text) => commit((entries) => {
        const index = entries.findIndex((entry) => entry.id === id && entry.kind !== 'verse');
        if (index < 0) throw new Error('Journal entry cannot be edited');
        const next = [...entries];
        next[index] = { ...entries[index], text: text.trim() };
        return next;
      }),
      remove: (id) => commit((entries) => entries.filter((entry) => entry.id !== id)),
      restore: (entry) => commit((entries) =>
        [entry, ...entries.filter((item) => item.id !== entry.id)].sort((a, b) => b.createdAt - a.createdAt),
      ),
    }),
    {
      name: JOURNAL_KEY,
      version,
      storage,
      partialize: ({ entries }) => ({ entries }),
      migrate: (persisted) => persisted as SavedJournal,
      merge: (saved, current) => ({
        ...current,
        entries: (saved as SavedJournal | undefined)?.entries ?? [],
        locked: isUnreadableStorage(JOURNAL_KEY),
      }),
    },
  )(set, get, api);
};

export const useJournalStore = create<JournalState>()(journal);
