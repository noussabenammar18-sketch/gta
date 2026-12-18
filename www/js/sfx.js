// أصوات اللعبة: كلها مولّدة داخل المتصفح بدون ملفات صوتية
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('gta_mute') === '1';
    } catch (e) {
      /* ignore */
    }
  }

  ac() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch (e) {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = m;
    try {
      localStorage.setItem('gta_mute', m ? '1' : '0');
    } catch (e) {
      /* ignore */
    }
  }

  tone(freq, dur, type = 'sine', vol = 0.15, slide = 0, delay = 0) {
    if (this.muted) return;
    const c = this.ac();
    if (!c) return;
    try {
      const t = c.currentTime + delay;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + dur + 0.03);
    } catch (e) {
      /* ignore */
    }
  }

  noise(dur, vol = 0.2, freq = 1200, delay = 0) {
    if (this.muted) return;
    const c = this.ac();
    if (!c) return;
    try {
      const t = c.currentTime + delay;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = freq;
      const g = c.createGain();
      g.gain.value = vol;
      src.connect(f).connect(g).connect(c.destination);
      src.start(t);
    } catch (e) {
      /* ignore */
    }
  }

  shot(kind) {
    if (kind === 'smg') {
      this.noise(0.055, 0.14, 2600);
      this.tone(240, 0.045, 'square', 0.045, -100);
    } else {
      this.noise(0.09, 0.2, 1900);
      this.tone(160, 0.06, 'square', 0.06, -90);
    }
  }
  crash() {
    this.noise(0.18, 0.22, 700);
  }
  explode() {
    this.noise(0.75, 0.45, 420);
    this.tone(72, 0.5, 'sawtooth', 0.22, -40);
  }
  hurt() {
    this.tone(190, 0.12, 'square', 0.1, -90);
  }
  pickup() {
    this.tone(660, 0.08, 'sine', 0.13);
    this.tone(990, 0.1, 'sine', 0.13, 0, 0.08);
  }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.14, 0, i * 0.11));
  }
  mission() {
    [440, 660].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.12, 0, i * 0.12));
  }
  door() {
    this.noise(0.08, 0.12, 900);
    this.tone(120, 0.08, 'sine', 0.08);
  }
  alarm() {
    this.tone(880, 0.14, 'square', 0.05, 220);
    this.tone(1100, 0.14, 'square', 0.05, -220, 0.16);
  }
  siren() {
    this.tone(720, 0.34, 'sawtooth', 0.028, 260);
    this.tone(980, 0.34, 'sawtooth', 0.028, -260, 0.36);
  }
  deny() {
    this.tone(160, 0.14, 'square', 0.08, -40);
  }
}
