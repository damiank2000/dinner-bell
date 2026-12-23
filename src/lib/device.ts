import { useEffect, useState } from 'react';

let audio: AudioContext | null = null;

/** Browsers only allow sound after a tap, so call this from a click handler. */
export function unlockAudio(): void {
  // Lets iPhones play through the silent switch where supported.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
  audio ??= new AudioContext();
  void audio.resume();
}

export const audioReady = () => audio?.state === 'running';

export function ringBell(): void {
  navigator.vibrate?.([300, 150, 300]);
  if (!audio || audio.state !== 'running') return;
  for (const delay of [0, 0.35, 0.7]) {
    const t = audio.currentTime + delay;
    for (const [freq, level] of [[880, 0.6], [2217, 0.25]]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(level, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.9);
    }
  }
}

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
