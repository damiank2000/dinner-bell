import { useEffect, useState } from 'react';
import { speak, speakingMs, unlockSpeech } from './speech';

let audio: AudioContext | null = null;

/** Browsers only allow sound after a tap, so call this from a click handler. */
export function unlockAudio(): void {
  // Lets iPhones play through the silent switch where supported.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
  audio ??= new AudioContext();
  void audio.resume();
  unlockSpeech();
}

export const audioReady = () => audio?.state === 'running';

export type AlertStyle = 'gentle' | 'normal' | 'insistent';

interface Style {
  label: string;
  /** How often an alert comes back until it's ticked off. */
  repeatSeconds: number;
  strikes: number;
  volume: number;
  vibrate: number[];
}

export const ALERT_STYLES: Record<AlertStyle, Style> = {
  gentle: { label: 'Gentle: one soft chime, every 2 minutes', repeatSeconds: 120, strikes: 1, volume: 0.35, vibrate: [200] },
  normal: { label: 'Normal: two chimes, every 30 seconds', repeatSeconds: 30, strikes: 2, volume: 0.7, vibrate: [300, 150, 300] },
  insistent: { label: 'Insistent: three chimes, every 5 seconds', repeatSeconds: 5, strikes: 3, volume: 1, vibrate: [300, 150, 300] },
};

const STRIKE_SECONDS = 0.35;
const RING_SECONDS = 0.9;

export function ringBell(style: AlertStyle): void {
  const { strikes, volume, vibrate } = ALERT_STYLES[style];
  navigator.vibrate?.(vibrate);
  if (!audio || audio.state !== 'running') return;
  for (let strike = 0; strike < strikes; strike++) {
    const t = audio.currentTime + strike * STRIKE_SECONDS;
    for (const [freq, level] of [[880, 0.6], [2217, 0.25]]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(level * volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + RING_SECONDS);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + RING_SECONDS);
    }
  }
}

/** Speech starts once the bell has rung. */
const bellMs = (style: AlertStyle) => ((ALERT_STYLES[style].strikes - 1) * STRIKE_SECONDS + RING_SECONDS) * 1000;

/** Rings, then says the text if there is any. Returns a function that cancels what's still to come. */
export function alertCook(text: string, style: AlertStyle): () => void {
  ringBell(style);
  const timer = text ? setTimeout(speak, bellMs(style), text) : undefined;
  return () => clearTimeout(timer);
}

/** How long to leave before alerting again: never so soon that it talks over itself. */
export const repeatMs = (text: string, style: AlertStyle) =>
  Math.max(ALERT_STYLES[style].repeatSeconds * 1000, text ? bellMs(style) + speakingMs(text) + 1500 : 0);

export type WakeState = 'on' | 'off' | 'unsupported';

/** Holds a screen wake lock while mounted, re-acquiring it when the app is shown again. */
export function useWakeLock(): WakeState {
  const [state, setState] = useState<WakeState>('wakeLock' in navigator ? 'off' : 'unsupported');

  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let pending = false;
    let stopped = false;

    const acquire = async () => {
      if (pending || (lock && !lock.released) || document.visibilityState !== 'visible') return;
      pending = true;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (stopped) await next.release();
        else {
          lock = next;
          setState('on');
          next.addEventListener('release', () => setState('off'));
        }
      } catch {
        setState('off');
      } finally {
        pending = false;
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', acquire);
    // Some browsers only grant the lock after a tap, for example just after a reload.
    document.addEventListener('click', acquire);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', acquire);
      document.removeEventListener('click', acquire);
      void lock?.release();
    };
  }, []);

  return state;
}
