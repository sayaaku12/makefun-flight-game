// All sound in SKYRING RUN is synthesised with WebAudio — no audio files.
// A low engine hum whose pitch follows the throttle, a bright chime when a
// ring is flown, a soft thud on touchdown and a dull crunch on a crash.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.muted = false;
    this.started = false;
  }

  // Browsers only let audio start after a user gesture; call this from the
  // first key press or click. Safe to call repeatedly.
  ensure() {
    if (this.started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      this.started = true;
    } catch (e) {
      // No audio is fine — the game plays silently.
      this.ctx = null;
    }
  }

  // Called every frame: engine pitch and loudness track throttle and speed.
  setEngine(throttle, speedKts, flying) {
    if (!this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    const target = this.muted ? 0 : (flying ? 0.018 + throttle * 0.05 : 0.0);
    this.engineGain.gain.setTargetAtTime(target, t, 0.12);
    const freq = 48 + throttle * 70 + Math.min(speedKts, 160) * 0.12;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.1);
  }

  // Two-note chime, higher when the ring was hit dead centre.
  chime(accuracy) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const base = 660 + accuracy * 220;
    [0, 0.09].forEach((delay, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = base * (i === 0 ? 1 : 1.5);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.exponentialRampToValueAtTime(0.16, t + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.5);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(t + delay); osc.stop(t + delay + 0.55);
    });
  }

  thud(hard) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hard ? 90 : 70, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(hard ? 0.4 : 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.3);
  }

  crash() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = 0.6;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    const g = this.ctx.createGain();
    g.gain.value = 0.5;
    src.connect(filter); filter.connect(g); g.connect(this.ctx.destination);
    src.start(t);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
