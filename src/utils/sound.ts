let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtor();
  }
  return sharedAudioCtx;
}

/**
 * Call synchronously inside a click/submit handler so delayed Web Audio playback
 * (e.g. when a MoMo push banner drops down ~900ms later) is allowed by browser autoplay rules.
 */
export function unlockAudioContext(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // ignore environments without audio hardware
  }
}

/**
 * Plays a crisp dual-tone iOS / Mobile Money SMS alert chime when the top MoMo banner arrives.
 */
export function playMomoNotificationSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const triggerChime = () => {
      const now = ctx.currentTime;

      const playTone = (freq: number, startOffset: number, duration: number, peakGain: number) => {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + startOffset);

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, now + startOffset);

        const overtoneGain = ctx.createGain();
        overtoneGain.gain.setValueAtTime(0.18, now + startOffset);

        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

        osc.connect(gain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + startOffset);
        overtone.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
        overtone.stop(now + startOffset + duration + 0.02);
      };

      // Clean two-step ascending chime: B5 -> E6
      playTone(987.77, 0.0, 0.24, 0.24);
      playTone(1318.51, 0.13, 0.48, 0.28);
    };

    if (ctx.state === 'suspended') {
      void ctx.resume().then(triggerChime).catch(() => undefined);
    } else {
      triggerChime();
    }
  } catch {
    // ignore playback failures cleanly
  }
}
