// GTA: مجسمات السيارات والأشخاص (ثلاثية الأبعاد بتفاصيل أكثر)
import { CAR_TYPES } from './game.js';
import {
  col, rbox, C_GLASS, C_TIRE, C_HEAD, C_TAIL, C_TAXI, C_RED, C_BLUE, C_PANTS, C_SKIN, C_GUN,
} from './gl3d.js';

const C_BUMPER = col('#1a1f2b');
const C_CHROME = col('#9aa4b2');
const C_MIRROR = col('#111827');
const C_SHOE = col('#e5e7eb');
const C_HAIR = col('#1f2937');
const C_BELT = col('#0f172a');
const C_SHIRT = col('#ffffff');

// ===== السيارة =====
export function drawCar(g, c, t) {
  const D = CAR_TYPES[c.type];
  const l = D.l, w = D.w;
  const body = col(c.color);
  const a = c.angle;
  // الهيكل السفلي والعجلات
  rbox(c.x, c.y, a, -l / 2, l / 2, -w / 2, w / 2, 5, 16, body, 1.35, 1);
  for (const f of [-l * 0.3, l * 0.29]) {
    for (const r of [-1, 1]) {
      const r0 = r > 0 ? w / 2 - 3.5 : -w / 2 - 2.5;
      const r1 = r > 0 ? w / 2 + 2.5 : -w / 2 + 3.5;
      rbox(c.x, c.y, a, f - 6.5, f + 6.5, r0, r1, 0, 12, C_TIRE, 1, 1);
      // جنط داخلي
      const h0 = r > 0 ? w / 2 + 1.5 : -w / 2 - 1.5;
      const h1 = r > 0 ? w / 2 + 2.6 : -w / 2 - 2.6;
      rbox(c.x, c.y, a, f - 3.2, f + 3.2, h0, h1, 2.5, 9.5, C_CHROME, 1.1, 1);
    }
  }
  // المقصورة والزجاج والسقف
  rbox(c.x, c.y, a, -l * 0.22, l * 0.16, -w / 2 + 3, w / 2 - 3, 16, 25, C_GLASS, 1.55, 1);
  rbox(c.x, c.y, a, -l * 0.04, l * 0.02, -w / 2 + 2.5, w / 2 - 2.5, 16, 25.5, body, 1.3, 1); // عمود الوسط
  rbox(c.x, c.y, a, -l * 0.18, l * 0.13, -w / 2 + 5, w / 2 - 5, 25, 28.5, body, 1.25, 1);
  // مصدّان أمامي وخلفي
  rbox(c.x, c.y, a, l / 2 - 2, l / 2 + 1.5, -w / 2 + 1, w / 2 - 1, 4, 11, C_BUMPER, 1.2, 1);
  rbox(c.x, c.y, a, -l / 2 - 1.5, -l / 2 + 2, -w / 2 + 1, w / 2 - 1, 4, 11, C_BUMPER, 1.2, 1);
  // المرايا الجانبية
  for (const r of [-1, 1]) {
    const m0 = r > 0 ? w / 2 : -w / 2 - 4;
    const m1 = r > 0 ? w / 2 + 4 : -w / 2;
    rbox(c.x, c.y, a, l * 0.14, l * 0.14 + 4, m0, m1, 17, 21, C_MIRROR, 1.2, 1);
  }
  // الأضواء الأمامية والخلفية
  for (const r of [-1, 1]) {
    const rr0 = r * (w / 2 - 8);
    rbox(c.x, c.y, a, l / 2 - 1, l / 2 + 2, rr0 - 4.5, rr0 + 4.5, 8, 13.5, C_HEAD, 2.4, 1);
    rbox(c.x, c.y, a, -l / 2 - 2, -l / 2 + 1, rr0 - 4.5, rr0 + 4.5, 8, 13, C_TAIL, 2.4, 1);
  }
  if (c.type === 'taxi') {
    rbox(c.x, c.y, a, -5, 7, -7, 7, 28, 36, C_TAXI, 2.2, 1);
    for (const r of [-1, 1]) {
      const rr = r * (w / 2 + 0.6);
      rbox(c.x, c.y, a, -l * 0.2, l * 0.2, rr - 0.8, rr + 0.8, 12, 15, C_BUMPER, 1.2, 1); // شريط أسود
    }
  }
  if (c.type === 'police') {
    const f = Math.floor(t * 9) % 2 === 0;
    rbox(c.x, c.y, a, -5, 5, -11, -0.5, 28, 34, f ? C_RED : C_BLUE, 2.4, 1);
    rbox(c.x, c.y, a, -5, 5, 0.5, 11, 28, 34, f ? C_BLUE : C_RED, 2.4, 1);
    rbox(c.x, c.y, a, -l * 0.24, -l * 0.06, -w / 2 - 0.4, w / 2 + 0.4, 12, 16, col('#f8fafc'), 1.2, 1);
  }
}

