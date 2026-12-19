// GTA: مشهد اللعبة ثلاثي الأبعاد (عالم، سيارات، شخصيات، مؤثرات)
import { BLOCK, HALF, GRID, WORLD, POI } from './world.js';
import { CAR_TYPES } from './game.js';
import {
  col, SPECIAL_HEIGHT, bHeight, clamp, frac, beginFrame, useOpaque, useTransparent, drawOpaque, drawTransparent,
  hquad, face, aabb, rbox, bill, beam, ring, projectPoint,
  C_ASPHALT, C_DASH, C_WALK, C_PARK, C_WATER, C_LOT, C_WIN, C_WINDARK, C_TRUNK, C_LEAF1, C_LEAF2, C_LEAF3,
  C_POLE, C_LAMP, C_GLASS, C_TIRE, C_HEAD, C_TAIL, C_TAXI, C_RED, C_BLUE, C_PANTS, C_SKIN, C_GUN, C_FLASH,
  C_YELLOW, C_BULLET_P, C_BULLET_E, C_BARBG, C_BARHP, C_HPGREEN, C_POOL,
} from './gl3d.js';
import { drawMinimap } from './minimap.js';

export { SPECIAL_HEIGHT, projectPoint, drawMinimap };

// ===== رسم العناصر =====
function drawCar(g, c, t) {
  const D = CAR_TYPES[c.type];
  const l = D.l, w = D.w;
  const body = col(c.color);
  const a = c.angle;
  rbox(c.x, c.y, a, -l / 2, l / 2, -w / 2, w / 2, 5, 16, body, 1.35, 1);
  rbox(c.x, c.y, a, -l * 0.2, l * 0.16, -w / 2 + 3, w / 2 - 3, 16, 25, C_GLASS, 1.5, 1);
  rbox(c.x, c.y, a, -l * 0.17, l * 0.13, -w / 2 + 5, w / 2 - 5, 25, 28, body, 1.25, 1);
  for (const f of [-l * 0.29, l * 0.29]) {
    for (const r of [-1, 1]) {
      const r0 = r > 0 ? w / 2 - 3 : -w / 2 - 2;
      const r1 = r > 0 ? w / 2 + 2 : -w / 2 + 3;
      rbox(c.x, c.y, a, f - 6, f + 6, r0, r1, 0, 11, C_TIRE, 1, 1);
    }
  }
  for (const r of [-1, 1]) {
    const rr0 = r * (w / 2 - 8);
    rbox(c.x, c.y, a, l / 2 - 1, l / 2 + 1.5, rr0 - 4, rr0 + 4, 8, 13, C_HEAD, 2.4, 1);
    rbox(c.x, c.y, a, -l / 2 - 1.5, -l / 2 + 1, rr0 - 4, rr0 + 4, 8, 13, C_TAIL, 2.4, 1);
  }
  if (c.type === 'taxi') rbox(c.x, c.y, a, -5, 7, -7, 7, 28, 36, C_TAXI, 2.2, 1);
  if (c.type === 'police') {
    const f = Math.floor(t * 9) % 2 === 0;
    rbox(c.x, c.y, a, -5, 5, -11, -0.5, 28, 34, f ? C_RED : C_BLUE, 2.4, 1);
    rbox(c.x, c.y, a, -5, 5, 0.5, 11, 28, 34, f ? C_BLUE : C_RED, 2.4, 1);
  }
}

function drawPerson(x, z, ang, bodyHex, o) {
  const body = col(bodyHex);
  if (o.down) {
    rbox(x, z, ang, -13, 13, -7, 7, 1, 9, body, 1.35, 1);
    rbox(x, z, ang, 13, 22, -4.5, 4.5, 1, 9, o.skin ? col(o.skin) : C_SKIN, 1.35, 1);
    return;
  }
  const bob = o.bob || 0;
  rbox(x, z, ang, -4, 4, -7, -1.5, bob, 14, C_PANTS, 1.25, 1);
  rbox(x, z, ang, -4, 4, 1.5, 7, bob, 14, C_PANTS, 1.25, 1);
  rbox(x, z, ang, -5, 5, -8, 8, 14 + bob, 27 + bob, body, 1.35, 1);
  if (o.arms) {
    rbox(x, z, ang, -2, 3, -11, -8, 15 + bob, 26 + bob, body, 1.2, 1);
    rbox(x, z, ang, -2, 3, 8, 11, 15 + bob, 26 + bob, body, 1.2, 1);
  }
  rbox(x, z, ang, -4.5, 4.5, -4.5, 4.5, 27 + bob, 36 + bob, o.skin ? col(o.skin) : C_SKIN, 1.4, 1);
  if (o.gun) rbox(x, z, ang, 5, 17, 1, 4, 20 + bob, 23 + bob, C_GUN, 1.6, 1);
}

