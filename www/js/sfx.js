// أصوات اللعبة: مؤثرات مُركّبة من طبقات (ضجيج + نغمات + صدى + محرك سيارة) تعمل دون ملفات صوت
export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.nbuf = null;
    this.eng = null;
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
        if (AC) {
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = 0.9;
          this.master.connect(this.ctx.destination);
        }
      } catch (e) {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
    try {
      localStorage.setItem('gta_mute', m ? '1' : '0');
    } catch (e) {
      /* ignore */
    }
  }

  _noiseBuf(c) {
    if (this.nbuf) return this.nbuf;
    const len = Math.floor(c.sampleRate * 1.2);
    const b = c.createBuffer(1, len, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.nbuf = b;
    return b;
  }

  tone(freq, dur, type = 'sine', vol = 0.15, slide = 0, delay = 0, attack = 0.004) {
    if (this.muted) return;
    const c = this.ac();
    if (!c) return;
    try {
      const t = c.currentTime + delay;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(25, freq + slide), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.04);
    } catch (e) {
      /* ignore */
    }
  }

  noise(dur, vol = 0.2, freq = 1200, delay = 0, type = 'lowpass', q = 0.8, sweepTo = 0) {
    if (this.muted) return;
    const c = this.ac();
    if (!c) return;
    try {
      const t = c.currentTime + delay;
      const src = c.createBufferSource();
      src.buffer = this._noiseBuf(c);
      const f = c.createBiquadFilter();
      f.type = type;
      f.Q.value = q;
      f.frequency.setValueAtTime(freq, t);
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
      src.connect(f).connect(g).connect(this.master);
      src.start(t, Math.random() * 0.5, dur + 0.02);
    } catch (e) {
      /* ignore */
    }
  }

  // صوت محرك السيارة المتواصل: يتغير حسب السرعة (يُستدعى كل إطار)
  engine(car) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    if (!this.eng) {
      try {
        const g = c.createGain();
        g.gain.value = 0;
        const f = c.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 220;
        f.Q.value = 2.5;
        const a = c.createOscillator();
        a.type = 'sawtooth';
        a.frequency.value = 46;
        const b = c.createOscillator();
        b.type = 'square';
        b.frequency.value = 69;
        const bg = c.createGain();
        bg.gain.value = 0.45;
        a.connect(f);
        b.connect(bg).connect(f);
        f.connect(g).connect(this.master);
        a.start();
        b.start();
        this.eng = { a, b, f, g };
      } catch (e) {
        this.eng = { a: null, g: null };
      }
    }
    const e = this.eng;
    if (!e.g) return;
    const t = c.currentTime;
    const sp = car ? Math.abs(car.speed) : 0;
    const gear = sp > 300 ? 1 : sp > 170 ? 0.6 : 0;
    const fq = 40 + sp * 0.17 + gear * 20;
    try {
      e.a.frequency.setTargetAtTime(fq, t, 0.06);
      e.b.frequency.setTargetAtTime(fq * 1.502, t, 0.06);
      e.f.frequency.setTargetAtTime(200 + sp * 1.1, t, 0.09);
      e.g.gain.setTargetAtTime(this.muted || !car ? 0 : 0.05 + Math.min(0.1, sp * 0.00022), t, 0.09);
    } catch (err) {
      /* ignore */
    }
  }

  shot(kind) {
    if (kind === 'smg') {
      this.noise(0.045, 0.24, 2800, 0, 'highpass');
      this.noise(0.1, 0.14, 900, 0, 'lowpass', 0.7, 200);
      this.tone(260, 0.05, 'square', 0.07, -150);
      this.tone(95, 0.07, 'sine', 0.1, -45);
    } else {
      this.noise(0.06, 0.34, 2400, 0, 'highpass');
      this.noise(0.22, 0.22, 1500, 0.01, 'lowpass', 0.8, 160);
      this.tone(190, 0.07, 'square', 0.11, -130);
      this.tone(110, 0.1, 'sine', 0.2, -62);
    }
  }
  crash() {
    this.noise(0.16, 0.34, 900, 0, 'bandpass', 0.7);
    this.tone(78, 0.16, 'sine', 0.22, -36);
    this.tone(560, 0.14, 'triangle', 0.06, -180);
    this.tone(830, 0.12, 'triangle', 0.045, -260, 0.01);
    this.tone(1270, 0.1, 'triangle', 0.03, -420, 0.02);
  }
  explode() {
    this.noise(1.1, 0.55, 700, 0, 'lowpass', 0.8, 70);
    this.noise(0.12, 0.32, 2200, 0, 'highpass');
    this.tone(96, 0.9, 'sine', 0.45, -66);
    this.tone(58, 0.7, 'sawtooth', 0.14, -28, 0.02);
  }
  hurt() {
    this.noise(0.07, 0.16, 650, 0, 'bandpass', 1.4);
    this.tone(230, 0.14, 'sawtooth', 0.1, -120);
    this.tone(120, 0.12, 'square', 0.06, -50, 0.03);
  }
  pickup() {
    this.tone(988, 0.06, 'triangle', 0.11);
    this.tone(1319, 0.14, 'triangle', 0.12, 0, 0.055);
    this.noise(0.03, 0.05, 6000, 0, 'highpass');
  }
  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      this.tone(f, 0.16, 'triangle', 0.12, 0, i * 0.1);
      this.tone(f / 2, 0.16, 'sawtooth', 0.03, 0, i * 0.1);
    });
    [523, 659, 784, 1047].forEach((f) => this.tone(f, 0.7, 'triangle', 0.07, 0, 0.42, 0.03));
  }
  mission() {
    [440, 554, 659].forEach((f, i) => {
      this.tone(f, 0.13, 'triangle', 0.11, 0, i * 0.1);
      this.tone(f * 2, 0.1, 'sine', 0.04, 0, i * 0.1);
    });
  }
  door() {
    this.tone(92, 0.1, 'sine', 0.16, -30);
    this.noise(0.07, 0.14, 1100, 0, 'bandpass', 1.2);
    this.noise(0.025, 0.07, 3200, 0.04, 'highpass');
  }
  alarm() {
    for (let i = 0; i < 2; i++) {
      this.tone(880, 0.13, 'square', 0.045, 240, i * 0.3);
      this.tone(1180, 0.13, 'square', 0.045, -240, i * 0.3 + 0.15);
    }
  }
  siren() {
    this.tone(680, 0.36, 'sawtooth', 0.03, 300);
    this.tone(980, 0.36, 'sawtooth', 0.03, -300, 0.38);
    this.tone(680, 0.36, 'square', 0.012, 300, 0.38);
  }
  deny() {
    this.tone(170, 0.11, 'square', 0.07, -30);
    this.tone(130, 0.16, 'square', 0.07, -25, 0.1);
  }
}
