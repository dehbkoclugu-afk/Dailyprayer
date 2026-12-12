import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { GuidedPrayer } from '@/data/prayers';
import type { AppLocale } from '@/i18n/applicationLocales';
import { reportError } from '@/lib/reportError';
import { prayerRecording } from '@/assets/prayerAudio';
import { prayerVoice, recordedNarrator, speechNarrator, type NarrationEvents, type Narrator } from '@/lib/prayerNarration';
import { sleepTimer, type SleepMinutes } from '@/lib/sleepTimer';
import type { Pace } from '@/lib/prayerTiming';

interface Session {
  narrator?: Narrator;
  background?: boolean;
  timer?: ReturnType<typeof sleepTimer>;
  timeout?: ReturnType<typeof setTimeout>;
}

export function usePrayerNarration(prayer: GuidedPrayer, locale: AppLocale, line: number, setLine: (line: number) => void, recordingId = prayer.id) {
  const session = useRef<Session | null>(null);
  const [pace, setPace] = useState<Pace>('normal');
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState<'text' | 'loading' | 'audio' | 'error'>('text');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [minutes, setMinutes] = useState<SleepMinutes | null>(null);
  const [ended, setEnded] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);

  const close = useCallback((error = false) => {
    const active = session.current;
    session.current = null;
    clearTimeout(active?.timeout);
    active?.timer?.cancel();
    setCountdown(null);
    setMinutes(null);
    active?.narrator?.dispose();
    setMode(error ? 'error' : 'text');
    setRemaining(null);
    setEnded(false);
    setPaused(true);
  }, []);

  const pause = useCallback(() => {
    if (session.current?.timeout != null) return close();
    session.current?.narrator?.pause();
    setPaused(true);
  }, [close]);

  useFocusEffect(useCallback(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') session.current?.timer?.check();
      else if (!session.current?.background) pause();
    });
    return () => {
      listener.remove();
      close();
    };
  }, [close, pause]));

  function setTimer(next: SleepMinutes | null) {
    const active = session.current;
    if (!active?.narrator || ended) return;
    active.timer?.cancel();
    setMinutes(next);
    setCountdown(null);
    active.timer = next === null ? undefined : sleepTimer(next, setCountdown, () => {
      if (session.current === active) close();
    });
  }

  async function listen() {
    const active: Session = {};
    session.current = active;
    setMode('loading');
    setPaused(false);
    const current = () => session.current === active;
    const events: NarrationEvents = {
      line: (index) => { if (current()) setLine(index); },
      remaining: (seconds) => { if (current()) setRemaining(seconds); },
      ready() {
        if (!current()) return;
        clearTimeout(active.timeout);
        active.timeout = undefined;
        setMode('audio');
      },
      checkTimer: () => current() && (active.timer?.check() ?? true),
      playbackChanged(playing) { if (current()) setPaused(!playing); },
      finished() {
        if (!current()) return;
        if (active.timer) {
          if (!active.timer.check()) return;
          setLine(0);
          active.narrator?.seek(0);
          active.narrator?.play();
          return;
        }
        setPaused(true);
        setEnded(true);
      },
      failed() { if (current()) close(true); },
    };
    active.timeout = setTimeout(events.failed, 12000);
    try {
      const track = prayerRecording(locale, recordingId);
      if (track) {
        active.background = true;
        // Keep the native player in the initial Metro bundle, but load it only
        // on demand so a missing native module cannot break the text player.
        const audio: typeof import('expo-audio') = require('expo-audio');
        if (!current()) return;
        await audio.setAudioModeAsync({
          playsInSilentMode: true, allowsRecording: false, shouldPlayInBackground: true,
          interruptionMode: 'doNotMix',
        });
        if (!current()) return;
        const player = audio.createAudioPlayer(track.asset, { updateInterval: 150 });
        active.narrator = recordedNarrator(player, track, line, pace, events, prayer.title);
      } else {
        const speech: typeof import('expo-speech') = require('expo-speech');
        if (!current()) return;
        const voice = prayerVoice(locale, await speech.getAvailableVoicesAsync());
        if (!current()) return;
        if (!voice) return events.failed();
        active.narrator = speechNarrator(speech, voice, prayer.script, line, pace, events);
      }
      active.narrator.play();
    } catch (error) {
      reportError(error, 'prayer-audio-start');
      events.failed();
    }
  }

  function move(index: number) {
    if (mode === 'loading' || index < 0 || index >= prayer.script.length) return;
    setEnded(false);
    setLine(index);
    session.current?.narrator?.seek(index);
  }

  function togglePause() {
    if (!paused) return pause();
    if (ended) move(0);
    session.current?.narrator?.play();
    setPaused(false);
  }

  function changePace(next: Pace) {
    if (mode === 'loading' || next === pace) return;
    setPace(next);
    session.current?.narrator?.setPace(next);
  }

  return {
    enabled: mode === 'audio' || mode === 'loading', loading: mode === 'loading', error: mode === 'error',
    countdown, minutes, setTimer, paused, pace, remaining, ended, pause, move, togglePause, changePace,
    toggleAudio: () => session.current ? close() : void listen(),
    stop: () => close(),
  };
}
