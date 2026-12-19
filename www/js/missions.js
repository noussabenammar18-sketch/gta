// مهام اللعبة، المتجر، والأزرار السياقية (تُضاف إلى صنف Game)
import { BLOCK, GRID, WORLD, POI } from './world.js';
import { CAR_TYPES, HIDE_TIME } from './game.js';

const TAU = Math.PI * 2;
const POI_KEYS = Object.keys(POI);
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// المهام: كل مهمة لها خطوات متعددة. أنواع الخطوات:
// goto (زيارة مكان، مع wanted اختياري)، collect (جمع حقائب)، kill (تصفية عصابة)،
// deliverCar (توصيل سيارة)، escape (الهروب من الشرطة)
const STORY = [
  { title: 'البداية', reward: 100, steps: [
    { t: 'goto', target: 'garage', text: 'توجّه إلى الكراج في الجهة الشرقية.' },
  ] },
  { title: 'سيارة الزبون', reward: 250, steps: [
    { t: 'deliverCar', carAt: { x: 2880, y: 2160 }, target: 'garage', text: 'استقل السيارة المعلَّمة وأوصلها إلى الكراج.' },
  ] },
  { title: 'الحقائب المفقودة', reward: 350, steps: [
    { t: 'collect', at: { x: 720, y: 1440 }, count: 4, text: 'اجمع الحقائب المعلَّمة في الشوارع.' },
    { t: 'goto', target: 'hideout', text: 'أوصل الحقائب إلى المخبأ.' },
  ] },
  { title: 'الحرب في الحي', reward: 550, steps: [
    { t: 'kill', at: { x: 3600, y: 3600 }, count: 4, text: 'اقضِ على أفراد العصابة في المنطقة المعلَّمة.' },
    { t: 'kill', at: { x: 1440, y: 2160 }, count: 4, text: 'اقضِ على باقي أفراد العصابة في الموقع الثاني.' },
  ] },
  { title: 'سرقة البنك', reward: 900, steps: [
    { t: 'goto', target: 'bank', wanted: 3, text: 'اذهب إلى البنك.' },
    { t: 'goto', target: 'port', text: 'انقل المال إلى الميناء.' },
    { t: 'goto', target: 'hideout', text: 'اخفِ المال في المخبأ.' },
    { t: 'escape', wanted: 3, text: 'اهرب من الشرطة واختفِ عن أنظارهم.' },
  ] },
  { title: 'ملاحقة ساخنة', reward: 700, steps: [
    { t: 'escape', wanted: 3, text: 'اهرب من الشرطة واختفِ عن أنظارهم.' },
  ] },
  { title: 'تصفية الحساب', reward: 850, steps: [
    { t: 'kill', at: { x: 2880, y: 3600 }, count: 5, text: 'اقضِ على زعيم العصابة وحراسه.' },
    { t: 'goto', target: 'mall', text: 'توجّه إلى المول لملاقاة الوسيط.' },
  ] },
  { title: 'تهريب سيارة', reward: 1000, steps: [
    { t: 'deliverCar', carAt: { x: 720, y: 720 }, target: 'port', text: 'أوصل السيارة المسروقة إلى الميناء.' },
  ] },
  { title: 'عملية الميناء', reward: 1300, steps: [
    { t: 'goto', target: 'port', text: 'اذهب إلى الميناء.' },
    { t: 'kill', at: { x: 5040, y: 5040 }, count: 6, text: 'اقضِ على أفراد العصابة في الميناء.' },
    { t: 'collect', at: { x: 4320, y: 4320 }, count: 3, text: 'اجمع الشحنة المعلَّمة.' },
    { t: 'goto', target: 'garage', text: 'أوصل الشحنة إلى الكراج.' },
  ] },
  { title: 'حرب المول', reward: 1400, steps: [
    { t: 'goto', target: 'mall', wanted: 3, text: 'اذهب إلى المول.' },
    { t: 'collect', at: { x: 1440, y: 4320 }, count: 4, text: 'اجمع الحقائب من المول.' },
    { t: 'escape', wanted: 3, text: 'اهرب من الشرطة واختفِ عن أنظارهم.' },
  ] },
  { title: 'قلعة الاستاد', reward: 1700, steps: [
    { t: 'kill', at: { x: 3600, y: 1440 }, count: 5, text: 'اقضِ على الحراس حول الاستاد.' },
    { t: 'deliverCar', carAt: { x: 3600, y: 1440 }, target: 'gun', text: 'أوصل سيارة العصابة إلى متجر الأسلحة.' },
  ] },
  { title: 'النهاية', reward: 2500, steps: [
    { t: 'goto', target: 'bank', wanted: 4, text: 'اقتحم البنك.' },
    { t: 'kill', at: { x: 2880, y: 2880 }, count: 6, text: 'اقضِ على حراس البنك.' },
    { t: 'goto', target: 'hideout', text: 'اهرب بالمال إلى المخبأ.' },
    { t: 'escape', wanted: 4, text: 'اهرب من الشرطة واختفِ عن أنظارهم.' },
  ] },
];
const STORY_LEN = STORY.length;

