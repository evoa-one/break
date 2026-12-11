// Soft optional sounds, off until the visitor turns them on (in memory only).
let on = false, ctx = null;
const subs = new Set();
export const soundOn = () => on;
export function toggleSound() { on = !on; if (on) tone(392, 0.25, 0.04); subs.forEach((f) => f(on)); return on; }
export function onSound(f) { subs.add(f); f(on); }
export function tone(freq, dur = 0.4, gain = 0.05) {
  if (!on) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
  } catch { /* audio unavailable */ }
}
export function bindSoundButton(btn, labels) {
  btn.addEventListener('click', toggleSound);
  onSound((v) => { btn.setAttribute('aria-pressed', String(v)); btn.textContent = v ? labels.on : labels.off; });
}
