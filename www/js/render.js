// رسم GTA: العالم، الكيانات، المؤثرات، والخريطة المصغرة
import { BLOCK, ROAD, HALF, GRID, WORLD, POI, drawWorld } from './world.js';
import { CAR_TYPES } from './game.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rr = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};
const POI_KEYS = Object.keys(POI);

export function renderGame(g, ctx, w, h, dpr, zoomBase) {
  const p = g.player;
  const cam = g.cam;
  g.vw = w;
  g.vh = h;
  const targetZ = zoomBase * (p.inCar ? 0.84 : 1);
  if (!g.zoom) g.zoom = targetZ;
  g.zoom += (targetZ - g.zoom) * Math.min(1, g.dt * 5);
  const z = g.zoom;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#08131f';
  ctx.fillRect(0, 0, w, h);
  const shx = (Math.random() - 0.5) * cam.shake;
  const shy = (Math.random() - 0.5) * cam.shake;
  ctx.save();
  ctx.translate(w / 2 + shx, h / 2 + shy);
  ctx.scale(z, z);
  ctx.translate(-cam.x, -cam.y);
  const hw = w / 2 / z + 60;
  const hh = h / 2 / z + 60;
  const v = { x0: cam.x - hw, y0: cam.y - hh, x1: cam.x + hw, y1: cam.y + hh };

  drawWorld(ctx, g.city, v, g.time);

  // أماكن مفيدة على الأرض
  for (const k of ['gun', 'hospital']) {
    const q = POI[k];
    if (q.x < v.x0 || q.x > v.x1 || q.y < v.y0 || q.y > v.y1) continue;
    ctx.strokeStyle = q.color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(q.x, q.y, 52, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const m = g.mission;
  if (m) {
    if (m.pos) drawMarker(g, ctx, m.pos.x, m.pos.y, '#facc15', '★');
    if (m.items) for (const it of m.items) if (!it.got) drawPackage(g, ctx, it.x, it.y);
  }
  for (const it of g.pickups) {
    if (it.respawn > 0) continue;
    if (it.x < v.x0 || it.x > v.x1 || it.y < v.y0 || it.y > v.y1) continue;
    drawPickup(g, ctx, it);
  }
  for (const c of g.cars) {
    if (c.dead) continue;
    if (c.x < v.x0 - 90 || c.x > v.x1 + 90 || c.y < v.y0 - 90 || c.y > v.y1 + 90) continue;
    drawCar(g, ctx, c);
  }
  for (const ped of g.peds) {
    if (ped.x < v.x0 - 30 || ped.x > v.x1 + 30 || ped.y < v.y0 - 30 || ped.y > v.y1 + 30) continue;
    drawPed(ctx, ped);
  }
  for (const cop of g.cops) {
    if (cop.x < v.x0 - 30 || cop.x > v.x1 + 30 || cop.y < v.y0 - 30 || cop.y > v.y1 + 30) continue;
    drawGuy(ctx, cop, '#1d4ed8', '#93c5fd', 65, false);
  }
  for (const gr of g.gangs) {
    if (gr.x < v.x0 - 30 || gr.x > v.x1 + 30 || gr.y < v.y0 - 30 || gr.y > v.y1 + 30) continue;
    drawGuy(ctx, gr, '#7e22ce', '#d8b4fe', 55, gr.leader);
  }
  if (!p.inCar && !p.dead) drawPlayer(g, ctx, p);
  for (const b of g.bullets) {
    ctx.strokeStyle = b.owner === 'player' ? '#fde047' : '#f87171';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022);
    ctx.stroke();
  }
  for (const q of g.parts) {
    const al = clamp(q.life / q.max, 0, 1);
    ctx.globalAlpha = q.flash ? al : Math.min(1, al * 1.5);
    ctx.fillStyle = q.color;
    ctx.beginPath();
    ctx.arc(q.x, q.y, q.size * (q.flash ? 1.2 - al * 0.4 : 0.5 + al * 0.5), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px system-ui, Tahoma, sans-serif';
  for (const t of g.texts) {
    ctx.globalAlpha = clamp(t.life * 1.4, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillText(t.str, t.x + 1, t.y + 1);
    ctx.fillStyle = t.color;
    ctx.fillText(t.str, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // وميض الضرر / تحذير الصحة المنخفضة
  if (p.hpFlash > 0) {
    ctx.fillStyle = 'rgba(220,38,38,' + Math.min(0.35, p.hpFlash * 1.3) + ')';
    ctx.fillRect(0, 0, w, h);
  } else if (!p.dead && p.hp < 30) {
    ctx.fillStyle = 'rgba(220,38,38,' + (0.06 + 0.04 * Math.sin(g.time * 5)) + ')';
    ctx.fillRect(0, 0, w, h);
  }
}

function drawMarker(g, ctx, x, y, color, icon) {
  const pulse = 1 + Math.sin(g.time * 4) * 0.1;
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 88 * pulse, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, 62, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.arc(x, y, 62 + 20 * (1 - ((g.time * 1.1) % 1)), 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, x, y + 2);
  ctx.restore();
}

function drawPackage(g, ctx, x, y) {
  const bob = Math.sin(g.time * 3.2 + x * 0.01) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath();
  ctx.ellipse(0, 18 - bob, 16, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  rr(ctx, -16, -12, 32, 26, 5);
  ctx.fill();
  ctx.strokeStyle = '#713f12';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#713f12';
  ctx.fillRect(-16, -3, 32, 5);
  ctx.fillRect(-4, -12, 8, 26);
  ctx.restore();
}

function drawPickup(g, ctx, it) {
  const col = it.type === 'cash' ? '#4ade80' : it.type === 'ammo' ? '#fbbf24' : it.type === 'health' ? '#f87171' : '#38bdf8';
  const ch = it.type === 'cash' ? '$' : it.type === 'ammo' ? '▮' : it.type === 'health' ? '+' : '◆';
  const bob = Math.sin(g.time * 3 + it.x * 0.02) * 3;
  ctx.save();
  ctx.translate(it.x, it.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath();
  ctx.ellipse(0, 15 - bob, 13, 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(8,12,24,.88)';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ch, 0, 1);
  ctx.restore();
}

function drawPlayer(g, ctx, p) {
  const blink = p.invuln > 0 && Math.floor(g.time * 14) % 2 === 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 13, 10, 0, 0, TAU);
  ctx.fill();
  ctx.rotate(p.angle);
  if (blink) ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(6, -3, 20, 6);
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#082f49';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fcd9b6';
  ctx.beginPath();
  ctx.arc(4, 0, 6.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (p.shootFlash > 0) {
    const fx = p.x + Math.cos(p.angle) * 32;
    const fy = p.y + Math.sin(p.angle) * 32;
    ctx.fillStyle = 'rgba(253,224,71,.35)';
    ctx.beginPath();
    ctx.arc(fx, fy, 15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(fx, fy, 7, 0, TAU);
    ctx.fill();
  }
}

function drawPed(ctx, ped) {
  ctx.save();
  ctx.translate(ped.x, ped.y);
  if (ped.down) {
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.beginPath();
    ctx.ellipse(3, 4, 16, 9, 0.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(220,38,38,.5)';
    ctx.beginPath();
    ctx.ellipse(-6, 6, 12, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = ped.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 7, 0.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fcd9b6';
    ctx.beginPath();
    ctx.arc(11, 6, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 9, 7, 0, 0, TAU);
  ctx.fill();
  ctx.rotate(ped.ang || 0);
  ctx.fillStyle = ped.color;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, TAU);
  ctx.fill();
  ctx.fillStyle = ped.skin;
  ctx.beginPath();
  ctx.arc(4, 0, 5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawGuy(ctx, gr, body, head, maxHp, leader) {
  ctx.save();
  ctx.translate(gr.x, gr.y);
  ctx.fillStyle = 'rgba(0,0,0,.38)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 10, 8, 0, 0, TAU);
  ctx.fill();
  ctx.rotate(gr.angle || 0);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(5, -2.5, 18, 5);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, 10.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = leader ? '#fde047' : '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.arc(4, 0, 6, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (gr.hp < maxHp && gr.hp > 0) {
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(gr.x - 14, gr.y - 20, 28, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(gr.x - 14, gr.y - 20, 28 * clamp(gr.hp / maxHp, 0, 1), 4);
  }
}

function drawCar(g, ctx, c) {
  const T = CAR_TYPES[c.type];
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.fillStyle = 'rgba(0,0,0,.38)';
  ctx.beginPath();
  ctx.ellipse(5, 7, T.l * 0.5, T.w * 0.48, c.angle, 0, TAU);
  ctx.fill();
  ctx.rotate(c.angle);
  if (c.driver || c.type === 'police') {
    ctx.fillStyle = 'rgba(255,244,190,.09)';
    ctx.beginPath();
    ctx.moveTo(T.l / 2 - 2, -T.w / 2 + 5);
    ctx.lineTo(T.l / 2 + 95, -T.w / 2 - 26);
    ctx.lineTo(T.l / 2 + 95, T.w / 2 + 26);
    ctx.lineTo(T.l / 2 - 2, T.w / 2 - 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = c.color;
  rr(ctx, -T.l / 2, -T.w / 2, T.l, T.w, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  rr(ctx, -T.l / 2 + 4, -T.w / 2 + 3, T.l - 8, T.w * 0.3, 5);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  rr(ctx, -T.l * 0.2, -T.w / 2 + 5, T.l * 0.4, T.w - 10, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(125,211,252,.45)';
  rr(ctx, T.l * 0.15, -T.w / 2 + 7, T.l * 0.09, T.w - 14, 3);
  ctx.fill();
  rr(ctx, -T.l * 0.27, -T.w / 2 + 7, T.l * 0.07, T.w - 14, 3);
  ctx.fill();
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(T.l / 2 - 5, -T.w / 2 + 4, 5, 7);
  ctx.fillRect(T.l / 2 - 5, T.w / 2 - 11, 5, 7);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-T.l / 2, -T.w / 2 + 4, 4, 7);
  ctx.fillRect(-T.l / 2, T.w / 2 - 11, 4, 7);
  if (c.type === 'taxi') {
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-9, -8, 18, 16);
    ctx.fillStyle = '#111';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('T', 0, 1);
  }
  if (c.type === 'police') {
    const f = Math.floor(g.time * 9) % 2 === 0;
    if (c.driver === 'police') {
      ctx.globalAlpha = 0.22 + 0.12 * Math.sin(g.time * 14);
      ctx.fillStyle = f ? '#ef4444' : '#3b82f6';
      ctx.beginPath();
      ctx.arc(0, 0, T.l * 0.62, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = f ? '#ef4444' : '#1e40af';
    ctx.fillRect(-4, -T.w / 2 + 2, 9, T.w / 2 - 2);
    ctx.fillStyle = f ? '#1e40af' : '#3b82f6';
    ctx.fillRect(-4, 0, 9, T.w / 2 - 2);
  }
  if (g.mission && g.mission.car === c) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    rr(ctx, -T.l / 2 - 7, -T.w / 2 - 7, T.l + 14, T.w + 14, 12);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawMinimap(g, mc, size) {
  const s = size / WORLD;
  const u = size / 150;
  mc.clearRect(0, 0, size, size);
  mc.fillStyle = '#0a0f1a';
  mc.fillRect(0, 0, size, size);
  mc.fillStyle = '#1e293b';
  for (let i = 0; i <= GRID; i++) {
    const c = i * BLOCK * s;
    const rw = ROAD * s;
    mc.fillRect(c - rw / 2, 0, rw, size);
    mc.fillRect(0, c - rw / 2, size, rw);
  }
  for (const k of POI_KEYS) {
    const q = POI[k];
    mc.fillStyle = q.color;
    mc.beginPath();
    mc.arc(q.x * s, q.y * s, 3 * u, 0, TAU);
    mc.fill();
  }
  const m = g.mission;
  if (m) {
    if (m.pos) {
      mc.fillStyle = '#facc15';
      mc.beginPath();
      mc.arc(m.pos.x * s, m.pos.y * s, (4.2 + Math.sin(g.time * 6) * 1.2) * u, 0, TAU);
      mc.fill();
    }
    if (m.items) {
      mc.fillStyle = '#fde047';
      for (const it of m.items) if (!it.got) mc.fillRect(it.x * s - 2.5 * u, it.y * s - 2.5 * u, 5 * u, 5 * u);
    }
  }
  for (const c of g.cars) {
    if (c.driver !== 'police') continue;
    mc.fillStyle = Math.floor(g.time * 8) % 2 ? '#ef4444' : '#3b82f6';
    mc.beginPath();
    mc.arc(c.x * s, c.y * s, 3.4 * u, 0, TAU);
    mc.fill();
  }
  for (const cop of g.cops) {
    mc.fillStyle = '#ef4444';
    mc.beginPath();
    mc.arc(cop.x * s, cop.y * s, 2.6 * u, 0, TAU);
    mc.fill();
  }
  mc.fillStyle = '#c084fc';
  for (const gr of g.gangs) {
    mc.beginPath();
    mc.arc(gr.x * s, gr.y * s, 2.6 * u, 0, TAU);
    mc.fill();
  }
  const p = g.player;
  const pl = p.inCar || p;
  const ang = p.inCar ? p.inCar.angle : p.angle;
  mc.save();
  mc.translate(pl.x * s, pl.y * s);
  mc.rotate(ang);
  mc.fillStyle = '#fff';
  mc.beginPath();
  mc.moveTo(7 * u, 0);
  mc.lineTo(-5 * u, -5 * u);
  mc.lineTo(-2.5 * u, 0);
  mc.lineTo(-5 * u, 5 * u);
  mc.closePath();
  mc.fill();
  mc.restore();
}
