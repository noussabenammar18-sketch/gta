// GTA: منطق اللعبة الكامل (لاعب، سيارات، شرطة، عصابات، مهام)
import { BLOCK, ROAD, HALF, GRID, WORLD, POI, makeCity, circleRect } from './world.js';
import { renderGame, drawMinimap } from './render.js';
import { missionMethods } from './missions.js';

const TAU = Math.PI * 2;
const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const norm = (a) => {
  while (a > PI) a -= TAU;
  while (a < -PI) a += TAU;
  return a;
};
const rr = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

export const CAR_TYPES = {
  sedan: { w: 34, l: 70, max: 405, acc: 285, turn: 2.9, hp: 100, colors: ['#e11d48', '#2563eb', '#f59e0b', '#10b981', '#e2e8f0', '#64748b', '#7c3aed'] },
  sport: { w: 34, l: 74, max: 505, acc: 365, turn: 3.15, hp: 90, colors: ['#22d3ee', '#f43f5e', '#facc15', '#a3e635'] },
  taxi: { w: 35, l: 72, max: 415, acc: 295, turn: 2.9, hp: 100, colors: ['#fbbf24'] },
  truck: { w: 40, l: 92, max: 300, acc: 205, turn: 2.2, hp: 175, colors: ['#94a3b8', '#b45309', '#1d4ed8'] },
  police: { w: 35, l: 74, max: 400, acc: 345, turn: 3.15, hp: 130, colors: ['#1e3a8a'] },
};
export const PED_COLORS = ['#f472b6', '#fb923c', '#a78bfa', '#34d399', '#60a5fa', '#f87171', '#facc15', '#e2e8f0', '#2dd4bf'];
const SKINS = ['#fcd9b6', '#e8b48c', '#c68a5e', '#8d5a3b'];
const POI_KEYS = Object.keys(POI);
export const HIDE_TIME = 15; // ثواني الاختفاء عن الشرطة

export const MISSIONS = [
  { type: 'goto', title: 'البداية', target: 'garage', text: 'توجّه إلى الكراج في الجهة الشرقية.', reward: 100 },
  { type: 'deliverCar', title: 'سيارة الزبون', carAt: { x: 2880, y: 2160 }, target: 'garage', text: 'استقل السيارة المعلَّمة وأوصلها إلى الكراج.', reward: 250 },
  { type: 'collect', title: 'الحقائب المفقودة', at: { x: 720, y: 1440 }, count: 3, text: 'اجمع الحقائب المعلَّمة في الشارع.', reward: 300 },
  { type: 'kill', title: 'الحرب في الحي', at: { x: 3600, y: 3600 }, count: 4, text: 'اقضِ على أفراد العصابة في المنطقة المعلَّمة.', reward: 450 },
  { type: 'heist', title: 'سرقة البنك', text: 'اذهب إلى البنك.', reward: 800 },
  { type: 'escape', title: 'ملاحقة ساخنة', wanted: 3, text: 'اهرب من الشرطة واختفِ عن أنظارهم.', reward: 600 },
  { type: 'kill', title: 'تصفية الحساب', at: { x: 2160, y: 3600 }, count: 5, text: 'اقضِ على زعيم العصابة وحراسه.', reward: 700 },
  { type: 'deliverCar', title: 'تهريب سيارة', carAt: { x: 720, y: 720 }, target: 'hideout', text: 'أوصل السيارة المسروقة إلى المخبأ.', reward: 900 },
];

export class Game {
  constructor(hooks) {
    this.hooks = hooks || {};
    this.input = { jx: 0, jy: 0, keys: new Set() };
    this.city = makeCity();
    this.zones = [];
    this.newGame(null);
  }

  newGame(save) {
    this.time = 0;
    this.seq = 1;
    this.dt = 0.016;
    this.zoom = null;
    this.cam = { x: 720, y: 800, shake: 0 };
    this.player = {
      x: 720, y: 800, angle: -PI / 2, hp: 100, armor: 0,
      money: save && save.money ? save.money : 0,
      wanted: 0, inCar: null,
      weapon: save && save.smgOwned && save.weapon === 'smg' ? 'smg' : 'pistol',
      smgOwned: !!(save && save.smgOwned),
      ammoPistol: save && save.ammoPistol != null ? save.ammoPistol : 40,
      ammoSmg: save && save.ammoSmg != null ? save.ammoSmg : 0,
      fireCd: 0, invuln: 2.5, dead: false, deadTimer: 0, shootFlash: 0, hpFlash: 0, recentShots: 0,
    };
    this.missionIdx = save && save.missionIdx ? save.missionIdx : 0;
    this.mission = null;
    this.missionText = '';
    this.missionCd = 1.6;
    this.cars = [];
    this.peds = [];
    this.cops = [];
    this.gangs = [];
    this.bullets = [];
    this.parts = [];
    this.texts = [];
    this.pickups = [];
    this.delayed = [];
    this.wantedTimer = 0;
    this.wantedLock = 0;
    this.spawnT = 0;
    this.sirenT = 0;
    this.maintT = 0;
    this.crashSfxT = -9;
    this.noAmmoToastT = -9;
    this.lowHpWarned = false;
    this.shopNear = false;
    this.actionState = { type: 'none', icon: '✋', text: '' };
    this.fire = false;
    this.sprint = false;
    this.mx = 0;
    this.my = 0;
    this.initWorld();
  }

  getSave() {
    const p = this.player;
    return {
      money: p.money,
      missionIdx: this.missionIdx,
      smgOwned: p.smgOwned,
      weapon: p.weapon,
      ammoPistol: p.ammoPistol,
      ammoSmg: p.ammoSmg,
    };
  }

  toast(msg, kind) {
    if (this.hooks.toast) this.hooks.toast(msg, kind || 'info');
  }
  sfx(name, ...args) {
    if (this.hooks.sfx && this.hooks.sfx[name]) this.hooks.sfx[name](...args);
  }

  initWorld() {
    for (let k = 0; k < 14; k++) {
      const pos = this.randomRoadPos(0);
      this.cars.push(this.makeCar(pos, pick(['sedan', 'sedan', 'sport', 'taxi', 'truck']), null));
    }
    for (let k = 0; k < 9; k++) this.spawnTraffic(true);
    this.peds = [];
    for (let k = 0; k < 32; k++) this.spawnPedAt();
    const plan = [['cash', 10], ['ammo', 6], ['health', 6], ['armor', 3]];
    for (const [type, n] of plan) {
      for (let k = 0; k < n; k++) {
        const pos = this.randomRoadPos(0);
        this.pickups.push({
          x: pos.x, y: pos.y, type, respawn: 0,
          amount: type === 'cash' ? Math.round(rand(2, 8)) * 10 : type === 'ammo' ? 30 : type === 'health' ? 35 : 50,
        });
      }
    }
  }

