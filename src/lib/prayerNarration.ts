import type { AudioPlayer, AudioStatus } from 'expo-audio';
import type * as Speech from 'expo-speech';
import type { AppLocale } from '../i18n/applicationLocales';
import type { Pace } from './prayerTiming';

export const narrationRates: Record<Pace, number> = { slow: 0.84, normal: 1, quick: 1.16 };

export interface Recording {
  asset: number;
  offsets: readonly number[];
  duration: number;
}

export interface Narrator {
  play: () => void;
  pause: () => void;
  seek: (line: number) => void;
  setPace: (pace: Pace) => void;
  dispose: () => void;
}

export interface NarrationEvents {
  line: (index: number) => void;
  remaining: (seconds: number) => void;
  ready: () => void;
  finished: () => void;
  failed: () => void;
  playbackChanged?: (playing: boolean) => void;
  checkTimer?: () => boolean;
}

type Voice = Pick<Speech.Voice, 'language' | 'identifier' | 'quality'>;

export function prayerVoice(locale: AppLocale, voices: Voice[]) {
  const [language, script] = locale.toLowerCase().split('-');
  let best: Voice | undefined;
  let score = -1;
  for (const voice of voices) {
    const tag = voice.language.toLowerCase().replace(/_/g, '-');
    const [base] = tag.split('-');
    if (base !== language && !(language === 'no' && base === 'nb') && !(language === 'tl' && base === 'fil')) continue;
    if (script === 'hans' && /-(hant|tw|hk|mo)\b/.test(tag)) continue;
    if (script === 'hant' && /-(hans|cn|sg)\b/.test(tag)) continue;
    if (script === 'latn' && tag.includes('-cyrl')) continue;
    if (script === 'cyrl' && tag.includes('-latn')) continue;
    const rank = (voice.identifier.includes('local') ? 4 : 0)
      + (voice.quality === 'Enhanced' ? 2 : 0)
      + (tag === locale.toLowerCase() ? 1 : 0);
    if (rank > score) {
      best = voice;
      score = rank;
    }
  }
  return best;
}

// Android cannot pause an utterance. Cancel it and resume from the same paragraph.
// Native events for the cancelled utterance may still arrive after the next one.
export function speechNarrator(
  speech: Pick<typeof Speech, 'speak' | 'stop'>, voice: Voice, script: readonly string[],
  start: number, pace: Pace, events: NarrationEvents,
): Narrator {
  let index = start;
  let generation = 0;
  let playing = false;
  let delay: ReturnType<typeof setTimeout> | undefined;
  let startup: ReturnType<typeof setTimeout> | undefined;
  let stopping: Promise<void> = Promise.resolve();
  function pause() {
    ++generation;
    clearTimeout(delay);
    clearTimeout(startup);
    if (playing) stopping = speech.stop().catch(() => {});
    playing = false;
  }
  function play() {
    playing = true;
    const token = ++generation;
    const fail = () => { if (generation === token) events.failed(); };
    void stopping.then(() => {
      if (generation !== token || events.checkTimer?.() === false) return;
      // Some engines list voices whose data is missing and never start.
      startup = setTimeout(fail, 10000);
      speech.speak(script[index], {
        voice: voice.identifier,
        language: voice.language,
        rate: 0.88 * narrationRates[pace],
        useApplicationAudioSession: false,
        onStart: () => {
          if (token !== generation) return;
          clearTimeout(startup);
          events.ready();
        },
        onError: fail,
        onStopped: fail,
        onDone: () => {
          if (token !== generation) return;
          clearTimeout(startup);
          if (index === script.length - 1) {
            playing = false;
            events.finished();
            return;
          }
          delay = setTimeout(() => {
            if (token !== generation) return;
            events.line(++index);
            play();
          }, 950 / narrationRates[pace]);
        },
      });
    }).catch(fail);
  }
  function seek(line: number) {
    const resume = playing;
    pause();
    index = line;
    if (resume) play();
  }
  return {
    play, pause, seek, dispose: pause,
    setPace(next) {
      pace = next;
      if (playing) seek(index);
    },
  };
}

type Player = Pick<AudioPlayer, 'play' | 'pause' | 'seekTo' | 'setPlaybackRate' | 'remove' | 'setActiveForLockScreen' | 'currentStatus' | 'addListener'>;

export function recordedNarrator(
  player: Player, track: Recording, start: number, pace: Pace, events: NarrationEvents, title: string,
): Narrator {
  let loaded = false;
  let controls = false;
  let started = false;
  function lockScreen(active: boolean) {
    if (controls === active) return;
    controls = active;
    player.setActiveForLockScreen(active, { title, artist: 'Selaora' }, {
      showSeekForward: true, showSeekBackward: true,
    });
  }
  let disposed = false;
  let playing = false;
  let seeking = false;
  let pending: number | undefined = start;
  let current = start;
  let position = track.offsets[start];

  function updateTime() {
    events.remaining(Math.ceil(Math.max(0, track.duration - position) / (1000 * narrationRates[pace])));
  }

  // Serialize seeks. Quick taps may replace the pending destination while a
  // native seek is in flight, and closing the screen must cancel any restart.
  async function sync() {
    if (disposed || !loaded || seeking) return;
    try {
      if (pending !== undefined) {
        seeking = true;
        player.pause();
        while (pending !== undefined) {
          const target = pending;
          pending = undefined;
          await player.seekTo(track.offsets[target] / 1000, 0, 0);
          if (disposed) return;
        }
        seeking = false;
      }
      if (playing && events.checkTimer?.() !== false) {
        lockScreen(true);
        player.play();
      }
    } catch {
      if (!disposed) events.failed();
    }
  }

  function status(value: AudioStatus) {
    if (disposed || events.checkTimer?.() === false) return;
    if (value.error) return events.failed();
    if (!value.isLoaded) return;
    if (!loaded) {
      loaded = true;
      player.setPlaybackRate(narrationRates[pace]);
      events.ready();
      void sync();
      return;
    }
    if (seeking || !controls) return;
    if (value.didJustFinish) {
      playing = started = false;
      events.line(track.offsets.length - 1);
      events.remaining(0);
      events.finished();
      // A timed repeat immediately starts a seek. Keep its media session alive.
      if (!disposed && !playing) lockScreen(false);
      return;
    }
    if (value.isBuffering) return;
    // Ignore initial paused events until the native player actually starts.
    // Confirm remote changes against the player to discard queued stale events.
    if (value.playing) started = true;
    if (!started) return;
    if (value.playing !== playing) {
      if (player.currentStatus.playing !== value.playing) return;
      playing = value.playing;
      events.playbackChanged?.(playing);
    }
    position = value.currentTime * 1000;
    // Remote controls can move in either direction, including while paused.
    let index = 0;
    while (index + 1 < track.offsets.length && position + 30 >= track.offsets[index + 1]) index++;
    if (index !== current) {
      current = index;
      events.line(current);
    }
    updateTime();
  }

  const subscription = player.addListener('playbackStatusUpdate', status);
  return {
    play() {
      playing = true;
      if (!loaded) status(player.currentStatus);
      else void sync();
    },
    pause() {
      playing = false;
      player.pause();
    },
    seek(line) {
      started = false;
      pending = current = line;
      position = track.offsets[line];
      updateTime();
      void sync();
    },
    setPace(next) {
      pace = next;
      if (loaded) player.setPlaybackRate(narrationRates[pace]);
      updateTime();
    },
    dispose() {
      disposed = true;
      subscription.remove();
      lockScreen(false);
      player.pause();
      player.remove();
    },
  };
}
