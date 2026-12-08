// audio-synth.js — every sound is synthesized with Web Audio: no audio files,
// no network. Whistle, kick thump, crowd murmur, goal cheer. Safe to call
// before any user gesture: the context is created lazily and everything no-ops
// when audio is unavailable (headless runs).

export class AudioSynth {
  constructor() {
    this.context = null;
    this.master = null;
    this.crowdGain = null;
    this.crowdSource = null;
    this.enabled = true;
  }

  // Must be called from a user gesture the first time (browser autoplay rule).
  ensureContext() {
    if (this.context || typeof window === 'undefined') return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.context.destination);
      this.startCrowdMurmur();
    } catch (error) {
      this.context = null;
    }
  }

  // Looping crowd murmur: brown noise through a low-pass filter, gain follows excitement.
  startCrowdMurmur() {
    try {
      const ctx = this.context;
      const length = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.crowdGain = ctx.createGain();
      this.crowdGain.gain.value = 0.035;
      source.connect(filter);
      filter.connect(this.crowdGain);
      this.crowdGain.connect(this.master);
      source.start();
      this.crowdSource = source;
    } catch (error) {
      // Murmur is decoration; the game plays fine without it.
    }
  }

  setCrowdExcitement(level) {
    if (!this.context || !this.crowdGain) return;
    const target = 0.03 + level * 0.06;
    this.crowdGain.gain.setTargetAtTime(target, this.context.currentTime, 0.4);
  }

  // Short kick thump: a low sine drop plus a noise click.
  playKick(power) {
    if (!this.context || !this.enabled) return;
    try {
      const ctx = this.context;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150 + power * 60, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.12);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.35 + power * 0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch (error) {
      // Sound is never fatal.
    }
  }

  // Referee whistle: two-tone square wave with a fast warble.
  playWhistle(blasts = 1) {
    if (!this.context || !this.enabled) return;
    try {
      const ctx = this.context;
      for (let blast = 0; blast < blasts; blast++) {
        const start = ctx.currentTime + blast * 0.32;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 2350;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 28;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 180;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
        gain.gain.setValueAtTime(0.12, start + 0.22);
        gain.gain.linearRampToValueAtTime(0.0001, start + 0.28);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(start);
        osc.stop(start + 0.3);
        lfo.start(start);
        lfo.stop(start + 0.3);
      }
    } catch (error) {
      // Sound is never fatal.
    }
  }

  // Goal cheer: the murmur swells and a bright noise wash rises over it.
  playGoalCheer() {
    if (!this.context || !this.enabled) return;
    try {
      const ctx = this.context;
      const length = ctx.sampleRate * 1.6;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        const envelope = Math.sin((i / length) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * envelope * 0.5;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.5, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.6);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start();
      this.setCrowdExcitement(1);
    } catch (error) {
      // Sound is never fatal.
    }
  }

  playClick() {
    if (!this.context || !this.enabled) return;
    try {
      const ctx = this.context;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 660;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch (error) {
      // Sound is never fatal.
    }
  }
}