  // نقطة على حافة طريق (موقف سيارات / رصيف جانبي)
  randomRoadPos(minFromPlayer) {
    const p = this.player;
    for (let t = 0; t < 40; t++) {
      const axis = Math.random() < 0.5 ? 'h' : 'v';
      const dir = pick([-1, 1]);
      const k = Math.floor(rand(0, GRID + 1));
      const along = rand(70, WORLD - 70);
      const off = dir * 46;
      const x = axis === 'h' ? along : k * BLOCK + off;
      const y = axis === 'h' ? k * BLOCK + off : along;
      if (minFromPlayer && Math.hypot(x - p.x, y - p.y) < minFromPlayer) continue;
      if (this.isBlocked(x, y, 26)) continue;
      const angle = axis === 'h' ? (dir > 0 ? 0 : PI) : (dir > 0 ? PI / 2 : -PI / 2);
      return { x, y, angle, axis, dir };
    }
    return { x: 720, y: 900, angle: 0, axis: 'h', dir: 1 };
  }

  makeCar(pos, type, driver) {
    const T = CAR_TYPES[type];
    return {
      type, color: pick(T.colors), x: pos.x, y: pos.y, angle: pos.angle || 0, speed: 0,
      hp: T.hp, maxHp: T.hp, driver, l: T.l, w: T.w, dead: false, handbrake: false,
      axis: pos.axis || 'h', dir: pos.dir || 1, road: 0, lastK: 0, targetX: 0, targetY: 0,
      stuck: 0, rev: 0, shootCd: 0,
    };
  }

  isBlocked(x, y, r) {
    if (x < 10 + r || y < 10 + r || x > WORLD - 10 - r || y > WORLD - 10 - r) return true;
    for (const s of this.city.solids) {
      if (x < s.x - r || x > s.x + s.w + r || y < s.y - r || y > s.y + s.h + r) continue;
      if (circleRect(x, y, r, s)) return true;
    }
    return false;
  }

  // نقطة على رصيف أحد الأحياء، مع اشتراط المسافة من نقطة مرجعية
  sidewalkPoint(nx, ny, minD, maxD) {
    for (let t = 0; t < 16; t++) {
      const i = Math.floor(rand(0, GRID));
      const j = Math.floor(rand(0, GRID));
      const x0 = i * BLOCK + HALF + 13;
      const y0 = j * BLOCK + HALF + 13;
      const w = BLOCK - ROAD - 26;
      const side = Math.floor(rand(0, 4));
      let x, y;
      if (side === 0) { x = x0 + rand(0, w); y = y0; }
      else if (side === 1) { x = x0 + rand(0, w); y = y0 + w; }
      else if (side === 2) { x = x0; y = y0 + rand(0, w); }
      else { x = x0 + w; y = y0 + rand(0, w); }
      if (nx !== undefined) {
        const d = Math.hypot(x - nx, y - ny);
        if (d < minD || d > maxD) continue;
      }
      return { x, y };
    }
    return null;
  }

  spawnTraffic(initial) {
    const p = this.player;
    for (let t = 0; t < 30; t++) {
      const axis = Math.random() < 0.5 ? 'h' : 'v';
      const dir = pick([-1, 1]);
      const k = Math.floor(rand(0, GRID + 1));
      const along = rand(90, WORLD - 90);
      const road = k * BLOCK;
      const x = axis === 'h' ? along : road + (dir > 0 ? -42 : 42);
      const y = axis === 'h' ? road + (dir > 0 ? 42 : -42) : along;
      const d = Math.hypot(x - p.x, y - p.y);
      if (initial ? d < 700 : d < 900 || d > 1900) continue;
      const type = pick(['sedan', 'sedan', 'sedan', 'taxi', 'sport', 'truck']);
      const T = CAR_TYPES[type];
      this.cars.push({
        type, color: pick(T.colors), x, y,
        angle: axis === 'h' ? (dir > 0 ? 0 : PI) : (dir > 0 ? PI / 2 : -PI / 2),
        speed: rand(80, 140), hp: T.hp, maxHp: T.hp, driver: 'traffic', l: T.l, w: T.w, dead: false, handbrake: false,
        axis, dir, road, lastK: Math.round(along / BLOCK), targetX: 0, targetY: 0, stuck: 0, rev: 0, shootCd: 0,
      });
      return true;
    }
    return false;
  }

  spawnPedAt() {
    const p = this.player;
    const pos = this.sidewalkPoint(p.x, p.y, 620, 1400) || this.sidewalkPoint();
    const tgt = this.sidewalkPoint(pos.x, pos.y, 100, 420) || pos;
    this.peds.push({ x: pos.x, y: pos.y, tx: tgt.x, ty: tgt.y, state: 'walk', timer: 0, color: pick(PED_COLORS), skin: pick(SKINS), speed: rand(48, 78), down: 0, fx: 0, fy: 0, ang: rand(0, TAU) });
  }

  // ===== الجرائم والصحة =====
  addWanted(n, force) {
    const p = this.player;
    if (p.dead) return;
    if (!force && this.wantedLock > 0) return;
    const before = p.wanted;
    p.wanted = clamp(p.wanted + n, 0, 5);
    this.wantedTimer = 0;
    this.wantedLock = 1.1;
    if (before === 0 && p.wanted > 0) {
      this.toast('🚨 الشرطة تطاردك!', 'bad');
      this.sfx('alarm');
    }
  }

  damagePlayer(d, force) {
    const p = this.player;
    if (p.dead || (!force && p.invuln > 0)) return;
    if (p.armor > 0) {
      const a = Math.min(p.armor, d);
      p.armor -= a;
      d -= a;
    }
    if (d > 0) {
      p.hp -= d;
      p.hpFlash = 0.3;
      this.sfx('hurt');
    }
    this.cam.shake = Math.min(16, this.cam.shake + 4);
    if (p.hp <= 0) return this.wasted();
    if (p.hp < 32 && !this.lowHpWarned) {
      this.lowHpWarned = true;
      this.toast('⚠️ صحتك منخفضة! اشترِ عتاداً من المتجر', 'bad');
    }
    if (p.hp > 45) this.lowHpWarned = false;
  }