export const missionMethods = {
  // ===== المتجر والأزرار =====
  getAction() {
    return this.actionState;
  },
  getShop() {
    const p = this.player;
    return { near: this.shopNear && !p.inCar && !p.dead, smgOwned: p.smgOwned, money: p.money };
  },
  buy(item) {
    const p = this.player;
    if (p.dead) return;
    if (item === 'smg' && p.smgOwned) {
      this.toast('عندك الرشاش بالفعل', 'info');
      this.sfx('deny');
      return;
    }
    const cost = item === 'smg' ? 250 : 50;
    if (p.money < cost) {
      this.toast('💵 تحتاج $' + cost, 'bad');
      this.sfx('deny');
      return;
    }
    p.money -= cost;
    if (item === 'smg') {
      p.smgOwned = true;
      p.weapon = 'smg';
      p.ammoSmg += 160;
      this.toast('🔫 اشتريت الرشاش! +160 طلقة', 'ok');
    } else {
      p.hp = 100;
      p.ammoPistol += 40;
      if (p.smgOwned) p.ammoSmg += 60;
      this.toast('❤️ صحة كاملة + ذخيرة', 'ok');
    }
    this.sfx('pickup');
    if (this.hooks.onSave) this.hooks.onSave();
  },

  // ===== المهام =====
  missionDef(idx) {
    if (idx < STORY_LEN) return STORY[idx];
    const n = idx - STORY_LEN;
    const at = () => ({ x: Math.floor(rand(1, GRID)) * BLOCK, y: Math.floor(rand(1, GRID)) * BLOCK });
    const poi = () => pick(POI_KEYS.filter((k) => k !== 'bank'));
    const reward = 800 + n * 140;
    const kind = n % 6;
    if (kind === 0) {
      return { title: 'تصفية عصابة #' + (n + 1), reward, steps: [
        { t: 'kill', at: at(), count: 4 + (n % 2), text: 'اقضِ على أفراد العصابة في المنطقة المعلَّمة.' },
        { t: 'kill', at: at(), count: 4 + (n % 2), text: 'اقضِ على أفراد العصابة في الموقع الثاني.' },
      ] };
    }
    if (kind === 1) {
      const tgt = poi();
      return { title: 'شحنة مشبوهة #' + (n + 1), reward, steps: [
        { t: 'collect', at: at(), count: 4, text: 'اجمع الحقائب المعلَّمة في الشارع.' },
        { t: 'goto', target: tgt, text: 'أوصل الحقائب إلى ' + POI[tgt].label + '.' },
      ] };
    }
    if (kind === 2) {
      const tgt = poi();
      return { title: 'تهريب محترف #' + (n + 1), reward, steps: [
        { t: 'deliverCar', carAt: at(), target: tgt, text: 'أوصل السيارة المعلَّمة إلى ' + POI[tgt].label + '.' },
        { t: 'kill', at: { x: POI[tgt].x, y: POI[tgt].y }, count: 3, text: 'اقضِ على من كان ينتظر الشحنة.' },
      ] };
    }
    if (kind === 3) {
      const tgt = poi();
      return { title: 'سرقة كبرى #' + (n + 1), reward: reward + 200, steps: [
        { t: 'goto', target: 'bank', wanted: 3, text: 'اذهب إلى البنك.' },
        { t: 'goto', target: tgt, text: 'انقل المال إلى ' + POI[tgt].label + '.' },
        { t: 'escape', wanted: 3, text: 'اهرب من الشرطة واختفِ عن أنظارهم.' },
      ] };
    }
    if (kind === 4) {
      const tgt = poi();
      return { title: 'حرب شوارع #' + (n + 1), reward: reward + 100, steps: [
        { t: 'goto', target: tgt, text: 'توجّه إلى ' + POI[tgt].label + '.' },
        { t: 'kill', at: at(), count: 5, text: 'اقضِ على أفراد العصابة في المنطقة المعلَّمة.' },
        { t: 'kill', at: at(), count: 5, text: 'اقضِ على أفراد العصابة في الموقع الثاني.' },
      ] };
    }
    return { title: 'هروب بالشحنة #' + (n + 1), reward: reward + 150, steps: [
      { t: 'collect', at: at(), count: 3, text: 'اجمع الحقائب المعلَّمة في الشارع.' },
      { t: 'escape', wanted: 4, text: 'اهرب من الشرطة واختفِ عن أنظارهم.' },
    ] };
  },

  freeSpot(cx, cy, minR, maxR, r) {
    let x = cx, y = cy;
    for (let t = 0; t < 25; t++) {
      const a = rand(0, TAU);
      const dd = rand(minR, maxR);
      x = clamp(cx + Math.cos(a) * dd, 40, WORLD - 40);
      y = clamp(cy + Math.sin(a) * dd, 40, WORLD - 40);
      if (!this.isBlocked(x, y, r)) return { x, y };
    }
    return { x, y };
  },

  spawnMissionCar(at) {
    const T = CAR_TYPES.sport;
    const car = {
      type: 'sport', color: '#22d3ee', x: at.x, y: at.y, angle: 0, speed: 0, hp: 130, maxHp: 130, driver: null,
      l: T.l, w: T.w, dead: false, handbrake: true, axis: 'h', dir: 1, road: 0, lastK: 0, targetX: 0, targetY: 0, stuck: 0, rev: 0, shootCd: 0, mission: true,
    };
    this.cars.push(car);
    return car;
  },

  setupMission() {
    const def = this.missionDef(this.missionIdx);
    const m = (this.mission = { def, idx: this.missionIdx, stepIdx: -1, step: null, items: [], car: null, dest: null, pos: null, text: '', sid: '', tag: '' });
    this.startStep(m, 0);
    this.sfx('mission');
    this.toast('📋 مهمة جديدة: ' + def.title, 'mission');
  },

  // بدء خطوة من خطوات المهمة
  startStep(m, k) {
    const p = this.player;
    const st = (m.step = m.def.steps[k]);
    const N = m.def.steps.length;
    m.stepIdx = k;
    m.items = [];
    m.car = null;
    m.dest = null;
    m.pos = null;
    m.text = st.text;
    m.sid = m.idx + ':' + k + ':' + (this.seq = (this.seq || 1) + 1);
    m.tag = N > 1 ? ' (مرحلة ' + (k + 1) + '/' + N + ')' : '';
    if (st.t === 'goto') {
      m.pos = { x: POI[st.target].x, y: POI[st.target].y };
      m.dest = m.pos;
    } else if (st.t === 'deliverCar') {
      m.car = this.spawnMissionCar(st.carAt);
      m.pos = { x: m.car.x, y: m.car.y };
      m.dest = { x: POI[st.target].x, y: POI[st.target].y };
    } else if (st.t === 'collect') {
      for (let i = 0; i < st.count; i++) m.items.push(Object.assign(this.freeSpot(st.at.x, st.at.y, 80, 260, 16), { got: false }));
    } else if (st.t === 'kill') {
      const bonus = this.missionIdx > 6 ? 15 : 0;
      for (let i = 0; i < st.count; i++) {
        const sp = this.freeSpot(st.at.x, st.at.y, 60, 240, 14);
        this.gangs.push({ x: sp.x, y: sp.y, ax: sp.x, ay: sp.y, hp: 40 + bonus, shootCd: rand(0.6, 1.4), angle: 0, mid: m.sid, leader: i === 0 });
      }
    } else if (st.t === 'escape') {
      this.wantedTimer = 0;
      this.wantedLock = 0;
      p.wanted = Math.max(p.wanted, st.wanted || 3);
      if (p.wanted > 0) { this.toast('🚨 الشرطة تطاردك!', 'bad'); this.sfx('alarm'); }
    }
    if (k > 0) {
      this.toast('➡️ المرحلة ' + (k + 1) + ' من ' + N, 'mission');
      this.sfx('mission');
    }
    this.missionText = m.text + m.tag;
  },

  completeMission() {
    const m = this.mission;
    const p = this.player;
    p.money += m.def.reward;
    this.text(p.x, p.y - 44, '+$' + m.def.reward, '#4ade80');
    this.toast('✅ المهمة أُنجزت! +$' + m.def.reward, 'ok');
    this.sfx('win');
    if (m.car) m.car.mission = false;
    this.mission = null;
    this.missionIdx++;
    this.missionCd = 3.5;
    if (m.idx === STORY_LEN - 1) this.delayed.push({ t: 2.2, msg: '🎉 أنهيت القصة! استمر في المهام اللانهائية', kind: 'mission' });
    if (this.hooks.onSave) this.hooks.onSave();
  },

  updateMission(dt) {
    const p = this.player;
    if (!this.mission) {
      this.missionCd -= dt;
      this.missionText = 'المهمة التالية بعد قليل...';
      if (this.missionCd <= 0) this.setupMission();
      return;
    }
    const m = this.mission;
    const st = m.step;
    if (!st) return;
    const ent = p.inCar || p;
    const N = m.def.steps.length;
    let text = m.text + m.tag;
    let done = false;
    if (st.t === 'goto') {
      if (Math.hypot(ent.x - m.pos.x, ent.y - m.pos.y) < 92) done = true;
    } else if (st.t === 'collect') {
      let got = 0;
      for (const it of m.items) {
        if (it.got) { got++; continue; }
        if (Math.hypot(ent.x - it.x, ent.y - it.y) < 58) {
          it.got = true;
          got++;
          this.sfx('pickup');
          this.text(it.x, it.y - 20, 'حقيبة ' + got + '/' + m.items.length, '#fde047');
        }
      }
      if (got >= m.items.length) done = true;
      else text += ' (' + got + '/' + m.items.length + ')';
    } else if (st.t === 'kill') {
      let alive = 0;
      let ax = 0;
      let ay = 0;
      for (const g of this.gangs) if (g.mid === m.sid) { alive++; ax += g.x; ay += g.y; }
      if (alive === 0) done = true;
      else {
        m.pos = { x: ax / alive, y: ay / alive };
        text += ' (بقي ' + alive + ')';
      }
    } else if (st.t === 'deliverCar') {
      if (m.car.dead) {
        m.car = this.spawnMissionCar(st.carAt);
        this.toast('🚗 السيارة دُمّرت — أحضرنا بديلاً', 'info');
      }
      if (p.inCar === m.car) {
        m.pos = m.dest;
        if (Math.hypot(m.car.x - m.dest.x, m.car.y - m.dest.y) < 98) done = true;
      } else {
        m.pos = { x: m.car.x, y: m.car.y };
        text = 'استقل السيارة المعلَّمة (' + Math.round(dist(ent, m.car) / 10) + ' م) ثم أوصلها إلى ' + POI[st.target].label + '.' + m.tag;
      }
    } else if (st.t === 'escape') {
      if (p.wanted === 0) done = true;
      else text += ' (' + Math.max(0, Math.ceil(HIDE_TIME - this.wantedTimer)) + ' ث)';
    }
    if (done) {
      const cx = Math.round(ent.x);
      const cy = Math.round(ent.y);
      if (st.t === 'goto' && st.wanted) {
        this.addWanted(st.wanted, true);
        this.toast('🚨 الشرطة تطاردك!', 'bad');
        this.sfx('alarm');
      }
      this.sfx('pickup');
      this.text(cx, cy - 40, '✓ المرحلة ' + (m.stepIdx + 1) + '/' + N, '#4ade80');
      if (m.stepIdx + 1 >= N) return this.completeMission();
      this.startStep(m, m.stepIdx + 1);
      return;
    }
    this.missionText = text;
  }
};