// ===== الشخص =====
export function drawPerson(x, z, ang, bodyHex, o) {
  const body = col(bodyHex);
  const skin = o.skin ? col(o.skin) : C_SKIN;
  if (o.down) {
    rbox(x, z, ang, -13, 13, -7, 7, 1, 9, body, 1.35, 1);
    rbox(x, z, ang, 13, 22, -4.5, 4.5, 1, 9, skin, 1.35, 1);
    return;
  }
  const bob = o.bob || 0;
  const swing = o.swing || 0;
  // القدمان (حذاء)
  rbox(x, z, ang, -7 + swing * 2, 1, -7.5, -1.5, 0, 3, C_SHOE, 1.2, 1);
  rbox(x, z, ang, -7 - swing * 2, 1, 1.5, 7.5, 0, 3, C_SHOE, 1.2, 1);
  // الساقان
  rbox(x, z, ang, -4, 4, -7, -1.5, 3, 14, C_PANTS, 1.25, 1);
  rbox(x, z, ang, -4, 4, 1.5, 7, 3, 14, C_PANTS, 1.25, 1);
  // الحزام والجذع
  rbox(x, z, ang, -5.2, 5.2, -8.2, 8.2, 14 + bob, 16 + bob, C_BELT, 1.1, 1);
  rbox(x, z, ang, -5, 5, -8, 8, 16 + bob, 27 + bob, body, 1.35, 1);
  // شريط على الصدر (تفصيل)
  rbox(x, z, ang, 4.4, 5.4, -3, 3, 18 + bob, 26 + bob, C_SHIRT, 1.05, 0.55);
  // الذراعان
  if (o.arms) {
    rbox(x, z, ang, -2 + swing * 3, 3 + swing * 3, -11.5, -8, 15 + bob, 26 + bob, body, 1.2, 1);
    rbox(x, z, ang, -2 - swing * 3, 3 - swing * 3, 8, 11.5, 15 + bob, 26 + bob, body, 1.2, 1);
    rbox(x, z, ang, -1 + swing * 3, 3 + swing * 3, -11.2, -8.3, 11 + bob, 15 + bob, skin, 1.25, 1);
    rbox(x, z, ang, -1 - swing * 3, 3 - swing * 3, 8.3, 11.2, 11 + bob, 15 + bob, skin, 1.25, 1);
  }
  // الرقبة والرأس والشعر
  rbox(x, z, ang, -2.5, 2.5, -2.5, 2.5, 27 + bob, 29 + bob, skin, 1.3, 1);
  rbox(x, z, ang, -4.5, 4.5, -4.5, 4.5, 28.5 + bob, 36.5 + bob, skin, 1.4, 1);
  if (o.cap) {
    rbox(x, z, ang, -5, 5, -5, 5, 35 + bob, 39 + bob, col(o.cap), 1.5, 1);
  } else {
    rbox(x, z, ang, -5, 3.5, -5, 5, 35 + bob, 38.5 + bob, C_HAIR, 1.3, 1);
  }
  // السلاح
  if (o.gun) {
    rbox(x, z, ang, 5, 17, 1.2, 3.8, 20 + bob, 23 + bob, C_GUN, 1.6, 1);
    rbox(x, z, ang, 15, 21, 1.8, 3.2, 21 + bob, 22.4 + bob, C_GUN, 1.2, 1);
  }
}
