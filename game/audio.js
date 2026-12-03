/* Thunder Basin 8 — audio.js
   Pure WebAudio, no audio files. Sawtooth engine 60-220 Hz with speed,
   through a 900 Hz low-pass; band-passed noise for tyre squeal; wind
   noise above 80% speed; four countdown beeps. Starts only after the
   first user gesture (click/key). */
'use strict';

TB.audio = {
  ctx: null, master: null, eng: null, engGain: null, engFilter: null,
  noise: null, noiseGain: null, noiseFilter: null, windGain: null,
  unlocked: false,
  init: function () {
    TB.attachInput();
  },
  unlock: function () {
    if (this.unlocked) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = TB.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      /* engine: sawtooth -> lowpass */
      this.eng = this.ctx.createOscillator();
      this.eng.type = 'sawtooth';
      this.eng.frequency.value = 60;
      this.engFilter = this.ctx.createBiquadFilter();
      this.engFilter.type = 'lowpass';
      this.engFilter.frequency.value = 900;
      this.engGain = this.ctx.createGain();
      this.engGain.gain.value = 0;
      this.eng.connect(this.engFilter);
      this.engFilter.connect(this.engGain);
      this.engGain.connect(this.master);
      this.eng.start();
      /* noise buffer shared by squeal + wind */
      var len = this.ctx.sampleRate * 1;
      var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = this.ctx.createBufferSource();
      this.noise.buffer = buf;
      this.noise.loop = true;
      this.noiseFilter = this.ctx.createBiquadFilter();
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.value = 900;
      this.noiseFilter.Q.value = 1.2;
      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0;
      this.noise.connect(this.noiseFilter);
      this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.master);
      this.noise.start();
      this.unlocked = true;
    } catch (e) { /* audio is optional; the game plays silent */ }
  },
  engine: function (v, drift, offTrack) {
    if (!this.unlocked || !this.ctx) return;
    if (TB.muted) { this.master.gain.value = 0; return; }
    this.master.gain.value = 0.5;
    var frac = TB.clamp(Math.abs(v) / 520, 0, 1);
    var now = this.ctx.currentTime;
    this.eng.frequency.setTargetAtTime(60 + frac * 160, now, 0.05);
    this.engGain.gain.setTargetAtTime(TB.state === 'racing' ? 0.05 + frac * 0.09 : 0, now, 0.1);
    var squeal = (drift > 0.22 && Math.abs(v) > 120) || (offTrack && Math.abs(v) > 150);
    this.noiseGain.gain.setTargetAtTime(squeal ? 0.12 : (frac > 0.8 ? 0.05 : 0), now, 0.08);
    this.noiseFilter.frequency.setTargetAtTime(squeal ? 1100 : 500, now, 0.1);
  },
  beep: function (freq, dur) {
    if (!this.unlocked || !this.ctx || TB.muted) return;
    var o = this.ctx.createOscillator();
    var g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.15, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g); g.connect(this.master);
    o.start();
    o.stop(this.ctx.currentTime + dur);
  },
  thud: function () {
    if (!this.unlocked || !this.ctx || TB.muted) return;
    var o = this.ctx.createOscillator();
    var g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, this.ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.15);
    g.gain.setValueAtTime(0.4, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.18);
    o.connect(g); g.connect(this.master);
    o.start();
    o.stop(this.ctx.currentTime + 0.2);
  },
  fanfare: function () {
    var self = this;
    [523, 659, 784, 1047].forEach(function (f, i) {
      setTimeout(function () { self.beep(f, 0.22); }, i * 130);
    });
  }
};

/* Last script: everything is defined, start the game. */
TB.init();
