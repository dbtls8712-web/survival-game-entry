// Tiny synthesized sounds: no audio files, every effect is a WebAudio oscillator.
// Audio starts only after a user gesture, and every call is guarded so a missing
// AudioContext can never break the game.
export const sfx = {
  ctx: null,
  enabled: false,

  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.enabled = true;
    } catch (e) {
      this.enabled = false;
    }
  },

  tone(freq, dur, type, vol, slide) {
    if (!this.enabled || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      g.gain.setValueAtTime(vol || 0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t);
      o.stop(t + dur);
    } catch (e) {
      // Sound is garnish; silence is fine.
    }
  },

  chop() { this.tone(180, 0.08, 'square', 0.05, -60); },
  pickup() { this.tone(660, 0.09, 'sine', 0.06, 220); },
  craft() { this.tone(440, 0.12, 'triangle', 0.07, 220); },
  hit() { this.tone(140, 0.1, 'sawtooth', 0.07, -50); },
  hurt() { this.tone(110, 0.18, 'sawtooth', 0.09, -40); },
  wolf() { this.tone(90, 0.4, 'sawtooth', 0.05, 40); },
  eat() { this.tone(520, 0.08, 'sine', 0.06, -120); },
  fire() { this.tone(220, 0.3, 'triangle', 0.04, 60); },
};