  wasted() {
    const p = this.player;
    if (p.dead) return;
    p.dead = true;
    p.hp = 0;
    p.deadTimer = 2.8;
    if (p.inCar) {
      p.inCar.driver = null;
      p.inCar.speed = 0;
      p.inCar = null;
    }
    this.boom(p.x, p.y, 0.5);
    this.sfx('explode');
    if (this.hooks.onWasted) this.hooks.onWasted();
  }

  respawn() {
    const p = this.player;
    const h = POI.hospital;
    p.dead = false;
    p.hp = 100;
    p.armor = 0;
    p.invuln = 3;
    p.money = Math.floor(p.money * 0.9);
    p.wanted = 0;
    p.deadTimer = 0;
    p.x = h.x + 40;
    p.y = h.y + 40;
    p.angle = 0;
    p.inCar = null;
    this.wantedTimer = 0;
    this.cops.length = 0;
    for (const c of this.cars) {
      if (c.driver === 'police') {
        c.driver = null;
        c.speed = 0;
      }
    }
    this.lowHpWarned = false;
    if (this.hooks.onRespawn) this.hooks.onRespawn();
  }

  respawnNow() {
    if (this.player.dead) this.respawn();
  }

  // ===== الخطوة الرئيسية =====
  step(dt) {
    this.dt = dt;
    this.time += dt;
    this.wantedLock = Math.max(0, this.wantedLock - dt);
    this.cam.shake *= Math.pow(0.02, dt);
    if (this.cam.shake < 0.05) this.cam.shake = 0;
    for (let i = this.delayed.length - 1; i >= 0; i--) {
      const d = this.delayed[i];
      d.t -= dt;
      if (d.t <= 0) {
        this.toast(d.msg, d.kind);
        this.delayed.splice(i, 1);
      }
    }
    const p = this.player;
    this.fire = !!(this.input.fire || this.input.kfire);
    this.sprint = !!(this.input.sprint || this.input.ksprint);
    if (p.dead) {
      p.deadTimer -= dt;
      this.updateBullets(dt);
      this.updateParticles(dt);
      this.updateCamera(dt);
      if (p.deadTimer <= 0) this.respawn();
      return;
    }
    this.updatePlayer(dt);
    this.updateTraffic(dt);
    this.updatePolice(dt);
    this.updateGangs(dt);
    this.updatePeds(dt);
    this.updateCollisions(dt);
    this.updateBullets(dt);
    this.updatePickups(dt);
    this.updateMission(dt);
    this.updateParticles(dt);
    this.maintain(dt);
    this.cars = this.cars.filter((c) => !c.dead);
    this.updateCamera(dt);
  }

  updateCamera(dt) {
    const p = this.player;
    const t = p.inCar || p;
    this.cam.x += (t.x - this.cam.x) * Math.min(1, dt * 7);
    this.cam.y += (t.y - this.cam.y) * Math.min(1, dt * 7);
    // لا تُظهر ما وراء حدود المدينة
    const z = this.zoom || 1;
    const hw = (this.vw || 800) / 2 / z;
    const hh = (this.vh || 600) / 2 / z;
    const cx = Math.min(WORLD / 2, hw);
    const cy = Math.min(WORLD / 2, hh);
    this.cam.x = clamp(this.cam.x, cx, Math.max(cx, WORLD - hw));
    this.cam.y = clamp(this.cam.y, cy, Math.max(cy, WORLD - hh));
  }

  // ===== اللاعب =====
  updatePlayer(dt) {
    const p = this.player;
    p.fireCd -= dt;
    p.invuln -= dt;
    p.shootFlash -= dt;
    p.hpFlash -= dt;
    p.recentShots -= dt;
    const inp = this.input;
    let mx = inp.jx;
    let my = inp.jy;
    const ks = inp.keys;
    if (ks.has('left')) mx -= 1;
    if (ks.has('right')) mx += 1;
    if (ks.has('up')) my -= 1;
    if (ks.has('down')) my += 1;
    const m = Math.hypot(mx, my);
    if (m > 1) {
      mx /= m;
      my /= m;
    }
    this.mx = mx;
    this.my = my;

    if (p.inCar) {
      const c = p.inCar;
      if (c.dead) {
        p.inCar = null;
        return;
      }
      c.handbrake = !!this.fire;
      this.stepCar(c, clamp(-my, -1, 1), clamp(mx, -1, 1), dt);
      p.x = c.x;
      p.y = c.y;
      p.angle = c.angle;
      if (Math.abs(c.speed) > 90) {
        for (const e of this.cops) if (e.hp > 0 && Math.hypot(c.x - e.x, c.y - e.y) < 40) { e.hp = 0; this.sparks(e.x, e.y, 6); c.speed *= 0.9; }
        for (const e of this.gangs) if (e.hp > 0 && Math.hypot(c.x - e.x, c.y - e.y) < 40) { e.hp = 0; this.sparks(e.x, e.y, 6); c.speed *= 0.9; }
      }
      if (c.hp < c.maxHp * 0.4 && Math.random() < dt * 16) {
        this.parts.push({ x: c.x + rand(-8, 8), y: c.y + rand(-8, 8), vx: rand(-15, 15), vy: -35, life: 0.7, max: 0.7, size: rand(5, 9), color: Math.random() < 0.3 ? '#f97316' : '#6b7280' });
      }
    } else {
      const sp = this.sprint ? 300 : 195;
      if (m > 0.08) {
        p.x += mx * sp * dt;
        p.y += my * sp * dt;
        p.angle += norm(Math.atan2(my, mx) - p.angle) * Math.min(1, dt * 18);
      }
      for (const s of this.city.solids) {
        if (p.x < s.x - 14 || p.x > s.x + s.w + 14 || p.y < s.y - 14 || p.y > s.y + s.h + 14) continue;
        const h = circleRect(p.x, p.y, 12, s);
        if (h) { p.x += h.nx * h.depth; p.y += h.ny * h.depth; }
      }
      p.x = clamp(p.x, 16, WORLD - 16);
      p.y = clamp(p.y, 16, WORLD - 16);
      for (const c of this.cars) {
        if (c.dead) continue;
        const rad = c.w * 0.62 + 12;
        const d = dist(p, c);
        if (d < rad) {
          const nx = (p.x - c.x) / (d || 1);
          const ny = (p.y - c.y) / (d || 1);
          p.x = c.x + nx * rad;
          p.y = c.y + ny * rad;
          if (Math.abs(c.speed) > 120) this.damagePlayer(14);
        }
      }
      if (this.fire) this.shoot();
    }

    const nearShop = !p.inCar && Math.hypot(p.x - POI.gun.x, p.y - POI.gun.y) < 105;
    this.shopNear = nearShop;
    let act = { type: 'none', icon: '✋', text: '' };
    if (p.inCar) act = { type: 'exit', icon: '🚪', text: '' };
    else {
      let bd = 100;
      for (const c of this.cars) {
        if (c.dead) continue;
        const d = dist(p, c);
        if (d < bd) { bd = d; act = { type: 'enter', icon: '🚗', text: '🚗 اضغط للاستقلال' }; }
      }
    }
    this.actionState = act;
  }

