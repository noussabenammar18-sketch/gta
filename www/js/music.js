// موسيقى اللعبة: ألحان كاملة (طبل، باص، كوردات، لحن) تُولَّد وتُعزف مباشرة داخل التطبيق دون ملفات صوت
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

const TRACKS = {
  // موسيقى القائمة: هادئة وغامضة
  menu: {
    bpm: 84, vol: 0.55, delay: 0.42,
    chords: [[60, 63, 67], [56, 60, 63], [63, 67, 70], [58, 62, 65]],
    roots: [36, 32, 39, 34],
    bass: [[0, 0, 5], [8, 0, 4], [12, 7, 3]],
    kick: [0, 10], snare: [], hat: [2, 6, 10, 14], ohat: [],
    arp: [0, 2, 4, 2, 0, 2, 4, 3, 0, 2, 4, 2, 1, 3, 4, 2],
    lead: null, kv: 0.5, sv: 0
  },
  // موسيقى المدينة: إيقاع هادئ للقيادة والتجوال
  city: {
    bpm: 112, vol: 0.46, delay: 0.3,
    chords: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]],
    roots: [33, 29, 36, 31],
    bass: [[0, 0, 2], [3, 0, 1], [6, 12, 1], [8, 0, 2], [11, 7, 1], [12, 0, 1], [14, 12, 1]],
    kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12], ohat: [14],
    arp: null, kv: 0.8, sv: 1,
    lead: [
      [76, 0, 0, 74, 0, 72, 0, 0, 69, 0, 72, 0, 74, 0, 0, 0],
      [72, 0, 0, 69, 0, 72, 0, 0, 65, 0, 69, 0, 72, 0, 0, 0],
      [76, 0, 0, 79, 0, 76, 0, 0, 72, 0, 74, 0, 76, 0, 0, 0],
      [74, 0, 0, 71, 0, 74, 0, 0, 67, 0, 71, 0, 74, 0, 72, 69]
    ]
  },
  // موسيقى المطاردة: سريعة ومتوترة
  chase: {
    bpm: 150, vol: 0.5, delay: 0.22,
    chords: [[64, 67, 71], [60, 64, 67], [67, 71, 74], [62, 66, 69]],
    roots: [40, 36, 43, 38],
    bass: [[0, 0, 1], [2, 0, 1], [4, 12, 1], [6, 0, 1], [8, 0, 1], [10, 0, 1], [12, 7, 1], [14, 12, 1]],
    kick: [0, 3, 6, 8, 11, 14], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], ohat: [6, 14],
    arp: null, kv: 1, sv: 1.15,
    lead: [
      [76, 0, 79, 0, 83, 0, 79, 0, 76, 0, 79, 0, 83, 0, 86, 0],
      [84, 0, 79, 0, 72, 0, 76, 0, 79, 0, 76, 0, 72, 0, 76, 0],
      [79, 0, 83, 0, 86, 0, 83, 0, 79, 0, 83, 0, 86, 0, 91, 0],
      [86, 0, 81, 0, 78, 0, 74, 0, 78, 0, 81, 0, 86, 0, 81, 0]
    ]
  }
};

export class Music {
  constructor(sfx) {
    this.sfx = sfx;
    this.name = null;
    this.step = 0;
    this.nextT = 0;
    this.bus = null;
    this.busCtx = null;
    this.echo = null;
    this.delay = null;
    this.nbuf = null;
  }

  _ensure() {
    const c = this.sfx.ctx;
    if (!c) return null;
    if (this.bus && this.busCtx === c) return c;
    this.busCtx = c;
    this.bus = c.createGain();
    this.bus.gain.value = 0.45;
    this.bus.connect(this.sfx.master || c.destination);
    const d = c.createDelay(1);
    d.delayTime.value = 0.3;
    const fb = c.createGain();
    fb.gain.value = 0.32;
    this.echo = c.createGain();
    this.echo.gain.value = 0.4;
    this.echo.connect(d);
    d.connect(fb);
    fb.connect(d);
    d.connect(this.bus);
    this.delay = d;
    if (!this.nbuf) {
      const len = Math.floor(c.sampleRate * 0.5);
      const b = c.createBuffer(1, len, c.sampleRate);
      const a = b.getChannelData(0);
      for (let i = 0; i < len; i++) a[i] = Math.random() * 2 - 1;
      this.nbuf = b;
    }
    if (this.nextT < c.currentTime) this.nextT = c.currentTime + 0.08;
    return c;
  }

