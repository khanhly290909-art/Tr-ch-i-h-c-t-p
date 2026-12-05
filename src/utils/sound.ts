/**
 * Bộ phát âm thanh nhẹ bằng Web Audio API (không cần tệp âm thanh ngoài).
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType, startOffset = 0, gainVal = 0.08) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playCorrectSound(enabled: boolean, isStreak = false) {
  if (!enabled) return;
  playTone(523.25, 0.14, 'sine', 0, 0.08); // C5
  playTone(659.25, 0.18, 'sine', 0.08, 0.09); // E5
  if (isStreak) {
    playTone(783.99, 0.24, 'triangle', 0.16, 0.09); // G5
  }
}

export function playWrongSound(enabled: boolean) {
  if (!enabled) return;
  playTone(260, 0.14, 'triangle', 0, 0.07);
  playTone(195, 0.22, 'triangle', 0.09, 0.07);
}

export function playVictorySound(enabled: boolean) {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, 0.26, 'triangle', idx * 0.09, 0.08);
  });
}
