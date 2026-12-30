let context: AudioContext | null = null;
let on = true;

/** Browsers only allow sound after a tap, so this runs from the first button press. */
export function unlock() {
  context ??= new AudioContext();
  void context.resume();
}
export const toggle = () => (on = !on);

function tone(from: number, to: number, seconds: number, type: OscillatorType, volume: number) {
  if (!context || !on) return;
  const osc = context.createOscillator();
  const gain = context.createGain();
  const t = context.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain).connect(context.destination);
  osc.start(t);
  osc.stop(t + seconds);
}

export const sound = {
  perfect: () => { tone(320, 90, 0.09, 'square', 0.12); tone(990, 1320, 0.12, 'triangle', 0.18); },
  good: () => tone(300, 90, 0.09, 'square', 0.12),
  mistake: () => tone(190, 45, 0.32, 'sawtooth', 0.16),
  empty: () => tone(130, 100, 0.05, 'square', 0.06),
  count: () => tone(520, 520, 0.09, 'square', 0.08),
};