  tick(active, dead, wanted) {
    const c = this.sfx.ctx;
    if (!c || c.state !== 'running') return;
    if (this.sfx.muted) {
      if (this.bus) this.bus.gain.value = 0;
      return;
    }
    let want = 'menu';
    if (active && dead) want = null;
    else if (active) want = wanted > 0 ? 'chase' : 'city';
    if (want !== this.name) {
      this.name = want;
      this.step = 0;
      if (c) this.nextT = c.currentTime + 0.08;
    }
    if (!want) {
      if (this.bus) this.bus.gain.value = 0;
      return;
    }
    if (!this._ensure()) return;
    const tr = TRACKS[want];
    this.bus.gain.value = tr.vol;
    if (this.delay) this.delay.delayTime.value = tr.delay;
    const sd = 60 / tr.bpm / 4;
    if (this.nextT < c.currentTime - 0.15) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.28) {
      this._step(tr, sd, this.nextT);
      this.nextT += sd;
      this.step++;
    }
  }

  // ===== الآلات =====
  _tone(t, f, dur, type, vol, cut, attack, echo) {
    const c = this.busCtx;
    if (!c) return;
    try {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
      o.connect(g);
      if (cut) {
        const fl = c.createBiquadFilter();
        fl.type = 'lowpass';
        fl.frequency.setValueAtTime(cut, t);
        fl.frequency.exponentialRampToValueAtTime(Math.max(140, cut * 0.3), t + dur);
        g.disconnect();
        g.connect(fl);
        fl.connect(this.bus);
        if (echo) fl.connect(this.echo);
      } else {
        g.connect(this.bus);
        if (echo) g.connect(this.echo);
      }
      o.start(t);
      o.stop(t + dur + 0.05);
    } catch (e) {
      /* ignore */
    }
  }

  _noise(t, dur, vol, freq, type, q) {
    const c = this.busCtx;
    if (!c) return;
    try {
      const s = c.createBufferSource();
      s.buffer = this.nbuf;
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q || 0.8;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
      s.connect(f).connect(g).connect(this.bus);
      s.start(t, Math.random() * 0.3, dur + 0.02);
    } catch (e) {
      /* ignore */
    }
  }

  _kick(t, v) {
    const c = this.busCtx;
    if (!c) return;
    try {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
      g.gain.setValueAtTime(0.7 * v, t);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 0.26);
      o.connect(g).connect(this.bus);
      o.start(t);
      o.stop(t + 0.3);
    } catch (e) {
      /* ignore */
    }
    this._noise(t, 0.02, 0.14 * v, 2500, 'lowpass');
  }
  _snare(t, v) {
    this._noise(t, 0.16, 0.32 * v, 1700, 'highpass', 0.7);
    this._tone(t, 185, 0.1, 'triangle', 0.16 * v);
  }
  _hat(t, v, open) {
    this._noise(t, open ? 0.16 : 0.035, (open ? 0.1 : 0.085) * v, 7500, 'highpass', 0.9);
  }
  _pad(t, notes, dur, v) {
    for (const m of notes) {
      this._tone(t, hz(m), dur, 'triangle', 0.075 * v, 1500, dur * 0.25);
      this._tone(t, hz(m) * 1.004, dur, 'sawtooth', 0.026 * v, 900, dur * 0.3);
    }
  }
  _bass(t, m, dur, v) {
    this._tone(t, hz(m), dur, 'sawtooth', 0.2 * v, 420, 0.01);
    this._tone(t, hz(m), dur, 'square', 0.07 * v, 260, 0.01);
  }
  _lead(t, m, dur, v) {
    this._tone(t, hz(m), dur, 'square', 0.085 * v, 2600, 0.01, true);
    this._tone(t, hz(m) * 2, dur, 'triangle', 0.04 * v, 3600, 0.01, true);
  }

  _step(tr, sd, t) {
    const s = this.step % 16;
    const bar = Math.floor(this.step / 16);
    const bi = bar % tr.chords.length;
    const ch = tr.chords[bi];
    const root = tr.roots[bi];
    if (s === 0) this._pad(t, ch, 16 * sd, tr.kv);
    if (tr.kick.indexOf(s) >= 0) this._kick(t, tr.kv);
    if (tr.snare.indexOf(s) >= 0) this._snare(t, tr.sv);
    if (tr.ohat.indexOf(s) >= 0) this._hat(t, tr.kv, true);
    else if (tr.hat.indexOf(s) >= 0) this._hat(t, tr.kv, false);
    for (const b of tr.bass) if (b[0] === s) this._bass(t, root + b[1], b[2] * sd, tr.kv);
    if (tr.lead) {
      const rows = tr.lead;
      const m = rows[bar % rows.length][s];
      if (m) this._lead(t, m, sd * 1.7, tr.sv);
    } else if (tr.arp) {
      const o = tr.arp[s];
      if (o >= 0) {
        const m = ch[o % ch.length] + 12 * (o >= ch.length ? 1 : 0);
        this._tone(t, hz(m), sd * 1.2, 'triangle', 0.06 * tr.kv, 3000, 0.008, true);
      }
    }
  }
}