// ===== الرسم الرئيسي =====
export function renderGame(g, glc, w, h, dpr, zoomBase) {
  const p = g.player;
  const cam = g.cam;
  g.vw = w;
  g.vh = h;
  const zb = zoomBase || 1;
  if (!g.zoom) g.zoom = zb;
  g.zoom += (zb - g.zoom) * Math.min(1, g.dt * 5);

  // الكاميرا: خلف اللاعب ومرتفعة، تنظر إلى الأمام (الشمال)
  const zm = clamp(1 / g.zoom, 0.8, 1.45);
  const aspect = w / Math.max(1, h);
  const vfov = clamp(2 * Math.atan(Math.tan(0.62) / aspect), 0.9, 1.62);
  let back = 390 * zm;
  const eyeH = 295 * zm;
  // منع الكاميرا من الدخول في مبنى: قصّر المسافة حتى أول مبنى في مسارها
  const maxBack = back;
  for (let d = 30; d <= maxBack; d += 20) {
    const zz = cam.y + d;
    const f = d / maxBack;
    const sy = 30 + (eyeH - 30) * f;
    let hit = false;
    for (const b of g.city.buildings) {
      if (zz + 28 < b.y || zz - 28 > b.y + b.h) continue;
      if (cam.x + 28 < b.x || cam.x - 28 > b.x + b.w) continue;
      if (bHeight(b) > sy) {
        hit = true;
        break;
      }
    }
    if (hit) {
      back = Math.max(10, d - 26);
      break;
    }
  }
  const shx = (Math.random() - 0.5) * cam.shake * 2.2;
  const shz = (Math.random() - 0.5) * cam.shake * 2.2;
  const ex = cam.x + shx;
  const ey = eyeH;
  const ez = cam.y + back + shz;
  beginFrame(g, glc, w, h, ex, ey, ez, cam.x, 12, cam.y - 100, vfov, aspect);

  useOpaque();
  const t = g.time;
  const zMax = ez - 30;

  // ===== الأرض =====
  hquad(-2500, -2500, 6800, 6800, 0, C_ASPHALT, 1, 1);

  // خطوط منتصف الشوارع
  const yA = Math.max(0, Math.floor((cam.y - 1800) / 48) * 48);
  const yB = Math.min(WORLD, cam.y + back);
  for (let i = 0; i <= GRID; i++) {
    const c = i * BLOCK;
    if (Math.abs(c - cam.x) > 1900) continue;
    for (let yy = yA; yy < yB; yy += 48) {
      if (Math.abs(yy - Math.round(yy / BLOCK) * BLOCK) < HALF + 16) continue;
      hquad(c - 2, yy, c + 2, yy + 22, 0.35, C_DASH, 1, 1);
    }
  }
  const xA = Math.max(0, Math.floor((cam.x - 1900) / 48) * 48);
  const xB = Math.min(WORLD, cam.x + 1900);
  for (let j = 0; j <= GRID; j++) {
    const c = j * BLOCK;
    if (c < cam.y - 1800 || c > cam.y + back) continue;
    for (let xx = xA; xx < xB; xx += 48) {
      if (Math.abs(xx - Math.round(xx / BLOCK) * BLOCK) < HALF + 16) continue;
      hquad(xx, c - 2, xx + 22, c + 2, 0.35, C_DASH, 1, 1);
    }
  }

  // الأحياء: أرصفة، حدائق، ماء، مواقف
  for (const b of g.city.blocks) {
    if (b.y > zMax || b.y + b.h < cam.y - 1900) continue;
    if (b.x > cam.x + 2000 || b.x + b.w < cam.x - 2000) continue;
    if (b.type === 'park') {
      hquad(b.x, b.y, b.x + b.w, b.y + b.h, 0.3, C_PARK, 1, 1);
      const m = b.w / 2;
      hquad(b.x + m - 9, b.y, b.x + m + 9, b.y + b.h, 0.55, C_WALK, 1, 1);
      hquad(b.x, b.y + m - 9, b.x + b.w, b.y + m + 9, 0.55, C_WALK, 1, 1);
    } else if (b.type === 'water') {
      hquad(b.x, b.y, b.x + b.w, b.y + b.h, 0.3, C_WALK, 1, 1);
      hquad(b.x + 16, b.y + 16, b.x + b.w - 16, b.y + b.h - 16, 0.45, C_WATER, 1, 1);
    } else if (b.type === 'lot') {
      hquad(b.x, b.y, b.x + b.w, b.y + b.h, 0.3, C_LOT, 1, 1);
      for (let k = 0; k < 8; k++) {
        const xx = b.x + 34 + k * 66;
        if (xx > b.x + b.w - 24) break;
        hquad(xx, b.y + 30, xx + 3, b.y + 130, 0.5, C_WALK, 1.1, 1);
        hquad(xx, b.y + b.h - 130, xx + 3, b.y + b.h - 30, 0.5, C_WALK, 1.1, 1);
      }
    } else {
      hquad(b.x, b.y, b.x + b.w, b.y + b.h, 0.3, C_WALK, 1, 1);
    }
  }

  // حلقات الأماكن المهمة
  for (const k of ['gun', 'hospital']) {
    const q = POI[k];
    const dx = q.x - cam.x, dz = q.y - cam.y;
    if (q.y > zMax || dx * dx + dz * dz > 1900 * 1900) continue;
    ring(q.x, q.y, 46, 56, 0.7, col(q.color), 0.9, 20);
  }

  // أعمدة الإنارة
  const np = HALF + 17;
  for (let i = 0; i <= GRID; i++) {
    for (let j = 0; j <= GRID; j++) {
      if ((i + j) % 2) continue;
      const cx0 = i * BLOCK, cy0 = j * BLOCK;
      if (cy0 < cam.y - 1500 || cy0 > zMax) continue;
      if (Math.abs(cx0 - cam.x) > 1700) continue;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const lx = cx0 + sx * np, lz = cy0 + sy * np;
          aabb(lx - 2.5, lz - 2.5, lx + 2.5, lz + 2.5, 0, 74, C_POLE, 1.4, 1);
          aabb(lx - 6, lz - 6, lx + 6, lz + 6, 74, 82, C_LAMP, 2.2, 1);
        }
      }
    }
  }

  // ===== المباني =====
  const winLit = (wx, wy, seed) => frac(Math.sin(wx * 12.9898 + wy * 78.233 + seed * 57.3) * 43758.5453) > 0.44;
  for (const b of g.city.buildings) {
    const bx = b.x + b.w / 2, bz = b.y + b.h / 2;
    if (bz > zMax) continue;
    const dx = bx - cam.x, dz = bz - cam.y;
    const d2 = dx * dx + dz * dz;
    if (d2 > 2000 * 2000) continue;
    const hgt = bHeight(b);
    const c = col(b.color);
    const k = b.special ? 1.85 : 1.7;
    aabb(b.x, b.y, b.x + b.w, b.y + b.h, 0, hgt, c, k, 1);

    const zf = b.y + b.h + 0.9;
    // لافتة المكان المهم
    if (b.special && b.sign) {
      const sc = col(b.sign);
      const cxs = b.x + b.w / 2;
      face(cxs - 84, b.y * 0 + 18, zf + 1, cxs + 84, 18, zf + 1, cxs + 84, 56, zf + 1, cxs - 84, 56, zf + 1, sc, 1.15, 1);
      face(cxs - 74, 24, zf + 1.3, cxs + 74, 24, zf + 1.3, cxs + 74, 50, zf + 1.3, cxs - 74, 50, zf + 1.3, col('#0b1120'), 1, 1);
    }
    // نوافذ الواجهة الأمامية والجانبية
    if (d2 < 1600 * 1600) {
      const wy0 = b.special ? 68 : 22;
      for (let wy = wy0; wy + 22 < hgt - 12; wy += 40) {
        for (let wx = b.x + 18; wx + 20 < b.x + b.w - 14; wx += 38) {
          face(wx, wy, zf, wx + 20, wy, zf, wx + 20, wy + 22, zf, wx, wy + 22, zf, winLit(wx, wy, b.win) ? C_WIN : C_WINDARK, 1, 1);
        }
      }
      let sx = null;
      if (cam.x < b.x) sx = b.x - 0.9;
      else if (cam.x > b.x + b.w) sx = b.x + b.w + 0.9;
      if (sx !== null) {
        for (let wy = wy0; wy + 22 < hgt - 12; wy += 40) {
          for (let wz = b.y + 18; wz + 20 < b.y + b.h - 14; wz += 38) {
            face(sx, wy, wz, sx, wy, wz + 20, sx, wy + 22, wz + 20, sx, wy + 22, wz, winLit(wz + 91, wy + 17, b.win) ? C_WIN : C_WINDARK, 1, 1);
          }
        }
      }
    }
  }

  // ===== الأشجار =====
  for (const tr of g.city.trees) {
    if (tr.y > zMax) continue;
    const dx = tr.x - cam.x, dz = tr.y - cam.y;
    if (dx * dx + dz * dz > 1500 * 1500) continue;
    aabb(tr.x - 4, tr.y - 4, tr.x + 4, tr.y + 4, 0, 16, C_TRUNK, 1.6, 1);
    const s = tr.r * 0.62;
    aabb(tr.x - s, tr.y - s, tr.x + s, tr.y + s, 14, 32, C_LEAF1, 1.5, 1);
    aabb(tr.x - s * 0.76, tr.y - s * 0.76, tr.x + s * 0.76, tr.y + s * 0.76, 32, 48, C_LEAF2, 1.5, 1);
    aabb(tr.x - s * 0.52, tr.y - s * 0.52, tr.x + s * 0.52, tr.y + s * 0.52, 48, 62, C_LEAF3, 1.5, 1);
  }

  // ===== السيارات =====
  for (const c of g.cars) {
    if (c.dead || c.y > zMax) continue;
    const dx = c.x - cam.x, dz = c.y - cam.y;
    if (dx * dx + dz * dz > 1700 * 1700) continue;
    drawCar(g, c, t);
  }

  // ===== الأشخاص =====
  const dist2 = (x, z) => {
    const dx = x - cam.x, dz = z - cam.y;
    return dx * dx + dz * dz;
  };
  for (const ped of g.peds) {
    if (ped.y > zMax) continue;
    const d2 = dist2(ped.x, ped.y);
    if (d2 > 1500 * 1500) continue;
    drawPerson(ped.x, ped.y, ped.ang || 0, ped.color, {
      down: !!ped.down,
      bob: ped.down ? 0 : Math.abs(Math.sin(t * 9 + ped.x * 0.05)) * 1.5,
      arms: d2 < 650 * 650,
      skin: ped.skin,
    });
  }
  for (const cop of g.cops) {
    if (cop.y > zMax) continue;
    const d2 = dist2(cop.x, cop.y);
    if (d2 > 1500 * 1500) continue;
    drawPerson(cop.x, cop.y, cop.angle || 0, '#1d4ed8', {
      gun: true,
      bob: Math.abs(Math.sin(t * 9 + cop.x * 0.05)) * 1.8,
      arms: d2 < 650 * 650,
      skin: '#93c5fd',
    });
  }
  const gangMax = 40 + (g.missionIdx > 6 ? 15 : 0);
  for (const gr of g.gangs) {
    if (gr.y > zMax) continue;
    const d2 = dist2(gr.x, gr.y);
    if (d2 > 1500 * 1500) continue;
    drawPerson(gr.x, gr.y, gr.angle || 0, '#7e22ce', {
      gun: true,
      bob: Math.abs(Math.sin(t * 9 + gr.x * 0.05)) * 1.8,
      arms: d2 < 650 * 650,
      skin: '#d8b4fe',
    });
  }
  if (!p.inCar && !p.dead) {
    const moving = Math.abs(g.mx || 0) + Math.abs(g.my || 0) > 0.1;
    drawPerson(p.x, p.y, p.angle, '#0ea5e9', {
      gun: true,
      arms: true,
      bob: moving ? Math.abs(Math.sin(t * 10)) * 2.2 : 0,
      skin: '#fcd9b6',
    });
  }

  // ===== العملات والهدايا =====
  const PICK_COL = { cash: '#4ade80', ammo: '#fbbf24', health: '#f87171', armor: '#38bdf8' };
  for (const it of g.pickups) {
    if (it.respawn > 0 || it.y > zMax) continue;
    const d2 = dist2(it.x, it.y);
    if (d2 > 1500 * 1500) continue;
    const bob = Math.sin(t * 3 + it.x * 0.02) * 4;
    rbox(it.x, it.y, t * 1.6, -8, 8, -8, 8, 26 + bob, 42 + bob, col(PICK_COL[it.type] || '#38bdf8'), 1.9, 1);
  }

  // رسم الطبقة الشفافة
  drawOpaque();

  // ===== الطبقة الشفافة: علامات، أشعة، جزيئات =====
  useTransparent();

  // توهج سيارات الشرطة + حلقات السيارات المطلوبة
  for (const c of g.cars) {
    if (c.dead || c.y > zMax) continue;
    const d2 = dist2(c.x, c.y);
    if (d2 > 1600 * 1600) continue;
    if (c.driver === 'police') {
      const f = Math.floor(t * 9) % 2 === 0;
      bill(c.x, 40, c.y, 56, 44, f ? C_RED : C_BLUE, 1, 0.2 + 0.08 * Math.sin(t * 14));
    }
    if (g.mission && g.mission.car === c) {
      const pu = 1 + Math.sin(t * 4) * 0.08;
      ring(c.x, c.y, 50 * pu, 60 * pu, 0.9, C_YELLOW, 0.85, 18);
      beam(c.x, c.y, 16, 120, C_YELLOW, 0.3, 0);
    }
  }

  // أضواء أعمدة الإنارة على الأرض (القريبة فقط)
  for (let i = 0; i <= GRID; i++) {
    for (let j = 0; j <= GRID; j++) {
      if ((i + j) % 2) continue;
      const cx0 = i * BLOCK, cy0 = j * BLOCK;
      if (cy0 < cam.y - 700 || cy0 > zMax) continue;
      if (Math.abs(cx0 - cam.x) > 800) continue;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const lx = cx0 + sx * np, lz = cy0 + sy * np;
          hquad(lx - 48, lz - 48, lx + 48, lz + 48, 0.62, C_POOL, 1, 0.08);
        }
      }
    }
  }

  // علامة المهمة
  const m = g.mission;
  if (m) {
    if (m.pos) {
      const pu = 1 + Math.sin(t * 4) * 0.1;
      ring(m.pos.x, m.pos.y, 56 * pu, 70 * pu, 1, C_YELLOW, 0.9, 22);
      ring(m.pos.x, m.pos.y, 32 * pu, 40 * pu, 1.05, C_YELLOW, 0.55, 18);
      beam(m.pos.x, m.pos.y, 26, 170, C_YELLOW, 0.34, 0);
    }
    if (m.items) {
      for (const it of m.items) {
        if (it.got || it.y > zMax) continue;
        if (dist2(it.x, it.y) > 1700 * 1700) continue;
        const bob = Math.sin(t * 3.2 + it.x * 0.01) * 4;
        rbox(it.x, it.y, t * 1.8, -9, 9, -9, 9, 26 + bob, 44 + bob, C_YELLOW, 1.9, 1);
        beam(it.x, it.y, 14, 90, C_YELLOW, 0.28, 0);
      }
    }
  }
  // أشعة الهدايا
  for (const it of g.pickups) {
    if (it.respawn > 0 || it.y > zMax) continue;
    if (dist2(it.x, it.y) > 1000 * 1000) continue;
    beam(it.x, it.y, 12, 60, col(PICK_COL[it.type] || '#38bdf8'), 0.16, 0);
  }

  // الرصاص
  for (const b of g.bullets) {
    bill(b.x, 22, b.y, 4.5, 4.5, b.owner === 'player' ? C_BULLET_P : C_BULLET_E, 1.6, 1);
    bill(b.x - b.vx * 0.014, 22, b.y - b.vy * 0.014, 3, 3, b.owner === 'player' ? C_BULLET_P : C_BULLET_E, 1.3, 0.45);
  }

  // وميض إطلاق اللاعب
  if (!p.inCar && p.shootFlash > 0) {
    bill(p.x + Math.cos(p.angle) * 28, 22, p.y + Math.sin(p.angle) * 28, 13, 13, C_FLASH, 1.6, 0.75);
  }

  // الجزيئات (انفجارات، شرارات، دخان)
  for (const q of g.parts) {
    const al = clamp(q.life / q.max, 0, 1);
    const a = q.flash ? al : Math.min(1, al * 1.5);
    const size = q.size * (q.flash ? 1.2 - al * 0.4 : 0.5 + al * 0.5);
    bill(q.x, q.flash ? 24 : 16 + q.size * 0.3, q.y, size, size, col(q.color), 1.2, a);
  }

  // أشرطة الصحة للشرطة والعصابات
  for (const cop of g.cops) {
    if (cop.hp >= 65 || cop.hp <= 0 || cop.y > zMax) continue;
    if (dist2(cop.x, cop.y) > 900 * 900) continue;
    const f = clamp(cop.hp / 65, 0, 1);
    bill(cop.x, 46, cop.y, 15, 3.4, C_BARBG, 1, 0.75);
    bill(cop.x - 15 + 15 * f, 46, cop.y, 14 * f, 2.4, C_BARHP, 1.3, 1);
  }
  for (const gr of g.gangs) {
    if (gr.hp >= gangMax || gr.hp <= 0 || gr.y > zMax) continue;
    if (dist2(gr.x, gr.y) > 900 * 900) continue;
    const f = clamp(gr.hp / gangMax, 0, 1);
    bill(gr.x, 46, gr.y, 15, 3.4, C_BARBG, 1, 0.75);
    bill(gr.x - 15 + 15 * f, 46, gr.y, 14 * f, 2.4, C_HPGREEN, 1.3, 1);
  }

  // رسم الشفاف
  drawTransparent();
}
