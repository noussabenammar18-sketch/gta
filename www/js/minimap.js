// GTA: الخريطة المصغرة (2D)
import { BLOCK, ROAD, GRID, WORLD, POI } from './world.js';

const TAU = Math.PI * 2;
const POI_KEYS = Object.keys(POI);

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
