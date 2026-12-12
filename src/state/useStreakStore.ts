import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { safePersistStorage } from '@/state/safePersistStorage';
import { dayKey, nextStreak } from '@/lib/dates';

export type RitualStep = 'verse' | 'devotional' | 'prayer' | 'gratitude';

interface StreakState {
  count: number;
  lastTickDay: string | null;
  bestCount: number;
  totalDays: number;
  /** Unique local calendar days on which Selaora was opened or a ritual was completed. */
  activeDays: string[];
  /** steps completed for the current day, keyed by dayKey */
  doneDay: string | null;
  doneSteps: RitualStep[];
  completedPrayerId?: string;
  /** Called on app open and on any completion. */
  tickToday: () => void;
  completeStep: (step: RitualStep, prayerId?: string) => void;
  uncompleteStep: (step: RitualStep) => void;
  isStepDone: (step: RitualStep) => boolean;
}

export const useStreakStore = create<StreakState>()(
  persist(
    (set, get) => ({
      count: 0,
      lastTickDay: null,
      bestCount: 0,
      totalDays: 0,
      activeDays: [],
      doneDay: null,
      doneSteps: [],
      tickToday: () => {
        const { count, lastTickDay, bestCount, totalDays, activeDays = [] } = get();
        const today = dayKey();
        if (lastTickDay === today) {
          if (!activeDays.includes(today)) set({ activeDays: [today, ...activeDays].slice(0, 90) });
          return;
        }
        const next = nextStreak(lastTickDay, count);
        set({
          count: next,
          lastTickDay: today,
          bestCount: Math.max(bestCount, next),
          totalDays: totalDays + 1,
          activeDays: [today, ...activeDays.filter((day) => day !== today)].slice(0, 90),
        });
      },
      completeStep: (step, prayerId) => {
        const today = dayKey();
        const { doneDay, doneSteps, completedPrayerId } = get();
        const steps = doneDay === today ? doneSteps : [];
        if (!steps.includes(step)) {
          set({
            doneDay: today,
            doneSteps: [...steps, step],
            completedPrayerId: step === 'prayer' ? prayerId : doneDay === today ? completedPrayerId : undefined,
          });
        }
        get().tickToday();
      },
      uncompleteStep: (step) => {
        const today = dayKey();
        const { doneDay, doneSteps } = get();
        if (doneDay === today) {
          set({
            doneSteps: doneSteps.filter((item) => item !== step),
            ...(step === 'prayer' ? { completedPrayerId: undefined } : {}),
          });
        }
      },
      isStepDone: (step) => {
        const { doneDay, doneSteps } = get();
        return doneDay === dayKey() && doneSteps.includes(step);
      },
    }),
    {
      name: 'lumen-streak',
      // Versioned so future shape changes ship with an explicit migration.
      version: 1,
      storage: createJSONStorage(() => safePersistStorage),
      migrate: (persisted) => persisted as StreakState,
    },
  ),
);