  stepCar(c, throttle, steer, dt) {
    const T = CAR_TYPES[c.type];
    const max = T.max * (c.hp < T.hp * 0.35 ? 0.82 : 1);
    if (throttle > 0.05) c.speed += T.acc * throttle * dt;
    else if (throttle < -0.05) c.speed += T.acc * 1.2 * throttle * dt;
    else c.speed *= Math.pow(0.12, dt);
    if (c.handbrake) c.speed *= Math.pow(0.015, dt);
    c.speed = clamp(c.speed, -max * 0.42, max);
    const grip = clamp(Math.abs(c.speed) / 95, 0, 1) * (c.speed < 0 ? -1 : 1);
    c.angle += steer * T.turn * grip * dt;
    c.x += Math.cos(c.angle) * c.speed * dt;
    c.y += Math.sin(c.angle) * c.speed * dt;
    let hit = null;
    for (const off of [T.l * 0.27, -T.l * 0.27]) {
      const cx = c.x + Math.cos(c.angle) * off;
      const cy = c.y + Math.sin(c.angle) * off;
      const r = T.w * 0.56;
      for (const s of this.city.solids) {
        if (cx < s.x - r || cx > s.x + s.w + r || cy < s.y - r || cy > s.y + s.h + r) continue;
        const h = circleRect(cx, cy, r, s);
        if (h) { c.x += h.nx * h.depth; c.y += h.ny * h.depth; hit = h; }
      }
    }
    if (c.x < 30) { c.x = 30; hit = { nx: 1, ny: 0 }; }
    if (c.x > WORLD - 30) { c.x = WORLD - 30; hit = { nx: -1, ny: 0 }; }
    if (c.y < 30) { c.y = 30; hit = { nx: 0, ny: 1 }; }
    if (c.y > WORLD - 30) { c.y = WORLD - 30; hit = { nx: 0, ny: -1 }; }
    if (hit) {
      const impact = Math.abs(c.speed);
      if (impact > 125) {
        c.hp -= (impact - 125) * 0.07;
        this.sparks(c.x + Math.cos(c.angle) * T.l * 0.4, c.y + Math.sin(c.angle) * T.l * 0.4, 6);
        if (this.time - this.crashSfxT > 0.18) {
          this.crashSfxT = this.time;
          this.sfx('crash');
        }
        if (c === this.player.inCar) this.cam.shake = Math.min(14, this.cam.shake + impact * 0.02);
      }
      c.speed *= -0.22;
    }
  }

  action() {
    const p = this.player;
    if (p.dead) return;
    if (p.inCar) {
      const c = p.inCar;
      const T = CAR_TYPES[c.type];
      let placed = false;
      for (const [off, d] of [[PI / 2, T.w / 2 + 24], [-PI / 2, T.w / 2 + 24], [PI, T.l / 2 + 26]]) {
        const ex = clamp(c.x + Math.cos(c.angle + off) * d, 16, WORLD - 16);
        const ey = clamp(c.y + Math.sin(c.angle + off) * d, 16, WORLD - 16);
        if (this.isBlocked(ex, ey, 12)) continue;
        p.x = ex;
        p.y = ey;
        placed = true;
        break;
      }
      if (!placed) { p.x = c.x; p.y = c.y; }
      p.angle = c.angle;
      c.driver = null;
      c.handbrake = true;
      c.speed *= 0.25;
      p.inCar = null;
      this.sfx('door');
      return;
    }
    let best = null;
    let bd = 100;
    for (const c of this.cars) {
      if (c.dead) continue;
      const d = dist(p, c);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) return;
    if (best.driver === 'police') this.addWanted(2);
    else if (best.driver === 'traffic') {
      this.addWanted(1);
      this.peds.push({ x: best.x + Math.cos(best.angle + PI / 2) * 36, y: best.y + Math.sin(best.angle + PI / 2) * 36, tx: 0, ty: 0, state: 'flee', timer: 4, color: pick(PED_COLORS), skin: pick(SKINS), speed: 165, down: 0, fx: best.x, fy: best.y, ang: best.angle });
    }
    best.driver = 'player';
    best.handbrake = false;
    best.speed *= 0.5;
    p.inCar = best;
    this.sfx('door');
  }

  switchWeapon() {
    const p = this.player;
    if (p.dead || p.inCar) return;
    if (!p.smgOwned) {
      this.toast('🔒 اشترِ الرشاش من متجر الأسلحة ($250)', 'info');
      this.sfx('deny');
      return;
    }
    p.weapon = p.weapon === 'smg' ? 'pistol' : 'smg';
    this.sfx('pickup');
  }

