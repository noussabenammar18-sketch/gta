// مهام اللعبة، المتجر، والأزرار السياقية (تُضاف إلى صنف Game)
import { BLOCK, GRID, WORLD, POI } from './world.js';
import { CAR_TYPES, HIDE_TIME, MISSIONS } from './game.js';

const TAU = Math.PI * 2;
const POI_KEYS = Object.keys(POI);
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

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
    if (idx < MISSIONS.length) return MISSIONS[idx];
    const n = idx - MISSIONS.length;
    const kind = ['kill', 'collect', 'deliverCar', 'goto', 'escape', 'heist'][n % 6];
    const at = () => ({ x: Math.floor(rand(1, GRID)) * BLOCK, y: Math.floor(rand(1, GRID)) * BLOCK });
    const reward = 600 + n * 120;
    if (kind === 'kill') { const a = at(); return { type: 'kill', title: 'تصفية عصابة #' + (n + 1), at: a, count: 4 + (n % 3), text: 'اقضِ على أفراد العصابة في المنطقة المعلَّمة.', reward }; }
    if (kind === 'collect') { const a = at(); return { type: 'collect', title: 'الحقائب #' + (n + 1), at: a, count: 3, text: 'اجمع الحقائب المعلَّمة في الشارع.', reward }; }
    if (kind === 'deliverCar') {
      const tgt = pick(POI_KEYS.filter((k) => k !== 'bank'));
      return { type: 'deliverCar', title: 'تهريب سيارة #' + (n + 1), carAt: at(), target: tgt, text: 'أوصل السيارة المعلَّمة إلى ' + POI[tgt].label + '.', reward };
    }
    if (kind === 'goto') { const tgt = pick(POI_KEYS); return { type: 'goto', title: 'زيارة ' + POI[tgt].label, target: tgt, text: 'توجّه إلى ' + POI[tgt].label + '.', reward }; }
    if (kind === 'escape') return { type: 'escape', title: 'اهرب!', wanted: 3, text: 'اهرب من الشرطة واختفِ عن أنظارهم.', reward };
    return { type: 'heist', title: 'سرقة البنك #' + (n + 1), text: 'اذهب إلى البنك ثم اهرب إلى المخبأ.', reward };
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
    const m = (this.mission = { def, idx: this.missionIdx, stage: 0, id: this.seq++, items: [], car: null, dest: null, pos: null });
    const p = this.player;
    if (def.type === 'goto') {
      m.pos = { x: POI[def.target].x, y: POI[def.target].y };
      m.text = def.text;
    } else if (def.type === 'deliverCar') {
      m.car = this.spawnMissionCar(def.carAt);
      m.pos = { x: m.car.x, y: m.car.y };
      m.dest = { x: POI[def.target].x, y: POI[def.target].y };
      m.text = def.text;
    } else if (def.type === 'collect') {
      for (let k = 0; k < def.count; k++) m.items.push(Object.assign(this.freeSpot(def.at.x, def.at.y, 70, 210, 16), { got: false }));
      m.text = def.text;
    } else if (def.type === 'kill') {
      for (let k = 0; k < def.count; k++) {
        const sp = this.freeSpot(def.at.x, def.at.y, 50, 200, 14);
        this.gangs.push({ x: sp.x, y: sp.y, ax: sp.x, ay: sp.y, hp: 40 + (this.missionIdx > 6 ? 15 : 0), shootCd: rand(0.6, 1.4), angle: 0, mid: m.id, leader: k === 0 });
      }
      m.text = def.text;
    } else if (def.type === 'heist') {
      m.stage = 0;
      m.pos = { x: POI.bank.x, y: POI.bank.y };
      m.dest = { x: POI.hideout.x, y: POI.hideout.y };
      m.text = 'اذهب إلى البنك.';
    } else {
      m.text = def.text;
      this.wantedTimer = 0;
      p.wanted = Math.max(p.wanted, def.wanted);
      this.wantedLock = 0;
      if (p.wanted > 0) { this.toast('🚨 الشرطة تطاردك!', 'bad'); this.sfx('alarm'); }
    }
    this.missionText = m.text;
    this.sfx('mission');
    this.toast('📋 مهمة جديدة: ' + def.title, 'mission');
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
    if (m.idx === MISSIONS.length - 1) this.delayed.push({ t: 2.2, msg: '🎉 أنهيت القصة! استمر في المهام اللانهائية', kind: 'mission' });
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
    const def = m.def;
    const ent = p.inCar || p;
    let text = m.text;
    if (def.type === 'goto') {
      if (Math.hypot(ent.x - m.pos.x, ent.y - m.pos.y) < 88) return this.completeMission();
    } else if (def.type === 'collect') {
      let got = 0;
      for (const it of m.items) {
        if (it.got) { got++; continue; }
        if (Math.hypot(ent.x - it.x, ent.y - it.y) < 55) {
          it.got = true;
          got++;
          this.sfx('pickup');
          this.text(it.x, it.y - 20, 'حقيبة ' + got + '/' + m.items.length, '#fde047');
        }
      }
      if (got >= m.items.length) return this.completeMission();
      text = def.text + ' (' + got + '/' + m.items.length + ')';
    } else if (def.type === 'kill') {
      let alive = 0;
      let ax = 0;
      let ay = 0;
      for (const g of this.gangs) if (g.mid === m.id) { alive++; ax += g.x; ay += g.y; }
      if (alive === 0) return this.completeMission();
      m.pos = { x: ax / alive, y: ay / alive };
      text = def.text + ' (بقي ' + alive + ')';
    } else if (def.type === 'deliverCar') {
      if (m.car.dead) {
        m.car = this.spawnMissionCar(def.carAt);
        this.toast('🚗 السيارة دُمّرت — أحضرنا بديلاً', 'info');
      }
      if (p.inCar === m.car) {
        m.pos = m.dest;
        if (Math.hypot(m.car.x - m.dest.x, m.car.y - m.dest.y) < 95) return this.completeMission();
        text = 'أوصل السيارة المعلَّمة إلى ' + POI[def.target].label + '.';
      } else {
        m.pos = { x: m.car.x, y: m.car.y };
        text = 'استقل السيارة المعلَّمة (' + Math.round(dist(ent, m.car) / 10) + ' م) ثم أوصلها إلى ' + POI[def.target].label + '.';
      }
    } else if (def.type === 'heist') {
      if (m.stage === 0) {
        m.pos = { x: POI.bank.x, y: POI.bank.y };
        if (Math.hypot(ent.x - m.pos.x, ent.y - m.pos.y) < 90) {
          m.stage = 1;
          m.pos = m.dest;
          m.text = '💰 أخذت المال! اهرب إلى المخبأ.';
          this.addWanted(3, true);
          this.toast('💰 أخذت المال! اهرب إلى المخبأ', 'mission');
          this.sfx('mission');
        }
        text = m.text;
      } else {
        m.pos = m.dest;
        if (Math.hypot(ent.x - m.dest.x, ent.y - m.dest.y) < 95) return this.completeMission();
        text = m.text;
      }
    } else if (def.type === 'escape') {
      if (p.wanted === 0) return this.completeMission();
      text = 'اهرب من الشرطة واختفِ عن أنظارهم (' + Math.max(0, Math.ceil(HIDE_TIME - this.wantedTimer)) + ' ث)';
    }
    this.missionText = text;
  }
};
