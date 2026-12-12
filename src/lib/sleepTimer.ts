export const sleepMinutes = [5, 10, 15, 30] as const;
export type SleepMinutes = (typeof sleepMinutes)[number];

// Use a deadline, not a count of JS ticks. A suspended timer must never
// grant another full reading when a delayed native completion arrives.
export function sleepTimer(
  minutes: SleepMinutes,
  update: (seconds: number) => void,
  expire: () => void,
  now: () => number = Date.now,
) {
  const deadline = now() + minutes * 60000;
  let active = true;
  let previous = minutes * 60;
  update(previous);
  const interval = setInterval(check, 500);

  function cancel() {
    active = false;
    clearInterval(interval);
  }

  function check() {
    if (!active) return false;
    const seconds = Math.ceil((deadline - now()) / 1000);
    if (seconds <= 0) {
      cancel();
      expire();
      return false;
    }
    if (seconds !== previous) update(seconds);
    previous = seconds;
    return true;
  }

  return { minutes, cancel, check };
}
