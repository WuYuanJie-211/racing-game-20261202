// Sunset GP — synthesized WebAudio sound, no audio files.
// Engine hum (sawtooth, pitch follows speed), countdown beeps,
// overtake chirp, finish fanfare. All calls are safe before any gesture.
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = 60;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 900;
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;
        this.engineOsc.connect(filter);
        filter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) {
      // Audio is optional; the game plays silently without it.
    }
  }

  setEngine(ratio) {
    if (!this.engineOsc || !this.engineGain || !this.ctx) return;
    const r = Math.max(0, Math.min(1, ratio));
    this.engineOsc.frequency.value = 55 + r * 165;
    this.engineGain.gain.value = this.muted ? 0 : 0.02 + r * 0.045;
  }

  beep(freq, dur, when) {
    try {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime + (when || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) {
      // Ignore audio failures.
    }
  }

  countBeep(final) {
    this.beep(final ? 1320 : 880, final ? 0.35 : 0.14);
  }

  overtake() {
    this.beep(1040, 0.09);
    this.beep(1560, 0.12, 0.09);
  }

  finish() {
    this.beep(660, 0.16);
    this.beep(880, 0.16, 0.16);
    this.beep(1100, 0.16, 0.32);
    this.beep(1320, 0.4, 0.48);
  }
}