  shoot() {
    const p = this.player;
    if (p.dead || p.fireCd > 0) return;
    const w = p.weapon;
    const key = w === 'smg' ? 'ammoSmg' : 'ammoPistol';
    if (p[key] <= 0) {
      if (w === 'smg' && p.ammoPistol > 0) { p.weapon = 'pistol'; return; }
      if (this.time - this.noAmmoToastT > 1.5) {
        this.noAmmoToastT = this.time;
        this.toast('🔫 لا يوجد ذخيرة!', 'bad');
        this.sfx('deny');
      }
      return;
    }
    p[key]--;
    p.fireCd = w === 'smg' ? 0.085 : 0.26;
    let tgt = null;
    let bd = 680;
    for (const e of this.cops) if (e.hp > 0 && dist(p, e) < bd) { bd = dist(p, e); tgt = e; }
    for (const e of this.gangs) if (e.hp > 0 && dist(p, e) < bd) { bd = dist(p, e); tgt = e; }
    for (const c of this.cars) if (!c.dead && c.driver === 'police' && dist(p, c) < bd + 20) { bd = dist(p, c); tgt = c; }
    if (tgt) p.angle = Math.atan2(tgt.y - p.y, tgt.x - p.x);
    const a = p.angle + rand(-1, 1) * (w === 'smg' ? 0.075 : 0.028);
    const sx = p.x + Math.cos(p.angle) * 24;
    const sy = p.y + Math.sin(p.angle) * 24;
    this.bullets.push({ x: sx, y: sy, vx: Math.cos(a) * 1150, vy: Math.sin(a) * 1150, life: 0.62, dmg: w === 'smg' ? 15 : 24, owner: 'player' });
    p.shootFlash = 0.07;
    p.recentShots = 2.5;
    this.cam.shake = Math.min(8, this.cam.shake + (w === 'smg' ? 0.7 : 1.4));
    this.sfx('shot', w);
    for (const ped of this.peds) {
      if (!ped.down && ped.state === 'walk' && dist(ped, p) < 480) {
        ped.state = 'flee';
        ped.timer = 2.5;
        ped.fx = p.x;
        ped.fy = p.y;
      }
    }
  }

  bulletAt(x, y, tx, ty, owner, dmg, spread) {
    const a = Math.atan2(ty - y, tx - x) + rand(-spread, spread);
    this.bullets.push({ x, y, vx: Math.cos(a) * 900, vy: Math.sin(a) * 900, life: 0.9, dmg, owner });
  }

