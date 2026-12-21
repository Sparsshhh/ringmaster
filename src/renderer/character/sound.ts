/**
 * Tiny synthesized 8-bit sound effects (no audio files, works offline).
 * OFF by default; the AudioContext is only created once sound is enabled.
 */
export class Sound {
  enabled = false;
  private ctx: AudioContext | null = null;
  private ac() {
    if (!this.enabled) return null;
    this.ctx ??= new AudioContext();
    return this.ctx;
  }
  private tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.08, slide = 0, delay = 0) {
    const c = this.ac(); if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  private noise(dur: number, vol = 0.12) {
    const c = this.ac(); if (!c) return;
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = buf; g.gain.value = vol; s.connect(g).connect(c.destination); s.start();
  }
  crack() { this.noise(0.08, 0.14); this.tone(1800, 0.05, 'square', 0.05, -1200); }
  stomp() { this.tone(110, 0.12, 'square', 0.1, -60); }
  blip() { this.tone(660, 0.025, 'square', 0.025); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.12, 'square', 0.06, 0, i * 0.09)); }
  oops() { this.tone(400, 0.25, 'square', 0.07, -260); }
}