  // ===== المؤثرات =====
  sparks(x, y, n) {
    for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: rand(-160, 160), vy: rand(-160, 160), life: rand(0.15, 0.35), max: 0.35, size: rand(1.5, 3), color: '#fde047' });
  }
  hitFx(x, y) {
    for (let i = 0; i < 5; i++) this.parts.push({ x, y, vx: rand(-140, 140), vy: rand(-140, 140), life: rand(0.2, 0.4), max: 0.4, size: rand(1.5, 3), color: i % 2 ? '#f87171' : '#fde047' });
  }
  boom(x, y, scale) {
    const cols = ['#fef08a', '#fdba74', '#f97316', '#ef4444', '#7f1d1d', '#9ca3af'];
    const n = Math.round(26 * scale + 8);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const sp = rand(30, 260 * scale + 80);
      this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.35, 0.9), max: 0.9, size: rand(4, 11) * scale + 2, color: pick(cols) });
    }
    this.parts.push({ x, y, vx: 0, vy: 0, life: 0.22, max: 0.22, size: 46 * scale + 10, color: '#fef3c7', flash: true });
  }
  text(x, y, str, color) {
    this.texts.push({ x, y, str, color: color || '#fff', life: 1.1 });
  }
  downPed(ped, fx, fy) {
    ped.down = 14;
    ped.state = 'down';
    for (let i = 0; i < 4; i++) {
      const a = Math.atan2(ped.y - fy, ped.x - fx) + rand(-0.4, 0.4);
      this.parts.push({ x: ped.x, y: ped.y, vx: Math.cos(a) * rand(20, 90), vy: Math.sin(a) * rand(20, 90), life: 0.35, max: 0.35, size: 3, color: '#dc2626' });
    }
    this.sfx('hurt');
  }

  explode(c) {
    if (c.dead) return;
    c.dead = true;
    const p = this.player;
    this.boom(c.x, c.y, 1);
    this.cam.shake = Math.max(this.cam.shake, 12);
    this.sfx('explode');
    if (p.inCar === c) {
      p.inCar = null;
      p.x = clamp(c.x + Math.cos(c.angle + PI / 2) * 48, 20, WORLD - 20);
      p.y = clamp(c.y + Math.sin(c.angle + PI / 2) * 48, 20, WORLD - 20);
      p.invuln = 0.4;
      this.damagePlayer(32, true);
    } else if (!p.inCar && dist(p, c) < 150) this.damagePlayer(28);
    for (const ped of this.peds) if (!ped.down && dist(ped, c) < 135) this.downPed(ped, c.x, c.y);
    for (const cop of this.cops) if (dist(cop, c) < 135) cop.hp -= 90;
    for (const g of this.gangs) if (dist(g, c) < 135) g.hp -= 90;
    for (const o of this.cars) if (o !== c && !o.dead && dist(o, c) < 140) { o.hp -= 55; if (o.hp <= 0) o.pendingBoom = true; }
    for (const o of this.cars) if (o.pendingBoom) { o.pendingBoom = false; this.explode(o); }
  }

  // ===== سيارات المرور =====
  updateTraffic(dt) {
    const p = this.player;
    const pc = p.inCar || p;
    for (const c of this.cars) {
      if (c.dead || c.driver !== 'traffic') continue;
      let want = 135;
      const ax = c.x + Math.cos(c.angle) * 80;
      const ay = c.y + Math.sin(c.angle) * 80;
      if (Math.hypot(ax - pc.x, ay - pc.y) < 46) want = 0;
      if (want > 0) {
        for (const ped of this.peds) {
          if (!ped.down && Math.hypot(ax - ped.x, ay - ped.y) < 36) { want = 0; break; }
        }
      }
      c.speed += clamp(want - c.speed, -220 * dt, 150 * dt);
      if (c.speed < 0) c.speed = 0;
      const along = c.axis === 'h' ? c.x : c.y;
      if (c.axis === 'h') {
        c.x += c.dir * c.speed * dt;
        c.y += clamp(c.road + (c.dir > 0 ? 42 : -42) - c.y, -100 * dt, 100 * dt);
        c.angle = c.dir > 0 ? 0 : PI;
      } else {
        c.y += c.dir * c.speed * dt;
        c.x += clamp(c.road + (c.dir > 0 ? -42 : 42) - c.x, -100 * dt, 100 * dt);
        c.angle = c.dir > 0 ? PI / 2 : -PI / 2;
      }
      const k = Math.round(along / BLOCK);
      if (k !== c.lastK && k >= 0 && k <= GRID) {
        c.lastK = k;
        if (Math.random() < 0.32) {
          const cross = k * BLOCK;
          if (c.axis === 'h') {
            let dir = pick([-1, 1]);
            if (c.y < BLOCK && dir < 0) dir = 1;
            if (c.y > WORLD - BLOCK && dir > 0) dir = -1;
            c.axis = 'v';
            c.dir = dir;
            c.road = cross;
            c.lastK = Math.round(c.y / BLOCK);
          } else {
            let dir = pick([-1, 1]);
            if (c.x < BLOCK && dir < 0) dir = 1;
            if (c.x > WORLD - BLOCK && dir > 0) dir = -1;
            c.axis = 'h';
            c.dir = dir;
            c.road = cross;
            c.lastK = Math.round(c.x / BLOCK);
          }
        }
      }
      if (c.x < 15 || c.x > WORLD - 15 || c.y < 15 || c.y > WORLD - 15) c.dead = true;
    }
  }

  // ===== الشرطة =====
  spawnPoliceCar() {
    const p = this.player;
    const target = p.inCar || p;
    for (let t = 0; t < 40; t++) {
      const axis = Math.random() < 0.5 ? 'h' : 'v';
      const dir = pick([-1, 1]);
      const k = Math.floor(rand(0, GRID + 1));
      const along = rand(90, WORLD - 90);
      const road = k * BLOCK;
      const x = axis === 'h' ? along : road + (dir > 0 ? -42 : 42);
      const y = axis === 'h' ? road + (dir > 0 ? 42 : -42) : along;
      const d = Math.hypot(x - target.x, y - target.y);
      if (d < 620 || d > 1250) continue;
      const T = CAR_TYPES.police;
      this.cars.push({ type: 'police', color: '#1e3a8a', x, y, angle: axis === 'h' ? (dir > 0 ? 0 : PI) : (dir > 0 ? PI / 2 : -PI / 2), speed: 0, hp: T.hp, maxHp: T.hp, driver: 'police', l: T.l, w: T.w, dead: false, handbrake: false, axis, dir, road, lastK: 0, targetX: 0, targetY: 0, stuck: 0, rev: 0, shootCd: 1 });
      return;
    }
  }

  updatePolice(dt) {
    const p = this.player;
    const tgtP = p.inCar || p;
    if (p.wanted > 0) {
      let units = this.cops.length;
      for (const c of this.cars) if (!c.dead && c.driver === 'police') units++;
      const target = Math.min(5, p.wanted + (p.wanted >= 3 ? 1 : 0));
      this.spawnT -= dt;
      if (units < target && this.spawnT <= 0) {
        this.spawnPoliceCar();
        this.spawnT = Math.max(1.2, 2.4 - p.wanted * 0.25);
      }
      let seen = false;
      let sirenNear = false;
      for (const c of this.cars) {
        if (c.driver !== 'police') continue;
        const d = dist(c, tgtP);
        if (d < 560) seen = true;
        if (d < 950) sirenNear = true;
      }
      for (const cop of this.cops) if (dist(cop, tgtP) < 520) seen = true;
      if (seen) this.wantedTimer = 0;
      else this.wantedTimer += dt;
      if (sirenNear) {
        this.sirenT -= dt;
        if (this.sirenT <= 0) {
          this.sirenT = 1.5;
          this.sfx('siren');
        }
      }
      if (this.wantedTimer > HIDE_TIME) {
        p.wanted = 0;
        this.wantedTimer = 0;
        this.toast('✅ نجوت من الشرطة!', 'ok');
        this.sfx('pickup');
        for (const c of this.cars) if (c.driver === 'police') { c.driver = null; c.speed *= 0.4; }
        this.cops.length = 0;
      }
    } else {
      for (const c of this.cars) if (c.driver === 'police') { c.driver = null; c.speed *= 0.3; }
      if (this.cops.length) this.cops.length = 0;
    }

    // قيادة سيارات الشرطة
    for (const c of this.cars) {
      if (c.dead || c.driver !== 'police') continue;
      if (p.wanted === 0) { c.driver = null; c.speed *= 0.3; continue; }
      const d = dist(c, tgtP);
      if (!p.inCar && !p.dead && d < 230 && Math.abs(c.speed) < 150) {
        c.driver = null;
        c.speed = 0;
        const ox = Math.cos(c.angle + PI / 2) * 38;
        const oy = Math.sin(c.angle + PI / 2) * 38;
        let x = clamp(c.x + ox, 20, WORLD - 20);
        let y = clamp(c.y + oy, 20, WORLD - 20);
        if (this.isBlocked(x, y, 12)) {
          x = clamp(c.x - ox, 20, WORLD - 20);
          y = clamp(c.y - oy, 20, WORLD - 20);
        }
        this.cops.push({ x, y, hp: 65, shootCd: rand(0.5, 0.9), angle: 0 });
        continue;
      }
      let tx = tgtP.x;
      let ty = tgtP.y;
      if (p.inCar) {
        tx += Math.cos(tgtP.angle) * tgtP.speed * 0.32;
        ty += Math.sin(tgtP.angle) * tgtP.speed * 0.32;
      }
      const want = Math.atan2(ty - c.y, tx - c.x);
      const diff = norm(want - c.angle);
      let steer = clamp(diff * 2.6, -1, 1);
      let throttle = 1;
      if (c.rev > 0) {
        c.rev -= dt;
        throttle = -1;
        steer = -steer;
      } else {
        if (Math.abs(c.speed) < 40) c.stuck += dt;
        else c.stuck = Math.max(0, c.stuck - dt * 2);
        if (c.stuck > 0.7) { c.rev = 0.85; c.stuck = 0; }
        if (Math.abs(diff) > 2.3) throttle = 0.35;
      }
      c.shootCd -= dt;
      this.stepCar(c, throttle, steer, dt);
      if (p.inCar && d < 520 && c.shootCd <= 0 && !p.dead) {
        c.shootCd = rand(1.1, 1.8);
        this.bulletAt(c.x + Math.cos(c.angle) * 34, c.y + Math.sin(c.angle) * 34, tgtP.x, tgtP.y, 'cop', 6, 0.13);
        this.sfx('shot', 'pistol');
      }
      if (c.hp <= 0) this.explode(c);
    }

    // شرطة على الأقدام
    for (let i = this.cops.length - 1; i >= 0; i--) {
      const cop = this.cops[i];
      if (cop.hp <= 0) {
        this.hitFx(cop.x, cop.y);
        this.sparks(cop.x, cop.y, 4);
        this.cops.splice(i, 1);
        continue;
      }
      const d = dist(cop, tgtP);
      if (d > 1400 || p.wanted === 0) {
        this.cops.splice(i, 1);
        continue;
      }
      cop.shootCd -= dt;
      cop.angle = Math.atan2(tgtP.y - cop.y, tgtP.x - cop.x);
      if (p.dead) continue;
      if (d > 235) {
        const sp = d > 520 ? 190 : 150;
        cop.x += Math.cos(cop.angle) * sp * dt;
        cop.y += Math.sin(cop.angle) * sp * dt;
      } else if (d < 95) {
        cop.x -= Math.cos(cop.angle) * 80 * dt;
        cop.y -= Math.sin(cop.angle) * 80 * dt;
      }
      for (const s of this.city.solids) {
        if (cop.x < s.x - 12 || cop.x > s.x + s.w + 12 || cop.y < s.y - 12 || cop.y > s.y + s.h + 12) continue;
        const h = circleRect(cop.x, cop.y, 11, s);
        if (h) { cop.x += h.nx * h.depth; cop.y += h.ny * h.depth; }
      }
      cop.x = clamp(cop.x, 14, WORLD - 14);
      cop.y = clamp(cop.y, 14, WORLD - 14);
      if (cop.shootCd <= 0 && d < 520) {
        cop.shootCd = rand(0.9, 1.4);
        this.bulletAt(cop.x + Math.cos(cop.angle) * 18, cop.y + Math.sin(cop.angle) * 18, tgtP.x, tgtP.y, 'cop', 8, 0.1);
        this.sfx('shot', 'pistol');
      }
    }
  }

  // ===== رجال العصابة =====
  updateGangs(dt) {
    const p = this.player;
    const tgtP = p.inCar || p;
    for (let i = this.gangs.length - 1; i >= 0; i--) {
      const g = this.gangs[i];
      if (g.hp <= 0) {
        this.hitFx(g.x, g.y);
        p.money += 15;
        this.text(g.x, g.y - 20, '+$15', '#4ade80');
        this.gangs.splice(i, 1);
        continue;
      }
      const d = dist(g, tgtP);
      const da = Math.hypot(g.x - g.ax, g.y - g.ay);
      g.shootCd -= dt;
      g.angle = Math.atan2(tgtP.y - g.y, tgtP.x - g.x);
      if (p.dead) continue;
      if (d > 210 && da < 650) {
        g.x += Math.cos(g.angle) * 140 * dt;
        g.y += Math.sin(g.angle) * 140 * dt;
      } else if (da > 650) {
        const a = Math.atan2(g.ay - g.y, g.ax - g.x);
        g.x += Math.cos(a) * 120 * dt;
        g.y += Math.sin(a) * 120 * dt;
      }
      for (const s of this.city.solids) {
        if (g.x < s.x - 12 || g.x > s.x + s.w + 12 || g.y < s.y - 12 || g.y > s.y + s.h + 12) continue;
        const h = circleRect(g.x, g.y, 11, s);
        if (h) { g.x += h.nx * h.depth; g.y += h.ny * h.depth; }
      }
      g.x = clamp(g.x, 14, WORLD - 14);
      g.y = clamp(g.y, 14, WORLD - 14);
      if (g.shootCd <= 0 && d < 520) {
        g.shootCd = rand(1.0, 1.6);
        this.bulletAt(g.x + Math.cos(g.angle) * 18, g.y + Math.sin(g.angle) * 18, tgtP.x, tgtP.y, 'gang', 7, 0.13);
        this.sfx('shot', 'pistol');
      }
    }
  }

  // ===== المارة =====
  updatePeds(dt) {
    const p = this.player;
    const pc = p.inCar;
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const ped = this.peds[i];
      if (ped.down) {
        ped.down -= dt;
        if (ped.down <= 0) this.peds.splice(i, 1);
        continue;
      }
      if (pc && Math.abs(pc.speed) > 95 && Math.hypot(pc.x - ped.x, pc.y - ped.y) < 40) {
        this.downPed(ped, pc.x - Math.cos(pc.angle) * 30, pc.y - Math.sin(pc.angle) * 30);
        this.addWanted(1);
        pc.speed *= 0.86;
        continue;
      }
      let vx = 0;
      let vy = 0;
      if (ped.state === 'flee') {
        ped.timer -= dt;
        const a = Math.atan2(ped.y - ped.fy, ped.x - ped.fx);
        vx = Math.cos(a) * ped.speed;
        vy = Math.sin(a) * ped.speed;
        ped.ang = a;
        if (ped.timer <= 0) {
          ped.state = 'walk';
          const t = this.sidewalkPoint(ped.x, ped.y, 80, 360);
          if (t) { ped.tx = t.x; ped.ty = t.y; }
        }
      } else {
        if (p.recentShots > 0 && dist(ped, p) < 460) {
          ped.state = 'flee'; ped.timer = 2.4; ped.fx = p.x; ped.fy = p.y;
        } else if (pc && Math.abs(pc.speed) > 220 && dist(ped, pc) < 150) {
          ped.state = 'flee'; ped.timer = 1.8; ped.fx = pc.x; ped.fy = pc.y;
        }
        const dx = ped.tx - ped.x;
        const dy = ped.ty - ped.y;
        const dd = Math.hypot(dx, dy);
        if (dd < 6) {
          const t = this.sidewalkPoint(ped.x, ped.y, 100, 420);
          if (t) { ped.tx = t.x; ped.ty = t.y; }
        } else {
          vx = (dx / dd) * ped.speed;
          vy = (dy / dd) * ped.speed;
          ped.ang = Math.atan2(dy, dx);
        }
      }
      ped.x += vx * dt;
      ped.y += vy * dt;
      for (const s of this.city.solids) {
        if (ped.x < s.x - 9 || ped.x > s.x + s.w + 9 || ped.y < s.y - 9 || ped.y > s.y + s.h + 9) continue;
        const h = circleRect(ped.x, ped.y, 8, s);
        if (h) {
          ped.x += h.nx * h.depth;
          ped.y += h.ny * h.depth;
          if (ped.state === 'walk') {
            const t = this.sidewalkPoint(ped.x, ped.y, 80, 360);
            if (t) { ped.tx = t.x; ped.ty = t.y; }
          }
        }
      }
      ped.x = clamp(ped.x, 14, WORLD - 14);
      ped.y = clamp(ped.y, 14, WORLD - 14);
    }
  }

  // ===== تصادم السيارات =====
  updateCollisions(dt) {
    const cars = this.cars;
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i];
      if (a.dead) continue;
      for (let j = i + 1; j < cars.length; j++) {
        const b = cars[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const rad = (a.w + b.w) * 0.86;
        const d2 = dx * dx + dy * dy;
        if (d2 > rad * rad || d2 < 0.01) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const push = (rad - d) / 2;
        const aMove = a.driver === 'player' || a.driver === 'police' || Math.abs(a.speed) > 2;
        const bMove = b.driver === 'player' || b.driver === 'police' || Math.abs(b.speed) > 2;
        if (aMove && !bMove) { b.x -= nx * push * 2; b.y -= ny * push * 2; }
        else if (!aMove && bMove) { a.x += nx * push * 2; a.y += ny * push * 2; }
        else { a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push; }
        const vax = Math.cos(a.angle) * a.speed;
        const vay = Math.sin(a.angle) * a.speed;
        const vbx = Math.cos(b.angle) * b.speed;
        const vby = Math.sin(b.angle) * b.speed;
        const rel = Math.hypot(vax - vbx, vay - vby);
        if (rel > 170) {
          a.hp -= (rel - 170) * 0.035;
          b.hp -= (rel - 170) * 0.035;
          this.sparks((a.x + b.x) / 2, (a.y + b.y) / 2, 5);
          if (this.time - this.crashSfxT > 0.2) {
            this.crashSfxT = this.time;
            this.sfx('crash');
          }
          if (a.driver === 'player' || b.driver === 'player') this.cam.shake = Math.min(14, Math.max(this.cam.shake, rel * 0.025));
        }
        a.speed *= 0.55;
        b.speed *= 0.55;
        if (a.hp <= 0) this.explode(a);
        if (b.hp <= 0) this.explode(b);
      }
    }
  }

  updateBullets(dt) {
    const p = this.player;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let hit = b.life <= 0;
      if (!hit && (b.x < 4 || b.y < 4 || b.x > WORLD - 4 || b.y > WORLD - 4)) hit = true;
      if (!hit) {
        for (const s of this.city.solids) {
          if (b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + s.h) {
            this.sparks(b.x, b.y, 3);
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        if (b.owner === 'player') {
          for (const e of this.cops) if (e.hp > 0 && Math.hypot(b.x - e.x, b.y - e.y) < 17) { e.hp -= b.dmg; this.hitFx(b.x, b.y); hit = true; break; }
          if (!hit) for (const e of this.gangs) if (e.hp > 0 && Math.hypot(b.x - e.x, b.y - e.y) < 17) { e.hp -= b.dmg; this.hitFx(b.x, b.y); hit = true; break; }
          if (!hit) for (const c of this.cars) {
            if (c.dead) continue;
            if (Math.hypot(b.x - c.x, b.y - c.y) < 30) {
              c.hp -= b.dmg * 0.55;
              this.sparks(b.x, b.y, 3);
              hit = true;
              if (c.hp <= 0) this.explode(c);
              break;
            }
          }
        } else if (p.dead) {
          hit = true;
        } else if (p.inCar) {
          const c = p.inCar;
          if (Math.hypot(b.x - c.x, b.y - c.y) < 32) {
            c.hp -= b.dmg * 0.8;
            this.sparks(b.x, b.y, 3);
            hit = true;
            if (c.hp <= 0) this.explode(c);
          }
        } else if (Math.hypot(b.x - p.x, b.y - p.y) < 15) {
          this.damagePlayer(b.dmg);
          hit = true;
        }
      }
      if (hit) this.bullets.splice(i, 1);
    }
  }

  updatePickups(dt) {
    const p = this.player;
    const ent = p.inCar || p;
    for (const it of this.pickups) {
      if (it.respawn > 0) {
        it.respawn -= dt;
        continue;
      }
      if (Math.hypot(ent.x - it.x, ent.y - it.y) > 40) continue;
      if (it.type === 'cash') {
        p.money += it.amount;
        this.text(p.x, p.y - 32, '+$' + it.amount, '#4ade80');
      } else if (it.type === 'ammo') {
        p.ammoPistol += it.amount;
        if (p.smgOwned) p.ammoSmg += it.amount;
        this.text(p.x, p.y - 32, 'ذخيرة +' + it.amount, '#fbbf24');
      } else if (it.type === 'health') {
        if (p.hp >= 100) continue;
        p.hp = Math.min(100, p.hp + it.amount);
        this.text(p.x, p.y - 32, 'صحة +' + it.amount, '#f87171');
      } else {
        if (p.armor >= 100) continue;
        p.armor = Math.min(100, p.armor + it.amount);
        this.text(p.x, p.y - 32, 'درع +' + it.amount, '#38bdf8');
      }
      it.respawn = 30;
      this.sfx('pickup');
    }
  }

  updateParticles(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const q = this.parts[i];
      q.life -= dt;
      if (q.life <= 0) {
        this.parts.splice(i, 1);
        continue;
      }
      q.x += (q.vx || 0) * dt;
      q.y += (q.vy || 0) * dt;
      if (!q.flash) {
        q.vx *= Math.pow(0.15, dt);
        q.vy *= Math.pow(0.15, dt);
      }
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y -= 34 * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  // صيانة دورية: إزالة البعيدين وإضافة جدد
  maintain(dt) {
    this.maintT -= dt;
    if (this.maintT > 0) return;
    this.maintT = 0.5;
    const p = this.player;
    const pc = p.inCar || p;
    for (let i = this.peds.length - 1; i >= 0; i--) {
      if (Math.hypot(this.peds[i].x - pc.x, this.peds[i].y - pc.y) > 2000) this.peds.splice(i, 1);
    }
    let guard = 0;
    while (this.peds.length < 34 && guard++ < 3) this.spawnPedAt();
    let traffic = 0;
    for (const c of this.cars) if (c.driver === 'traffic') traffic++;
    let tries = 0;
    while (traffic < 15 && tries++ < 2) {
      if (this.spawnTraffic(false)) traffic++;
    }
  }

  // ===== الرسم =====
  render(ctx, w, h, dpr, zoomBase) {
    renderGame(this, ctx, w, h, dpr, zoomBase);
  }

  drawMinimap(mc, size) {
    drawMinimap(this, mc, size);
  }
}

Object.assign(Game.prototype, missionMethods);
